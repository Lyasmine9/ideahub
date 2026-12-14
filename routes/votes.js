// routes/votes.js
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

// POST /api/ideas/:id/vote — add vote (BR06: one vote per idea)
router.post('/ideas/:id/vote', requireAuth, (req, res) => {
  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  // BR04 + BR15: only approved ideas can receive votes
  if (idea.status !== 'approved') {
    return res.status(400).json({ success: false, error: 'Only approved ideas can be voted on.' });
  }

  try {
    db.prepare(`INSERT INTO votes (user_id, idea_id) VALUES (?, ?)`)
      .run(req.session.user.id, idea.id);
  } catch (e) {
    // UNIQUE(user_id, idea_id) → BR06 duplicate vote blocked at DB level
    return res.status(409).json({ success: false, error: 'You have already voted on this idea.' });
  }

  const count = db.prepare(`SELECT COUNT(*) AS c FROM votes WHERE idea_id = ?`).get(idea.id).c;
  res.json({ success: true, data: { vote_count: count, has_voted: true } });
});

// DELETE /api/ideas/:id/vote — withdraw vote (BR07)
router.delete('/ideas/:id/vote', requireAuth, (req, res) => {
  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  // BR15: archived ideas cannot be modified
  if (idea.status === 'archived') {
    return res.status(400).json({ success: false, error: 'Archived ideas cannot be modified.' });
  }

  db.prepare(`DELETE FROM votes WHERE user_id = ? AND idea_id = ?`)
    .run(req.session.user.id, idea.id);

  const count = db.prepare(`SELECT COUNT(*) AS c FROM votes WHERE idea_id = ?`).get(idea.id).c;
  res.json({ success: true, data: { vote_count: count, has_voted: false } });
});

module.exports = router;