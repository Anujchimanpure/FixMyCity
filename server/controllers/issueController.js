const { generateId } = require('../utils/crypto');
const { sendJson, sendError, readJsonBody } = require('../utils/http');
const { saveDataUrlImage, removeUploadedFile } = require('../utils/uploads');
const { withTransaction } = require('../db/database');

const CATEGORIES = ['Pothole', 'Garbage', 'Streetlight', 'Water Leakage', 'Other'];
const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Reported', 'Acknowledged', 'In Progress', 'Resolved'];

function safeJsonParse(str, fallback = null) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function serializeIssue(row, currentUser, { comments = [], statusHistory = [] } = {}) {
  const isOwner = Boolean(currentUser && currentUser.id === row.reported_by_id);
  const canSeeIdentity = !row.is_anonymous || isOwner || currentUser?.role === 'admin';

  return {
    _id: row.id,
    id: row.id,
    trackingCode: row.tracking_code,
    title: row.title,
    description: row.description,
    category: row.category,
    severity: row.severity,
    status: row.status,
    department: row.department || '',
    address: row.address || '',
    ward: row.ward || '',
    location: { lat: Number(row.lat), lng: Number(row.lng) },
    imageUrl: row.image_url || null,
    resolvedImageUrl: row.resolved_image_url || null,
    isAnonymous: Boolean(row.is_anonymous),
    isOwner,
    reportedBy: canSeeIdentity
      ? { _id: row.reported_by_id, name: row.reporter_name }
      : { _id: 'anonymous', name: 'Anonymous Citizen' },
    aiSuggestedCategory: row.ai_suggested_category || null,
    aiConfidence: row.ai_confidence ?? null,
    aiCues: safeJsonParse(row.ai_cues_json, []),
    aiProbs: safeJsonParse(row.ai_probs_json, null),
    upvoteCount: Number(row.upvote_count || 0),
    hasUpvoted: Boolean(row.has_upvoted),
    commentCount: Number(row.comment_count ?? comments.length ?? 0),
    comments,
    statusHistory,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    resolvedAt: row.resolved_at || null,
  };
}

function loadHistoryMap(db, issueIds) {
  const map = new Map();
  if (!issueIds.length) return map;
  const placeholders = issueIds.map(() => '?').join(',');
  const rows = db.prepare(`
    SELECT h.*, u.name AS changed_by_name
    FROM status_history h
    LEFT JOIN users u ON u.id = h.changed_by_id
    WHERE h.issue_id IN (${placeholders})
    ORDER BY h.created_at ASC
  `).all(...issueIds);

  for (const r of rows) {
    if (!map.has(r.issue_id)) map.set(r.issue_id, []);
    map.get(r.issue_id).push({
      status: r.status,
      note: r.note || undefined,
      department: r.department || undefined,
      at: r.created_at,
      by: r.changed_by_name ? { name: r.changed_by_name } : undefined,
    });
  }
  return map;
}

function loadCommentsForIssue(db, issueId) {
  const rows = db.prepare(`
    SELECT c.*, u.name AS user_name, u.role AS user_role
    FROM comments c
    JOIN users u ON u.id = c.user_id
    WHERE c.issue_id = ?
    ORDER BY c.created_at ASC
  `).all(issueId);

  return rows.map((r) => ({
    _id: r.id,
    text: r.text,
    createdAt: r.created_at,
    user: { id: r.user_id, name: r.user_name, role: r.user_role },
  }));
}

function listIssues(req, res, { db, query }) {
  const currentUserId = req.user?.id || '';
  const where = [];
  const params = [currentUserId];

  if (query.category && CATEGORIES.includes(query.category)) {
    where.push('i.category = ?');
    params.push(query.category);
  }
  if (query.status && STATUSES.includes(query.status)) {
    where.push('i.status = ?');
    params.push(query.status);
  }
  if (query.severity && SEVERITIES.includes(query.severity)) {
    where.push('i.severity = ?');
    params.push(query.severity);
  }
  if (query.ward) {
    where.push('i.ward = ?');
    params.push(query.ward);
  }
  if (query.mine && req.user) {
    where.push('i.reported_by_id = ?');
    params.push(req.user.id);
  }
  if (query.upvoted && req.user) {
    where.push('EXISTS (SELECT 1 FROM upvotes uv WHERE uv.issue_id = i.id AND uv.user_id = ?)');
    params.push(req.user.id);
  }
  if (query.q) {
    const term = `%${String(query.q).trim().toLowerCase()}%`;
    where.push(`(
      LOWER(i.title) LIKE ? OR
      LOWER(i.description) LIKE ? OR
      LOWER(i.address) LIKE ? OR
      LOWER(i.ward) LIKE ? OR
      LOWER(i.category) LIKE ? OR
      LOWER(i.tracking_code) LIKE ?
    )`);
    params.push(term, term, term, term, term, term);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  let orderClause = 'ORDER BY i.created_at DESC';
  if (query.sort === 'upvotes' || query.sort === 'votes') {
    orderClause = 'ORDER BY upvote_count DESC, i.created_at DESC';
  } else if (query.sort === 'severity') {
    orderClause = `ORDER BY CASE i.severity WHEN 'Critical' THEN 4 WHEN 'High' THEN 3 WHEN 'Medium' THEN 2 ELSE 1 END DESC, upvote_count DESC`;
  }

  const rows = db.prepare(`
    SELECT
      i.*,
      u.name AS reporter_name,
      (SELECT COUNT(*) FROM upvotes up WHERE up.issue_id = i.id) AS upvote_count,
      (SELECT COUNT(*) FROM upvotes up2 WHERE up2.issue_id = i.id AND up2.user_id = ?) AS has_upvoted,
      (SELECT COUNT(*) FROM comments cm WHERE cm.issue_id = i.id) AS comment_count
    FROM issues i
    JOIN users u ON u.id = i.reported_by_id
    ${whereClause}
    ${orderClause}
  `).all(...params);

  const historyMap = loadHistoryMap(db, rows.map((r) => r.id));
  const result = rows.map((row) =>
    serializeIssue(row, req.user, { statusHistory: historyMap.get(row.id) || [] })
  );
  return sendJson(res, 200, result);
}

function getIssueById(db, id, currentUser) {
  const row = db.prepare(`
    SELECT
      i.*,
      u.name AS reporter_name,
      (SELECT COUNT(*) FROM upvotes up WHERE up.issue_id = i.id) AS upvote_count,
      (SELECT COUNT(*) FROM upvotes up2 WHERE up2.issue_id = i.id AND up2.user_id = ?) AS has_upvoted,
      (SELECT COUNT(*) FROM comments cm WHERE cm.issue_id = i.id) AS comment_count
    FROM issues i
    JOIN users u ON u.id = i.reported_by_id
    WHERE i.id = ? OR i.tracking_code = ?
  `).get(currentUser?.id || '', id, id);

  if (!row) return null;
  const historyMap = loadHistoryMap(db, [row.id]);
  const comments = loadCommentsForIssue(db, row.id);
  return serializeIssue(row, currentUser, {
    comments,
    statusHistory: historyMap.get(row.id) || [],
  });
}

function getIssue(req, res, { db, params }) {
  const issue = getIssueById(db, params.id, req.user);
  if (!issue) return sendError(res, 404, 'Issue not found');
  return sendJson(res, 200, issue);
}

async function createIssue(req, res, { db, config }) {
  const body = await readJsonBody(req, config.maxBodyBytes);
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  const address = String(body.address || '').trim();
  const ward = String(body.ward || '').trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);

  if (!title || Number.isNaN(lat) || Number.isNaN(lng)) {
    return sendError(res, 400, 'Title and valid location coordinates are required');
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return sendError(res, 400, 'Coordinates are out of range');
  }

  const ai = body.ai || null;
  const category = CATEGORIES.includes(body.category)
    ? body.category
    : CATEGORIES.includes(ai?.category)
    ? ai.category
    : 'Other';
  const severity = SEVERITIES.includes(body.severity) ? body.severity : 'Medium';
  const imageUrl = body.imageDataUrl ? saveDataUrlImage(body.imageDataUrl, config.uploadDir, config.maxImageBytes) : null;

  const created = withTransaction(db, () => {
    const seqRow = db.prepare('SELECT COALESCE(MAX(seq_num), 0) + 1 AS next_seq FROM issues').get();
    const seqNum = seqRow.next_seq;
    const year = new Date().getFullYear();
    const trackingCode = `FMC-${year}-${String(seqNum).padStart(4, '0')}`;
    const id = generateId('i');
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO issues (
        id, seq_num, tracking_code, title, description, category, severity, status,
        department, address, ward, lat, lng, image_url, resolved_image_url, is_anonymous,
        reported_by_id, ai_suggested_category, ai_confidence, ai_cues_json, ai_probs_json,
        created_at, updated_at, resolved_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Reported', '', ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
    `).run(
      id,
      seqNum,
      trackingCode,
      title.slice(0, 160),
      description.slice(0, 2000),
      category,
      severity,
      address.slice(0, 250),
      ward.slice(0, 80),
      lat,
      lng,
      imageUrl,
      body.isAnonymous ? 1 : 0,
      req.user.id,
      ai?.category || null,
      typeof ai?.confidence === 'number' ? ai.confidence : null,
      ai?.cues ? JSON.stringify(ai.cues) : null,
      ai?.probs ? JSON.stringify(ai.probs) : null,
      now,
      now
    );

    db.prepare(
      'INSERT INTO status_history (id, issue_id, status, note, department, changed_by_id, created_at) VALUES (?, ?, ?, NULL, NULL, ?, ?)'
    ).run(generateId('h'), id, 'Reported', req.user.id, now);

    db.prepare(
      'INSERT INTO activity_logs (id, actor_id, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(generateId('log'), req.user.id, 'CREATE_ISSUE', 'issue', id, `${trackingCode}: ${title.slice(0, 100)}`, now);

    return id;
  });

  const issue = getIssueById(db, created, req.user);
  return sendJson(res, 201, issue);
}

async function updateIssue(req, res, { db, config, params }) {
  const existing = db.prepare('SELECT * FROM issues WHERE id = ?').get(params.id);
  if (!existing) return sendError(res, 404, 'Issue not found');

  const isOwner = existing.reported_by_id === req.user.id;
  if (req.user.role !== 'admin' && !(isOwner && existing.status === 'Reported')) {
    return sendError(res, 403, 'You can only edit your own report before it is acknowledged');
  }

  const body = await readJsonBody(req, config.maxBodyBytes);
  const title = body.title !== undefined ? String(body.title).trim().slice(0, 160) : existing.title;
  const description = body.description !== undefined ? String(body.description).trim().slice(0, 2000) : existing.description;
  const address = body.address !== undefined ? String(body.address).trim().slice(0, 250) : existing.address;
  const ward = body.ward !== undefined ? String(body.ward).trim().slice(0, 80) : existing.ward;
  const category = body.category && CATEGORIES.includes(body.category) ? body.category : existing.category;
  const severity = body.severity && SEVERITIES.includes(body.severity) ? body.severity : existing.severity;

  if (!title) return sendError(res, 400, 'Title cannot be empty');

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE issues
    SET title = ?, description = ?, category = ?, severity = ?, address = ?, ward = ?, updated_at = ?
    WHERE id = ?
  `).run(title, description, category, severity, address, ward, now, existing.id);

  return sendJson(res, 200, getIssueById(db, existing.id, req.user));
}

function toggleUpvote(req, res, { db, params }) {
  const issue = db.prepare('SELECT id FROM issues WHERE id = ?').get(params.id);
  if (!issue) return sendError(res, 404, 'Issue not found');

  const result = withTransaction(db, () => {
    const existing = db.prepare('SELECT 1 FROM upvotes WHERE issue_id = ? AND user_id = ?').get(issue.id, req.user.id);
    let hasUpvoted;
    if (existing) {
      db.prepare('DELETE FROM upvotes WHERE issue_id = ? AND user_id = ?').run(issue.id, req.user.id);
      hasUpvoted = false;
    } else {
      db.prepare('INSERT INTO upvotes (issue_id, user_id, created_at) VALUES (?, ?, ?)').run(
        issue.id,
        req.user.id,
        new Date().toISOString()
      );
      hasUpvoted = true;
    }
    const { upvoteCount } = db.prepare('SELECT COUNT(*) AS upvoteCount FROM upvotes WHERE issue_id = ?').get(issue.id);
    return { upvoteCount, hasUpvoted };
  });

  return sendJson(res, 200, result);
}

async function addComment(req, res, { db, config, params }) {
  const issue = db.prepare('SELECT id, title, tracking_code, reported_by_id FROM issues WHERE id = ?').get(params.id);
  if (!issue) return sendError(res, 404, 'Issue not found');

  const body = await readJsonBody(req, config.maxBodyBytes);
  const text = String(body.text || '').trim().slice(0, 600);
  if (!text) return sendError(res, 400, 'Comment cannot be empty');

  const id = generateId('c');
  const now = new Date().toISOString();

  withTransaction(db, () => {
    db.prepare('INSERT INTO comments (id, issue_id, user_id, text, created_at) VALUES (?, ?, ?, ?, ?)').run(
      id,
      issue.id,
      req.user.id,
      text,
      now
    );

    if (req.user.role === 'admin' && issue.reported_by_id !== req.user.id) {
      db.prepare(
        'INSERT INTO notifications (id, user_id, issue_id, message, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)'
      ).run(
        generateId('n'),
        issue.reported_by_id,
        issue.id,
        `Official comment on "${issue.title}" (${issue.tracking_code}): ${text.slice(0, 80)}`,
        now
      );
    }
  });

  return sendJson(res, 201, {
    _id: id,
    text,
    createdAt: now,
    user: { id: req.user.id, name: req.user.name, role: req.user.role },
  });
}

function deleteIssue(req, res, { db, config, params }) {
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(params.id);
  if (!issue) return sendError(res, 404, 'Issue not found');

  const isOwner = issue.reported_by_id === req.user.id;
  if (req.user.role !== 'admin' && !(isOwner && issue.status === 'Reported')) {
    return sendError(res, 403, 'Permission denied');
  }

  db.prepare('DELETE FROM issues WHERE id = ?').run(issue.id);
  db.prepare(
    'INSERT INTO activity_logs (id, actor_id, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(generateId('log'), req.user.id, 'DELETE_ISSUE', 'issue', issue.id, issue.tracking_code, new Date().toISOString());

  removeUploadedFile(issue.image_url, config.uploadDir);
  removeUploadedFile(issue.resolved_image_url, config.uploadDir);

  return sendJson(res, 200, { ok: true, id: issue.id });
}

module.exports = {
  listIssues,
  getIssue,
  getIssueById,
  createIssue,
  updateIssue,
  toggleUpvote,
  addComment,
  deleteIssue,
  CATEGORIES,
  SEVERITIES,
  STATUSES,
};
