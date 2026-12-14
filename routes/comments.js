// routes/comments.js
const express = require('express');
const db = require('../db');
const { requireAuth, canModify } = require('../middleware/auth');
const router = express.Router();

// POST /api/ideas/:id/comments
router.post('/ideas/:id/comments', requireAuth, (req, res) => {
  const { content } = req.body || {};
  if (!content || !content.trim()) {
    return res.status(400).json({ success: false, error: 'Comment content is required.' });
  }

  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  // BR04 + BR15
  if (idea.status !== 'approved') {
    return res.status(400).json({ success: false, error: 'Only approved ideas can be commented on.' });
  }

  const info = db.prepare(`
    INSERT INTO comments (user_id, idea_id, content) VALUES (?, ?, ?)
  `).run(req.session.user.id, idea.id, content.trim());

  res.status(201).json({ success: true, data: { id: info.lastInsertRowid } });
});

// DELETE /api/comments/:id  (BR08)
router.delete('/comments/:id', requireAuth, (req, res) => {
  const comment = db.prepare(`SELECT * FROM comments WHERE id = ?`).get(req.params.id);
  if (!comment) return res.status(404).json({ success: false, error: 'Comment not found.' });

  if (!canModify(req.session.user, comment.user_id)) {
    return res.status(403).json({ success: false, error: 'You cannot delete this comment.' });
  }

  db.prepare(`DELETE FROM comments WHERE id = ?`).run(comment.id);
  res.json({ success: true });
});

module.exports = router;