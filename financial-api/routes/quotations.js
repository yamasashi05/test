const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// ✅ สร้างเลขใบเสนอราคาแบบ YYMMxxx
async function generateQuotationNo(connection) {
  const today = new Date();
  const yy = String(today.getFullYear()).slice(-2);
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const prefix = `QT${yy}${mm}`;

  const [rows] = await connection.query(
    `SELECT quotation_no FROM quotations WHERE quotation_no LIKE ? ORDER BY quotation_no DESC LIMIT 1`,
    [`${prefix}%`]
  );

  if (rows.length > 0) {
    const last = rows[0].quotation_no;
    const num = parseInt(last.slice(prefix.length)) + 1;
    return `${prefix}${String(num).padStart(3, '0')}`;
  } else {
    return `${prefix}001`;
  }
}

// ✅ เพิ่มใบเสนอราคาพร้อม Retry หากเลขซ้ำ
async function insertQuotationWithRetry(connection, data, maxRetries = 5) {
  let attempt = 0;
  while (attempt < maxRetries) {
    const quotation_no = await generateQuotationNo(connection);
    try {
      const [result] = await connection.query(
        `INSERT INTO quotations (
          company_id, team_id, quotation_no, quotation_date, status,
          invoice_ref, customer_name, customer_tax_id,
          contact_name, contact_phone, project_name, sales_channel,
          sales_person, subtotal, discount, vat, total,
          withholding_percent, withholding_amount, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.company_id, data.team_id, quotation_no, data.quotation_date, 'draft',
          data.invoice_ref || '', data.customer_name, data.customer_tax_id || '',
          data.contact_name || '', data.contact_phone || '', data.project_name || '', data.sales_channel || '',
          data.sales_person || '', data.subtotal || 0, data.discount || 0, data.vat || 0, data.total || 0,
          data.withholding_percent || 0, data.withholding_amount || 0, data.notes || '',
          data.created_by
        ]
      );
      return { quotation_id: result.insertId, quotation_no };
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        console.warn(`🔁 Duplicate quotation_no ${quotation_no}, retrying...`);
        attempt++;
      } else {
        throw err;
      }
    }
  }
  throw new Error('Exceeded retry limit for generating unique quotation_no');
}

// 📄 GET: ใบเสนอราคาทั้งหมดของทีม
router.get('/', authenticateToken, async (req, res) => {
  const { team_id, company_id, page = 1, limit = 25 } = req.query;
  if (!team_id || !company_id) {
    return res.status(400).json({ error: 'team_id and company_id are required' });
  }
  const offset = (parseInt(page) - 1) * parseInt(limit);
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM quotations WHERE team_id = ? AND company_id = ?
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [team_id, company_id, parseInt(limit), offset]
    );
    const [countRes] = await db.promise().query(
      `SELECT COUNT(*) as total FROM quotations WHERE team_id = ? AND company_id = ?`,
      [team_id, company_id]
    );
    res.json({ data: rows, total: countRes[0].total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('❌ GET quotations error:', err);
    res.status(500).json({ error: 'Failed to fetch quotations' });
  }
});

// ➕ POST: เพิ่มใบเสนอราคา
router.post('/', authenticateToken, async (req, res) => {
  const {
    company_id, team_id, quotation_date,
    invoice_ref, customer_name, customer_tax_id,
    contact_name, contact_phone, project_name, sales_channel,
    sales_person, subtotal, discount, vat, total,
    withholding_percent, withholding_amount, notes,
    items = []
  } = req.body;

  console.log('📦 POST body:', req.body);

  if (!company_id || !team_id || !quotation_date || !customer_name) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const connection = await db.promise().getConnection();
  const created_by = req.user.id;

  try {
    await connection.beginTransaction();

    // ✅ ใช้ฟังก์ชัน retry-safe
    const { quotation_id, quotation_no } = await insertQuotationWithRetry(connection, {
      company_id, team_id, quotation_date,
      invoice_ref, customer_name, customer_tax_id,
      contact_name, contact_phone, project_name, sales_channel,
      sales_person, subtotal, discount, vat, total,
      withholding_percent, withholding_amount, notes,
      created_by
    });

    console.log('🧾 Created Quotation:', quotation_no, 'ID:', quotation_id);

    for (const item of items) {
      const { product_code, description, quantity, unit_price } = item;
      await connection.query(
        `INSERT INTO quotation_items (quotation_id, product_code, description, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?)`,
        [quotation_id, product_code || '', description || '', quantity || 0, unit_price || 0]
      );
    }

    await connection.commit();
    res.json({ success: true, id: quotation_id, quotation_no });

  } catch (err) {
    await connection.rollback();
    console.error('❌ POST quotation error:', err);
    res.status(500).json({ error: 'Failed to create quotation' });
  } finally {
    if (connection) connection.release();
  }
});

// ❌ DELETE: ลบใบเสนอราคา
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await db.promise().query('DELETE FROM quotations WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ DELETE quotation error:', err);
    res.status(500).json({ error: 'Failed to delete quotation' });
  }
});


router.post('/export-details', authenticateToken, async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Missing IDs' });
  }

  try {
    const [rows] = await db.promise().query(`
      SELECT q.id, q.quotation_no, q.status, q.quotation_date, q.invoice_ref, 
             q.customer_name, q.subtotal, q.total, 
             qi.description, qi.product_code
      FROM quotations q
      LEFT JOIN quotation_items qi ON q.id = qi.quotation_id
      WHERE q.id IN (?)
    `, [ids]);

    res.json(rows);
  } catch (err) {
    console.error('❌ Export fetch error:', err);
    res.status(500).json({ error: 'Failed to export quotation details' });
  }
});
router.put('/:id/status', authenticateToken, async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['draft', 'approved'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  try {
    await db.promise().query(
      `UPDATE quotations SET status = ?, updated_at = NOW() WHERE id = ?`,
      [status, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('❌ UPDATE status error:', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

module.exports = router;
