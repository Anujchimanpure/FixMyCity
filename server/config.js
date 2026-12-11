const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');

function getConfig(overrides = {}) {
  return {
    port: Number(overrides.port ?? process.env.PORT ?? 3000),
    host: overrides.host ?? process.env.HOST ?? '0.0.0.0',
    dbPath: overrides.dbPath ?? process.env.DB_PATH ?? path.join(ROOT_DIR, 'data', 'fixmycity.db'),
    publicDir: overrides.publicDir ?? path.join(ROOT_DIR, 'public'),
    uploadDir: overrides.uploadDir ?? process.env.UPLOAD_DIR ?? path.join(ROOT_DIR, 'uploads'),
    tokenSecret: overrides.tokenSecret ?? process.env.TOKEN_SECRET ?? 'fmc-ahilyanagar-civic-secret-2026',
    tokenTtlSeconds: Number(overrides.tokenTtlSeconds ?? 60 * 60 * 24 * 7), // 7 days
    maxBodyBytes: Number(overrides.maxBodyBytes ?? 12 * 1024 * 1024), // 12 MB
    maxImageBytes: Number(overrides.maxImageBytes ?? 8 * 1024 * 1024), // 8 MB
  };
}

module.exports = { getConfig, ROOT_DIR };
