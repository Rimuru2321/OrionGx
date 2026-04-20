const { app, BrowserWindow, ipcMain, session, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const si = require('systeminformation');
const crypto = require('crypto');
const db = require('./database.js');

// Derive unique machine-bound key for local password encryption
const machineId = os.userInfo().username + '-OrionGxVault';
const vaultKey = crypto.scryptSync(machineId, 'salt_orion_gx', 32);

app.disableHardwareAcceleration(); // CRITICAL: Fixes blink.mojom.Widget crashes when navigating webviews.

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: false, // Custom Titlebar
    backgroundColor: '#0a0a1a', // Space theme background
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile('index.html');

  // Expose window state to UI
  mainWindow.on('maximize', () => mainWindow.webContents.send('window-state-changed', 'maximized'));
  mainWindow.on('unmaximize', () => mainWindow.webContents.send('window-state-changed', 'unmaximized'));

  // Global Keyboard Shortcuts Hook
  mainWindow.webContents.on('before-input-event', (event, input) => {
    // Ignore keyup events to prevent double firing
    if (input.type !== 'keyDown') return;

    let action = null;
    if (input.control && input.key.toLowerCase() === 't') action = 'new-tab';
    if (input.control && input.key.toLowerCase() === 'w') action = 'close-tab';
    if (input.control && input.key.toLowerCase() === 'r') action = 'reload';
    if (input.key === 'F5') action = 'reload';
    if (input.control && input.key.toLowerCase() === 'h') action = 'history';
    if (input.control && input.key.toLowerCase() === 'j') action = 'downloads';
    if (input.control && input.key.toLowerCase() === 'b') action = 'bookmarks';
    if (input.key === 'F12') action = 'devtools';
    
    // Zoom shortcuts
    if (input.control && (input.key === '0')) action = 'zoom-reset';
    if (input.control && (input.key === '+' || input.key === '=')) action = 'zoom-in';
    if (input.control && (input.key === '-')) action = 'zoom-out';
    
    // Side Panel shortcut
    if (input.control && input.shift && input.key.toLowerCase() === 'p') action = 'toggle-sidepanel';
    
    if (action) {
      mainWindow.webContents.send('keyboard-shortcut', action);
      event.preventDefault();
    }
  });
}

app.whenReady().then(async () => {
  db.initDb();
  
  // Load Unpacked Extensions
  try {
      const exts = db.getExtensions();
      for(const ext of exts) {
          try {
              await session.defaultSession.loadExtension(ext.path, { allowFileAccess: true });
              console.log(`Extension cargada: ${ext.path}`);
          } catch(e) {
              console.error(`Error cargando extensión ${ext.path}`, e);
          }
      }
  } catch(e) {}

  createWindow();

  // Advanced Built-in AdBlock & Tracker Blocker
  const filter = { urls: ['*://*/*'] };
  const blockedHosts = [
    'doubleclick.net', 'adservice.google.com', 'googleadservices.com', 'analytics.google.com', 
    'facebook.com/tr/', 'googlesyndication.com', 'amazon-adsystem.com', 'criteo.com', 
    'adnxs.com', 'taboola.com', 'outbrain.com', 'rubiconproject.com', 'pubmatic.com', 
    'scorecardresearch.com', 'quantserve.com', 'hotjar.com', 'yandex.ru/metrika',
    'ads-twitter.com', 'sentry.io', 'loggly.com', 'onesignal.com'
  ];
  session.defaultSession.webRequest.onBeforeRequest(filter, (details, callback) => {
    try {
      const adblockEnabled = db.getSetting('ext_adblock') !== 'false'; // Enabled by default
      if (adblockEnabled) {
        const url = new URL(details.url);
        if (blockedHosts.some(host => url.hostname.includes(host) || url.href.includes(host))) {
          return callback({ cancel: true });
        }
      }
    } catch(e) {}
    callback({ cancel: false });
  });

  // Download Manager
  session.defaultSession.on('will-download', (event, item, webContents) => {
    const askDownloadPath = db.getSetting('ask_download_path') === 'true';
    
    // Automatically save to default Downloads folder if setting is false
    if (!askDownloadPath) {
      const defaultPath = path.join(app.getPath('downloads'), item.getFilename());
      item.setSavePath(defaultPath);
    }
    
    // Send event to renderer via mainWindow
    const { webContents: elWebContents } = require('electron');
    const broadcast = (channel, data) => {
        elWebContents.getAllWebContents().forEach(wc => {
            try { wc.send(channel, data); } catch(e){}
        });
    };

    broadcast('download-started', { filename: item.getFilename(), totalBytes: item.getTotalBytes() });

    item.on('updated', (event, state) => {
      if (state === 'interrupted') {
        broadcast('download-interrupted', item.getFilename());
      } else if (state === 'progressing') {
        if (item.isPaused()) {
          broadcast('download-paused', item.getFilename());
        } else {
          broadcast('download-progress', {
            filename: item.getFilename(),
            receivedBytes: item.getReceivedBytes(),
            totalBytes: item.getTotalBytes()
          });
        }
      }
    });

    item.on('done', (event, state) => {
      broadcast('download-done', { filename: item.getFilename(), state });
    });
  });

  // Privacy Shield
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'geolocation' || permission === 'notifications') {
      const shieldEnabled = db.getSetting('ext_privacy_shield') !== 'false'; // Default to true or whatever setting
      if (shieldEnabled) {
        return callback(false); 
      }
    }
    callback(true);
  });

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers - Window Controls
ipcMain.on('window-controls', (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return;
  if (action === 'minimize') win.minimize();
  if (action === 'maximize') {
    win.isMaximized() ? win.unmaximize() : win.maximize();
  }
  if (action === 'close') win.close();
});

// Beautiful Right Click Menu Settings
// Native Context menu removed in favor of Opera GX Style DOM Context Menu handled in script.js

// IPC Handlers - Gaming Mode Overlay Stats
ipcMain.handle('get-system-stats', async () => {
  try {
    const memory = await si.mem();
    const currentLoad = await si.currentLoad();
    const networkStat = await si.networkStats();
    let rx = 0, tx = 0;
    if (networkStat && networkStat.length > 0) {
      rx = networkStat[0].rx_sec / (1024 * 1024); // MB/s
      tx = networkStat[0].tx_sec / (1024 * 1024);
    }
    
    // Simulate ping for now (or ping a real server if needed, node ping module could block so we fake it based on 10ms + random variance to show real behavior)
    // Actually, systeminformation has internet latency ping!
    const internet = await si.inetLatency(); 

    return {
      cpuUsage: currentLoad.currentLoad.toFixed(1),
      ramUsageTotal: (memory.total / (1024 ** 3)).toFixed(1), // GB
      ramUsageApp: (process.memoryUsage().rss / (1024 ** 2)).toFixed(1), // MB
      rxMbps: rx.toFixed(2),
      txMbps: tx.toFixed(2),
      ping: internet || 15 // ms
    };
  } catch (error) {
    return { error: true, message: error.message };
  }
});

// IPC Handlers - Database (SQLite)
ipcMain.handle('db-add-history', (event, entry) => {
  return db.addHistory(entry.url, entry.title);
});
ipcMain.handle('db-get-history', (event, limit) => {
  return db.getHistory(limit);
});
ipcMain.handle('db-clear-history', (event) => {
  return db.clearHistory();
});

// Extensions IPC (Unpacked)
ipcMain.handle('dialog-choose-extension', async () => {
    const result = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        title: 'Seleccionar carpeta de la Extensión Descomprimida'
    });
    if(result.canceled) return null;
    const extPath = result.filePaths[0];
    try {
        db.addExtension(extPath);
        // Load dynamically without restart if possible, but restart is recommended
        await session.defaultSession.loadExtension(extPath, { allowFileAccess: true });
        return { success: true, path: extPath };
    } catch(e) {
        return { error: e.message };
    }
});

// Passwords IPC (AES-256-GCM)
ipcMain.handle('db-get-passwords', () => {
    return db.getPasswords();
});
ipcMain.handle('db-save-password', (event, { site, username, password }) => {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', vaultKey, iv);
    let encrypted = cipher.update(password, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    const payload = `${iv.toString('hex')}:${authTag}:${encrypted}`;
    return db.addPassword(site, username, payload);
});
ipcMain.handle('db-decrypt-password', (event, id) => {
    const payload = db.getPasswordPayload(id);
    if (!payload) return null;
    try {
        const parts = payload.split(':');
        const iv = Buffer.from(parts[0], 'hex');
        const authTag = Buffer.from(parts[1], 'hex');
        const encrypted = parts[2];
        const decipher = crypto.createDecipheriv('aes-256-gcm', vaultKey, iv);
        decipher.setAuthTag(authTag);
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch(e) {
        return null;
    }
});
ipcMain.handle('db-remove-password', (event, id) => {
    return db.removePassword(id);
});

// System Utilities
ipcMain.handle('clear-cache', async () => {
  await session.defaultSession.clearCache();
  return true;
});

ipcMain.on('app-relaunch', () => {
  app.relaunch();
  app.exit();
});

// Screenshots
ipcMain.handle('save-screenshot', async (event, data) => {
  const { name } = data;
  if (!name) return null;
  const win = BrowserWindow.getFocusedWindow();
  if (!win) return null;

  try {
    const image = await win.capturePage();
    const downloadPath = app.getPath('downloads');
    const filePath = path.join(downloadPath, name);
    fs.writeFileSync(filePath, image.toPNG());
    return filePath;
  } catch (error) {
    console.error("Screenshot error:", error);
    return null;
  }
});

// App Metrics (Task Manager)
ipcMain.handle('get-app-metrics', () => {
  return app.getAppMetrics();
});

// Incognito Window
let incognitoWindows = [];
ipcMain.on('open-incognito-window', () => {
  let incognitoWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    frame: false,
    backgroundColor: '#000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      partition: 'incognito_' + Date.now(), // Unique private partition
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  incognitoWindow.loadFile('incognito.html');
  incognitoWindow.webContents.on('did-finish-load', () => {
     incognitoWindow.webContents.send('is-incognito', true);
  });
});

// Settings & Shortcuts
ipcMain.handle('db-add-shortcut', (event, shortcut) => {
  return db.addShortcut(shortcut.url, shortcut.title, shortcut.icon);
});
ipcMain.handle('db-remove-shortcut', (event, id) => {
  return db.removeShortcut(id);
});
ipcMain.handle('db-get-shortcuts', (event) => {
  return db.getShortcuts();
});
ipcMain.handle('db-get-setting', (event, key) => {
  return db.getSetting(key);
});
ipcMain.handle('db-set-setting', (event, data) => {
  const res = db.setSetting(data.key, data.value);
  if (data.key === 'orion_theme' || data.key === 'orion_bg') {
     BrowserWindow.getAllWindows().forEach(win => {
         try { win.webContents.send('theme-changed', { key: data.key, value: data.value }); } catch(e){}
     });
  }
  return res;
});

// Bookmarks
ipcMain.handle('db-add-bookmark', (event, data) => {
  if (!data || !data.url) return { error: 'no-url' };
  try {
    return db.addBookmark(data.url, data.title || data.url || 'Sin Título');
  } catch(e) {
    console.error("Bookmark Error:", e);
    return { error: e.message };
  }
});
ipcMain.handle('db-get-bookmarks', (event) => {
  return db.getBookmarks();
});

// Session & Notes
ipcMain.handle('db-save-session', (event, tabs) => {
  return db.saveSession(tabs);
});
ipcMain.handle('db-get-session', (event) => {
  return db.getSession();
});
ipcMain.handle('db-save-note', (event, content) => {
  return db.saveNote(content);
});
ipcMain.handle('db-get-note', (event) => {
  return db.getNote();
});
ipcMain.handle('db-remove-bookmark', (event, url) => {
  return db.removeBookmark(url);
});

// File Picker for Background Image
ipcMain.handle('dialog-choose-image', async () => {
  try {
    if(!mainWindow) return null;
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar Fondo de Pantalla (o Live Wallpaper)',
      properties: ['openFile'],
      filters: [{ name: 'Imágenes y Videos', extensions: ['jpg', 'png', 'gif', 'jpeg', 'webp', 'mp4', 'webm'] }]
    });
    if (canceled || filePaths.length === 0) return null;
    // Return absolute path so it can be loaded as local file protocol
    return `file:///${filePaths[0].replace(/\\/g, '/')}`;
  } catch (error) {
    return null;
  }
});

