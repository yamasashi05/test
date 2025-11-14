// routes/companyContracts.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

/* ===============================================
 * GET: Summary of companies having contracts
 * Returns: [{ customer_id, count }]
 * Accepts optional year/month but currently not filtering by period
 * Place these BEFORE :companyId routes to avoid any collision.
 * =============================================== */
router.get('/company-contracts/summary', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `
      SELECT c.company_id AS customer_id, COUNT(*) AS count
      FROM company_contracts c
      JOIN company_contract_items cci
        ON cci.contract_id = c.id
       AND cci.is_active = 1
      GROUP BY c.company_id
      `
    );
    const out = (Array.isArray(rows) ? rows : []).map(r => ({
      company_id: r.customer_id,
      customer_id: r.customer_id,
      count: Number(r.count || 0),
      has_contract: Number(r.count || 0) > 0
    }));
    return res.json(out);
  } catch (err) {
    console.error('GET company-contracts/summary error:', err);
    return res.status(500).json({ error: 'Database error' });
  }
});

// Backward-compatible alias for summary
router.get('/customer-contracts/summary', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `
      SELECT c.company_id AS customer_id, COUNT(*) AS count
      FROM company_contracts c
      JOIN company_contract_items cci
        ON cci.contract_id = c.id
       AND cci.is_active = 1
      GROUP BY c.company_id
      `
    );
    const out = (Array.isArray(rows) ? rows : []).map(r => ({
      company_id: r.customer_id,
      customer_id: r.customer_id,
      count: Number(r.count || 0),
      has_contract: Number(r.count || 0) > 0
    }));
    return res.json(out);
  } catch (err) {
    console.error('GET customer-contracts/summary error:', err);
    return res.status(500).json({ error: 'Database error' });
  }
});

/* ------------ Helper: sanitize + normalize URL (optional server-side) ------------ */
function normalizeUrl(s) {
  if (!s) return null;
  const str = String(s).trim();
  if (!str) return null;
  // ถ้าเริ่มด้วย www. ให้เติมโปรโตคอล
  if (/^www\./i.test(str)) return `https://${str}`;
  // ถ้าเป็น http/https อยู่แล้ว ปล่อยผ่าน
  if (/^https?:\/\//i.test(str)) return str;
  // พยายาม parse ถ้าไม่ใช่รูปแบบที่ปลอดภัย ให้ null
  try {
    const u = new URL(str);
    return u.href;
  } catch {
    return null;
  }
}

function toIsoDate(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  const str = String(value).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toIntOrNull(value) {
  if (value == null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function deriveYearMonth(isoDate) {
  if (typeof isoDate !== 'string' || !isoDate) return { year: null, month: null };
  const match = /^(\d{4})-(\d{2})/.exec(isoDate);
  if (!match) return { year: null, month: null };
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return { year: null, month: null };
  }
  return { year, month };
}

function buildIsoDateFromYearMonth(year, month) {
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

function normalizeInvoiceRef(value) {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 100);
}

function extractPeriodFromPayload(body) {
  let year = null;
  let month = null;
  if (body && typeof body.month === 'string' && /^\d{4}-\d{2}$/.test(body.month)) {
    const [yStr, mStr] = String(body.month).split('-');
    year = parseInt(yStr, 10);
    month = parseInt(mStr, 10);
  } else if (body) {
    const yearCandidate = parseInt(body.year, 10);
    const monthCandidate = parseInt(body.month, 10);
    if (Number.isFinite(yearCandidate) && Number.isFinite(monthCandidate)) {
      year = yearCandidate;
      month = monthCandidate;
    }
  }
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return { year: null, month: null };
  }
  return { year, month };
}

function mapContractHeadRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    company_id: row.company_id,
    contract_ref: row.contract_ref,
    source_url: row.source_url,
    contract_date: toIsoDate(row.contract_date),
    expire_date: toIsoDate(row.expire_date),
    invoice_ref: row.invoice_ref || null,
    year: toIntOrNull(row.year),
    month: toIntOrNull(row.month)
  };
}

/* ===========================
 * GET: รายการที่ผูกไว้ (รวม source_url)
 * =========================== */
async function handleGetCompanyContracts(req, res) {
  const companyId = Number(req.params.companyId || 0);
  if (!companyId) return res.status(400).json({ error: 'invalid companyId' });

  try {
    const [[headRow]] = await db.promise().query(
      `
      SELECT id, company_id, contract_ref, source_url, contract_date, expire_date, invoice_ref, \`year\`, \`month\`
      FROM company_contracts
      WHERE company_id = ?
      ORDER BY updated_at DESC, id DESC
      LIMIT 1
      `,
      [companyId]
    );
    const head = mapContractHeadRow(headRow);

    let items = [];
    if (head?.id) {
      const [rows] = await db.promise().query(
        `
        SELECT cci.product_code,
               cci.amount,
               cci.sub_account_id,
               cci.contract_date,
               cci.expire_date,
               s.product_name
        FROM company_contract_items cci
        LEFT JOIN chart_of_accounts_sub s
               ON s.product_code = cci.product_code
        WHERE cci.contract_id = ? AND cci.is_active = 1
        ORDER BY s.product_name, cci.product_code
        `,
        [head.id]
      );
      items = rows.map(r => ({
        product_code: r.product_code,
        amount: Number(r.amount || 0),
        sub_account_id: r.sub_account_id,
        contract_date: toIsoDate(r.contract_date),
        expire_date: toIsoDate(r.expire_date),
        product_name: r.product_name || r.product_code,
        contract_id: head.id,
        contract_ref: head.contract_ref || null
      }));
    }

    return res.json({
      company_id: companyId,
      contract_id: head?.id || null,
      contract_ref: head?.contract_ref || null,
      contract_date: toIsoDate(head?.contract_date),
      expire_date: toIsoDate(head?.expire_date),
      source_url: head?.source_url || null,
      invoice_ref: head?.invoice_ref || null,
      year: head?.year ?? null,
      month: head?.month ?? null,
      items
    });
  } catch (err) {
    console.error('GET company-contracts error:', err);
    return res.status(500).json({ error: 'Database error' });
  }
}

// Primary path
router.get('/company-contracts/:companyId', authenticateToken, handleGetCompanyContracts);
// Backward-compatible alias
router.get('/customer-contracts/:companyId', authenticateToken, handleGetCompanyContracts);

/* ===============================================
 * PUT: แทนที่ทั้งชุด + อัปเดต source_url ระดับหัว
 * Validate: รับเฉพาะ G1/G2
 * =============================================== */
async function handlePutCompanyContracts(req, res) {
  const companyId = Number(req.params.companyId || 0);
  const userId = Number(req.user?.id || req.user?.user_id || 0);

  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const body = req.body || {};

  const getField = (...keys) => {
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(body, key)) {
        return { present: true, value: body[key] };
      }
    }
    return { present: false, value: undefined };
  };

  const sourceField = getField('source_url', 'sourceUrl');
  const contractRefField = getField('contract_ref', 'contractRef', 'contract_no', 'contractNo');
  const contractIdField = getField('contract_id', 'contractId');
  const contractDateField = getField('contract_date', 'contractDate', 'start_date', 'startDate');
  const expireDateField = getField('expire_date', 'expireDate', 'end_date', 'endDate');

  let contractId = Number(contractIdField.value);
  if (!Number.isFinite(contractId)) {
    contractId = null;
  }

  const normalizeContractRef = (value) => {
    if (value == null) return null;
    const trimmed = String(value).trim();
    if (!trimmed) return null;
    return trimmed.slice(0, 100);
  };

  // Optional: allow callers to target a specific contract period (year+month OR month=YYYY-MM)
  let { year: ensureYear, month: ensureMonth } = extractPeriodFromPayload(req.body);
  const hasEnsurePeriod =
    Number.isFinite(ensureYear) &&
    Number.isFinite(ensureMonth) &&
    ensureMonth >= 1 &&
    ensureMonth <= 12;
  if (!hasEnsurePeriod) {
    ensureYear = null;
    ensureMonth = null;
  }
  const ensurePeriodIsoDate = hasEnsurePeriod ? buildIsoDateFromYearMonth(ensureYear, ensureMonth) : null;

  if (!companyId) return res.status(400).json({ error: 'invalid companyId' });

  // เตรียม list code
  const codes = [...new Set(items.map(it => String(it.product_code || '').trim()).filter(Boolean))];

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    let currentHead = null;
    if (contractId) {
      const [[row]] = await conn.query(
        `
        SELECT id, company_id, contract_ref, source_url, contract_date, expire_date, invoice_ref, \`year\`, \`month\`
        FROM company_contracts
        WHERE id = ? AND company_id = ?
        LIMIT 1
        `,
        [contractId, companyId]
      );
      if (!row) {
        await conn.rollback();
        return res.status(404).json({ error: 'ไม่พบสัญญาสำหรับบริษัทนี้' });
      }
      currentHead = mapContractHeadRow(row);
    } else {
      if (hasEnsurePeriod) {
        const [[row]] = await conn.query(
          `
          SELECT id, company_id, contract_ref, source_url, contract_date, expire_date, invoice_ref, \`year\`, \`month\`
          FROM company_contracts
          WHERE company_id = ? AND \`year\` = ? AND \`month\` = ?
          ORDER BY updated_at DESC, id DESC
          LIMIT 1
          `,
          [companyId, ensureYear, ensureMonth]
        );
        if (row) {
          contractId = row.id;
          currentHead = mapContractHeadRow(row);
        }
      }
      if (!currentHead) {
        const [[row]] = await conn.query(
          `
          SELECT id, company_id, contract_ref, source_url, contract_date, expire_date, invoice_ref, \`year\`, \`month\`
          FROM company_contracts
          WHERE company_id = ?
          ORDER BY updated_at DESC, id DESC
          LIMIT 1
          `,
          [companyId]
        );
        if (row) {
          contractId = row.id;
          currentHead = mapContractHeadRow(row);
        }
      }
    }

    const nextSourceUrl = sourceField.present
      ? normalizeUrl(sourceField.value)
      : (currentHead ? currentHead.source_url : null);

    const nextContractRef = contractRefField.present
      ? normalizeContractRef(contractRefField.value)
      : (currentHead ? currentHead.contract_ref : null);

    const fallbackContractDate = currentHead?.contract_date
      || (Number.isFinite(currentHead?.year) && Number.isFinite(currentHead?.month)
        ? buildIsoDateFromYearMonth(currentHead.year, currentHead.month)
        : null);
    let nextContractDate = contractDateField.present
      ? toIsoDate(contractDateField.value)
      : fallbackContractDate;
    if (!nextContractDate && ensurePeriodIsoDate) {
      nextContractDate = ensurePeriodIsoDate;
    }

    const nextExpireDate = expireDateField.present
      ? toIsoDate(expireDateField.value)
      : (currentHead ? currentHead.expire_date : null);
    const { year: nextYear, month: nextMonth } = deriveYearMonth(nextContractDate);

    const existingInvoiceRef = currentHead?.invoice_ref || null;

    if (contractId) {
      await conn.query(
        `
        UPDATE company_contracts
           SET source_url = ?,
               contract_ref = ?,
               contract_date = ?,
               expire_date = ?,
               \`year\` = ?,
               \`month\` = ?,
               updated_by = ?
         WHERE id = ?
        `,
        [nextSourceUrl, nextContractRef, nextContractDate, nextExpireDate, nextYear, nextMonth, userId, contractId]
      );
    } else {
      const [ins] = await conn.query(
        `
        INSERT INTO company_contracts (company_id, contract_ref, source_url, contract_date, expire_date, \`year\`, \`month\`, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [companyId, nextContractRef, nextSourceUrl, nextContractDate, nextExpireDate, nextYear, nextMonth, userId, userId]
      );
      contractId = ins.insertId;
    }

    currentHead = {
      id: contractId,
      company_id: companyId,
      contract_ref: nextContractRef,
      source_url: nextSourceUrl,
      contract_date: nextContractDate,
      expire_date: nextExpireDate,
      invoice_ref: existingInvoiceRef,
      year: nextYear,
      month: nextMonth
    };

    /* 2) กรณีไม่มี items (ผู้ใช้ล้างรายการทั้งหมด) */
    if (codes.length === 0) {
      await conn.query(
        `UPDATE company_contract_items SET is_active = 0, updated_by = ? WHERE contract_id = ?`,
        [userId, contractId]
      );
      await conn.commit();
      return res.json({
        success: true,
        contract_id: contractId,
        contract_ref: currentHead.contract_ref,
        contract_date: currentHead.contract_date,
        expire_date: currentHead.expire_date,
        source_url: currentHead.source_url,
        invoice_ref: currentHead.invoice_ref ?? null,
        year: currentHead.year ?? null,
        month: currentHead.month ?? null,
        items: []
      });
    }

    /* 3) ตรวจสิทธิ์ code ต้องอยู่ใน G1/G2 เท่านั้น */
    const [valid] = await conn.query(
      `
      SELECT product_code, sub_account_id
      FROM chart_of_accounts_sub
      WHERE product_code IN (?) AND sub_account_id IN ('G1','G2')
      `,
      [codes]
    );
    const allow = new Map(valid.map(v => [v.product_code, v.sub_account_id]));
    const filtered = items
      .map(it => {
        const code = String(it?.product_code || '').trim();
        const amount = Number(it?.amount || 0);
        const contractDateInput = it?.contract_date ?? it?.contractDate ?? it?.start_date ?? it?.startDate ?? null;
        const expireDateInput = it?.expire_date ?? it?.expireDate ?? it?.end_date ?? it?.endDate ?? null;
        return {
          code,
          amount,
          contract_date: toIsoDate(contractDateInput),
          expire_date: toIsoDate(expireDateInput)
        };
      })
      .filter(it => allow.has(it.code) && it.amount >= 0);

    /* 4) disable ทั้งหมดก่อน แล้ว upsert เฉพาะที่ส่งมา */
    await conn.query(
      `UPDATE company_contract_items SET is_active = 0, updated_by = ? WHERE contract_id = ?`,
      [userId, contractId]
    );

    for (const it of filtered) {
      const sub = allow.get(it.code);
      await conn.query(
        `
        INSERT INTO company_contract_items
          (contract_id, company_id, sub_account_id, product_code, amount, contract_date, expire_date, is_active, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        ON DUPLICATE KEY UPDATE
          amount        = VALUES(amount),
          contract_date = VALUES(contract_date),
          expire_date   = VALUES(expire_date),
          is_active     = 1,
          updated_by    = VALUES(updated_by)
        `,
        [contractId, companyId, sub, it.code, it.amount, it.contract_date, it.expire_date, userId, userId]
      );
    }

    await conn.commit();

    const responseItems = filtered.map(it => ({
      product_code: it.code,
      amount: it.amount,
      sub_account_id: allow.get(it.code) || null,
      contract_date: it.contract_date,
      expire_date: it.expire_date
    }));

    return res.json({
      success: true,
      contract_id: contractId,
      contract_ref: currentHead.contract_ref,
      contract_date: currentHead.contract_date,
      expire_date: currentHead.expire_date,
      source_url: currentHead.source_url,
      invoice_ref: currentHead.invoice_ref ?? null,
      year: currentHead.year ?? null,
      month: currentHead.month ?? null,
      items: responseItems
    });
  } catch (err) {
    await conn.rollback();
    console.error('PUT company-contracts error:', err);
    return res.status(500).json({ error: 'Database error' });
  } finally {
    conn.release();
  }
}

async function handlePatchContractInvoiceRef(req, res) {
  const companyId = Number(req.params.companyId || 0);
  const userId = Number(req.user?.id || req.user?.user_id || 0);
  if (!companyId) return res.status(400).json({ error: 'invalid companyId' });

  const body = req.body || {};
  const invoiceRefValue =
    Object.prototype.hasOwnProperty.call(body, 'invoice_ref')
      ? body.invoice_ref
      : (Object.prototype.hasOwnProperty.call(body, 'invoiceRef') ? body.invoiceRef : null);
  const invoiceRef = normalizeInvoiceRef(invoiceRefValue);
  const { year, month } = extractPeriodFromPayload(body);

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    let targetRow = null;
    if (Number.isFinite(year) && Number.isFinite(month)) {
      const [[row]] = await conn.query(
        `
        SELECT id, company_id, contract_ref, source_url, contract_date, expire_date, invoice_ref, \`year\`, \`month\`
        FROM company_contracts
        WHERE company_id = ? AND \`year\` = ? AND \`month\` = ?
        ORDER BY updated_at DESC, id DESC
        LIMIT 1
        `,
        [companyId, year, month]
      );
      if (row) {
        targetRow = row;
      }
    }

    if (!targetRow) {
      const [[row]] = await conn.query(
        `
        SELECT id, company_id, contract_ref, source_url, contract_date, expire_date, invoice_ref, \`year\`, \`month\`
        FROM company_contracts
        WHERE company_id = ?
        ORDER BY updated_at DESC, id DESC
        LIMIT 1
        `,
        [companyId]
      );
      if (row) {
        targetRow = row;
      }
    }

    if (!targetRow) {
      await conn.rollback();
      return res.status(404).json({ error: 'ไม่พบสัญญาสำหรับบริษัทนี้' });
    }

    await conn.query(
      `UPDATE company_contracts SET invoice_ref = ?, updated_by = ? WHERE id = ?`,
      [invoiceRef, userId || null, targetRow.id]
    );

    await conn.commit();

    return res.json({
      success: true,
      contract_id: targetRow.id,
      invoice_ref: invoiceRef,
      year: targetRow.year ?? null,
      month: targetRow.month ?? null
    });
  } catch (err) {
    await conn.rollback();
    console.error('PATCH company-contracts invoice-ref error:', err);
    return res.status(500).json({ error: 'Database error' });
  } finally {
    conn.release();
  }
}

// Primary path
router.put('/company-contracts/:companyId', authenticateToken, handlePutCompanyContracts);
// Backward-compatible alias
router.put('/customer-contracts/:companyId', authenticateToken, handlePutCompanyContracts);

router.patch('/company-contracts/:companyId/invoice-ref', authenticateToken, handlePatchContractInvoiceRef);
router.patch('/customer-contracts/:companyId/invoice-ref', authenticateToken, handlePatchContractInvoiceRef);

 

module.exports = router;
