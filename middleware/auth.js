// middleware/auth.js

// BR05: Only authenticated users can submit, vote or comment
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }
  next();
}

// BR09: Only the administrator can approve or reject ideas
// Also gates pin/unpin/archive/moderation
function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Admin access required.' });
  }
  next();
}

// BR08: Members can only edit/delete their own content; admin can moderate
function canModify(user, ownerId) {
  return user && (user.id === ownerId || user.role === 'admin');
}

module.exports = { requireAuth, requireAdmin, canModify };