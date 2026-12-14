// routes/admin.js
const express = require('express');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');
const router = express.Router();

// GET /api/admin/pending — review queue
router.get('/pending', requireAdmin, (req, res) => {
  const ideas = db.prepare(`
    SELECT i.*, u.username AS author_username
    FROM ideas i JOIN users u ON u.id = i.user_id
    WHERE i.status = 'pending'
    ORDER BY i.created_at ASC
  `).all();
  res.json({ success: true, data: ideas });
});

// POST /api/admin/ideas/:id/approve — BR09
router.post('/ideas/:id/approve', requireAdmin, (req, res) => {
  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  db.prepare(`
    UPDATE ideas SET status = 'approved', published_at = datetime('now'),
                     rejection_reason = NULL, updated_at = datetime('now')
    WHERE id = ?
  `).run(idea.id);

  res.json({ success: true, data: { id: idea.id, status: 'approved' } });
});

// POST /api/admin/ideas/:id/reject — BR09 + BR12 (reason required)
router.post('/ideas/:id/reject', requireAdmin, (req, res) => {
  const { rejection_reason } = req.body || {};

  // BR12: Rejected ideas must include a rejection reason
  if (!rejection_reason || !rejection_reason.trim()) {
    return res.status(400).json({ success: false, error: 'A rejection reason is required.' });
  }

  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  db.prepare(`
    UPDATE ideas SET status = 'rejected', rejection_reason = ?,
                     is_featured = 0, updated_at = datetime('now')
    WHERE id = ?
  `).run(rejection_reason.trim(), idea.id);

  res.json({ success: true, data: { id: idea.id, status: 'rejected' } });
});

// POST /api/admin/ideas/:id/pin — BR10 (only approved can be featured)
router.post('/ideas/:id/pin', requireAdmin, (req, res) => {
  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  if (idea.status !== 'approved') {
    return res.status(400).json({ success: false, error: 'Only approved ideas can be featured.' });
  }

  db.prepare(`UPDATE ideas SET is_featured = 1, updated_at = datetime('now') WHERE id = ?`)
    .run(idea.id);
  res.json({ success: true });
});

// POST /api/admin/ideas/:id/unpin
router.post('/ideas/:id/unpin', requireAdmin, (req, res) => {
  db.prepare(`UPDATE ideas SET is_featured = 0, updated_at = datetime('now') WHERE id = ?`)
    .run(req.params.id);
  res.json({ success: true });
});

// POST /api/admin/ideas/:id/archive — BR15
router.post('/ideas/:id/archive', requireAdmin, (req, res) => {
  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  db.prepare(`
    UPDATE ideas SET status = 'archived', is_featured = 0, updated_at = datetime('now')
    WHERE id = ?
  `).run(idea.id);
  res.json({ success: true });
});

// GET /api/admin/comments — moderation list
router.get('/comments', requireAdmin, (req, res) => {
  const comments = db.prepare(`
    SELECT c.*, u.username, i.title AS idea_title
    FROM comments c JOIN users u ON u.id = c.user_id
    JOIN ideas i ON i.id = c.idea_id
    ORDER BY c.created_at DESC
  `).all();
  res.json({ success: true, data: comments });
});

module.exports = router;
// GET /api/admin/ideas — all ideas for stats, pinning, and archiving
router.get('/ideas', requireAdmin, (req, res) => {
  const ideas = db.prepare(`
    SELECT i.*, u.username AS author_username,
           (SELECT COUNT(*) FROM votes v WHERE v.idea_id = i.id) AS vote_count
    FROM ideas i JOIN users u ON u.id = i.user_id
    ORDER BY i.created_at DESC
  `).all();
  res.json({ success: true, data: ideas });
});