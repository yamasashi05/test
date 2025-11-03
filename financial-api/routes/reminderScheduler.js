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
  const supportEmail = process.env.SUPPORT_EMAIL || process.env.EMAIL_USER;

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

  // อีเมลแบบสองภาษา (ปรับโทนทางการ + เพิ่มข้อความกำกับ + ปรับรูปแบบ)
  const subject = `OaOffice | แจ้งเตือนบันทึกเวลา ${date} / Timesheet Reminder ${date}`;

  // Plain-text fallback (professional tone)
  const text = [
    // TH
    `เรียนคุณ ${displayName},`,
    `ถึงเวลาอัปเดตบันทึกเวลาประจำวันของคุณสำหรับวันที่ ${date}.`,
    entries.length ? `รายการล่าสุด:\n${entries.slice(-3).map(e => {
      const s = new Date(e.start_time).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      const ed = e.end_time ? new Date(e.end_time).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '…';
      const desc = (e.description || '').replace(/\n/g, ' ').replace(/\s+/g, ' ');
      return `- ${s}–${ed} : ${desc}`;
    }).join('\n')}` : 'ยังไม่มีรายการในวันนี้.',
    `อัปเดต Timesheet: ${link}`,
    `หากคุณได้อัปเดตแล้ว สามารถเพิกเฉยอีเมลฉบับนี้ได้เลย.`,
    `สอบถามเพิ่มเติม: ${supportEmail}`,
    `แจ้งเตือนทุกวัน 17:30 (เวลาไทย)`,
    '',
    // EN
    `Dear ${displayName},`,
    `It is time to update your daily timesheet for ${date}.`,
    entries.length ? `Recent entries:\n${entries.slice(-3).map(e => {
      const s = new Date(e.start_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const ed = e.end_time ? new Date(e.end_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '…';
      const desc = (e.description || '').replace(/\n/g, ' ').replace(/\s+/g, ' ');
      return `- ${s}–${ed}: ${desc}`;
    }).join('\n')}` : 'No entries yet today.',
    `Open Timesheet: ${link}`,
    `If you have already updated, you can ignore this email.`,
    `Need help? ${supportEmail}`,
    `Daily reminder at 17:30 (Asia/Bangkok)`
  ].join('\n');

  const html = `
  <div style="background:#f7f8fa;padding:24px;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e6e8eb;border-radius:10px;overflow:hidden;">
      <div style="padding:16px 20px;border-bottom:1px solid #eef1f4;background:#ffffff;">
        <div style="font:600 16px Segoe UI,Arial,Helvetica,sans-serif;color:#111827;">OaOffice — Timesheet Reminder</div>
        <div style="font:400 12px Segoe UI,Arial,Helvetica,sans-serif;color:#6b7280;">${date}</div>
      </div>

      <div style="padding:20px 24px;font:400 14px/1.7 Segoe UI,Arial,Helvetica,sans-serif;color:#111827;">
        <!-- TH -->
        <p style="margin:0 0 12px 0;">เรียนคุณ <strong>${displayName}</strong>,</p>
        <p style="margin:0 0 12px 0;">ถึงเวลาอัปเดตบันทึกเวลาประจำวันของคุณสำหรับวันที่ <strong>${date}</strong></p>
        ${entries.length ? `<p style="margin:0 0 6px 0;">รายการล่าสุด</p><ul style="margin:0 0 14px 18px;padding:0;">${itemsTh}</ul>` : `<p style="margin:0 0 14px 0;">ยังไม่มีรายการในวันนี้</p>`}
        <p style="margin:0 0 14px 0;">
          <a href="${link}" style="display:inline-block;background:#1a73e8;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">เปิดอัปเดต Timesheet</a>
        </p>
        <p style="margin:0 0 18px 0;color:#374151;">หากคุณได้อัปเดตแล้ว สามารถเพิกเฉยอีเมลฉบับนี้ได้เลย</p>

        <hr style="border:none;border-top:1px solid #eef1f4;margin:18px 0;">

        <!-- EN -->
        <p style="margin:0 0 12px 0;">Dear <strong>${displayName}</strong>,</p>
        <p style="margin:0 0 12px 0;">It is time to update your timesheet for <strong>${date}</strong>.</p>
        ${entries.length ? `<p style=\"margin:0 0 6px 0;\">Recent entries</p><ul style=\"margin:0 0 14px 18px;padding:0;\">${itemsEn}</ul>` : `<p style=\"margin:0 0 14px 0;\">No entries yet today.</p>`}
        <p style="margin:0 0 14px 0;">
          <a href="${link}" style="display:inline-block;background:#1a73e8;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Open Timesheet</a>
        </p>
        <p style="margin:0 0 6px 0;color:#374151;">If you have already updated, you can ignore this email.</p>

        <div style="margin-top:18px;padding:12px 14px;background:#f9fafb;border:1px solid #eef1f4;border-radius:8px;color:#4b5563;">
          <div style="font-weight:600;margin-bottom:6px;">Support / ติดต่อทีมสนับสนุน</div>
          <div style="font-size:13px;">${supportEmail}</div>
          <div style="font-size:12px;margin-top:6px;color:#6b7280;">Daily at 17:30 (Asia/Bangkok) / แจ้งเตือนทุกวัน 17:30 (เวลาไทย)</div>
        </div>
      </div>

      <div style="padding:12px 20px;border-top:1px solid #eef1f4;background:#ffffff;color:#6b7280;font:12px Segoe UI,Arial,Helvetica,sans-serif;">
        <div>© ${new Date().getFullYear()} OaOffice. This is an automated message; please do not reply.</div>
        <div style="margin-top:4px;">If you no longer wish to receive reminders, please contact your administrator.</div>
      </div>
    </div>
  </div>`;

  await transporter.sendMail({
    from: `"OaOffice Notifications" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
    text,
    replyTo: supportEmail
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
