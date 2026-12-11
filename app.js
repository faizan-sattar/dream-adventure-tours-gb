const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ADMIN_PASSWORD } = require('./config');

const app = express();
const SEED_DB_PATH = path.join(__dirname, 'db.json');
// require()-ing the JSON (instead of fs.readFileSync) guarantees it gets bundled
// into the Vercel serverless function automatically, with no extra config needed.
const SEED_DB = require('./db.json');

// Vercel's deployed filesystem is read-only, so writes go to /tmp there.
// This means data resets on cold start — fine for demos, not for permanent storage.
const DB_PATH = process.env.VERCEL ? path.join('/tmp', 'db.json') : SEED_DB_PATH;

function readDB() {
  if (process.env.VERCEL && !fs.existsSync(DB_PATH)) {
    return SEED_DB;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}
function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

app.use(express.json());
app.use(express.static(__dirname));

// in-memory admin sessions (reset when the server restarts / cold-starts)
const sessions = new Set();

function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (token && sessions.has(token)) return next();
  return res.status(401).json({ error: 'Unauthorized' });
}

// ===== Admin auth =====
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  if (password === ADMIN_PASSWORD) {
    const token = crypto.randomBytes(24).toString('hex');
    sessions.add(token);
    return res.json({ token });
  }
  res.status(401).json({ error: 'Incorrect password' });
});

app.post('/api/admin/logout', requireAuth, (req, res) => {
  sessions.delete(req.headers.authorization.slice(7));
  res.json({ ok: true });
});

// ===== Packages / Destinations =====
app.get('/api/packages', (req, res) => {
  res.json(readDB().packages);
});

app.post('/api/packages', requireAuth, (req, res) => {
  const { title, tag, description, imageUrl, price } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Title is required' });

  const db = readDB();
  const pkg = {
    id: crypto.randomUUID(),
    title,
    tag: tag || '',
    description: description || '',
    imageUrl: imageUrl || '',
    price: price || ''
  };
  db.packages.push(pkg);
  writeDB(db);
  res.json(pkg);
});

app.put('/api/packages/:id', requireAuth, (req, res) => {
  const db = readDB();
  const idx = db.packages.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  db.packages[idx] = { ...db.packages[idx], ...req.body, id: db.packages[idx].id };
  writeDB(db);
  res.json(db.packages[idx]);
});

app.delete('/api/packages/:id', requireAuth, (req, res) => {
  const db = readDB();
  db.packages = db.packages.filter(p => p.id !== req.params.id);
  writeDB(db);
  res.json({ ok: true });
});

// ===== Inquiries =====
app.post('/api/inquiries', (req, res) => {
  const { name, phone, destination, dates, message } = req.body || {};
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required' });

  const db = readDB();
  const inquiry = {
    id: crypto.randomUUID(),
    name,
    phone,
    destination: destination || '',
    dates: dates || '',
    message: message || '',
    status: 'new',
    createdAt: new Date().toISOString()
  };
  db.inquiries.unshift(inquiry);
  writeDB(db);
  res.json(inquiry);
});

app.get('/api/inquiries', requireAuth, (req, res) => {
  res.json(readDB().inquiries);
});

app.put('/api/inquiries/:id', requireAuth, (req, res) => {
  const db = readDB();
  const idx = db.inquiries.findIndex(i => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  db.inquiries[idx] = { ...db.inquiries[idx], ...req.body, id: db.inquiries[idx].id };
  writeDB(db);
  res.json(db.inquiries[idx]);
});

app.delete('/api/inquiries/:id', requireAuth, (req, res) => {
  const db = readDB();
  db.inquiries = db.inquiries.filter(i => i.id !== req.params.id);
  writeDB(db);
  res.json({ ok: true });
});

module.exports = app;
