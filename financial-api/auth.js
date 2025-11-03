const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('./db');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
require('dotenv').config();

// ✉️ Email transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// ✅ REGISTER พร้อมยืนยันอีเมลผ่านลิงก์
router.post('/register', async (req, res) => {
  const { name, username, email, password, confirmPassword } = req.body;
  const role = 'member';
  if (!name || !username || !email || !password || !confirmPassword) {
    return res.status(400).json({ error: 'กรอก name, username, email, password และ confirmPassword' });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'รหัสผ่านไม่ตรงกัน' });
  }

  try {
    const [existing] = await db.promise().query(
      'SELECT * FROM users WHERE username = ? OR email = ?',
      [username, email]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'ชื่อผู้ใช้หรืออีเมลมีอยู่แล้วในระบบ' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const token = crypto.randomBytes(32).toString('hex');
    const tokenExpires = new Date(Date.now() + 3600000); // 1 ชม.

    await db.promise().query(
      'INSERT INTO users (name, username, email, password, role, email_token, email_token_expires) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, username, email, hashedPassword, role, token, tokenExpires]
    );

    const confirmUrl = `https://${process.env.CLIENT_URL}/verify-email?token=${token}`;

    await transporter.sendMail({
      from: `"Oaoffice" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'ยืนยันอีเมลการสมัครสมาชิก',
      html: `
        <p>ยินดีต้อนรับคุณ <strong>${name || username}</strong>!</p>
        <p>กรุณาคลิกลิงก์เพื่อยืนยันอีเมลของคุณ:</p>
        <a href="${confirmUrl}">${confirmUrl}</a>
        <p>หากคุณไม่ได้สมัครสมาชิก โปรดละเว้นอีเมลนี้</p>
        <p>ขอแสดงความนับถือ<br>ทีม Oaoffice</p>
        <hr />
        <p>Welcome <strong>${name || username}</strong>!</p>
        <p>Please click the link below to verify your email address:</p>
        <a href="${confirmUrl}">${confirmUrl}</a>
        <p>If you did not create an account, please ignore this email.</p>
        <p>Sincerely,<br />Oaoffice Team</p>
      `
    });

    res.json({ message: 'สมัครสมาชิกสำเร็จ กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดขณะสมัครสมาชิก' });
  }
});

// ✅ VERIFY EMAIL
router.get('/verify-email', async (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).json({ error: 'Missing token' });

  try {
    const [users] = await db.promise().query(
      'SELECT * FROM users WHERE email_token = ? AND email_token_expires > NOW()',
      [token]
    );
    const user = users[0];
    if (!user) return res.status(400).json({ error: 'ลิงก์ไม่ถูกต้องหรือหมดอายุ' });

    await db.promise().query(
      'UPDATE users SET email_token = NULL, email_token_expires = NULL, email_verified = 1 WHERE id = ?',
      [user.id]
    );

    res.json({ message: 'ยืนยันอีเมลเรียบร้อยแล้ว' });
  } catch (err) {
    console.error('Failed to verify email:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดขณะยืนยันอีเมล' });
  }
});

// ✅ LOGIN
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const [users] = await db.promise().query('SELECT * FROM users WHERE username = ?', [username]);
  const user = users[0];
  if (!user) return res.status(401).json({ error: 'ไม่พบผู้ใช้' });

  if (!user.email_verified) {
    return res.status(401).json({ error: 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ' });
  }

  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง' });

  const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, user: { id: user.id, username: user.username, role: user.role, name: user.name || null, email: user.email || null } });
});

// ✅ LOG activity (เหลืออันเดียวนี้เท่านั้น)
router.post('/log', async (req, res) => {
  const { username, action, role, timestamp } = req.body;

  if (!username || !action || !timestamp) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // ✅ แปลง timestamp จาก ISO → MySQL format 'YYYY-MM-DD HH:mm:ss'
  let mysqlTimestamp;
  try {
    mysqlTimestamp = new Date(timestamp).toISOString().slice(0, 19).replace('T', ' ');
  } catch (e) {
    return res.status(400).json({ error: 'Invalid timestamp format' });
  }

  try {
    await db.promise().query(
      'INSERT INTO auth_logs (username, action, role, timestamp) VALUES (?, ?, ?, ?)',
      [username, action, role || null, mysqlTimestamp]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Failed to insert auth log:', err);
    res.status(500).json({ error: 'Failed to insert log' });
  }
});


// ✅ FORGOT PASSWORD
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'กรุณาระบุอีเมล' });

  try {
    const [users] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    const user = users[0];
    if (!user) return res.status(404).json({ error: 'ไม่พบผู้ใช้นี้ในระบบ' });

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 3600000);

    await db.promise().query(
      'UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?',
      [resetToken, resetExpires, user.id]
    );

    const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${resetToken}`;

    await transporter.sendMail({
      from: `"Oaoffice Devs" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'รีเซ็ตรหัสผ่านใหม่',
      html: `
        <p>คุณได้ร้องขอรีเซ็ตรหัสผ่าน</p>
        <p>คลิกที่ลิงก์เพื่อรีเซ็ตรหัสผ่าน:</p>
        <a href="${resetUrl}">${resetUrl}</a>
        <p>หากคุณไม่ได้ทำรายการนี้ โปรดละเว้นอีเมลนี้</p>
      `
    });

    res.json({ message: 'ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลเรียบร้อยแล้ว' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการรีเซ็ตรหัสผ่าน' });
  }
});

// ✅ RESET PASSWORD
router.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) return res.status(400).json({ error: 'Missing token or new password' });

  try {
    const [users] = await db.promise().query('SELECT * FROM users WHERE reset_token = ? AND reset_token_expires > NOW()', [token]);
    const user = users[0];
    if (!user) return res.status(400).json({ error: 'ลิงก์หมดอายุหรือไม่ถูกต้อง' });

    const hashed = await bcrypt.hash(newPassword, 10);
    await db.promise().query('UPDATE users SET password = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?', [hashed, user.id]);

    res.json({ message: 'ตั้งรหัสผ่านใหม่สำเร็จแล้ว' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'ไม่สามารถตั้งรหัสผ่านใหม่ได้' });
  }
});

module.exports = router;
