// scheduler/reminderScheduler.js
const cron = require('node-cron');
const db = require('../db');
const nodemailer = require('nodemailer');

const FRONTEND_URL = process.env.CLIENT_URL || 'http://localhost:5173'; // ลิงก์หน้าทำ timesheet
const TZ = 'Asia/Bangkok';

// ใช้ Gmail (ต้องตั้ง EMAIL_USER / EMAIL_PASS เป็น App Password)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
});

// สร้างลิงก์ให้ผู้ใช้ไปอัปเดตวันนี้
function makeTodayLink(username) {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const date = `${yyyy}-${mm}-${dd}`;
  return `${FRONTEND_URL}/my-timesheet`;
}

// ดึงข้อมูลผู้ใช้ (อีเมล + ชื่อ)
async function resolveUserInfo(username) {
  // ลองดู override ก่อน (อีเมล)
  const [s1] = await db.promise().query(
    'SELECT email_override FROM ts_reminder_subscribers WHERE username=? AND active=1',
    [username]
  );
  // ข้อมูลจาก users
  const [s2] = await db.promise().query(
    'SELECT name, email FROM users WHERE username=?',
    [username]
  );
  const user = s2[0] || {};
  return {
    email: s1[0]?.email_override || user.email || null,
    name: user.name || null,
  };
}

async function buildTodaySummary(username) {
  const d = new Date();
  const yyyy = d.getFullYear(), mm = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  const date = `${yyyy}-${mm}-${dd}`;
  // ดึงงานวันนี้เพื่อใส่ในอีเมล (ย่อ)
  const [rows] = await db.promise().query(
    `SELECT e.start_time, e.end_time, e.description
     FROM ts_entries e JOIN ts_days d ON d.id=e.day_id
     WHERE d.work_date=? AND e.username=?
     ORDER BY e.start_time ASC`, [date, username]
  );
  return { date, entries: rows };
}

async function sendReminderEmail(username) {
  const { email: to, name } = await resolveUserInfo(username);
  if (!to) throw new Error(`No email for ${username}`);
  const link = makeTodayLink(username);
  const { date, entries } = await buildTodaySummary(username);
  const displayName = name || username;

  const items = entries.slice(-3).map(e => {
    const s = new Date(e.start_time).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    const ed = e.end_time ? new Date(e.end_time).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '…';
    return `<li>${s}–${ed} : ${(e.description || '').replace(/</g, '&lt;')}</li>`;
  }).join('');

  // …ใน sendReminderEmail(username) แทนที่ของเดิมตรงนี้…

  // รายการล่าสุด (TH)
  const itemsTh = entries.slice(-3).map(e => {
    const s = new Date(e.start_time).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    const ed = e.end_time ? new Date(e.end_time).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '…';
    return `<li>${s}–${ed} : ${(e.description || '').replace(/</g, '&lt;')}</li>`;
  }).join('');

  // Recent entries (EN)
  const itemsEn = entries.slice(-3).map(e => {
    const s = new Date(e.start_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const ed = e.end_time ? new Date(e.end_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '…';
    return `<li>${s}–${ed}: ${(e.description || '').replace(/</g, '&lt;')}</li>`;
  }).join('');

  // อีเมลแบบสองภาษา
  const html = `
  <div style="font-family:Segoe UI,Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;">
    <!-- TH -->
    <p><strong>สวัสดี ${displayName}</strong>,</p>
    <p>ถึงเวลาอัปเดตสถานะงานของคุณสำหรับวันที่ <b>${date}</b></p>
    ${entries.length ? `<p>รายการล่าสุด:</p><ul>${itemsTh}</ul>` : `<p>ยังไม่มีรายการในวันนี้</p>`}
    <p><a href="${link}" style="background:#1a73e8;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;">เปิดอัปเดต Timesheet</a></p>
    <p>ขอแสดงความนับถือ<br>ทีม Oaoffice</p>

    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;">

    <!-- EN -->
    <p><strong>Hi ${displayName}</strong>,</p>
    <p>It's time to update your timesheet for <b>${date}</b>.</p>
    ${entries.length ? `<p>Recent entries:</p><ul>${itemsEn}</ul>` : `<p>No entries yet today.</p>`}
    <p><a href="${link}" style="background:#1a73e8;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;">Open Timesheet</a></p>
    <p>Best regards,<br>Oaoffice Team</p>

    <p style="color:#777">เตือนทุกวัน 17:30 (เวลาไทย) / Daily at 17:30 (Asia/Bangkok)</p>
  </div>
`;

  // แนะนำให้ปรับ subject เป็น 2 ภาษาเช่นกัน
  await transporter.sendMail({
    from: `"Oaoffice" <${process.env.EMAIL_USER}>`,
    to,
    subject: `[Reminder] ${displayName} — อัปเดต Timesheet วันนี้ (${date}) / Update Timesheet (${date})`,
    html
  });

}

// สั่งงานทุกวัน 17:30 เวลาไทย
function startReminderCron() {
  cron.schedule('30 17 * * *', async () => {
    try {
      const [subs] = await db.promise().query('SELECT username FROM ts_reminder_subscribers WHERE active=1');
      for (const s of subs) {
        try { await sendReminderEmail(s.username); }
        catch (e) { console.error('sendReminderEmail error:', s.username, e.message); }
      }
    } catch (err) {
      console.error('Reminder cron error:', err);
    }
  }, { timezone: TZ });
  console.log('[reminderScheduler] started at 17:30 Asia/Bangkok');
}

module.exports = { startReminderCron, sendReminderEmail };
