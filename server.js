// server.js
const express = require('express');
const session = require('express-session');
const path = require('path');

const app = express();

app.use(express.json());

const isProd = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET || 'dev-only-secret-change-me';

app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd
  }
}));

// Static frontend
app.use(express.static(path.join(__dirname, 'public')));

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/ideas', require('./routes/ideas'));
app.use('/api', require('./routes/votes'));      // /api/ideas/:id/vote
app.use('/api', require('./routes/comments'));   // /api/ideas/:id/comments, /api/comments/:id
app.use('/api/admin', require('./routes/admin'));

// 404 for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, error: 'API endpoint not found.' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ success: false, error: 'Something went wrong.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`⚡ IdeaHub running at http://localhost:${PORT}`));