const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');

let db = null;

function initDb() {
  if (db) return db;
  
  const dbPath = path.join(app.getPath('userData'), 'oriongx.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL,
      title TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL UNIQUE,
      title TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS shortcuts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL UNIQUE,
      title TEXT,
      icon TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS session_tabs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL,
      tab_order INTEGER
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS notes_data (
      id INTEGER PRIMARY KEY DEFAULT 1,
      content TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS extensions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      path TEXT UNIQUE NOT NULL
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS passwords (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      site TEXT NOT NULL,
      username TEXT NOT NULL,
      payload TEXT NOT NULL
    )
  `);

  const defaultSettings = [
    { key: 'ask_download_path', value: 'false' },
    { key: 'search_engine', value: 'google' }
  ];

  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  defaultSettings.forEach(s => insertSetting.run(s.key, s.value));
  
  return db;
}

function getDb() {
  if (!db) initDb();
  return db;
}

module.exports = {
  initDb,
  addHistory: (url, title) => {
    const stmt = getDb().prepare('INSERT INTO history (url, title) VALUES (?, ?)');
    return stmt.run(url, title);
  },
  getHistory: (limit = 100) => {
    const stmt = getDb().prepare('SELECT * FROM history ORDER BY timestamp DESC LIMIT ?');
    return stmt.all(limit);
  },
  clearHistory: () => {
    return getDb().prepare('DELETE FROM history').run();
  },
  
  addShortcut: (url, title, icon) => {
    const stmt = getDb().prepare('INSERT OR REPLACE INTO shortcuts (url, title, icon) VALUES (?, ?, ?)');
    return stmt.run(url, title, icon);
  },
  removeShortcut: (id) => {
    const stmt = getDb().prepare('DELETE FROM shortcuts WHERE id = ?');
    return stmt.run(id);
  },
  getShortcuts: () => {
    return getDb().prepare('SELECT * FROM shortcuts').all();
  },

  setSetting: (key, value) => {
    const stmt = getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    return stmt.run(key, value);
  },
  getSetting: (key) => {
    const stmt = getDb().prepare('SELECT value FROM settings WHERE key = ?');
    const result = stmt.get(key);
    return result ? result.value : null;
  },

  addBookmark: (url, title) => {
    try {
      const stmt = getDb().prepare('INSERT INTO bookmarks (url, title) VALUES (?, ?)');
      return stmt.run(url, title);
    } catch(e) {
      if(e.code === 'SQLITE_CONSTRAINT_UNIQUE') return { error: 'exists' };
      throw e;
    }
  },
  removeBookmark: (url) => {
    return getDb().prepare('DELETE FROM bookmarks WHERE url = ?').run(url);
  },
  getBookmarks: () => {
    return getDb().prepare('SELECT * FROM bookmarks ORDER BY timestamp DESC').all();
  },

  saveSession: (tabs) => {
    getDb().prepare('DELETE FROM session_tabs').run();
    const stmt = getDb().prepare('INSERT INTO session_tabs (url, tab_order) VALUES (?, ?)');
    tabs.forEach((url, index) => {
      if (url && !url.includes('settings.html') && !url.includes('about:blank')) {
        stmt.run(url, index);
      }
    });
  },
  getSession: () => {
    return getDb().prepare('SELECT * FROM session_tabs ORDER BY tab_order ASC').all();
  },

  saveNote: (content) => {
    const stmt = getDb().prepare('INSERT OR REPLACE INTO notes_data (id, content) VALUES (1, ?)');
    return stmt.run(content);
  },
  getNote: () => {
    const stmt = getDb().prepare('SELECT content FROM notes_data WHERE id = 1');
    const result = stmt.get();
    return result ? result.content : '';
  },

  addExtension: (path) => {
    const stmt = getDb().prepare('INSERT OR IGNORE INTO extensions (path) VALUES (?)');
    return stmt.run(path);
  },
  removeExtension: (id) => {
    return getDb().prepare('DELETE FROM extensions WHERE id = ?').run(id);
  },
  getExtensions: () => {
    return getDb().prepare('SELECT * FROM extensions').all();
  },

  addPassword: (site, username, payload) => {
    const stmt = getDb().prepare('INSERT INTO passwords (site, username, payload) VALUES (?, ?, ?)');
    return stmt.run(site, username, payload);
  },
  removePassword: (id) => {
    return getDb().prepare('DELETE FROM passwords WHERE id = ?').run(id);
  },
  getPasswords: () => {
    return getDb().prepare('SELECT id, site, username FROM passwords').all(); // Payload is intentionally left out until requested
  },
  getPasswordPayload: (id) => {
      const stmt = getDb().prepare('SELECT payload FROM passwords WHERE id = ?');
      const result = stmt.get(id);
      return result ? result.payload : null;
  }
};