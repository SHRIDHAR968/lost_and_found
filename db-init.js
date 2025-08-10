const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./data.db');

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      location TEXT,
      type TEXT CHECK(type IN ('LOST','FOUND')) DEFAULT 'LOST',
      photo TEXT,
      created_at TEXT
    )
  `);
});

console.log('DB initialized (data.db)');
db.close();