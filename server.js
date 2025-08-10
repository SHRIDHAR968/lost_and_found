const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ensure uploads folder
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);
app.use('/uploads', express.static(UPLOAD_DIR));
app.use('/', express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./data.db');

// multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2,9)}${ext}`);
  }
});
const upload = multer({ storage });

// Create item
app.post('/api/items', upload.single('photo'), (req, res) => {
  const { name, description, location, type } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const id = uuidv4();
  const photo = req.file ? `/uploads/${req.file.filename}` : null;
  const created_at = new Date().toISOString();

  const stmt = db.prepare(`INSERT INTO items (id, name, description, location, type, photo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  stmt.run(id, name, description || '', location || '', (type === 'FOUND' ? 'FOUND' : 'LOST'), photo, created_at, function(err){
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id, name, description, location, type: (type === 'FOUND' ? 'FOUND' : 'LOST'), photo, created_at });
  });
  stmt.finalize();
});

// Get items with optional search and type filter
app.get('/api/items', (req, res) => {
  const q = (req.query.q || '').toLowerCase();
  const type = req.query.type; // LOST or FOUND
  let sql = 'SELECT * FROM items';
  const params = [];
  if (q || type) {
    sql += ' WHERE ';
    const clauses = [];
    if (q) {
      clauses.push('(lower(name) LIKE ? OR lower(description) LIKE ? OR lower(location) LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (type) {
      clauses.push('type = ?');
      params.push(type.toUpperCase());
    }
    sql += clauses.join(' AND ');
  }
  sql += ' ORDER BY created_at DESC';

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get single item
app.get('/api/items/:id', (req, res) => {
  db.get('SELECT * FROM items WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'not found' });
    res.json(row);
  });
});

// QR code as data URL for an item link
app.get('/api/items/:id/qr', async (req, res) => {
  const id = req.params.id;
  const itemUrl = `${req.protocol}://${req.get('host')}/item.html?id=${id}`; // frontend could implement item view
  try {
    const dataUrl = await QRCode.toDataURL(itemUrl);
    res.json({ dataUrl, url: itemUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// simple health
app.get('/api/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));