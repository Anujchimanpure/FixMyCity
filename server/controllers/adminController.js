const { generateId } = require('../utils/crypto');
const { sendJson, sendError, readJsonBody } = require('../utils/http');
const { saveDataUrlImage } = require('../utils/uploads');
const { withTransaction } = require('../db/database');
const { seedDatabase } = require('../db/seed');
const { getIssueById, CATEGORIES, STATUSES, SEVERITIES } = require('./issueController');

const DEPARTMENTS = ['', 'Roads', 'Sanitation', 'Electrical', 'Water Supply'];

async function updateStatus(req, res, { db, config, params }) {
  const existing = db.prepare('SELECT * FROM issues WHERE id = ?').get(params.id);
  if (!existing) return sendError(res, 404, 'Issue not found');

  const body = await readJsonBody(req, config.maxBodyBytes);
  const nextStatus = body.status ?? existing.status;
  if (!STATUSES.includes(nextStatus)) {
    return sendError(res, 400, 'Invalid status value');
  }

  const nextDepartment = body.department !== undefined ? String(body.department).trim() : existing.department;
  if (!DEPARTMENTS.includes(nextDepartment)) {
    return sendError(res, 400, 'Invalid department');
  }

  const nextSeverity = body.severity !== undefined ? body.severity : existing.severity;
  if (!SEVERITIES.includes(nextSeverity)) {
    return sendError(res, 400, 'Invalid severity');
  }

  const note = body.note ? String(body.note).trim().slice(0, 500) : null;
  const resolvedImageUrl = body.resolvedImageDataUrl
    ? saveDataUrlImage(body.resolvedImageDataUrl, config.uploadDir, config.maxImageBytes)
    : existing.resolved_image_url;

  const now = new Date().toISOString();
  const statusChanged = existing.status !== nextStatus;
  const resolvedAt = nextStatus === 'Resolved' ? (existing.resolved_at || now) : null;

  withTransaction(db, () => {
    db.prepare(`
      UPDATE issues
      SET status = ?, department = ?, severity = ?, resolved_image_url = ?, updated_at = ?, resolved_at = ?
      WHERE id = ?
    `).run(nextStatus, nextDepartment, nextSeverity, resolvedImageUrl, now, resolvedAt, existing.id);

    if (statusChanged || note || nextDepartment !== existing.department) {
      db.prepare(`
        INSERT INTO status_history (id, issue_id, status, note, department, changed_by_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(generateId('h'), existing.id, nextStatus, note, nextDepartment || null, req.user.id, now);
    }

    if (statusChanged) {
      const upvoterRows = db.prepare('SELECT user_id FROM upvotes WHERE issue_id = ?').all(existing.id);
      const recipients = new Set([existing.reported_by_id, ...upvoterRows.map((r) => r.user_id)]);
      const insertNotif = db.prepare(
        'INSERT INTO notifications (id, user_id, issue_id, message, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)'
      );
      const msg = `Issue "${existing.title}" (${existing.tracking_code}) is now: ${nextStatus}${note ? ` — ${note}` : ''}`;
      for (const uid of recipients) {
        insertNotif.run(generateId('n'), uid, existing.id, msg, now);
      }
    }

    db.prepare(
      'INSERT INTO activity_logs (id, actor_id, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      generateId('log'),
      req.user.id,
      'ADMIN_UPDATE_ISSUE',
      'issue',
      existing.id,
      `${existing.tracking_code} -> status=${nextStatus}, dept=${nextDepartment || 'Unassigned'}, severity=${nextSeverity}`,
      now
    );
  });

  return sendJson(res, 200, getIssueById(db, existing.id, req.user));
}

function getStats(req, res, { db }) {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
  const byDepartment = { Roads: 0, Sanitation: 0, Electrical: 0, 'Water Supply': 0, Unassigned: 0 };
  const byWard = {};

  const issues = db.prepare(`
    SELECT i.*, (SELECT COUNT(*) FROM upvotes u WHERE u.issue_id = i.id) AS upvote_count
    FROM issues i
  `).all();

  let urgent = 0;
  const resolveDays = [];

  for (const i of issues) {
    byStatus[i.status] = (byStatus[i.status] || 0) + 1;
    byCategory[i.category] = (byCategory[i.category] || 0) + 1;
    const deptKey = i.department || 'Unassigned';
    byDepartment[deptKey] = (byDepartment[deptKey] || 0) + 1;
    if (i.ward) byWard[i.ward] = (byWard[i.ward] || 0) + 1;
    if (i.status !== 'Resolved' && i.upvote_count >= 5) urgent++;
    if (i.status === 'Resolved' && i.resolved_at) {
      const days = (new Date(i.resolved_at) - new Date(i.created_at)) / 864e5;
      if (days >= 0) resolveDays.push(days);
    }
  }

  const avgFixDays = resolveDays.length
    ? Number((resolveDays.reduce((a, b) => a + b, 0) / resolveDays.length).toFixed(1))
    : null;

  const recentLogs = db.prepare(`
    SELECT l.*, u.name AS actor_name
    FROM activity_logs l
    LEFT JOIN users u ON u.id = l.actor_id
    ORDER BY l.created_at DESC
    LIMIT 20
  `).all();

  return sendJson(res, 200, {
    total: issues.length,
    pending: issues.length - (byStatus.Resolved || 0),
    resolved: byStatus.Resolved || 0,
    urgent,
    avgFixDays,
    byStatus,
    byCategory,
    byDepartment,
    byWard,
    recentLogs: recentLogs.map((l) => ({
      id: l.id,
      action: l.action,
      targetType: l.target_type,
      targetId: l.target_id,
      details: l.details,
      actorName: l.actor_name || 'System',
      createdAt: l.created_at,
    })),
  });
}

function resetDemo(req, res, { db }) {
  const result = seedDatabase(db, { force: true });
  return sendJson(res, 200, { ok: true, ...result });
}

module.exports = {
  updateStatus,
  getStats,
  resetDemo,
};
