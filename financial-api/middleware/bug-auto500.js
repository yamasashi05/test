// financial-api/middleware/bug-auto500.js
const db = require('../db');
const pool = db?.promise ? db.promise() : db;

/**
 * ดักทุก response ที่จบด้วยสถานะ >= minStatus (ปกติ 500)
 * แล้วบันทึกเป็น bug_reports แบบ status='auto'
 *
 * options:
 *   - minStatus: ค่า status ขั้นต่ำที่จะ log (default 500)
 *   - serviceName: ชื่อ service เพื่อแยกว่ามาจากระบบไหน (default 'financial-api')
 */
module.exports = function bugAuto500(options = {}) {
  const minStatus = Number.isInteger(options.minStatus) ? options.minStatus : 500;
  const serviceName = options.serviceName || process.env.SERVICE_NAME || 'financial-api';

  return function bugAuto500Middleware(req, res, next) {
    // ไว้ให้ error-handler ด้านล่างใส่ข้อความ error/stack
    if (!res.locals) res.locals = {};
    res.locals.__errorMessage = null;
    res.locals.__errorStack = null;

    // หลัง response ส่งเสร็จจะยิง 'finish'
    res.on('finish', async () => {
      try {
        const status = Number(res.statusCode || 0);
        if (status >= minStatus) {
          const msg   = res.locals.__errorMessage || res.statusMessage || 'Internal Server Error';
          const stack = res.locals.__errorStack ? String(res.locals.__errorStack) : null;

          const fullUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
          const userId  = (req.user && Number.isFinite(+req.user.id)) ? +req.user.id : null;

          const desc =
            `[auto] ${status} ${req.method} ${req.originalUrl}\n` +
            (msg   ? `msg: ${msg}\n`   : '') +
            (stack ? `stack: ${stack.substring(0, 4000)}\n` : '');

          // เขียนลงตาราง bug_reports
          await pool.query(
            `INSERT INTO bug_reports
               (status, description, progress, status_code, url, service, created_by, updated_by)
             VALUES ('auto', ?, 'open', ?, ?, ?, ?, ?)`,
            [desc, status, fullUrl, serviceName, userId, userId]
          );
        }
      } catch (e) {
        // อย่าทำให้รีเควสต์ล้มเหลวซ้ำเพราะ logger เอง
        console.error('[bugAuto500] insert failed:', e.message);
      }
    });

    next();
  };
};