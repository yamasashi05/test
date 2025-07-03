// verifyToken.js
const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) return res.status(401).json({ error: 'Missing token' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // บันทึกข้อมูล user ลงใน req
        // req.user = verified; // เพิ่ม user object เข้า req

    next(); // ไปต่อยัง route
  } catch (err) {
    return res.status(403).json({ error: 'Invalid token' });
  }
}

module.exports = verifyToken;
