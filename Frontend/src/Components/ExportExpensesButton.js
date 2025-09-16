import React from "react";
import ExcelJS from "exceljs";

/**
 * ExportReceiveInventoryButton (Refactored)
 * — โครงสร้างให้แก้ไขง่าย แยกฟังก์ชันชัดเจน ตัดส่วนที่ไม่จำเป็น
 * — ใช้ helper ภายนอก component เพื่อลดการสร้างซ้ำ
 */
export default function ExportReceiveInventoryButton({
  selectedIds,
  invoices,
  items: itemsByInvoice,
  apiUrl,
  token,
  templateUrl = "/template/ExpenseTemplate.xlsx",
  fileName = "Expense.xlsx",
}) {
  const handleExport = async () => {
    try {
      const picked = pickSelectedInvoices(selectedIds, invoices);
      if (picked.length === 0) {
        alert("No invoice data found. Please select at least one invoice.");
        return;
      }

      // 1) Ensure items map
      const itemsMap = await ensureItemsForInvoices({
        invoiceList: picked,
        itemsByInvoice,
        apiUrl,
        token,
      });

      // 2) Load workbook from template
      const workbook = await loadWorkbookFromUrl(templateUrl);
      const worksheet = workbook.getWorksheet("InvoiceTemplate") || workbook.worksheets[0];
      if (!worksheet) throw new Error("No worksheet found in template.");

      // 3) Build header map (หาแถวหัว)
      const headerRowNumber = findHeaderRow(worksheet, ALL_HEADER_CANDIDATES);
      const headerRow = worksheet.getRow(headerRowNumber);
      const headerMap = buildHeaderMap(headerRow);

      // 4) Prepare helpers using headerMap
      const sampleDataRow = worksheet.getRow(Math.min(headerRowNumber + 1, worksheet.rowCount));
      const resolver = createColumnResolver(headerMap, FIELD_TO_HEADER);
      const setCell = makeSetCell({ resolver, sampleRow: sampleDataRow });

      // 5) Fill rows (หนึ่งใบต่อหนึ่งแถว)
      let rowIdx = headerRowNumber + 1;
      for (const inv of picked) {
        const row = worksheet.getRow(rowIdx);
        const invoiceItems = itemsMap[inv.id] || [];

        // รวมชื่อรายการเป็นข้อความเดียว (ขึ้นบรรทัด)
        const itemSummaryText = toItemSummary(invoiceItems);

        const { taxCondition, vatValue } = computeTaxConditionAndVat(
          invoiceItems[0] || null,
          inv
        );
        const hasVat = inferHasVat(taxCondition, invoiceItems);

        // ==== Write cells ====
        setCell(row, "invoice_id", inv.invoice_id ?? "");
        setCell(row, "invoice_date", inv.invoice_date ?? inv.date ?? "", { isDate: true });
        setCell(row, "issuer_name", inv.issuer_name ?? "");
        setCell(row, "issuer_address", inv.issuer_address ?? "");
        setCell(row, "issuer_tax_id", inv.issuer_tax_id ?? "");
        setCell(row, "item_name", itemSummaryText, { wrapText: true, valign: "top" });
        setCell(row, "item_category", inv.item_category ?? "5130-01 ค่าใช้จ่าย");
        setCell(row, "item_unit", 1);
        setCell(row, "total_cost", Number(inv.total_cost ?? inv.total ?? 0) || 0);
        setCell(row, "item_discount", inv.item_discount ?? "");
        setCell(row, "check_vat", hasVat ? "รวมภาษี" : "ไม่มีภาษี");
        setCell(row, "project_name", inv.project_name ?? "");
        setCell(row, "currency", inv.currency ?? "");
        setCell(row, "exchange_rate", inv.exchange_rate ?? "");
        setCell(row, "contact_name", inv.contact_name ?? inv.c?.contact_name ?? "");
        setCell(row, "customer_phone", inv.customer_phone ?? inv.c?.phone ?? "", { forceText: true });
        setCell(row, "customer_email", inv.customer_email ?? inv.c?.email ?? "");
        setCell(row, "credit", inv.credit ?? "");
        setCell(row, "invoice_bill", inv.invoice_bill ?? "");
        setCell(row, "payment_due_date", inv.payment_due_date ?? "01/01/2026");
        setCell(row, "company_notes", inv.company_notes ?? "");

        row.commit();
        rowIdx++;
      }

      // 6) Download
      const blob = await workbook.xlsx.writeBuffer().then((buf) => new Blob([buf], { type: XLSX_MIME }));
      downloadBlob(blob, fileName);
    } catch (err) {
      console.error(err);
      alert("Error exporting: " + (err?.message || String(err)));
    }
  };

  return (
    <button className="btn btn-success w-100" onClick={handleExport}>
      📄SME รายงานค่าใช้จ่าย
    </button>
  );
}

/* ==========================
 * Constants & Header Mapping
 * ========================== */
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const FIELD_TO_HEADER = {
  invoice_id: [
    "*เลขที่ค่าใช้จ่าย",
    "เลขที่ค่าใช้จ่าย",
    "invoice_id",
    "invoice id",
  ],
  invoice_date: [
    "วันที่",
    "*วันที่",
    "วันที่(วัน/เดือน/ปี)",
    "date",
    "invoice date",
    "daymonthyear",
  ],
  issuer_name: [
    "*ชื่อซัพพลายเออร์",
    "issuer_name",
    "issuer name"
  ],
  issuer_address: [
    "*ที่อยู่",
    "issuer_address",
    "issuer address"
  ],
  issuer_tax_id: [
    "*เลขผู้เสียภาษี", 
    "customer_tax_id", 
    "customer tax id"
  ],
  item_name: [
    "ชื่อสินค้า",
    "item_name",
    "item name"
  ],
  item_category: [
    "*ประเภทค่าใช้จ่าย",
    "item_category",
    "item category"
  ],
  
  item_unit: [
    "*จำนวน",
    "item_unit",
    "item unit"
  ],
  total_cost: [
    "รวม",
    "total",
    "total cost",
    "amount",
    "ราคา",
    "ราคาต่อหน่วย",
    "ราคาต่อ",
    "ราคาต่อหน่อย",
    "price",
    "unit price",
    "price per unit",
  ],
  item_discount: [
    "ส่วนลด",
    "item_discount",
    "item discount"
  ],
  check_vat: [
    "*อัตราภาษี",
    "check_vat",
    "check vat"
  ],
  project_name: [
    "ชื่อโครงการ",
    "project_name",
    "project name"
  ],
  currency: [
    "หน่วย",
    "currency",
    "currency"
  ],
  exchange_rate: [
    "อัตราแลกเปลี่ยน",
    "exchange_rate",
    "exchange rate"
  ],
  contact_name: [
    "ชื่อผู้ติดต่อ",
    "contact_name",
    "contact name"
  ],
  customer_phone: [
    "หมายเลขโทรศัพท์ลูกค้า",
    "customer_phone",
    "customer phone"
  ],
  customer_email: [
    "อีเมลลูกค้า",
    "customer_email",
    "customer email"
  ],
  credit: [
    "หน่วย",
    "credit",
    "credit"
  ],
  invoice_bill: [
    "หน่วย",
    "invoice_bill",
    "invoice bill"
  ],
  payment_due_date: [
    "วันที่กำหนดชำระ",
    "*วันที่กำหนดชำระ(วัน/เดือน/ปี)",
    "payment_due_date",
    "payment due date",
  ],
  company_notes: [
    "หมายเหตุ",
    "company_notes",
    "company notes"
  ]
};

const ALL_HEADER_CANDIDATES = Object.values(FIELD_TO_HEADER).flat();

/* ==========================
 * Pure Helpers (no React)
 * ========================== */
function pickSelectedInvoices(selectedIds, invoices) {
  if (!Array.isArray(selectedIds) || selectedIds.length === 0) return [];
  const ids = selectedIds.map(String);
  return (invoices || []).filter((inv) => ids.includes(String(inv.id ?? inv.invoice_id ?? inv.number ?? "")));
}

async function ensureItemsForInvoices({ invoiceList, itemsByInvoice, apiUrl, token }) {
  const out = { ...(itemsByInvoice || {}) };
  const missing = invoiceList.filter((inv) => !out[inv.id]);
  if (missing.length === 0 || !apiUrl || !token) return out;

  for (const inv of missing) {
    try {
      const res = await fetch(`${apiUrl}/api/ocr-results/${inv.id}/items`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        out[inv.id] = Array.isArray(data) ? data : [];
      } else {
        out[inv.id] = [];
        console.warn("Fetch items failed for", inv.id, res.statusText);
      }
    } catch (e) {
      out[inv.id] = [];
      console.warn("Fetch items error for", inv.id, e);
    }
  }
  return out;
}

async function loadWorkbookFromUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Could not fetch template: " + res.statusText);
  const arrayBuffer = await res.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(arrayBuffer);
  return wb;
}

function toItemSummary(items) {
  if (!Array.isArray(items) || items.length === 0) return "-";
  return items
    .map((it, idx) => `${idx + 1}. ${it?.item_name ?? it?.name ?? it?.description ?? ""}`)
    .join("\n");
}

function computeTaxConditionAndVat(item, inv) {
  const raw = (item && (item.vat_rate ?? item.vat)) ?? (inv && (inv.vat ?? inv.vat_rate)) ?? "";
  const rawStr = String(raw ?? "").trim().toLowerCase();
  if (/ยกเว้น|exempt/.test(rawStr)) return { taxCondition: "ยกเว้น", vatValue: 0 };
  const m = rawStr.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (m) return { taxCondition: String(Number(m[1])), vatValue: Number(m[1]) };
  if (!rawStr || /ไม่มี|no ?tax/.test(rawStr)) return { taxCondition: "0", vatValue: 0 };
  return { taxCondition: rawStr, vatValue: 0 };
}

function inferHasVat(taxCondition, items) {
  const tc = String(taxCondition ?? "").trim();
  if (tc !== "" && tc !== "0" && !/ยกเว้น/.test(tc)) return true;
  return (items || []).some((it) => Number(it?.vat_rate ?? it?.vat) > 0);
}

function findHeaderRow(worksheet, headerCandidates = []) {
  const candidateKeys = headerCandidates.map(normalize).filter(Boolean);
  let bestRow = 1;
  let bestScore = 0;
  const maxRow = Math.min(worksheet.rowCount, 15);

  for (let r = 1; r <= maxRow; r++) {
    const row = worksheet.getRow(r);
    let score = 0;
    row.eachCell((cell) => {
      const txt = normalize(cell?.value);
      if (!txt) return;
      for (const cand of candidateKeys) {
        if (txt === cand) {
          score += 2;
          break;
        }
        if (txt.includes(cand) || cand.includes(txt)) {
          score += 1;
          break;
        }
      }
    });
    if (score > bestScore) {
      bestScore = score;
      bestRow = r;
    }
    if (bestScore >= Math.min(5, candidateKeys.length)) break; // พอเพียง
  }
  return bestRow;
}

function buildHeaderMap(headerRow) {
  const map = {};
  headerRow.eachCell((cell, colNumber) => {
    const key = normalize(cell?.value);
    if (key) map[key] = colNumber;
  });
  return map;
}

function normalize(text) {
  if (text === undefined || text === null) return "";
  const s = typeof text === "object" && text.text ? text.text : String(text);
  return s.toLowerCase().normalize("NFKC").replace(/[^a-z0-9\u0E00-\u0E7F]/g, "").trim();
}

function createColumnResolver(headerMap, fieldToHeader) {
  const cache = new Map();
  return function resolve(field) {
    if (cache.has(field)) return cache.get(field);
    const candidates = fieldToHeader[field] || [];

    // 1) Exact match
    for (const cand of candidates) {
      const k = normalize(cand);
      if (k && headerMap[k]) {
        cache.set(field, headerMap[k]);
        return headerMap[k];
      }
    }
    // 2) Includes / fuzzy
    for (const cand of candidates) {
      const k = normalize(cand);
      if (!k) continue;
      for (const hk in headerMap) {
        if (hk.includes(k) || k.includes(hk)) {
          cache.set(field, headerMap[hk]);
          return headerMap[hk];
        }
      }
    }
    // 3) Fallback: use field key itself
    const fk = normalize(field);
    if (fk) {
      if (headerMap[fk]) {
        cache.set(field, headerMap[fk]);
        return headerMap[fk];
      }
      for (const hk in headerMap) {
        if (hk.includes(fk) || fk.includes(hk)) {
          cache.set(field, headerMap[hk]);
          return headerMap[hk];
        }
      }
    }
    console.warn("No column for field", field);
    cache.set(field, null);
    return null;
  };
}

function copyCellStyle(source, target) {
  if (!target) return;
  try {
    if (source?.font) target.font = { ...source.font };
    if (source?.alignment) target.alignment = { ...source.alignment };
    if (source?.border) target.border = { ...source.border };
    if (source?.fill) target.fill = { ...source.fill };
    if (source?.numFmt) target.numFmt = source.numFmt;
    // ให้สีตัวหนังสือเป็นดำไว้ก่อน เผื่อ theme แปลก
    target.font = { ...(target.font || {}), color: { argb: "FF000000" } };
  } catch {}
}

function makeSetCell({ resolver, sampleRow }) {
  return function setCell(row, field, value, opts = {}) {
    const { isDate = false, forceText = false, wrapText = false, valign } = opts;
    const col = resolver(field);
    if (!col) return;
    const cell = row.getCell(col);
    const source = sampleRow?.getCell(col);

    let v = value ?? "";

    if (forceText) {
      v = String(v);
      cell.value = v;
      copyCellStyle(source, cell);
      try {
        cell.numFmt = "@";
        cell.alignment = { ...(cell.alignment || {}), horizontal: "left" };
      } catch {}
      if (wrapText || valign) applyCellAlignment(cell, { wrapText, valign });
      return;
    }

    if (isDate) {
      const d = parseDateToJSDate(v);
      if (d) {
        cell.value = d;
        copyCellStyle(source, cell);
        try {
          cell.numFmt = "dd/mm/yyyy";
          cell.alignment = { ...(cell.alignment || {}), horizontal: "left" };
        } catch {}
        if (wrapText || valign) applyCellAlignment(cell, { wrapText, valign });
        return;
      }
      // ถ้า parse ไม่ได้ ตกลงเป็น text
      v = String(v);
    }

    const isNumericLike = v !== null && v !== undefined && String(v).trim() !== "" && !Number.isNaN(Number(v));
    cell.value = isNumericLike ? Number(v) : v;
    copyCellStyle(source, cell);
    if (wrapText || valign) applyCellAlignment(cell, { wrapText, valign });
  };
}

function applyCellAlignment(cell, { wrapText, valign }) {
  try {
    cell.alignment = {
      ...(cell.alignment || {}),
      ...(wrapText ? { wrapText: true } : {}),
      ...(valign ? { vertical: valign } : {}),
    };
  } catch {}
}

// ————————————————————————
// Date Parsing (TH / EN)
// ————————————————————————
function parseDateToJSDate(input) {
  if (input === null || input === undefined || input === "") return null;
  if (input instanceof Date && !isNaN(input)) return input;

  const s = String(input).trim();

  // ✅ 1) Day/Month/Year → รองรับ ปี 2 หลัก และ 4 หลัก
  // เช่น 6/5/68, 06-05-68, 6/5/2568, 06-05-2025
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m) {
    let day = parseInt(m[1], 10);
    let month = parseInt(m[2], 10) - 1;
    let year = parseInt(m[3], 10);

    if (year < 100) {
      // ถ้าเป็น >= 50 → ตีความเป็น พ.ศ.
      if (year >= 50) {
        year += 2500; // 68 → 2568
        year -= 543;  // → 2025
      } else {
        year += 2000; // 24 → 2024
      }
    } else if (year > 2400) {
      year -= 543; // พ.ศ. → ค.ศ.
    }

    return new Date(year, month, day);
  }

  // ✅ 2) วันที่แบบไทยเต็ม/ย่อ เช่น "31 พฤษภาคม 2568" หรือ "31 พ.ค. 2568"
  const thMonths = {
    "มกราคม": 1, "ม.ค.": 1,
    "กุมภาพันธ์": 2, "ก.พ.": 2,
    "มีนาคม": 3, "มี.ค.": 3,
    "เมษายน": 4, "เม.ย.": 4,
    "พฤษภาคม": 5, "พ.ค.": 5,
    "มิถุนายน": 6, "มิ.ย.": 6,
    "กรกฎาคม": 7, "ก.ค.": 7,
    "สิงหาคม": 8, "ส.ค.": 8,
    "กันยายน": 9, "ก.ย.": 9,
    "ตุลาคม": 10, "ต.ค.": 10,
    "พฤศจิกายน": 11, "พ.ย.": 11,
    "ธันวาคม": 12, "ธ.ค.": 12,
  };
  const mTh = s.match(/^(\d{1,2})\s+([ก-๙\.]+)\s+(\d{2,4})$/);
  if (mTh) {
    const day = parseInt(mTh[1], 10);
    const monthName = mTh[2];
    let year = parseInt(mTh[3], 10);
    const month = thMonths[monthName] ? thMonths[monthName] - 1 : 0;

    if (year < 100) {
      if (year >= 50) {
        year += 2500; // เช่น 68 → 2568
        year -= 543;  // → 2025
      } else {
        year += 2000; // เช่น 24 → 2024
      }
    } else if (year > 2400) {
      year -= 543;
    }

    return new Date(year, month, day);
  }

  // ✅ 3) วันที่ภาษาอังกฤษ เช่น "31 May 2025" หรือ "31 May 68"
  const enMonths = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12,
  };
  const mEn = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{2,4})$/);
  if (mEn) {
    const day = parseInt(mEn[1], 10);
    const monthName = mEn[2].toLowerCase();
    let year = parseInt(mEn[3], 10);
    const month = enMonths[monthName] ? enMonths[monthName] - 1 : 0;

    if (year < 100) {
      if (year >= 50) {
        year += 1900; // สมมติเป็น ค.ศ. เช่น 68 → 1968 (ปรับได้ตามที่ต้องการ)
      } else {
        year += 2000; // เช่น 24 → 2024
      }
    }

    return new Date(year, month, day);
  }

  // ✅ 4) ISO-like (2025-07-08, 2025/07/08)
  const asDate = new Date(s);
  if (!isNaN(asDate)) {
    const y = asDate.getFullYear();
    if (y > 2400) asDate.setFullYear(y - 543);
    return asDate;
  }

  return null;
}



function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
