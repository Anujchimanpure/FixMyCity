const authController = require('../controllers/authController');
const issueController = require('../controllers/issueController');
const notificationController = require('../controllers/notificationController');
const adminController = require('../controllers/adminController');
const { attachUser, requireAuth, requireAdmin } = require('../middleware/auth');
const { sendJson, sendError } = require('../utils/http');

function matchRoute(pattern, pathname) {
  const pParts = pattern.split('/').filter(Boolean);
  const aParts = pathname.split('/').filter(Boolean);
  if (pParts.length !== aParts.length) return null;
  const params = {};
  for (let i = 0; i < pParts.length; i++) {
    if (pParts[i].startsWith(':')) {
      params[pParts[i].slice(1)] = decodeURIComponent(aParts[i]);
    } else if (pParts[i] !== aParts[i]) {
      return null;
    }
  }
  return params;
}

async function handleApiRequest(req, res, { db, config, urlObj }) {
  const method = req.method.toUpperCase();
  const pathname = urlObj.pathname;
  const query = Object.fromEntries(urlObj.searchParams.entries());

  attachUser(req, db, config);

  const routes = [
    ['GET', '/api/health', () => sendJson(res, 200, { ok: true, database: 'sqlite', timestamp: new Date().toISOString() })],
    ['POST', '/api/auth/register', (ctx) => authController.register(req, res, ctx)],
    ['POST', '/api/auth/login', (ctx) => authController.login(req, res, ctx)],
    ['GET', '/api/auth/me', () => requireAuth(req, res) && authController.me(req, res)],

    ['GET', '/api/issues', (ctx) => issueController.listIssues(req, res, ctx)],
    ['POST', '/api/issues', (ctx) => requireAuth(req, res) && issueController.createIssue(req, res, ctx)],
    ['GET', '/api/issues/:id', (ctx) => issueController.getIssue(req, res, ctx)],
    ['PATCH', '/api/issues/:id', (ctx) => requireAuth(req, res) && issueController.updateIssue(req, res, ctx)],
    ['DELETE', '/api/issues/:id', (ctx) => requireAuth(req, res) && issueController.deleteIssue(req, res, ctx)],
    ['POST', '/api/issues/:id/upvote', (ctx) => requireAuth(req, res) && issueController.toggleUpvote(req, res, ctx)],
    ['POST', '/api/issues/:id/comments', (ctx) => requireAuth(req, res) && issueController.addComment(req, res, ctx)],

    ['GET', '/api/notifications', (ctx) => requireAuth(req, res) && notificationController.listNotifications(req, res, ctx)],
    ['POST', '/api/notifications/read', (ctx) => requireAuth(req, res) && notificationController.markAllRead(req, res, ctx)],
    ['POST', '/api/notifications/:id/read', (ctx) => requireAuth(req, res) && notificationController.markOneRead(req, res, ctx)],

    ['GET', '/api/admin/stats', (ctx) => requireAdmin(req, res) && adminController.getStats(req, res, ctx)],
    ['PATCH', '/api/admin/issues/:id/status', (ctx) => requireAdmin(req, res) && adminController.updateStatus(req, res, ctx)],
    ['POST', '/api/admin/reset-demo', (ctx) => requireAdmin(req, res) && adminController.resetDemo(req, res, ctx)],
  ];

  for (const [routeMethod, pattern, handler] of routes) {
    if (routeMethod !== method) continue;
    const params = matchRoute(pattern, pathname);
    if (params) {
      await handler({ db, config, query, params });
      return true;
    }
  }

  sendError(res, 404, `API endpoint not found: ${method} ${pathname}`);
  return true;
}

module.exports = { handleApiRequest };
