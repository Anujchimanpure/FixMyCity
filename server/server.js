const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { getConfig } = require('./config');
const { openDatabase } = require('./db/database');
const { seedDatabase } = require('./db/seed');
const { handleApiRequest } = require('./routes/router');
const { serveStaticFile, sendError } = require('./utils/http');

function createApp(overrides = {}) {
  const config = getConfig(overrides);
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const db = openDatabase(config.dbPath);
  seedDatabase(db, { force: false });

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = urlObj.pathname;

      if (pathname.startsWith('/api/')) {
        await handleApiRequest(req, res, { db, config, urlObj });
        return;
      }

      if (pathname.startsWith('/uploads/')) {
        const rel = pathname.slice('/uploads/'.length);
        if (serveStaticFile(res, config.uploadDir, rel)) return;
        res.writeHead(404);
        res.end('Image not found');
        return;
      }

      const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      if (serveStaticFile(res, config.publicDir, relPath)) return;

      // SPA fallback for direct client routes
      if (serveStaticFile(res, config.publicDir, 'index.html')) return;
      res.writeHead(404);
      res.end('Not found');
    } catch (err) {
      const status = err.statusCode || 500;
      if (status >= 500) {
        console.error('[FixMyCity Server Error]', err);
      }
      if (!res.headersSent) {
        sendError(res, status, err.message || 'Internal server error');
      }
    }
  });

  function close() {
    return new Promise((resolve) => {
      server.close(() => {
        try {
          db.close();
        } catch {
          // Ignore already closed DB
        }
        resolve();
      });
    });
  }

  return { server, db, config, close };
}

if (require.main === module) {
  const app = createApp();
  app.server.listen(app.config.port, app.config.host, () => {
    console.log(`\n  Fix My City server running at http://localhost:${app.config.port}`);
    console.log(`  SQLite database: ${app.config.dbPath}`);
    console.log(`  Uploads folder:  ${app.config.uploadDir}\n`);
  });

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createApp };
