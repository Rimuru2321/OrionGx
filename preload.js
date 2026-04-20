const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Window Controls
  windowControl: (action) => ipcRenderer.send('window-controls', action),
  onWindowStateChanged: (callback) => ipcRenderer.on('window-state-changed', (_event, state) => callback(state)),
  onKeyboardShortcut: (callback) => ipcRenderer.on('keyboard-shortcut', (_e, action) => callback(action)),
  onOpenUrl: (callback) => ipcRenderer.on('open-url', (_e, url) => callback(url)),
  sendToHost: (channel, ...args) => ipcRenderer.sendToHost(channel, ...args),
  
  // Gaming Mode
  getSystemStats: () => ipcRenderer.invoke('get-system-stats'),
  
  // Database History
  addHistory: (entry) => ipcRenderer.invoke('db-add-history', entry),
  getHistory: (limit) => ipcRenderer.invoke('db-get-history', limit),
  clearHistory: () => ipcRenderer.invoke('db-clear-history'),

  // Database Shortcuts
  addShortcut: (shortcut) => ipcRenderer.invoke('db-add-shortcut', shortcut),
  getShortcuts: () => ipcRenderer.invoke('db-get-shortcuts'),
  removeShortcut: (id) => ipcRenderer.invoke('db-remove-shortcut', id),
  
  // Context Menu
  showContextMenu: (params) => ipcRenderer.send('show-context-menu', params),

  // Database Settings
  getSetting: (key) => ipcRenderer.invoke('db-get-setting', key),
  setSetting: (data) => ipcRenderer.invoke('db-set-setting', data),

  // Premium Features (Extensions & Vault)
  chooseExtension: () => ipcRenderer.invoke('dialog-choose-extension'),
  getPasswords: () => ipcRenderer.invoke('db-get-passwords'),
  savePassword: (data) => ipcRenderer.invoke('db-save-password', data),
  decryptPassword: (id) => ipcRenderer.invoke('db-decrypt-password', id),
  removePassword: (id) => ipcRenderer.invoke('db-remove-password', id),

  // System Utilities
  clearCache: () => ipcRenderer.invoke('clear-cache'),
  relaunchApp: () => ipcRenderer.send('app-relaunch'),
  saveScreenshot: (data) => ipcRenderer.invoke('save-screenshot', data),
  getAppMetrics: () => ipcRenderer.invoke('get-app-metrics'),
  openIncognito: () => ipcRenderer.send('open-incognito-window'),
  onIsIncognito: (callback) => ipcRenderer.on('is-incognito', (_event, bool) => callback(bool)),
  onThemeChanged: (callback) => ipcRenderer.on('theme-changed', (_event, data) => callback(data)),

  // Database Session & Notes
  saveNote: (content) => ipcRenderer.invoke('db-save-note', content),
  getNote: () => ipcRenderer.invoke('db-get-note'),
  saveSession: (tabs) => ipcRenderer.invoke('db-save-session', tabs),
  getSession: () => ipcRenderer.invoke('db-get-session'),

  // Database Bookmarks
  addBookmark: (data) => ipcRenderer.invoke('db-add-bookmark', data),
  getBookmarks: () => ipcRenderer.invoke('db-get-bookmarks'),
  removeBookmark: (url) => ipcRenderer.invoke('db-remove-bookmark', url),

  // UI Dialog
  chooseImage: () => ipcRenderer.invoke('dialog-choose-image'),

  // Downloads Events
  onDownloadStarted: (callback) => ipcRenderer.on('download-started', (_event, data) => callback(data)),
  onDownloadProgress: (callback) => ipcRenderer.on('download-progress', (_event, data) => callback(data)),
  onDownloadDone: (callback) => ipcRenderer.on('download-done', (_event, data) => callback(data)),
});
