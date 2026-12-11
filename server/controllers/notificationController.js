const { sendJson, sendError } = require('../utils/http');

function listNotifications(req, res, { db }) {
  const rows = db.prepare(`
    SELECT n.*, i.tracking_code
    FROM notifications n
    LEFT JOIN issues i ON i.id = n.issue_id
    WHERE n.user_id = ?
    ORDER BY n.created_at DESC
    LIMIT 100
  `).all(req.user.id);

  const notifications = rows.map((r) => ({
    _id: r.id,
    userId: r.user_id,
    issueId: r.issue_id,
    trackingCode: r.tracking_code || null,
    message: r.message,
    isRead: Boolean(r.is_read),
    createdAt: r.created_at,
  }));
  return sendJson(res, 200, notifications);
}

function markAllRead(req, res, { db }) {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(req.user.id);
  return sendJson(res, 200, { ok: true });
}

function markOneRead(req, res, { db, params }) {
  const row = db.prepare('SELECT id FROM notifications WHERE id = ? AND user_id = ?').get(params.id, req.user.id);
  if (!row) return sendError(res, 404, 'Notification not found');
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(row.id);
  return sendJson(res, 200, { ok: true });
}

module.exports = {
  listNotifications,
  markAllRead,
  markOneRead,
};
