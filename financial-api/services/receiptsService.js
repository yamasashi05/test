// services/receiptsService.js
const db = require('../db');
const { generateReceiptNo } = require('../utils/sequenceGenerator');

// YYYY-MM-DD (โซนไทย)
const toThaiDateOnly = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  const th = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return th.toISOString().split('T')[0];
};

/**
 * Auto-create receipts for an invoice (RI + TAX) หรือ (RI + RE) หรือทั้ง 3 แบบในกรณี mixed-VAT
 * - จะ "สร้างเฉพาะประเภทที่ยังไม่มี" เท่านั้น
 * - amount จะถูกตั้งตาม paymentAmount ที่ส่งมา (ถ้าอยากให้ RI เท่านั้นมี amount ก็ปรับที่ computeAmountForType ได้)
 * @param {number} invoiceId
 * @param {object} opts
 *  - userId: number (required) ผู้สร้าง
 *  - receiptDate: 'YYYY-MM-DD' (optional) ถ้าไม่ส่งจะใช้วันนี้(ไทย)
 *  - paymentDate: 'YYYY-MM-DD' (optional)
 *  - amount: number (optional) จำนวนเงินรับ (จะใส่ลงใบเสร็จทุกใบที่สร้าง เว้นแต่ปรับ computeAmountForType เอง)
 *  - paymentMethod: string|null
 *  - bankAccount: string|null
 *  - note: string|null
 *  - attachmentPath: string|null
 */
async function ensureReceiptsForInvoice(invoiceId, {
  userId,
  receiptDate,
  paymentDate,
  amount,
  paymentMethod = null,
  bankAccount = null,
  note = null,
  attachmentPath = null
}) {
  if (!invoiceId) throw new Error('invoiceId is required');
  if (!userId) throw new Error('userId is required');

  const conn = await db.promise().getConnection();
  try {
    // 1) หา company_id / team_id + VAT flag จากใบแจ้งหนี้ (ตาราง quotations)
    const [invRows] = await conn.query(
      'SELECT id, company_id, team_id, vat, vat_percent FROM quotations WHERE id = ? LIMIT 1',
      [invoiceId]
    );
    if (!invRows.length) throw new Error('Invoice not found');

    const { company_id, team_id } = invRows[0];
    let hasVat = Number(invRows[0].vat || 0) > 0 || Number(invRows[0].vat_percent || 0) > 0;

    // 2) ตรวจ mixed VAT จากรายการ
    let isMixedVatItems = false;
    const [mixRows] = await conn.query(
      `SELECT 
        COUNT(*) AS cnt_all,
        SUM(CASE WHEN COALESCE(item_vat_percent,0) > 0 THEN 1 ELSE 0 END) AS cnt_vat,
        SUM(CASE WHEN COALESCE(item_vat_percent,0) = 0 THEN 1 ELSE 0 END) AS cnt_no_vat
       FROM quotation_items WHERE quotation_id = ?`,
      [invoiceId]
    );
    const mr = mixRows?.[0] || { cnt_all: 0, cnt_vat: 0, cnt_no_vat: 0 };
    if (!hasVat) {
      hasVat = Number(mr.cnt_vat || 0) > 0;
    }
    isMixedVatItems =
      Number(mr.cnt_all || 0) >= 2 &&
      Number(mr.cnt_vat || 0) > 0 &&
      Number(mr.cnt_no_vat || 0) > 0;

    // 3) ชุดประเภทที่จะต้องมี
    const baseTypes = isMixedVatItems ? ['RI', 'RE', 'TAX'] : (hasVat ? ['RI', 'TAX'] : ['RI', 'RE']);

    // 4) ดูว่ามีอะไรแล้วบ้าง
    const [existing] = await conn.query(
      'SELECT DISTINCT receipt_type FROM receipts WHERE invoice_id = ?',
      [invoiceId]
    );
    const existingSet = new Set(existing.map(r => r.receipt_type));
    const typesToCreate = baseTypes.filter(t => !existingSet.has(t));
    if (typesToCreate.length === 0) {
      return { created: [] };
    }

    const today = toThaiDateOnly(receiptDate || new Date());
    const payDate = paymentDate ? toThaiDateOnly(paymentDate) : null;

    // ถ้าอยากให้ลง amount เฉพาะ RI ให้ปรับตรงนี้
    const computeAmountForType = (t) => {
      // ตัวอย่าง: RI = amount, RE/TAX = amount ด้วย (ถ้าไม่ต้องการก็ return 0 สำหรับ RE/TAX)
      return Number(amount || 0) || null;
    };

    await conn.beginTransaction();
    const created = [];
    for (const t of typesToCreate) {
      const receipt_ref = await generateReceiptNo(company_id, team_id, t);
      const sql = `
        INSERT INTO receipts
        (invoice_id, company_id, team_id, receipt_ref, receipt_type, receipt_date, payment_method, bank_account, amount, payment_date, attachment, receipt_note, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      const [ret] = await conn.query(sql, [
        invoiceId,
        company_id,
        team_id,
        receipt_ref,
        t,
        today,
        paymentMethod,
        bankAccount,
        computeAmountForType(t),
        payDate,
        attachmentPath,
        note,
        userId
      ]);
      created.push({ id: ret.insertId, receipt_ref, receipt_type: t });
    }
    // ✅ เมื่อออกใบเสร็จให้ใบแจ้งหนี้แล้ว ปรับสถานะ invoice เป็น paid ทันที
    await conn.query(
      'UPDATE quotations SET invoice_status = ?, updated_at = NOW() WHERE id = ? AND (is_invoice = 1 OR is_invoice IS NULL)',
      ['paid', invoiceId]
    );
    await conn.commit();

    return { created };
  } catch (e) {
    try { await conn.rollback(); } catch(_) {}
    throw e;
  } finally {
    try { conn.release(); } catch(_) {}
  }
}

module.exports = { ensureReceiptsForInvoice };
