// routes/companyContracts.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const { generateInvoiceNoPerCompanyTeam } = require('../utils/sequenceGenerator');
const { formatCustomerName } = require('../utils/customerName');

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

function toDateOnly(value) {
  if (!value) return null;
  try {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  } catch {
    return null;
  }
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

function formatThaiAddress({ address, subdistrict, district, province, country, zipcode } = {}) {
  const isBkk = String(province || '')
    .trim()
    .match(/^(กรุงเทพมหานคร|Bangkok|กทม\.?)$/i);
  const parts = [];
  if (address) parts.push(String(address).trim());
  if (subdistrict) parts.push(`${isBkk ? 'แขวง' : 'ตำบล'} ${String(subdistrict).trim()}`);
  if (district) parts.push(`${isBkk ? 'เขต' : 'อำเภอ'} ${String(district).trim()}`);
  if (province) parts.push(`จังหวัด ${String(province).trim()}`);
  if (zipcode) parts.push(String(zipcode).trim());
  if (country && !/ไทย|Thailand/i.test(String(country))) {
    parts.push(String(country).trim());
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function summarizeItems(items = []) {
  let subtotal = 0;
  let vat = 0;
  let totalDiscount = 0;
  let withholding_amount = 0;
  let withholding_percent = 0;
  let vat_percent = null;
  const vatRates = new Set();

  for (const it of items) {
    const qty = Number(it.quantity || 0);
    const price = Number(it.unit_price || 0);
    const itemDiscount = Number(it.item_discount || 0);
    const base = Math.max(0, (qty * price) - itemDiscount);
    subtotal += base;
    totalDiscount += itemDiscount;

    const iv = Number(it.item_vat_percent || 0);
    vatRates.add(iv);
    vat += base * (iv / 100);

    const mode = it.item_wht_mode || 'none';
    if (mode === 'percent') {
      const p = Number(it.item_wht_value || 0);
      withholding_amount += base * (p / 100);
      withholding_percent = p;
    } else if (mode === 'amount') {
      withholding_amount += Number(it.item_wht_value || 0);
    }
  }

  if (vatRates.size === 1) {
    vat_percent = [...vatRates][0];
  }

  const total = subtotal + vat - withholding_amount;
  return {
    subtotal,
    totalDiscount,
    vat,
    vat_percent,
    withholding_amount,
    withholding_percent,
    total
  };
}

async function insertInvoiceWithRetry(connection, data, maxRetries = 5) {
  let attempt = 0;
  while (attempt < maxRetries) {
    const invoiceRef = await generateInvoiceNoPerCompanyTeam(connection, data.company_id, data.team_id);
    try {
      const [result] = await connection.query(
        `INSERT INTO quotations (
          company_id, team_id, quotation_no, quotation_date,
          invoice_date, due_date, invoice_ref, quotation_status, invoice_status, is_invoice,
          customer_id, customer_name, customer_tax_id, customer_address,
          contact_name, contact_phone, project_name, payment_method,
          sales_channel, sales_person,
          subtotal, discount, vat, vat_percent, total,
          withholding_percent, withholding_amount, wht_mode,
          notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.company_id,
          data.team_id,
          null,
          toDateOnly(data.invoice_date),
          toDateOnly(data.invoice_date),
          toDateOnly(data.due_date),
          invoiceRef,
          'approved',
          'issued',
          1,
          data.customer_id,
          data.customer_name || '',
          data.customer_tax_id || '',
          data.customer_address || '',
          data.contact_name || '',
          data.contact_phone || '',
          data.project_name || '',
          data.payment_method || '',
          data.sales_channel || '',
          data.sales_person || '',
          Number(data.subtotal || 0),
          Number(data.discount || 0),
          Number(data.vat || 0),
          data.vat_percent,
          Number(data.total || 0),
          Number(data.withholding_percent || 0),
          Number(data.withholding_amount || 0),
          data.wht_mode || 'none',
          data.notes || '',
          data.created_by || null
        ]
      );
      return { invoice_id: result.insertId, invoice_ref: invoiceRef };
    } catch (err) {
      if (err?.code === 'ER_DUP_ENTRY') {
        attempt += 1;
      } else {
        throw err;
      }
    }
  }
  throw new Error('generate invoice ref failed');
}

function createHttpError(status, message) {
  const err = new Error(message || '');
  err.status = status;
  return err;
}

async function resolveTeamId(conn, userId, requestedTeamId) {
  const raw = requestedTeamId;
  if (raw != null && raw !== '') {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      throw createHttpError(400, 'team_id ไม่ถูกต้อง');
    }
    const [[ok]] = await conn.query(
      `SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ? LIMIT 1`,
      [userId, parsed]
    );
    if (!ok) {
      throw createHttpError(403, 'คุณไม่มีสิทธิ์ในทีมนี้');
    }
    return parsed;
  }

  const [rows] = await conn.query(
    `SELECT team_id FROM teams_users WHERE user_id = ?`,
    [userId]
  );
  if (!rows.length) {
    throw createHttpError(403, 'ไม่พบทีมที่คุณสังกัด');
  }
  if (rows.length > 1) {
    throw createHttpError(400, 'กรุณาระบุ team_id (พบหลายทีม)');
  }
  return rows[0].team_id;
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
    month: toIntOrNull(row.month),
    sme_company_id: toIntOrNull(row.sme_company_id)
  };
}

async function getContractHead(executor, companyId, selectors = {}) {
  if (!companyId) return null;
  const queryable = executor || db.promise();
  const contractId = Number(selectors.contractId || 0);
  if (Number.isFinite(contractId) && contractId > 0) {
    const [[row]] = await queryable.query(
      `
      SELECT id, company_id, contract_ref, source_url, contract_date, expire_date,
             invoice_ref, \`year\`, \`month\`, sme_company_id
      FROM company_contracts
      WHERE id = ? AND company_id = ?
      LIMIT 1
      `,
      [contractId, companyId]
    );
    if (row) return mapContractHeadRow(row);
  }

  const { year, month } = selectors;
  if (Number.isFinite(year) && Number.isFinite(month)) {
    const [[row]] = await queryable.query(
      `
      SELECT id, company_id, contract_ref, source_url, contract_date, expire_date,
             invoice_ref, \`year\`, \`month\`, sme_company_id
      FROM company_contracts
      WHERE company_id = ? AND \`year\` = ? AND \`month\` = ?
      ORDER BY updated_at DESC, id DESC
      LIMIT 1
      `,
      [companyId, year, month]
    );
    if (row) return mapContractHeadRow(row);
  }

  const [[latest]] = await queryable.query(
    `
    SELECT id, company_id, contract_ref, source_url, contract_date, expire_date,
           invoice_ref, \`year\`, \`month\`, sme_company_id
    FROM company_contracts
    WHERE company_id = ?
    ORDER BY updated_at DESC, id DESC
    LIMIT 1
    `,
    [companyId]
  );
  return mapContractHeadRow(latest);
}

/* ===========================
 * GET: รายการที่ผูกไว้ (รวม source_url)
 * =========================== */
async function handleGetCompanyContracts(req, res) {
  const companyId = Number(req.params.companyId || 0);
  if (!companyId) return res.status(400).json({ error: 'invalid companyId' });

  try {
    const contractId = Number(req.query?.contract_id || req.query?.contractId || 0) || null;
    const { year, month } = extractPeriodFromPayload(req.query || {});
    const head = await getContractHead(db.promise(), companyId, {
      contractId,
      year,
      month
    });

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
      sme_company_id: head?.sme_company_id ?? null,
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
  const smeField = getField('sme_company_id', 'smeCompanyId');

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
        SELECT id, company_id, contract_ref, source_url, contract_date, expire_date,
               invoice_ref, \`year\`, \`month\`, sme_company_id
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
          SELECT id, company_id, contract_ref, source_url, contract_date, expire_date,
                 invoice_ref, \`year\`, \`month\`, sme_company_id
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
          SELECT id, company_id, contract_ref, source_url, contract_date, expire_date,
                 invoice_ref, \`year\`, \`month\`, sme_company_id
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

  let nextSmeCompanyId = smeField.present
    ? toIntOrNull(smeField.value)
    : (currentHead ? currentHead.sme_company_id : null);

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
               sme_company_id = ?,
               updated_by = ?
         WHERE id = ?
        `,
        [
          nextSourceUrl,
          nextContractRef,
          nextContractDate,
          nextExpireDate,
          nextYear,
          nextMonth,
          nextSmeCompanyId,
          userId,
          contractId
        ]
      );
    } else {
      const [ins] = await conn.query(
        `
        INSERT INTO company_contracts (
          company_id, contract_ref, source_url, contract_date, expire_date,
          \`year\`, \`month\`, sme_company_id, created_by, updated_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          companyId,
          nextContractRef,
          nextSourceUrl,
          nextContractDate,
          nextExpireDate,
          nextYear,
          nextMonth,
          nextSmeCompanyId,
          userId,
          userId
        ]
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
      month: nextMonth,
      sme_company_id: nextSmeCompanyId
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
        sme_company_id: currentHead.sme_company_id ?? null,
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
      sme_company_id: currentHead.sme_company_id ?? null,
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
  const contractId = Number(body.contract_id || body.contractId || 0) || null;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    const targetRow = await getContractHead(conn, companyId, { contractId, year, month });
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
      month: targetRow.month ?? null,
      sme_company_id: targetRow.sme_company_id ?? null
    });
  } catch (err) {
    await conn.rollback();
    console.error('PATCH company-contracts invoice-ref error:', err);
    return res.status(500).json({ error: 'Database error' });
  } finally {
    conn.release();
  }
}

async function handlePatchContractSmeCompany(req, res) {
  const companyId = Number(req.params.companyId || 0);
  const userId = Number(req.user?.id || req.user?.user_id || 0);
  if (!companyId) return res.status(400).json({ error: 'invalid companyId' });

  const body = req.body || {};
  const rawValue =
    Object.prototype.hasOwnProperty.call(body, 'sme_company_id')
      ? body.sme_company_id
      : (Object.prototype.hasOwnProperty.call(body, 'smeCompanyId') ? body.smeCompanyId : null);
  const smeCompanyId =
    rawValue === null || rawValue === '' ? null : (Number(rawValue));
  if (rawValue !== null && rawValue !== '' && !Number.isFinite(smeCompanyId)) {
    return res.status(400).json({ error: 'invalid sme_company_id' });
  }

  const { year, month } = extractPeriodFromPayload(body);
  const contractId = Number(body.contract_id || body.contractId || 0) || null;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    let targetRow = await getContractHead(conn, companyId, { contractId, year, month });
    if (!targetRow) {
      if (!Number.isFinite(year) || !Number.isFinite(month)) {
        await conn.rollback();
        return res.status(404).json({ error: 'ไม่พบสัญญาสำหรับบริษัทนี้' });
      }
      const contractDate = buildIsoDateFromYearMonth(year, month);
      const [ins] = await conn.query(
        `
        INSERT INTO company_contracts (
          company_id, contract_ref, source_url, contract_date, expire_date,
          \`year\`, \`month\`, sme_company_id, created_by, updated_by
        )
        VALUES (?, NULL, NULL, ?, NULL, ?, ?, ?, ?, ?)
        `,
        [
          companyId,
          contractDate,
          year,
          month,
          smeCompanyId ?? null,
          userId || null,
          userId || null
        ]
      );
      targetRow = await getContractHead(conn, companyId, { contractId: ins.insertId });
    }

    if (smeCompanyId != null) {
      const [[exists]] = await conn.query(
        `SELECT id FROM sme_company WHERE id = ? LIMIT 1`,
        [smeCompanyId]
      );
      if (!exists) {
        await conn.rollback();
        return res.status(404).json({ error: 'ไม่พบบริษัท SME' });
      }
    }

    await conn.query(
      `UPDATE company_contracts SET sme_company_id = ?, updated_by = ? WHERE id = ?`,
      [smeCompanyId ?? null, userId || null, targetRow.id]
    );

    await conn.commit();
    return res.json({
      success: true,
      contract_id: targetRow.id,
      sme_company_id: smeCompanyId ?? null
    });
  } catch (err) {
    await conn.rollback();
    console.error('PATCH company-contracts sme-company error:', err);
    return res.status(500).json({ error: 'Database error' });
  } finally {
    conn.release();
  }
}

async function handleCreateContractInvoice(req, res) {
  const companyId = Number(req.params.companyId || 0);
  const userId = Number(req.user?.id || req.user?.user_id || 0);
  if (!companyId) return res.status(400).json({ error: 'invalid companyId' });

  const body = req.body || {};
  const invoiceDate = toIsoDate(body.invoice_date ?? body.invoiceDate);
  const dueDate = toIsoDate(body.due_date ?? body.dueDate);
  if (!invoiceDate) {
    return res.status(400).json({ error: 'invoice_date is required' });
  }

  const teamInput = body.team_id ?? body.teamId ?? null;
  const contractId = Number(body.contract_id || body.contractId || 0) || null;
  const { year, month } = extractPeriodFromPayload(body);
  const rawCodes = Array.isArray(body.contract_codes ?? body.contractCodes)
    ? body.contract_codes ?? body.contractCodes
    : [];
  const contractCodes = [...new Set(rawCodes.map(code => String(code || '').trim()).filter(Boolean))];

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    const head = await getContractHead(conn, companyId, { contractId, year, month });
    if (!head) {
      await conn.rollback();
      return res.status(404).json({ error: 'ไม่พบสัญญาสำหรับบริษัทนี้' });
    }
    if (!head.sme_company_id) {
      await conn.rollback();
      return res.status(400).json({ error: 'โปรดเชื่อมบริษัท SME ก่อนสร้างใบแจ้งหนี้' });
    }

    if (head.invoice_ref) {
      const [[existing]] = await conn.query(
        `SELECT id FROM quotations WHERE invoice_ref = ? LIMIT 1`,
        [head.invoice_ref]
      );
      if (existing) {
        await conn.commit();
        return res.json({
          success: true,
          already_exists: true,
          invoice_ref: head.invoice_ref,
          id: existing.id,
          contract_id: head.id
        });
      }
      await conn.query(
        `UPDATE company_contracts SET invoice_ref = NULL WHERE id = ?`,
        [head.id]
      );
      head.invoice_ref = null;
    }

    const [[customerRow]] = await conn.query(
      `SELECT id, business_type, name, prefix, surname, tax_id, address,
              subdistrict, district, province, country, zipcode
         FROM customers
        WHERE id = ?
        LIMIT 1`,
      [companyId]
    );
    if (!customerRow) {
      await conn.rollback();
      return res.status(404).json({ error: 'ไม่พบบริษัทลูกค้า' });
    }

    const [[smeRow]] = await conn.query(
      `SELECT id, company_name, tax_id, address, vat, wht
         FROM sme_company
        WHERE id = ?
        LIMIT 1`,
      [head.sme_company_id]
    );
    if (!smeRow) {
      await conn.rollback();
      return res.status(404).json({ error: 'ไม่พบบริษัท SME' });
    }

    let resolvedTeamId;
    try {
      resolvedTeamId = await resolveTeamId(conn, userId, teamInput);
    } catch (err) {
      await conn.rollback();
      return res.status(err.status || 500).json({ error: err.message || 'team validation failed' });
    }

    let itemsSql = `
      SELECT cci.product_code,
             cci.amount,
             s.product_name
        FROM company_contract_items cci
        LEFT JOIN chart_of_accounts_sub s
               ON s.product_code = cci.product_code
       WHERE cci.contract_id = ?
         AND cci.is_active = 1
         AND cci.amount > 0
    `;
    const params = [head.id];
    if (contractCodes.length > 0) {
      itemsSql += ' AND cci.product_code IN (?)';
      params.push(contractCodes);
    }
    itemsSql += ' ORDER BY s.product_name, cci.product_code';
    const [rows] = await conn.query(itemsSql, params);
    if (!rows.length) {
      await conn.rollback();
      return res.status(400).json({ error: 'ไม่มีรายการสัญญาที่มีจำนวนเงิน' });
    }

    const vatPercent = Number.isFinite(Number(smeRow.vat)) ? Number(smeRow.vat) : 0;
    const whtPercent = Number.isFinite(Number(smeRow.wht)) ? Number(smeRow.wht) : 0;
    const whtMode = whtPercent > 0 ? 'percent' : 'none';

    const periodYear = head.year ?? year ?? Number(invoiceDate?.slice(0, 4));
    const periodMonth = head.month ?? month ?? Number(invoiceDate?.slice(5, 7));
    const periodLabel =
      Number.isFinite(periodYear) && Number.isFinite(periodMonth)
        ? `${periodYear}-${String(periodMonth).padStart(2, '0')}`
        : invoiceDate;

    const invoiceItems = rows.map(row => ({
      product_code: row.product_code,
      description: `${row.product_name || row.product_code} (สัญญาบริการ ${periodLabel})`,
      quantity: 1,
      unit_price: Number(row.amount || 0),
      remark: 'สัญญาบริการ',
      item_discount: 0,
      item_wht_mode: whtMode,
      item_wht_value: whtPercent,
      item_vat_percent: vatPercent
    }));

    const summary = summarizeItems(invoiceItems);
    const displayName =
      formatCustomerName({
        business_type: customerRow.business_type,
        name: customerRow.name,
        prefix: customerRow.prefix,
        surname: customerRow.surname
      }) || customerRow.name || '';

    const customerAddress = formatThaiAddress({
      address: customerRow.address,
      subdistrict: customerRow.subdistrict,
      district: customerRow.district,
      province: customerRow.province,
      country: customerRow.country,
      zipcode: customerRow.zipcode
    });

    const { invoice_id, invoice_ref } = await insertInvoiceWithRetry(conn, {
      company_id: smeRow.id,
      team_id: resolvedTeamId,
      invoice_date: invoiceDate,
      due_date: dueDate,
      customer_id: companyId,
      customer_name: displayName,
      customer_tax_id: customerRow.tax_id || '',
      customer_address: customerAddress,
      contact_name: '',
      contact_phone: '',
      project_name: `Service Contract ${periodLabel}`,
      payment_method: 'เต็มจำนวน',
      sales_channel: '',
      sales_person: '',
      subtotal: summary.subtotal,
      discount: summary.totalDiscount,
      vat_percent: summary.vat_percent != null ? summary.vat_percent : vatPercent,
      vat: summary.vat,
      total: summary.total,
      withholding_percent: summary.withholding_percent || whtPercent,
      withholding_amount: summary.withholding_amount,
      wht_mode: whtMode,
      notes: `สร้างจากสัญญาบริการ (contract_id=${head.id})`,
      created_by: userId || null
    });

    // บันทึกรายการสินค้า/บริการลง quotation_items เพื่อให้แก้ไขใน Finance ได้เหมือนใบแจ้งหนี้ปกติ
    for (const item of invoiceItems) {
      const {
        product_code,
        description,
        quantity,
        unit_price,
        remark,
        item_discount = 0,
        item_wht_mode = 'none',
        item_wht_value = 0,
        item_vat_percent = 7
      } = item;

      const qty = Number(quantity || 0);
      const price = Number(unit_price || 0);
      const discountValue = Number(item_discount || 0);
      const base = Math.max(0, (qty * price) - discountValue);
      const vatAmount = base * (Number(item_vat_percent || 0) / 100);

      await conn.query(
        `
        INSERT INTO quotation_items (
          quotation_id,
          product_code,
          description,
          quantity,
          unit_price,
          remark,
          item_discount,
          item_wht_mode,
          item_wht_value,
          item_vat_percent,
          item_vat_amount
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          invoice_id,
          product_code || '',
          description || '',
          qty || 0,
          price || 0,
          remark || '',
          discountValue,
          item_wht_mode,
          Number(item_wht_value || 0),
          Number(item_vat_percent || 0),
          vatAmount
        ]
      );
    }

    const effectiveYear = periodYear ?? head.year ?? null;
    const effectiveMonth = periodMonth ?? head.month ?? null;
    await conn.query(
      `
      UPDATE company_contracts
         SET invoice_ref = ?,
             \`year\` = COALESCE(\`year\`, ?),
             \`month\` = COALESCE(\`month\`, ?),
             updated_by = ?
       WHERE id = ?
      `,
      [invoice_ref, effectiveYear, effectiveMonth, userId || null, head.id]
    );

    await conn.commit();
    return res.json({
      success: true,
      id: invoice_id,
      invoice_ref,
      contract_id: head.id,
      year: effectiveYear,
      month: effectiveMonth
    });
  } catch (err) {
    await conn.rollback();
    console.error('POST company-contracts invoice error:', err);
    const status = err?.status || 500;
    return res.status(status).json({ error: err?.message || 'Database error' });
  } finally {
    conn.release();
  }
}

async function handleCheckContractInvoiceRef(req, res) {
  const companyId = Number(req.params.companyId || 0);
  if (!companyId) return res.status(400).json({ error: 'invalid companyId' });

  const { year, month } = extractPeriodFromPayload(req.query || {});
  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    return res.status(400).json({ error: 'invalid year/month' });
  }

  try {
    const [rows] = await db.promise().query(
      `
      SELECT id, invoice_ref
      FROM company_contracts
      WHERE company_id = ? AND \`year\` = ? AND \`month\` = ?
      ORDER BY updated_at DESC, id DESC
      LIMIT 1
      `,
      [companyId, year, month]
    );
    const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    return res.json({
      customer_id: companyId,
      contract_id: row?.id ?? null,
      year,
      month,
      invoice_ref: row?.invoice_ref || null,
      has_invoice_ref: Boolean(row?.invoice_ref)
    });
  } catch (err) {
    console.error('GET company-contracts invoice-ref check error:', err);
    return res.status(500).json({ error: 'Database error' });
  }
}

// Primary path
router.put('/company-contracts/:companyId', authenticateToken, handlePutCompanyContracts);
// Backward-compatible alias
router.put('/customer-contracts/:companyId', authenticateToken, handlePutCompanyContracts);

router.patch('/company-contracts/:companyId/invoice-ref', authenticateToken, handlePatchContractInvoiceRef);
router.patch('/customer-contracts/:companyId/invoice-ref', authenticateToken, handlePatchContractInvoiceRef);

router.patch('/company-contracts/:companyId/sme-company', authenticateToken, handlePatchContractSmeCompany);
router.patch('/customer-contracts/:companyId/sme-company', authenticateToken, handlePatchContractSmeCompany);

router.get('/company-contracts/:companyId/invoice-ref/check', authenticateToken, handleCheckContractInvoiceRef);
router.get('/customer-contracts/:companyId/invoice-ref/check', authenticateToken, handleCheckContractInvoiceRef);

router.post('/company-contracts/:companyId/invoices', authenticateToken, handleCreateContractInvoice);
router.post('/customer-contracts/:companyId/invoices', authenticateToken, handleCreateContractInvoice);

 
 
 

module.exports = router;
