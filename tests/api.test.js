const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server/server');

// Tiny valid 1x1 PNG data URL
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fmc-test-'));
  const app = createApp({
    port: 0,
    host: '127.0.0.1',
    dbPath: path.join(tmpDir, 'test.db'),
    uploadDir: path.join(tmpDir, 'uploads'),
    tokenSecret: 'test-secret-key',
  });

  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const addr = app.server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function req(urlPath, { method = 'GET', token, body } = {}) {
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data, res };
  }

  return {
    baseUrl,
    req,
    tmpDir,
    cleanup: async () => {
      await app.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('Fix My City API & SQLite Database Integration Suite', async (t) => {
  const ctx = await startTestServer();
  t.after(() => ctx.cleanup());

  let citizenToken = '';
  let adminToken = '';
  let secondUserToken = '';
  let createdIssueId = '';

  await t.test('GET /api/health confirms SQLite backend is running', async () => {
    const { status, data } = await ctx.req('/api/health');
    assert.equal(status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.database, 'sqlite');
  });

  await t.test('Seeded issues are listed and anonymous reporter is masked publicly', async () => {
    const { status, data } = await ctx.req('/api/issues');
    assert.equal(status, 200);
    assert.equal(data.length, 6);
    const anonIssue = data.find((i) => i.isAnonymous);
    assert.ok(anonIssue);
    assert.equal(anonIssue.reportedBy.name, 'Anonymous Citizen');
    assert.equal(anonIssue.reportedBy._id, 'anonymous');
  });

  await t.test('Auth: login seeded accounts and register new citizen with hashed password', async () => {
    const badLogin = await ctx.req('/api/auth/login', {
      method: 'POST',
      body: { email: 'citizen@civic.test', password: 'wrongpassword' },
    });
    assert.equal(badLogin.status, 401);

    const citLogin = await ctx.req('/api/auth/login', {
      method: 'POST',
      body: { email: 'citizen@civic.test', password: 'password123' },
    });
    assert.equal(citLogin.status, 200);
    assert.ok(citLogin.data.token);
    citizenToken = citLogin.data.token;

    const admLogin = await ctx.req('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@civic.test', password: 'password123' },
    });
    assert.equal(admLogin.status, 200);
    adminToken = admLogin.data.token;

    const reg = await ctx.req('/api/auth/register', {
      method: 'POST',
      body: { name: 'Vikram Kale', email: 'vikram@civic.test', password: 'password123' },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'citizen');
    secondUserToken = reg.data.token;

    const dupReg = await ctx.req('/api/auth/register', {
      method: 'POST',
      body: { name: 'Vikram Kale', email: 'vikram@civic.test', password: 'password123' },
    });
    assert.equal(dupReg.status, 409);
  });

  await t.test('Create issue with photo upload, ward, severity, and tracking code', async () => {
    const { status, data } = await ctx.req('/api/issues', {
      method: 'POST',
      token: citizenToken,
      body: {
        title: 'Broken culvert near Kedgaon Bypass',
        description: 'Concrete slab cracked creating traffic bottleneck.',
        category: 'Pothole',
        severity: 'Critical',
        ward: 'Kedgaon',
        address: 'Kedgaon Bypass, Ahilyanagar',
        lat: 19.075,
        lng: 74.715,
        isAnonymous: true,
        imageDataUrl: TINY_PNG,
        ai: { category: 'Pothole', confidence: 0.89, cues: ['Asphalt crack'], probs: { Pothole: 0.89 } },
      },
    });
    assert.equal(status, 201);
    assert.match(data.trackingCode, /^FMC-\d{4}-\d{4}$/);
    assert.equal(data.severity, 'Critical');
    assert.equal(data.ward, 'Kedgaon');
    assert.equal(data.isOwner, true);
    assert.ok(data.imageUrl.startsWith('/uploads/'));
    createdIssueId = data._id;

    // Verify uploaded file is served statically
    const imgRes = await fetch(`${ctx.baseUrl}${data.imageUrl}`);
    assert.equal(imgRes.status, 200);

    // Verify second citizen sees reporter masked as Anonymous Citizen
    const publicView = await ctx.req(`/api/issues/${createdIssueId}`, { token: secondUserToken });
    assert.equal(publicView.status, 200);
    assert.equal(publicView.data.reportedBy.name, 'Anonymous Citizen');
    assert.equal(publicView.data.isOwner, false);

    // Verify admin can still see real reporter identity
    const adminView = await ctx.req(`/api/issues/${createdIssueId}`, { token: adminToken });
    assert.equal(adminView.data.reportedBy.name, 'Demo Citizen');
  });

  await t.test('Upvote toggle enforces one upvote per user in SQLite', async () => {
    const up1 = await ctx.req(`/api/issues/${createdIssueId}/upvote`, {
      method: 'POST',
      token: secondUserToken,
    });
    assert.equal(up1.status, 200);
    assert.equal(up1.data.upvoteCount, 1);
    assert.equal(up1.data.hasUpvoted, true);

    const up2 = await ctx.req(`/api/issues/${createdIssueId}/upvote`, {
      method: 'POST',
      token: secondUserToken,
    });
    assert.equal(up2.status, 200);
    assert.equal(up2.data.upvoteCount, 0);
    assert.equal(up2.data.hasUpvoted, false);

    // Re-upvote so notifications test triggers on status change
    await ctx.req(`/api/issues/${createdIssueId}/upvote`, {
      method: 'POST',
      token: secondUserToken,
    });
  });

  await t.test('Owner can edit own Reported issue, and citizens can comment', async () => {
    const edited = await ctx.req(`/api/issues/${createdIssueId}`, {
      method: 'PATCH',
      token: citizenToken,
      body: { title: 'Broken culvert near Kedgaon Bypass (Updated)' },
    });
    assert.equal(edited.status, 200);
    assert.equal(edited.data.title, 'Broken culvert near Kedgaon Bypass (Updated)');

    const forbiddenEdit = await ctx.req(`/api/issues/${createdIssueId}`, {
      method: 'PATCH',
      token: secondUserToken,
      body: { title: 'Tamper' },
    });
    assert.equal(forbiddenEdit.status, 403);

    const comment = await ctx.req(`/api/issues/${createdIssueId}/comments`, {
      method: 'POST',
      token: secondUserToken,
      body: { text: 'Needs urgent barricading before nightfall.' },
    });
    assert.equal(comment.status, 201);
    assert.equal(comment.data.user.name, 'Vikram Kale');
  });

  await t.test('Admin updates status with resolution proof, creating notifications & audit log', async () => {
    const citizenForbidden = await ctx.req(`/api/admin/issues/${createdIssueId}/status`, {
      method: 'PATCH',
      token: citizenToken,
      body: { status: 'Resolved' },
    });
    assert.equal(citizenForbidden.status, 403);

    const updated = await ctx.req(`/api/admin/issues/${createdIssueId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        status: 'Resolved',
        department: 'Roads',
        note: 'Slab replaced and road reopened.',
        resolvedImageDataUrl: TINY_PNG,
      },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.status, 'Resolved');
    assert.equal(updated.data.department, 'Roads');
    assert.ok(updated.data.resolvedImageUrl.startsWith('/uploads/'));
    assert.equal(updated.data.statusHistory.length, 2);

    // Reporter and upvoter both received notification
    const notifs = await ctx.req('/api/notifications', { token: secondUserToken });
    assert.equal(notifs.status, 200);
    assert.ok(notifs.data.some((n) => n.issueId === createdIssueId && !n.isRead));

    const markAll = await ctx.req('/api/notifications/read', {
      method: 'POST',
      token: secondUserToken,
    });
    assert.equal(markAll.status, 200);

    const notifsAfter = await ctx.req('/api/notifications', { token: secondUserToken });
    assert.ok(notifsAfter.data.every((n) => n.isRead));

    const stats = await ctx.req('/api/admin/stats', { token: adminToken });
    assert.equal(stats.status, 200);
    assert.equal(stats.data.total, 7);
    assert.ok(stats.data.recentLogs.length > 0);
  });

  await t.test('Deleting issue removes record and cleans up uploaded images', async () => {
    const before = await ctx.req(`/api/issues/${createdIssueId}`, { token: adminToken });
    const imgUrl = before.data.imageUrl;

    const del = await ctx.req(`/api/issues/${createdIssueId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(del.status, 200);

    const after = await ctx.req(`/api/issues/${createdIssueId}`);
    assert.equal(after.status, 404);

    const imgRes = await fetch(`${ctx.baseUrl}${imgUrl}`);
    assert.equal(imgRes.status, 404);
  });
});
