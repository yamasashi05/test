// middleware/bug-auto500.js
const { STATUS_CODES } = require('http');
const db = require('../db');
const pool = db?.promise ? db.promise() : db;

const URL_MODE = (process.env.BUG500_URL_MODE || 'path').toLowerCase();
function safePath(originalUrl = '') {
  if (URL_MODE !== 'full') {
    const q = originalUrl.indexOf('?');
    return q >= 0 ? originalUrl.slice(0, q) : originalUrl;
  }
  return originalUrl;
}

module.exports = function bugAuto500() {
  return function auto500(req, res, next) {
    res.on('finish', async () => {
      if (res.statusCode >= 500) {
        try {
          const urlPath = safePath(req.originalUrl || '');
          const raw = STATUS_CODES[res.statusCode] || 'Internal Server Error';
          const statusText = raw.replace(/ Error$/, '');
          const description = `${req.method} ${urlPath} -> ${res.statusCode} message=${statusText}`;

          await pool.query(
            `INSERT INTO bug_reports
               (status, description, progress, priority, status_code, url, created_by, updated_by)
             VALUES ('auto', ?, 'open', 'normal', ?, ?, NULL, NULL)`,
            [description, res.statusCode, urlPath]
          );
        } catch (e) {
          console.error('[auto500] insert failed:', e);
        }
      }
    });
    next();
  };
}