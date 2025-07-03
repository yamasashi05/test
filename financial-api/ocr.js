const db = require('../db');

// สมมุติ ocrResult.processed คือผลลัพธ์จาก OCR
const processed = ocrResult.processed;

// 1. บันทึกข้อมูล invoice
const [invoiceResult] = await db.promise().query(
  `INSERT INTO ocr_invoices (
    invoice_type, invoice_book, invoice_id, invoice_date, purchase_order_id,
    issuer_name, issuer_address, issuer_tax_id, issuer_phone,
    customer_name, customer_address, customer_tax_id, customer_phone,
    total_cost, discount, total_cost_after_discount, vat, grand_total
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [
    processed.invoiceType,
    processed.invoiceBook,
    processed.invoiceID,
    processed.invoiceDate,
    processed.purchaseOrderID || null,
    processed.issuerName,
    processed.issuerAddress || null,
    processed.issuerTaxID,
    processed.issuerPhone || null,
    processed.customerName || null,
    processed.customerAddress || null,
    processed.customerTaxID || null,
    processed.customerPhone || null,
    processed.totalCost,
    processed.discount,
    processed.totalCostAfterDiscount,
    processed.vat,
    processed.grandTotal
  ]
);

const insertedInvoiceId = invoiceResult.insertId;

// 2. บันทึก item แต่ละรายการ
if (Array.isArray(processed.items)) {
  for (const item of processed.items) {
    await db.promise().query(
      `INSERT INTO ocr_invoice_items (
        invoice_id, item_no, item_code, item_name, item_unit, item_unit_cost, item_total_cost
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        insertedInvoiceId,
        item.itemNo,
        item.itemCode || null,
        item.itemName,
        item.itemUnit,
        item.itemUnitCost,
        item.itemTotalCost
      ]
    );
  }
}
