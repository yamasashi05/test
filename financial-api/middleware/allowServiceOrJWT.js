// middleware/allowServiceOrJWT.js
module.exports = (authenticateToken) => {
    const allowed = new Set(['admin', 'manager', 'head', 'member', 'employee', 'intern', 'service']);
    const CRON_BEARER = (process.env.CRON_BEARER || '').trim();

    return (req, res, next) => {
        const authHeader = req.headers['authorization'] || '';
        const headerBearer = authHeader.replace(/^Bearer\s+/i, '').trim();
        const altHeader = (req.headers['x-cron-bearer'] || req.headers['x-service-key'] || '').trim();

        // 0) มี user อยู่แล้วและผ่านสิทธิ์ → ไปต่อทันที (สำคัญ!)
        if (req.user && allowed.has(req.user.role)) return next();

        // 1) ผ่านด้วย CRON_BEARER (ทั้ง Authorization และ header พิเศษ)
        if (CRON_BEARER && (headerBearer === CRON_BEARER || altHeader === CRON_BEARER)) {
            req.user = { id: 0, username: 'scheduler', role: 'service' };
            return next();
        }
        console.log('[allowServiceOrJWT]', {
            hasUser: !!req.user,
            role: req.user?.role,
            hasAuth: !!req.headers['authorization'],
            bearerSample: (req.headers['authorization'] || '').slice(0, 30),
            viaHeaderMatch: headerBearer === CRON_BEARER,
            viaAltMatch: altHeader === CRON_BEARER,
        });

        // 2) ไม่ใช่ service → ลอง JWT ปกติ
        return authenticateToken(req, res, () => {
            // หมายเหตุ: authenticateToken จะส่ง 401/403 เองถ้าตก
            if (req.user && allowed.has(req.user.role)) return next();
            return res.sendStatus(403);
        });
    };
};