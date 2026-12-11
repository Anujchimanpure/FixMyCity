const fs = require('node:fs');
const path = require('node:path');
const { generateId } = require('./crypto');

const ALLOWED_MIME = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Persists a base64 data URL image to disk in uploadDir and returns its public URL path.
 */
function saveDataUrlImage(dataUrl, uploadDir, maxBytes = 8 * 1024 * 1024) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith('data:image/')) {
    throw Object.assign(new Error('Invalid image format. Only JPG, PNG, or WebP images are supported.'), { statusCode: 400 });
  }
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    throw Object.assign(new Error('Malformed image data URL'), { statusCode: 400 });
  }
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_MIME[mime];
  if (!ext) {
    throw Object.assign(new Error('Unsupported image type. Use JPG, PNG, or WebP.'), { statusCode: 400 });
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > maxBytes) {
    throw Object.assign(new Error('Image exceeds 8 MB maximum size'), { statusCode: 400 });
  }
  fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `${generateId('img')}.${ext}`;
  fs.writeFileSync(path.join(uploadDir, filename), buffer);
  return `/uploads/${filename}`;
}

function removeUploadedFile(imageUrl, uploadDir) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filename = path.basename(imageUrl);
  const fullPath = path.join(uploadDir, filename);
  try {
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } catch {
    // Non-fatal cleanup error
  }
}

module.exports = {
  saveDataUrlImage,
  removeUploadedFile,
};
