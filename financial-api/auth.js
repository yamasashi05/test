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
// Support contact used in email footers and reply-to
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || process.env.EMAIL_USER;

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

    const rawClient = process.env.CLIENT_ORIGIN || process.env.CLIENT_URL || '';
    // Allow providing full origin (https://domain) or just host; default to http if scheme missing
    const origin = rawClient.startsWith('http') ? rawClient : (rawClient ? `http://${rawClient}` : '');
    const clientOrigin = origin.replace(/\/+$/, '');
    const confirmUrl = `${clientOrigin}/verify-email?token=${token}`;

    {
      const subject = `OaOffice | ยืนยันอีเมล / Email Verification`;
      const displayName = name || username;
      const text = [
        // TH
        `เรียนคุณ ${displayName},`,
        `ยินดีต้อนรับสู่ OaOffice กรุณาคลิกลิงก์ด้านล่างเพื่อยืนยันอีเมลของคุณ:`,
        `${confirmUrl}`,
        `หากคุณไม่ได้สมัครสมาชิก สามารถเพิกเฉยอีเมลฉบับนี้ได้เลย.`,
        '',
        // EN
        `Dear ${displayName},`,
        `Welcome to OaOffice. Please click the link below to verify your email address:`,
        `${confirmUrl}`,
        `If you did not create an account, you can ignore this email.`,
        `Support: ${SUPPORT_EMAIL}`
      ].join('\n');

      const html = `
      <div style="background:#f7f8fa;padding:24px;">
        <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e6e8eb;border-radius:10px;overflow:hidden;">
          <div style="padding:16px 20px;border-bottom:1px solid #eef1f4;background:#ffffff;">
            <div style="font:600 16px Segoe UI,Arial,Helvetica,sans-serif;color:#111827;">OaOffice — Email Verification</div>
          </div>
          <div style="padding:20px 24px;font:400 14px/1.7 Segoe UI,Arial,Helvetica,sans-serif;color:#111827;">
            <!-- TH -->
            <p style="margin:0 0 12px 0;">เรียนคุณ <strong>${displayName}</strong>,</p>
            <p style="margin:0 0 12px 0;">ยินดีต้อนรับสู่ OaOffice กรุณาคลิกลิงก์ด้านล่างเพื่อยืนยันอีเมลของคุณ</p>
            <p style="margin:0 0 14px 0;"><a href="${confirmUrl}" style="display:inline-block;background:#1a73e8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">ยืนยันอีเมล</a></p>
            <p style="margin:0 0 18px 0;color:#374151;">หากคุณไม่ได้สมัครสมาชิก สามารถเพิกเฉยอีเมลฉบับนี้ได้</p>

            <hr style="border:none;border-top:1px solid #eef1f4;margin:18px 0;">

            <!-- EN -->
            <p style="margin:0 0 12px 0;">Dear <strong>${displayName}</strong>,</p>
            <p style="margin:0 0 12px 0;">Welcome to OaOffice. Please verify your email address by clicking the button below.</p>
            <p style="margin:0 0 14px 0;"><a href="${confirmUrl}" style="display:inline-block;background:#1a73e8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Verify Email</a></p>
            <p style="margin:0 0 6px 0;color:#374151;">If you did not create an account, you can ignore this email.</p>

            <div style="margin-top:18px;padding:12px 14px;background:#f9fafb;border:1px solid #eef1f4;border-radius:8px;color:#4b5563;">
              <div style="font-weight:600;margin-bottom:6px;">Support / ติดต่อทีมสนับสนุน</div>
              <div style="font-size:13px;">${SUPPORT_EMAIL}</div>
            </div>
          </div>
          <div style="padding:12px 20px;border-top:1px solid #eef1f4;background:#ffffff;color:#6b7280;font:12px Segoe UI,Arial,Helvetica,sans-serif;">
            <div>© ${new Date().getFullYear()} OaOffice. This is an automated message; please do not reply.</div>
          </div>
        </div>
      </div>`;

      await transporter.sendMail({
        from: `"OaOffice Notifications" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: subject,
        html,
        text,
        replyTo: SUPPORT_EMAIL
      });
    }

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

    {
      const subject = `OaOffice | รีเซ็ตรหัสผ่าน / Password Reset`;
      const displayName = user.name || user.username || '';
      const text = [
        // TH
        `เรียนคุณ ${displayName},`,
        `เราได้รับคำร้องเพื่อรีเซ็ตรหัสผ่านของคุณ กรุณาคลิกลิงก์ด้านล่างเพื่อดำเนินการ:`,
        `${resetUrl}`,
        `หากคุณไม่ได้ทำรายการนี้ สามารถเพิกเฉยอีเมลฉบับนี้ได้เลย.`,
        '',
        // EN
        `Dear ${displayName},`,
        `We received a request to reset your password. Click the link below to proceed:`,
        `${resetUrl}`,
        `If you did not make this request, you can ignore this email.`,
        `Support: ${SUPPORT_EMAIL}`
      ].join('\n');

      const html = `
      <div style="background:#f7f8fa;padding:24px;">
        <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e6e8eb;border-radius:10px;overflow:hidden;">
          <div style="padding:16px 20px;border-bottom:1px solid #eef1f4;background:#ffffff;">
            <div style="font:600 16px Segoe UI,Arial,Helvetica,sans-serif;color:#111827;">OaOffice — Password Reset</div>
          </div>
          <div style="padding:20px 24px;font:400 14px/1.7 Segoe UI,Arial,Helvetica,sans-serif;color:#111827;">
            <!-- TH -->
            <p style="margin:0 0 12px 0;">เรียนคุณ <strong>${displayName}</strong>,</p>
            <p style="margin:0 0 12px 0;">เราได้รับคำร้องเพื่อรีเซ็ตรหัสผ่านของคุณ กรุณาคลิกลิงก์ด้านล่างเพื่อดำเนินการ</p>
            <p style="margin:0 0 14px 0;"><a href="${resetUrl}" style="display:inline-block;background:#1a73e8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">รีเซ็ตรหัสผ่าน</a></p>
            <p style="margin:0 0 18px 0;color:#374151;">หากคุณไม่ได้ทำรายการนี้ สามารถเพิกเฉยอีเมลฉบับนี้ได้</p>

            <hr style="border:none;border-top:1px solid #eef1f4;margin:18px 0;">

            <!-- EN -->
            <p style="margin:0 0 12px 0;">Dear <strong>${displayName}</strong>,</p>
            <p style="margin:0 0 12px 0;">We received a request to reset your password. Click the button below to continue.</p>
            <p style="margin:0 0 14px 0;"><a href="${resetUrl}" style="display:inline-block;background:#1a73e8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Reset Password</a></p>
            <p style="margin:0 0 6px 0;color:#374151;">If you did not make this request, you can ignore this email.</p>

            <div style="margin-top:18px;padding:12px 14px;background:#f9fafb;border:1px solid #eef1f4;border-radius:8px;color:#4b5563;">
              <div style="font-weight:600;margin-bottom:6px;">Support / ติดต่อทีมสนับสนุน</div>
              <div style="font-size:13px;">${SUPPORT_EMAIL}</div>
            </div>
          </div>
          <div style="padding:12px 20px;border-top:1px solid #eef1f4;background:#ffffff;color:#6b7280;font:12px Segoe UI,Arial,Helvetica,sans-serif;">
            <div>© ${new Date().getFullYear()} OaOffice. This is an automated message; please do not reply.</div>
          </div>
        </div>
      </div>`;

      await transporter.sendMail({
        from: `"OaOffice Notifications" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: subject,
        html,
        text,
        replyTo: SUPPORT_EMAIL
      });
    }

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
