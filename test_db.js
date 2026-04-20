const Database = require('better-sqlite3');
const path = require('path');
const os = require('os');

const dbPath = path.join(os.homedir(), 'AppData', 'Roaming', 'oriongx', 'oriongx.db');
const db = new Database(dbPath);
const settings = db.prepare('SELECT * FROM settings').all();
console.log(settings);
