const { hashPassword, verifyPassword, signToken, generateId } = require('../utils/crypto');
const { sendJson, sendError, readJsonBody } = require('../utils/http');

function publicUser(user) {
  return {
    id: user.id,
    _id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.created_at,
  };
}

async function register(req, res, { db, config }) {
  const body = await readJsonBody(req, config.maxBodyBytes);
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!name || !email || password.length < 6) {
    return sendError(res, 400, 'Name, email and a password of 6+ characters are required');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendError(res, 400, 'Please enter a valid email address');
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return sendError(res, 409, 'Email already registered');
  }

  const user = {
    id: generateId('u'),
    name: name.slice(0, 80),
    email,
    password_hash: hashPassword(password),
    role: 'citizen',
    created_at: new Date().toISOString(),
  };

  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(user.id, user.name, user.email, user.password_hash, user.role, user.created_at);

  const token = signToken({ sub: user.id, role: user.role }, config.tokenSecret, config.tokenTtlSeconds);
  return sendJson(res, 201, { token, user: publicUser(user) });
}

async function login(req, res, { db, config }) {
  const body = await readJsonBody(req, config.maxBodyBytes);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!email || !password) {
    return sendError(res, 400, 'Email and password are required');
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return sendError(res, 401, 'Invalid email or password');
  }

  const token = signToken({ sub: user.id, role: user.role }, config.tokenSecret, config.tokenTtlSeconds);
  return sendJson(res, 200, { token, user: publicUser(user) });
}

function me(req, res) {
  if (!req.user) {
    return sendError(res, 401, 'Not authenticated');
  }
  return sendJson(res, 200, { user: publicUser(req.user) });
}

module.exports = {
  register,
  login,
  me,
  publicUser,
};
