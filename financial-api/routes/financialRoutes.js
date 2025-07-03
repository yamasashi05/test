const express = require('express');
const router = express.Router();
const db = require('../db');
const moment = require('moment-timezone');
const multer = require('multer');
const verifyToken = require('../verifyToken');
const morgan = require('morgan');

// Logging middleware
router.use(morgan('dev'));

// ✅ ฟังก์ชันเลือก table ตามปี (ปลอดภัยจาก SQL Injection)
function getTableNameByYear(year) {
  const yearStr = String(year);
  const allowedYears = ['2023', '2024'];
  if (!allowedYears.includes(yearStr)) throw new Error('Invalid year');
  return `financialsubmission${yearStr}`;
}


const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const sanitizedOriginalName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${timestamp}-${sanitizedOriginalName}`);
  }
});
const upload = multer({ storage });

const sectionLabels = {
  accountant: 'บันทึกบัญชี', reviewer: 'ผู้สอบทาน', drafter: 'ผู้ Draft',
  dbd_borjor5: 'นำส่งบอจ.5 (DBD)', dbd_submission: 'นำส่งงบการเงิน (D&B)',
  rd_pnd50: 'ภ.ง.ด.50 (RD)', aorn_submission: 'ส่งงบพี่อ้อน'
};

router.get('/', verifyToken, async (req, res) => {
  const year = req.query.year || '2024';
  try {
    const table = getTableNameByYear(year);
    const [rows] = await db.promise().query(`SELECT * FROM ${table}`);
    rows.forEach(row => {
      if (row.invoice_file?.startsWith('/uploads')) row.invoice_file = `http://192.168.0.158:3000${row.invoice_file}`;
      if (row.supporting_file?.startsWith('/uploads')) row.supporting_file = `http://192.168.0.158:3000${row.supporting_file}`;
    });
    res.json(rows);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/', verifyToken, async (req, res) => {
  console.log('🟢 เข้าฟังก์ชัน POST /api/financials แล้ว');

  const year = req.query.year || '2024';
  try {
    const table = getTableNameByYear(year);
    console.log('📥 ข้อมูลที่รับเข้า:', req.body); // ✅ เพิ่มตรงนี้
    const data = { ...req.body, note: req.body.note || '', updated_at: moment().tz('Asia/Bangkok').format('YYYY-MM-DD HH:mm:ss') };
    const [result] = await db.promise().query(`INSERT INTO ${table} SET ?`, data);
    const insertedId = result.insertId;

    const io = req.app.get('io');
    const progressFields = Object.keys(sectionLabels);
    for (const field of progressFields) {
      const after = data?.[`${field}_status`] || '-';
      if (after && after !== '-') {
        io.emit('dashboard:update', {
          username: req.user?.username || 'ไม่ระบุ',
          company: data.company_name || 'ไม่ระบุบริษัท',
          section: sectionLabels[field],
          statusBefore: '-',
          statusAfter: after,
          operator: data[field] || '-'
        });
      }
    }
    res.json({ id: insertedId, ...data });
  } catch (err) {
    console.error('❌ POST financials Error:', err); // ✅ เพิ่มตรงนี้
    res.status(400).json({ error: err.message });
  }
});

router.put('/:id', verifyToken, async (req, res) => {
  const year = req.query.year || '2024';
  const { id } = req.params;

  try {
    const table = getTableNameByYear(year);
    console.log('📦 PUT /api/financials/:id');
    console.log('🗓️ ปีที่ใช้งาน:', year);
    console.log('🆔 ID ที่ต้องการอัปเดต:', id);
    console.log('📥 ข้อมูลที่รับมาจาก frontend:', req.body);

    // ✅ whitelist เฉพาะฟิลด์ที่ตรงกับ schema MySQL
    const allowedFields = [
      'company_name', 'tax_id', 'accounting_period',
      'accountant', 'accountant_status', 'accountant_date',
      'reviewer', 'reviewer_status', 'reviewer_date',
      'drafter', 'drafter_status', 'drafter_date',
      'dbd_borjor5_status', 'dbd_borjor5_date',
      'dbd_submission_status', 'dbd_submission_date',
      'rd_pnd50_status', 'rd_pnd50_date',
      'aorn_submission_status', 'aorn_submission_date',
      'note', 'payment_status',// เพิ่มใน allowedFields
      'customer_code', 'lead_name', 'status',
      'AuditInvoice', 'AuditReceipt',
      'AccountingInvoice', 'AccountingReceipt',
      'invoice_file', 'supporting_file',
      'dbd_borjor5', 'dbd_submission', 'rd_pnd50', 'aorn_submission',
      'rd_pnd50_reference_no'

    ];

    const raw = req.body;
    const data = {};

    allowedFields.forEach(field => {
      if (raw.hasOwnProperty(field)) {
        const value = raw[field];
        data[field] = value === '' ? null : value;
      }
    });

    data.note = data.note || '';
    data.updated_at = moment().tz('Asia/Bangkok').format('YYYY-MM-DD HH:mm:ss');

    if (Object.keys(data).length <= 1) {
      console.warn('⚠️ ไม่มีข้อมูลให้แก้ไข');
      return res.status(400).json({ error: 'ไม่มีข้อมูลที่ต้องอัปเดต' });
    }

    console.log('🛠️ ข้อมูลที่เตรียมจะอัปเดตใน DB:', data);

    const [existingRows] = await db.promise().query(`SELECT * FROM ${table} WHERE id = ?`, [id]);
    if (!existingRows.length) {
      console.warn('❌ ไม่พบข้อมูลเดิมในฐานข้อมูล');
      return res.status(404).json({ error: 'ไม่พบข้อมูลเดิม' });
    }

    const existing = existingRows[0];
    const [result] = await db.promise().query(`UPDATE ${table} SET ? WHERE id = ?`, [data, id]);

    if (result.affectedRows === 0) {
      console.warn('❌ ไม่พบข้อมูลที่ถูกอัปเดต');
      return res.status(404).json({ error: 'ไม่พบข้อมูล' });
    }

    console.log('✅ อัปเดตข้อมูลสำเร็จใน DB');

    const io = req.app.get('io');
    const progressFields = Object.keys(sectionLabels);

    progressFields.forEach(field => {
      const statusBefore = existing[`${field}_status`] || '-';
      const statusAfter = data[`${field}_status`] || statusBefore;
      const operatorBefore = existing[field] || '-';
      const operatorAfter = data[field] || operatorBefore;
      const dateBefore = existing[`${field}_date`] || '-';
      const dateAfter = data[`${field}_date`] || dateBefore;

      if (statusBefore !== statusAfter || operatorBefore !== operatorAfter || dateBefore !== dateAfter) {
        console.log(`📡 ส่ง socket "dashboard:update" → ${field}`);
        io.emit('dashboard:update', {
          username: req.user?.username || 'ไม่ระบุ',
          company: data.company_name || existing.company_name || 'ไม่ระบุบริษัท',
          section: sectionLabels[field],
          statusBefore, statusAfter,
          operatorBefore, operatorAfter,
          dateBefore, dateAfter
        });
      }
    });

    res.json({ id, ...data });

  } catch (err) {
    console.error('❌ PUT error:', err);
    res.status(400).json({ error: err.message });
  }
});



router.post('/upload/:id', upload.fields([
  { name: 'invoice_file', maxCount: 1 },
  { name: 'supporting_file', maxCount: 1 }
]), async (req, res) => {
  const year = req.query.year || '2024';
  const { id } = req.params;
  try {
    const table = getTableNameByYear(year);
    const updates = {};
    if (req.files['invoice_file']) updates.invoice_file = '/uploads/' + req.files['invoice_file'][0].filename;
    if (req.files['supporting_file']) updates.supporting_file = '/uploads/' + req.files['supporting_file'][0].filename;

    await db.promise().query(`UPDATE ${table} SET ? WHERE id = ?`, [updates, id]);
    req.app.get('io').emit('dashboard:update');
    res.json({ success: true, updated: updates });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', verifyToken, async (req, res) => {
  const year = req.query.year || '2024';
  const { id } = req.params;
  try {
    const table = getTableNameByYear(year);
    const [existingRows] = await db.promise().query(`SELECT * FROM ${table} WHERE id = ?`, [id]);
    const companyName = existingRows.length > 0 ? existingRows[0].company_name : '-';

    const [result] = await db.promise().query(`DELETE FROM ${table} WHERE id = ?`, [id]);
    req.app.get('io').emit('dashboard:update', {
      username: req.user?.username || 'ไม่ระบุ',
      company: companyName,
      section: 'ลบข้อมูล',
      statusBefore: '-',
      statusAfter: '-',
      operatorBefore: '-',
      operatorAfter: '-',
      dateBefore: '-',
      dateAfter: '-'
    });
    res.json({ success: result.affectedRows > 0 });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/:id/payment-status', verifyToken, async (req, res) => {
  const year = req.query.year || '2024';
  const { id } = req.params;
  const { payment_status } = req.body;
  if (!['ชำระแล้ว', 'ยังไม่ชำระ'].includes(payment_status)) {
    return res.status(400).json({ error: 'Invalid payment status' });
  }

  try {
    const table = getTableNameByYear(year);
    await db.promise().query(`UPDATE ${table} SET payment_status = ?, updated_at = ? WHERE id = ?`, [
      payment_status,
      moment().tz('Asia/Bangkok').format('YYYY-MM-DD HH:mm:ss'),
      id
    ]);
    req.app.get('io').emit('dashboard:update', {
      username: req.user?.username || 'ไม่ระบุ',
      company: '-',
      section: 'สถานะการชำระเงิน',
      statusBefore: '-',
      statusAfter: payment_status
    });
    res.json({ success: true, payment_status });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;