// routes/auth.js
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

let bcrypt;
try { bcrypt = require('bcrypt'); } catch { bcrypt = require('bcryptjs'); }

const router = express.Router();

router.post('/signup', (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const full_name = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : null;
  const password = req.body?.password;

  if (username.length < 2 || !email.includes('@') || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ success: false, error: 'Valid username, email and 6+ char password are required.' });
  }

  const existing = db.prepare(`SELECT id FROM users WHERE username = ? OR email = ?`).get(username, email);
  if (existing) {
    return res.status(409).json({ success: false, error: 'Username or email is already taken.' });
  }

  try {
    const info = db.prepare(`
      INSERT INTO users (username, email, password_hash, full_name, role)
      VALUES (?, ?, ?, ?, 'member')
    `).run(username, email, bcrypt.hashSync(password, 10), full_name || null);

    res.status(201).json({ success: true, data: { id: info.lastInsertRowid } });
  } catch {
    res.status(409).json({ success: false, error: 'Username or email is already taken.' });
  }
});

router.post('/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const password = req.body?.password;
  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  }

  const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ success: false, error: 'Invalid email or password.' });
  }

  req.session.user = { id: user.id, username: user.username, role: user.role };
  res.json({ success: true, data: req.session.user });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true, data: null }));
});

router.get('/me', (req, res) => {
  res.json({ success: true, data: req.session.user || null });
});

router.get('/profile', requireAuth, (req, res) => {
  const user = db.prepare(`
    SELECT id, username, email, full_name, bio, avatar_url, role, created_at
    FROM users WHERE id = ?
  `).get(req.session.user.id);
  if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
  res.json({ success: true, data: user });
});

router.patch('/profile', requireAuth, (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  if (username.length < 2) {
    return res.status(400).json({ success: false, error: 'Username must be at least 2 characters.' });
  }

  const avatar_url = typeof req.body?.avatar_url === 'string' && req.body.avatar_url.trim()
    ? req.body.avatar_url.trim()
    : null;
  if (avatar_url && !/^https?:\/\//i.test(avatar_url)) {
    return res.status(400).json({ success: false, error: 'Avatar URL must start with http:// or https://.' });
  }

  const conflict = db.prepare(`SELECT id FROM users WHERE username = ? AND id != ?`).get(username, req.session.user.id);
  if (conflict) {
    return res.status(409).json({ success: false, error: 'Username is already taken.' });
  }

  db.prepare(`
    UPDATE users SET username = ?, full_name = ?, bio = ?, avatar_url = ? WHERE id = ?
  `).run(
    username,
    typeof req.body?.full_name === 'string' && req.body.full_name.trim() ? req.body.full_name.trim() : null,
    typeof req.body?.bio === 'string' && req.body.bio.trim() ? req.body.bio.trim() : null,
    avatar_url,
    req.session.user.id
  );

  req.session.user.username = username;
  const updated = db.prepare(`
    SELECT id, username, email, full_name, bio, avatar_url, role, created_at
    FROM users WHERE id = ?
  `).get(req.session.user.id);
  res.json({ success: true, data: updated });
});

module.exports = router;