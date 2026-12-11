const { verifyToken } = require('../utils/crypto');
const { sendError } = require('../utils/http');

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

function attachUser(req, db, config) {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return null;
  }
  const decoded = verifyToken(token, config.tokenSecret);
  if (!decoded?.sub) {
    req.user = null;
    return null;
  }
  const user = db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?').get(decoded.sub);
  req.user = user || null;
  return req.user;
}

function requireAuth(req, res) {
  if (!req.user) {
    sendError(res, 401, 'Not authenticated');
    return false;
  }
  return true;
}

function requireAdmin(req, res) {
  if (!requireAuth(req, res)) return false;
  if (req.user.role !== 'admin') {
    sendError(res, 403, 'Admin access required');
    return false;
  }
  return true;
}

module.exports = {
  attachUser,
  requireAuth,
  requireAdmin,
};
