// routes/ideas.js
const express = require('express');
const db = require('../db');
const { requireAuth, canModify } = require('../middleware/auth');

const router = express.Router();
const VALID_CATEGORIES = ['project', 'event', 'improvement'];

// GET /api/ideas — Public Feed
router.get('/', (req, res) => {
  const { search = '', category = '', sort = 'recent' } = req.query;
  const userId = req.session.user ? req.session.user.id : 0;

  let sql = `
    SELECT i.*,
           u.username AS author_username,
           u.avatar_url AS author_avatar,
           (SELECT COUNT(*) FROM votes v WHERE v.idea_id = i.id) AS vote_count,
           (SELECT COUNT(*) FROM comments c WHERE c.idea_id = i.id) AS comment_count,
           EXISTS (SELECT 1 FROM votes v WHERE v.idea_id = i.id AND v.user_id = ?) AS has_voted
    FROM ideas i
    JOIN users u ON u.id = i.user_id
    WHERE i.status = 'approved'
  `;
  const params = [userId];

  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    sql += ` AND (i.title LIKE ? OR i.description LIKE ?)`;
    params.push(q, q);
  }
  if (category && VALID_CATEGORIES.includes(category)) {
    sql += ` AND i.category = ?`;
    params.push(category);
  }

  sql += sort === 'popular'
    ? ` ORDER BY i.is_featured DESC, vote_count DESC, i.published_at DESC`
    : ` ORDER BY i.is_featured DESC, i.published_at DESC`;

  res.json({ success: true, data: db.prepare(sql).all(...params) });
});

// GET /api/ideas/mine — MUST stay above /:id
router.get('/mine', requireAuth, (req, res) => {
  const ideas = db.prepare(`
    SELECT i.*,
           (SELECT COUNT(*) FROM votes v WHERE v.idea_id = i.id) AS vote_count,
           (SELECT COUNT(*) FROM comments c WHERE c.idea_id = i.id) AS comment_count
    FROM ideas i
    WHERE i.user_id = ?
    ORDER BY i.created_at DESC
  `).all(req.session.user.id);

  res.json({ success: true, data: ideas });
});

// GET /api/ideas/:id — Idea Details
router.get('/:id', (req, res) => {
  const idea = db.prepare(`
    SELECT i.*,
           u.username AS author_username,
           u.avatar_url AS author_avatar,
           (SELECT COUNT(*) FROM votes v WHERE v.idea_id = i.id) AS vote_count,
           (SELECT COUNT(*) FROM comments c WHERE c.idea_id = i.id) AS comment_count
    FROM ideas i
    JOIN users u ON u.id = i.user_id
    WHERE i.id = ?
  `).get(req.params.id);

  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  const user = req.session.user;
  const isOwnerOrAdmin = user && (user.id === idea.user_id || user.role === 'admin');
  if (idea.status !== 'approved' && !isOwnerOrAdmin) {
    return res.status(404).json({ success: false, error: 'Idea not found.' });
  }

  const has_voted = user
    ? Boolean(db.prepare(`SELECT 1 FROM votes WHERE user_id = ? AND idea_id = ?`).get(user.id, idea.id))
    : false;

  const comments = db.prepare(`
    SELECT c.*, u.username, u.avatar_url
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.idea_id = ?
    ORDER BY c.created_at ASC
  `).all(idea.id);

  res.json({ success: true, data: { ...idea, has_voted, comments } });
});

// POST /api/ideas — Propose Idea
router.post('/', requireAuth, (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const category = req.body?.category;

  if (!title || !description || !VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({ success: false, error: 'Valid title, description and category are required.' });
  }

  const info = db.prepare(`
    INSERT INTO ideas (user_id, title, description, category, status)
    VALUES (?, ?, ?, ?, 'pending')
  `).run(req.session.user.id, title, description, category);

  res.status(201).json({ success: true, data: { id: info.lastInsertRowid, status: 'pending' } });
});

// PATCH /api/ideas/:id — Edit / Resubmit Idea
router.patch('/:id', requireAuth, (req, res) => {
  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  if (!canModify(req.session.user, idea.user_id)) {
    return res.status(403).json({ success: false, error: 'You cannot edit this idea.' });
  }
  if (idea.status === 'archived' && req.session.user.role !== 'admin') {
    return res.status(400).json({ success: false, error: 'Archived ideas cannot be edited.' });
  }

  const nextTitle = req.body?.title !== undefined ? String(req.body.title).trim() : idea.title;
  const nextDesc = req.body?.description !== undefined ? String(req.body.description).trim() : idea.description;
  const nextCat = req.body?.category !== undefined ? req.body.category : idea.category;

  if (!nextTitle || !nextDesc || !VALID_CATEGORIES.includes(nextCat)) {
    return res.status(400).json({ success: false, error: 'Valid title, description and category are required.' });
  }

  let nextStatus = idea.status;
  let nextPublishedAt = idea.published_at;
  let nextIsFeatured = idea.is_featured;
  let nextRejectionReason = idea.rejection_reason;

  if (idea.status === 'rejected' || idea.status === 'approved') {
    nextStatus = 'pending';
    nextPublishedAt = null;
    nextIsFeatured = 0;
    nextRejectionReason = null;
  }

  db.prepare(`
    UPDATE ideas
    SET title = ?, description = ?, category = ?, status = ?,
        published_at = ?, is_featured = ?, rejection_reason = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(nextTitle, nextDesc, nextCat, nextStatus, nextPublishedAt, nextIsFeatured, nextRejectionReason, idea.id);

  res.json({ success: true, data: { id: idea.id, status: nextStatus } });
});

// DELETE /api/ideas/:id — Withdraw / Delete Idea
router.delete('/:id', requireAuth, (req, res) => {
  const idea = db.prepare(`SELECT * FROM ideas WHERE id = ?`).get(req.params.id);
  if (!idea) return res.status(404).json({ success: false, error: 'Idea not found.' });

  if (!canModify(req.session.user, idea.user_id)) {
    return res.status(403).json({ success: false, error: 'You cannot delete this idea.' });
  }

  db.prepare(`DELETE FROM ideas WHERE id = ?`).run(idea.id);
  res.json({ success: true, data: null });
});

module.exports = router;