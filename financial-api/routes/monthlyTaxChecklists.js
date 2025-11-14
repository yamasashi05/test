// routes/monthlyTaxChecklists.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

/**
 * NOTE (แนะนำให้มี unique key สำหรับ upsert):
 * ALTER TABLE monthly_tax_checklists ADD UNIQUE KEY uq_header_item (header_id, item_type);
 */
// หา header ล่าสุดก่อนหน้า (company_id เดิม, น้อยกว่า year-month เป้าหมาย)
async function findPrevHeader(db, companyId, year, month) {
  const [rows] = await db.promise().query(
    `
    SELECT id, sme_company_id, invoice_by, year, month
    FROM monthly_tax_headers
    WHERE company_id = ?
      AND (year < ? OR (year = ? AND month < ?))
    ORDER BY year DESC, month DESC
    LIMIT 1
    `,
    [companyId, year, year, month]
  );
  return rows?.[0] || null;
}

// 📌 GET: ดึงข้อมูล checklist แบบรวมตามเดือน (YYYY-MM)
// 📌 GET: ดึงข้อมูล checklist แบบรวมตามเดือน (YYYY-MM)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { month } = req.query;
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ error: 'Missing or invalid month (YYYY-MM)' });
    }

    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);

    // ✅ เพิ่มฟิลด์ invoice_ref / invoice_date / due_date / invoice_id จาก header
    // ✅ กันคอลัมน์ updated_at พัง: ถ้าไม่มีจริง ให้คืน NULL เป็น alias
    // ✅ ถ้าชื่อ item (G3) ไม่มี match ให้ fallback เป็นรหัส (ตัวอย่างด้วย COALESCE)
    const [rows] = await db.promise().query(
      `
     SELECT
  c.*,
  h.id               AS header_id,
  h.company_id,
  h.year,
  h.month,
  h.invoice_by,
  h.sme_company_id,
  h.invoice_id,
  h.invoice_ref,
  h.invoice_date,
  h.due_date,
  h.created_by,
  h.updated_by,

  /* username ผู้สร้าง/ผู้แก้ */
  u1.username AS created_by_name,
  u2.username AS updated_by_name,

  /* แสดง updated_by ก่อน ถ้าไม่มีค่อยเป็น created_by */
  COALESCE(u2.username, u1.username, '') AS header_by_name,

  cl.id             AS checklist_id,
  cl.item_type,
  COALESCE(s.product_name, cl.item_type) AS item_name,
  cl.amount,
  cl.prepared_by,
  cl.prepared_date,
  cl.reviewed_by,
  cl.reviewed_date,
  cl.payment_type,
  NULL AS updated_at
FROM monthly_tax_headers h
JOIN customers c
  ON c.id = h.company_id
LEFT JOIN monthly_tax_checklists cl
  ON cl.header_id = h.id
LEFT JOIN chart_of_accounts_sub s
  ON s.product_code = cl.item_type
 AND s.sub_account_id = 'G3'
LEFT JOIN users u1 ON u1.id = h.created_by
LEFT JOIN users u2 ON u2.id = h.updated_by
WHERE h.year = ? AND h.month = ?
ORDER BY c.name, cl.item_type;

      `,
      [year, monthNum]
    );

    res.json(rows);
  } catch (err) {
    console.error('DB error (GET /monthly-tax-checklists):', err);
    res.status(500).json({ error: 'Database error' });
  }
});


// 📌 POST: เพิ่มหรืออัปเดต header + checklist
router.post('/', authenticateToken, async (req, res) => {
  const userId = req.user?.id;
  const { company_id, month: monthString, item_type,
    amount, prepared_by, prepared_date,
    reviewed_by, reviewed_date, invoice_by,
    payment_type, sme_company_id } = req.body;

  try {
    const [yearStr, monthStr] = (monthString || '').split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);

    if (!company_id || !item_type || !year || !month) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // (ทางเลือก) ตรวจว่า item_type อยู่ใน COA: G3 หรือไม่
    // ปิดได้ถ้าไม่ต้องการ strict check
    const [[coa]] = await db.promise().query(
      `SELECT 1 FROM chart_of_accounts_sub WHERE sub_account_id='G3' AND product_code = ? LIMIT 1`,
      [item_type]
    );
    if (!coa) {
      return res.status(400).json({ error: 'Invalid item_type (not in chart_of_accounts_sub G3)' });
    }

    // 🔎 ตรวจสอบ/สร้าง header
    const [[header]] = await db.promise().query(
      `SELECT * FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ?`,
      [company_id, year, month]
    );
    let header_id;
    // 1) เตรียมค่า sme จาก payload (ถ้ามี)
    let smeToUse = sme_company_id ?? null;
    let invoiceByToUse = invoice_by || '';
    if (!header) {
      // 2) ถ้า payload ไม่ได้ส่ง sme มา → ลองคัดลอกจากเดือนก่อน
      if (smeToUse == null) {
        const prev = await findPrevHeader(db, company_id, year, month);
        if (prev?.sme_company_id != null) {
          smeToUse = prev.sme_company_id;
        }
        // (ไม่บังคับคัดลอก invoice_by แต่ถ้าอยากให้สอดคล้อง สามารถเติมได้แบบนี้)
        if (!invoiceByToUse && prev?.invoice_by) {
          invoiceByToUse = prev.invoice_by;
        }
      }

      const [result] = await db.promise().query(
        `INSERT INTO monthly_tax_headers
          (company_id, year, month, invoice_by, sme_company_id, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [company_id, year, month, invoiceByToUse, smeToUse, userId || null, userId || null]
      );
      header_id = result.insertId;
    } else {
      header_id = header.id;
      const patch = [];
      const vals = [];
      if (typeof invoice_by !== 'undefined' && invoice_by !== header.invoice_by) {
        patch.push('invoice_by = ?'); vals.push(invoice_by || '');
      }
      if (typeof sme_company_id !== 'undefined' && sme_company_id !== header.sme_company_id) {
        patch.push('sme_company_id = ?'); vals.push(sme_company_id || null);
      }
      if (patch.length) { patch.push('updated_by = ?'); vals.push(userId || null); }
      if (patch.length) {
        await db.promise().query(
          `UPDATE monthly_tax_headers SET ${patch.join(', ')} WHERE id = ?`,
          [...vals, header_id]
        );
      }
    }

    // 🔄 เพิ่มหรืออัปเดต checklist (REQUIRES UNIQUE(header_id,item_type))
    await db.promise().query(
      `
      INSERT INTO monthly_tax_checklists
        (header_id, item_type, amount, prepared_by, prepared_date, reviewed_by, reviewed_date, payment_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        amount = VALUES(amount),
        prepared_by = VALUES(prepared_by),
        prepared_date = VALUES(prepared_date),
        reviewed_by = VALUES(reviewed_by),
        reviewed_date = VALUES(reviewed_date),
        payment_type = VALUES(payment_type)
      `,
      [
        header_id,
        item_type,
        amount || 0,
        prepared_by || '',
        prepared_date || null,
        reviewed_by || '',
        reviewed_date || null,
        payment_type || null
      ]
    );

    const io = req.app.get('io');
    io?.emit('checklistUpdated', {
      company_id,
      item_type,
      action: 'add'
    });

    res.json({ success: true, header_id });
  } catch (err) {
    console.error('DB error (POST /monthly-tax-checklists):', err);
    res.status(500).json({ error: 'Database error', detail: err?.message });
  }
});

// PUT /api/monthly-tax-checklists/headers/:header_id/sme-link
router.put('/headers/:header_id/sme-link', authenticateToken, async (req, res) => {
  const { header_id } = req.params;
  const { sme_company_id } = req.body;
  const userId = req.user?.id;
  try {
    const [[hdr]] = await db.promise().query(
      `SELECT id FROM monthly_tax_headers WHERE id = ?`, [header_id]
    );
    if (!hdr) return res.status(404).json({ error: 'Header not found' });

    await db.promise().query(
      `UPDATE monthly_tax_headers SET sme_company_id = ?, updated_by = ? WHERE id = ?`,
      [sme_company_id || null, userId || null, header_id]
    );
    res.json({ success: true });
  } catch (e) {
    console.error('PUT header sme-link error:', e);
    res.status(500).json({ error: 'Database error' });
  }
});


// 📌 DELETE: ลบ checklist รายการเดียว
router.delete('/', authenticateToken, async (req, res) => {
  const { company_id, item_type, month: monthStr } = req.body;
  try {
    const [yearStr, monthNumStr] = (monthStr || '').split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthNumStr, 10);

    if (!company_id || !item_type || !year || !month) {
      return res.status(400).json({ error: 'Missing or invalid fields' });
    }

    const [[header]] = await db.promise().query(
      `SELECT id FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ?`,
      [company_id, year, month]
    );

    if (!header) {
      return res.status(404).json({ error: 'Header not found' });
    }

    await db.promise().query(
      `DELETE FROM monthly_tax_checklists WHERE header_id = ? AND item_type = ?`,
      [header.id, item_type]
    );

    const io = req.app.get('io');
    io?.emit('checklistUpdated', {
      company_id,
      item_type,
      action: 'remove'
    });

    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('DB error (DELETE /monthly-tax-checklists):', err);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// 📌 POST: ลบข้อมูล monthly tax (header + checklist) ตาม header_id หรือ company+month
router.post('/delete', authenticateToken, async (req, res) => {
  const { header_id, company_id, month } = req.body || {};
  let targetHeaderId = header_id || null;

  try {
    let year, monthNum;
    if (!targetHeaderId) {
      if (!company_id) {
        return res.status(400).json({ error: 'header_id or company_id is required' });
      }

      if (month && /^\d{4}-\d{2}$/.test(String(month))) {
        const [yStr, mStr] = month.split('-');
        year = parseInt(yStr, 10);
        monthNum = parseInt(mStr, 10);
      } else {
        year = parseInt(req.body?.year, 10);
        monthNum = parseInt(req.body?.month, 10);
      }

      if (!Number.isFinite(year) || !Number.isFinite(monthNum) || monthNum < 1 || monthNum > 12) {
        return res.status(400).json({ error: 'Missing or invalid month (use month=YYYY-MM or year & month)' });
      }

      const [[header]] = await db.promise().query(
        `SELECT id FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ? LIMIT 1`,
        [company_id, year, monthNum]
      );
      if (!header) {
        return res.status(404).json({ error: 'Monthly tax header not found' });
      }
      targetHeaderId = header.id;
    }

    let conn;
    try {
      conn = await db.promise().getConnection();
      await conn.beginTransaction();

      const [checklistResult] = await conn.query(
        `DELETE FROM monthly_tax_checklists WHERE header_id = ?`,
        [targetHeaderId]
      );
      const [headerResult] = await conn.query(
        `DELETE FROM monthly_tax_headers WHERE id = ?`,
        [targetHeaderId]
      );

      await conn.commit();
      res.json({
        success: true,
        deleted_checklists: checklistResult?.affectedRows ?? 0,
        deleted_headers: headerResult?.affectedRows ?? 0
      });
    } catch (err) {
      if (conn) {
        try { await conn.rollback(); } catch (_) { /* ignore rollback error */ }
      }
      throw err;
    } finally {
      conn?.release();
    }
  } catch (err) {
    console.error('DB error (POST /monthly-tax-checklists/delete):', err);
    res.status(500).json({ error: 'Failed to delete monthly tax data' });
  }
});

// 📌 GET: headers ของบริษัท (ประวัติเดือน/ปี)
router.get('/headers/:company_id', authenticateToken, async (req, res) => {
  const { company_id } = req.params;
  try {
    const [rows] = await db.promise().query(
      `
      SELECT id AS header_id, year, month, invoice_by
      FROM monthly_tax_headers
      WHERE company_id = ?
      ORDER BY year DESC, month DESC
      `,
      [company_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('DB error (GET /monthly-tax-checklists/headers/:company_id):', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// 📌 POST: ensure header (สร้างถ้ายังไม่มี / อัปเดตบางฟิลด์ถ้ามีแล้ว)
// body: { company_id, year, month, invoice_by?, sme_company_id? }
router.post('/headers/ensure', authenticateToken, async (req, res) => {
  try {
    const { company_id, year, month, invoice_by, sme_company_id } = req.body || {};
    const userId = req.user?.id;
    if (!company_id || !year || !month) {
      return res.status(400).json({ error: 'Missing company_id, year, or month' });
    }

    // หา header เดิม
    const [[found]] = await db.promise().query(
      `SELECT * FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ? LIMIT 1`,
      [company_id, year, month]
    );

    let header_id;

    if (!found) {
      // สร้างใหม่
      // 1) เตรียมค่าเริ่มต้น
      let smeToUse = sme_company_id ?? null;
      let invoiceByToUse = invoice_by || '';
      // 2) ถ้าไม่ระบุ sme มา → ลองคัดลอกจากเดือนก่อน
      if (smeToUse == null) {
        const prev = await findPrevHeader(db, company_id, year, month);
        if (prev?.sme_company_id != null) smeToUse = prev.sme_company_id;
        if (!invoiceByToUse && prev?.invoice_by) invoiceByToUse = prev.invoice_by;
      }
      const [ins] = await db.promise().query(
        `INSERT INTO monthly_tax_headers
         (company_id, year, month, invoice_by, sme_company_id, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [company_id, year, month, invoiceByToUse, smeToUse, userId || null, userId || null]
      );
      header_id = ins.insertId;
    } else {
      header_id = found.id;

      // อัปเดตค่าเลือกได้ (เฉพาะที่ส่งมา)
      const sets = [];
      const vals = [];
      if (typeof invoice_by !== 'undefined' && invoice_by !== found.invoice_by) {
        sets.push('invoice_by = ?'); vals.push(invoice_by || '');
      }
      if (typeof sme_company_id !== 'undefined' && sme_company_id !== found.sme_company_id) {
        sets.push('sme_company_id = ?'); vals.push(sme_company_id || null);
      }
      // ถ้า header เดิมยังไม่มี sme และ payload ก็ไม่ส่ง sme → เติมจากเดือนก่อน
      if (typeof sme_company_id === 'undefined' && found.sme_company_id == null) {
        const prev = await findPrevHeader(db, company_id, year, month);
        if (prev?.sme_company_id != null) {
          sets.push('sme_company_id = ?'); vals.push(prev.sme_company_id);
        }
        if (typeof invoice_by === 'undefined' && !found.invoice_by && prev?.invoice_by) {
          sets.push('invoice_by = ?'); vals.push(prev.invoice_by);
        }
      }
      if (sets.length) { sets.push('updated_by = ?'); vals.push(userId || null); }
      if (sets.length) {
        await db.promise().query(
          `UPDATE monthly_tax_headers SET ${sets.join(', ')} WHERE id = ?`,
          [...vals, header_id]
        );
      }
    }

    // ส่ง header กลับ (รวมฟิลด์ IV ไว้เผื่อ FE แสดง badge)
    const [[hdr]] = await db.promise().query(
      `SELECT id AS header_id, company_id, year, month, invoice_by, sme_company_id, invoice_id, invoice_ref, invoice_date, due_date
       FROM monthly_tax_headers WHERE id = ?`,
      [header_id]
    );

    if (hdr?.invoice_ref) {
      const [[existing]] = await db.promise().query(
        `SELECT id FROM quotations WHERE invoice_ref = ? LIMIT 1`,
        [hdr.invoice_ref]
      );

      if (!existing) {
        await db.promise().query(
          `UPDATE monthly_tax_headers
             SET invoice_id = NULL, invoice_ref = NULL, invoice_date = NULL, due_date = NULL
           WHERE id = ?`,
          [hdr.header_id]
        );
        hdr.invoice_id = null;
        hdr.invoice_ref = null;
        hdr.invoice_date = null;
        hdr.due_date = null;
      }
    }

    res.json({ success: true, header: hdr });
  } catch (err) {
    // กัน race: ถ้า insert ชน unique ให้ select ใหม่
    if (err?.code === 'ER_DUP_ENTRY') {
      const { company_id, year, month } = req.body || {};
      const [[hdr]] = await db.promise().query(
        `SELECT id AS header_id, company_id, year, month, invoice_by, sme_company_id, invoice_id, invoice_ref, invoice_date, due_date
         FROM monthly_tax_headers
         WHERE company_id = ? AND year = ? AND month = ?`,
        [company_id, year, month]
      );

      if (hdr?.invoice_ref) {
        const [[existing]] = await db.promise().query(
          `SELECT id FROM quotations WHERE invoice_ref = ? LIMIT 1`,
          [hdr.invoice_ref]
        );

        if (!existing) {
          await db.promise().query(
            `UPDATE monthly_tax_headers
               SET invoice_id = NULL, invoice_ref = NULL, invoice_date = NULL, due_date = NULL
             WHERE id = ?`,
            [hdr.header_id]
          );
          hdr.invoice_id = null;
          hdr.invoice_ref = null;
          hdr.invoice_date = null;
          hdr.due_date = null;
        }
      }

      return res.json({ success: true, header: hdr, dedup: true });
    }
    console.error('POST /monthly-tax-checklists/headers/ensure error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});


// 📌 GET: ensure header (สร้างถ้ายังไม่มี / อัปเดตบางฟิลด์ถ้ามีแล้ว) — idempotent
// query: company_id, month=YYYY-MM  OR  (year, month)
// optional: invoice_by, sme_company_id
router.get('/headers/ensure', authenticateToken, async (req, res) => {
  try {
    res.set({
      'Cache-Control': 'no-store, max-age=0',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Surrogate-Control': 'no-store'
    });

    const userId = req.user?.id || null;
    const { company_id, invoice_by, sme_company_id } = req.query || {};

    if (!company_id) {
      return res.status(400).json({ error: 'Missing company_id' });
    }

    // Accept month=YYYY-MM or year+month
    let year, month;
    if (req.query.month && /^\d{4}-\d{2}$/.test(String(req.query.month))) {
      const [yStr, mStr] = String(req.query.month).split('-');
      year = parseInt(yStr, 10);
      month = parseInt(mStr, 10);
    } else {
      year = parseInt(req.query.year, 10);
      month = parseInt(req.query.month, 10);
    }

    if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
      return res.status(400).json({ error: 'Missing or invalid year/month (use month=YYYY-MM or year & month)' });
    }

    // หา header เดิม
    const [[found]] = await db.promise().query(
      `SELECT * FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ? LIMIT 1`,
      [company_id, year, month]
    );

    let header_id;

    if (!found) {
      // เตรียมค่าเริ่มต้น
      let smeToUse = (typeof sme_company_id !== 'undefined') ? (sme_company_id || null) : null;
      let invoiceByToUse = (typeof invoice_by !== 'undefined') ? (invoice_by || '') : '';

      // ถ้าไม่ส่ง sme/invoice_by มา ให้ลองคัดลอกจากเดือนก่อน
      if (smeToUse == null || !invoiceByToUse) {
        const prev = await findPrevHeader(db, company_id, year, month);
        if (smeToUse == null && prev?.sme_company_id != null) smeToUse = prev.sme_company_id;
        if (!invoiceByToUse && prev?.invoice_by) invoiceByToUse = prev.invoice_by;
      }

      const [ins] = await db.promise().query(
        `INSERT INTO monthly_tax_headers
          (company_id, year, month, invoice_by, sme_company_id, created_by, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [company_id, year, month, invoiceByToUse, smeToUse, userId, userId]
      );
      header_id = ins.insertId;
    } else {
      header_id = found.id;

      // อัปเดตเฉพาะฟิลด์ที่ส่งมา และแตกต่างจากค่าเดิม
      const sets = [];
      const vals = [];
      if (typeof invoice_by !== 'undefined' && invoice_by !== found.invoice_by) {
        sets.push('invoice_by = ?'); vals.push(invoice_by || '');
      }
      if (typeof sme_company_id !== 'undefined' && sme_company_id !== found.sme_company_id) {
        sets.push('sme_company_id = ?'); vals.push(sme_company_id || null);
      }

      // ถ้า header เดิมยังไม่มี sme และไม่ได้ส่ง sme มา → เติมจากเดือนก่อน
      if (typeof sme_company_id === 'undefined' && found.sme_company_id == null) {
        const prev = await findPrevHeader(db, company_id, year, month);
        if (prev?.sme_company_id != null) {
          sets.push('sme_company_id = ?'); vals.push(prev.sme_company_id);
        }
        if (typeof invoice_by === 'undefined' && !found.invoice_by && prev?.invoice_by) {
          sets.push('invoice_by = ?'); vals.push(prev.invoice_by);
        }
      }

      if (sets.length) { sets.push('updated_by = ?'); vals.push(userId); }
      if (sets.length) {
        await db.promise().query(
          `UPDATE monthly_tax_headers SET ${sets.join(', ')} WHERE id = ?`,
          [...vals, header_id]
        );
      }
    }

    // ส่ง header กลับ (รวมฟิลด์ IV สำหรับ FE)
    const [[hdr]] = await db.promise().query(
      `SELECT id AS header_id, company_id, year, month, invoice_by, sme_company_id, invoice_id, invoice_ref, invoice_date, due_date
       FROM monthly_tax_headers WHERE id = ?`,
      [header_id]
    );

    if (hdr?.invoice_ref) {
      const [[existing]] = await db.promise().query(
        `SELECT id FROM quotations WHERE invoice_ref = ? LIMIT 1`,
        [hdr.invoice_ref]
      );

      if (!existing) {
        await db.promise().query(
          `UPDATE monthly_tax_headers
             SET invoice_id = NULL, invoice_ref = NULL, invoice_date = NULL, due_date = NULL
           WHERE id = ?`,
          [hdr.header_id]
        );
        hdr.invoice_id = null;
        hdr.invoice_ref = null;
        hdr.invoice_date = null;
        hdr.due_date = null;
      }
    }

    return res.json({ success: true, header: hdr, method: 'GET' });
  } catch (err) {
    // กัน race (กรณียิงพร้อมกันหลายครั้ง)
    if (err?.code === 'ER_DUP_ENTRY') {
      const { company_id } = req.query || {};
      let year, month;
      if (req.query.month && /^\d{4}-\d{2}$/.test(String(req.query.month))) {
        const [yStr, mStr] = String(req.query.month).split('-');
        year = parseInt(yStr, 10);
        month = parseInt(mStr, 10);
      } else {
        year = parseInt(req.query.year, 10);
        month = parseInt(req.query.month, 10);
      }
      const [[hdr]] = await db.promise().query(
        `SELECT id AS header_id, company_id, year, month, invoice_by, sme_company_id, invoice_id, invoice_ref, invoice_date, due_date
         FROM monthly_tax_headers
         WHERE company_id = ? AND year = ? AND month = ?`,
        [company_id, year, month]
      );
      return res.json({ success: true, header: hdr, dedup: true, method: 'GET' });
    }

    console.error('GET /monthly-tax-checklists/headers/ensure error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Alias: /header/ensure → reuse same handler
router.get('/header/ensure', authenticateToken, async (req, res, next) => {
  // Delegate to the canonical handler by rewriting the path internally
  req.url = '/headers/ensure?' + new URLSearchParams(req.query).toString();
  next();
});


module.exports = router;
