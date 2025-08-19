import React from 'react';
import ExcelJS from 'exceljs';

export default function ExportNewInvoiceButton({ selectedIds, invoices, items: itemsByInvoice, apiUrl, token }) {
  const TEMPLATE_URL = 'https://jnbprozkciguaqlmsdgq.supabase.co/storage/v1/object/public/prod.ephemeral.user.uploads/5ebjxugpzjqcz9mgyowzg9.xlsx';
  const DATE_DEBUG = false;

  // ✅ ดึง items ของใบที่ยังไม่มีใน cache
  const ensureItemsForInvoices = async (invoiceList) => {
    const out = { ...(itemsByInvoice || {}) };
    const missing = invoiceList.filter(inv => !out[inv.id]);

    if (missing.length === 0) return out;
    if (!apiUrl || !token) return out; // ถ้าไม่ได้ส่งมาก็ข้าม (จะได้อย่างน้อยที่มีอยู่)

    for (const inv of missing) {
      try {
        const res = await fetch(`${apiUrl}/api/ocr-results/${inv.id}/items`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          out[inv.id] = Array.isArray(data) ? data : [];
        } else {
          out[inv.id] = [];
          console.warn('Fetch items failed for', inv.id, res.statusText);
        }
      } catch (e) {
        out[inv.id] = [];
        console.warn('Fetch items error for', inv.id, e);
      }
    }
    return out;
  };

  const handleExport = async () => {
    if (!selectedIds || selectedIds.length === 0) {
      alert('Please select at least one invoice.');
      return;
    }

    // ⚠️ กรองด้วย id ที่เลือก (เทียบเป็นสตริงกันหลุด)
    const selectedIdsNorm = selectedIds.map(String);
    const selectedInvoices = (invoices || []).filter(inv =>
      selectedIdsNorm.includes(String(inv.id ?? inv.invoice_id ?? inv.number ?? ''))
    );
    if (selectedInvoices.length === 0) {
      alert('No invoice data found.');
      return;
    }

    try {
      // ✅ ให้แน่ใจว่ามี items ครบก่อน export
      const itemsMap = await ensureItemsForInvoices(selectedInvoices);

      const response = await fetch(TEMPLATE_URL);
      if (!response.ok) throw new Error('Could not fetch template: ' + response.statusText);
      const arrayBuffer = await response.arrayBuffer();

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);

      const worksheet = workbook.getWorksheet('InvoiceTemplate') || workbook.worksheets[0];
      if (!worksheet) throw new Error('No worksheet found in template.');

      const fieldToHeader = {
        invoice_id: ['เลขที่ใบสั่งของ/แจ้งหนี้', 'เลขที่', 'invoice no', 'invoice_id', 'invoice number'],
        invoice_date: ['วันที่', '*วันที่', 'date', 'invoice date', 'daymonthyear'],
        customer_name: ['ชื่อลูกค้า', 'customer name', 'name'],
        customer_address: ['ที่อยู่', 'address', 'customer address', 'c.address'],
        customer_tax_id: ['เลขผู้เสียภาษี', 'tax id', 'tax_id', 'taxid', 'id ภาษี'],
        item_name: ['ชื่อสินค้า', '*ชื่อสินค้า', 'item', 'item name', 'description'],
        item_unit: ['จำนวน', 'unit', 'item unit', 'qty', 'quantity'],
        product_type: ['ประเภทสินค้า', 'สินค้าขายนับสต๊อก', 'งานบริการ', 'ประเภท', '*ประเภทสินค้า', 'ประเภทสินค้า_สินค้าขายนับสต๊อก_งานบริการ'],
        total_cost: ['รวม', 'total', 'total cost', 'amount', 'ราคา', 'ราคาต่อหน่วย', 'ราคาต่อ', 'ราคาต่อหน่อย', 'price', 'unit price', 'price per unit'],
        tax_condition: ['เงื่อนไขภาษี', '*เงื่อนไขภาษี', 'tax condition', 'condition'],
        check_vat: ['รวมภาษี', 'vat included', 'vat check', 'รวม ภาษี'],
        vat: ['อัตราภาษี', 'vat', 'vat %', 'vat rate', '*อัตราภาษี']
      };

      const allHeaderCandidates = Object.values(fieldToHeader).flat();
      const headerRowNumber = findHeaderRow(worksheet, allHeaderCandidates);
      const headerRow = worksheet.getRow(headerRowNumber);
      const headerMap = buildHeaderMap(headerRow);
      let sampleDataRow = worksheet.getRow(headerRowNumber + 1);
      if (!sampleDataRow || (sampleDataRow && sampleDataRow.values.every(v => v === null || v === undefined))) {
        sampleDataRow = headerRow;
      }
      let currentRowNum = headerRowNumber + 1;

      // ---- column resolver (cache) ----
      const columnCache = new Map();
      const getColumn = (field) => {
        if (columnCache.has(field)) return columnCache.get(field);
        const candidates = fieldToHeader[field] || [];
        for (const cand of candidates) {
          const k = normalize(cand);
          if (k && headerMap[k]) { columnCache.set(field, headerMap[k]); return headerMap[k]; }
        }
        for (const cand of candidates) {
          const k = normalize(cand);
          if (!k) continue;
          for (const hk in headerMap) {
            if (hk.includes(k) || k.includes(hk)) { columnCache.set(field, headerMap[hk]); return headerMap[hk]; }
          }
        }
        const fk = normalize(field);
        if (fk) {
          if (headerMap[fk]) { columnCache.set(field, headerMap[fk]); return headerMap[fk]; }
          for (const hk in headerMap) {
            if (hk.includes(fk) || fk.includes(hk)) { columnCache.set(field, headerMap[hk]); return headerMap[hk]; }
          }
        }
        console.warn('No column for field', field);
        columnCache.set(field, null);
        return null;
      };

      // ---- parse date / setCell (เหมือนเดิมของคุณ, ตัดให้เหลือเฉพาะที่จำเป็น) ----
      function parseDateToJSDate(input) {
        if (input === null || input === undefined || input === '') return null;
        if (input instanceof Date && !isNaN(input)) return input;
        const s = String(input).trim();
        const asDate = new Date(s);
        return isNaN(asDate) ? null : asDate;
      }

      const copyCellStyle = (source, target) => {
        if (!target) return;
        try {
          if (source && source.font) target.font = { ...source.font };
          if (source && source.alignment) target.alignment = { ...source.alignment };
          if (source && source.border) target.border = { ...source.border };
          if (source && source.fill) target.fill = { ...source.fill };
          if (source && source.numFmt) target.numFmt = source.numFmt;
          target.font = { ...(target.font || {}), color: { argb: 'FF000000' } };
        } catch {}
      };

      const setCell = (row, field, value) => {
        const col = getColumn(field);
        if (!col) return;
        const cell = row.getCell(col);
        const source = sampleDataRow.getCell(col);

        if (field === 'customer_tax_id' || field === 'invoice_id') {
          let t = value ?? '';
          if (typeof t === 'number') t = String(t);
          cell.value = String(t ?? '');
          copyCellStyle(source, cell);
          try { cell.numFmt = '@'; cell.alignment = { ...(cell.alignment || {}), horizontal: 'left' }; } catch {}
          return;
        }

        if (field === 'invoice_date') {
          const d = parseDateToJSDate(value);
          if (d) {
            cell.value = d; copyCellStyle(source, cell);
            try { cell.numFmt = 'dd/mm/yyyy'; cell.alignment = { ...(cell.alignment || {}), horizontal: 'left' }; } catch {}
            return;
          }
        }

        const isNumericLike = value !== null && value !== undefined && String(value).trim() !== '' && !Number.isNaN(Number(value));
        cell.value = isNumericLike ? Number(value) : (value ?? '');
        copyCellStyle(source, cell);
      };

      const computeTaxConditionAndVat = (it, inv) => {
        const raw = (it && (it.vat_rate ?? it.vat)) ?? (inv && (inv.vat ?? inv.vat_rate)) ?? '';
        const rawStr = String(raw ?? '').trim().toLowerCase();
        if (/ยกเว้น|exempt/.test(rawStr)) return { taxCondition: 'ยกเว้น', vatValue: 0 };
        const m = rawStr.match(/([0-9]+(?:\.[0-9]+)?)/);
        if (m) { const n = Number(m[1]); return { taxCondition: String(n), vatValue: n }; }
        if (!rawStr || /ไม่มี|no ?tax/.test(rawStr)) return { taxCondition: '0', vatValue: 0 };
        return { taxCondition: rawStr, vatValue: 0 };
      };

      // ---- MAIN LOOP: 1 แถวต่อใบ / item_name อัดรายการทั้งหมดในเซลล์เดียว / item_unit = 1 ----
      for (const inv of selectedInvoices) {
        const invoiceItems = itemsMap[inv.id] || [];

        const itemSummaryText = (invoiceItems.length > 0
          ? invoiceItems.map((it, idx) => `${idx + 1}. ${it?.item_name ?? it?.name ?? it?.description ?? ''}`)
          : ['-']
        ).join('\n');

        let taxCondition = '0', vatValue = 0;
        if (invoiceItems.length > 0) {
          const r = computeTaxConditionAndVat(invoiceItems[0], inv); taxCondition = r.taxCondition; vatValue = r.vatValue;
        } else {
          const r = computeTaxConditionAndVat(null, inv); taxCondition = r.taxCondition; vatValue = r.vatValue;
        }
        const hasVat = (() => {
          const tc = String(taxCondition ?? '').trim();
          if (tc !== '' && tc !== '0' && !/ยกเว้น/.test(tc)) return true;
          return invoiceItems.some(it => Number(it?.vat_rate ?? it?.vat) > 0);
        })();

        const row = worksheet.getRow(currentRowNum);

        setCell(row, 'invoice_id',         inv.invoice_id ?? inv.invoiceNumber ?? inv.number ?? inv.invoice_no ?? '');
        setCell(row, 'invoice_date',       inv.invoice_date ?? inv.date ?? '');
        setCell(row, 'customer_name',      inv.customer_name ?? inv.name ?? '');
        setCell(row, 'customer_address',   inv.customer_address ?? inv.address ?? inv.c?.address ?? '');
        setCell(row, 'customer_tax_id',    inv.customer_tax_id ?? inv.tax_id ?? inv.taxId ?? (inv.c?.tax_id ?? ''));

        setCell(row, 'item_name', itemSummaryText);
        (() => { // wrap text ให้ขึ้นบรรทัดในเซลล์เดียว
          const col = getColumn('item_name');
          if (col) {
            const cell = row.getCell(col);
            cell.alignment = { ...(cell.alignment || {}), wrapText: true, vertical: 'top' };
          }
        })();

        setCell(row, 'item_unit', 1); // ✅ จำนวนคงที่ = 1
        setCell(row, 'product_type', invoiceItems.length > 1 ? 'หลายรายการ' : (invoiceItems[0]?.product_type ?? invoiceItems[0]?.type ?? 'บริการ'));
        setCell(row, 'total_cost', Number(inv.total_cost ?? inv.total ?? 0) || 0);
        setCell(row, 'tax_condition', taxCondition);
        setCell(row, 'vat', vatValue);
        setCell(row, 'check_vat', hasVat ? 'รวมภาษี' : 'ไม่มีภาษี');

        row.commit();
        currentRowNum++;
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'NewInvoiceExport.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert('Error exporting invoice: ' + (err.message || err));
    }
  };

  return (
    <button className="btn btn-success w-100" onClick={handleExport}>
      📄 Export New Invoice
    </button>
  );
}

/* ===== Helpers (เหมือนเดิมย่อ) ===== */
function findHeaderRow(worksheet, headerCandidates = []) {
  const candidateKeys = headerCandidates.map(normalize).filter(Boolean);
  let bestRow = 1, best = 0;
  const maxRow = Math.min(worksheet.rowCount, 15);
  for (let r = 1; r <= maxRow; r++) {
    const row = worksheet.getRow(r);
    let score = 0;
    row.eachCell((cell) => {
      const txt = normalize(cell && cell.value);
      if (!txt) return;
      for (const cand of candidateKeys) {
        if (txt === cand) { score += 2; break; }
        if (txt.includes(cand) || cand.includes(txt)) { score += 1; break; }
      }
    });
    if (score > best) { best = score; bestRow = r; }
    if (best >= Math.min(5, candidateKeys.length)) break;
  }
  return bestRow;
}
function normalize(text) {
  if (text === undefined || text === null) return '';
  const s = (typeof text === 'object' && text.text) ? text.text : String(text);
  return s.toLowerCase().normalize('NFKC').replace(/[^a-z0-9\u0E00-\u0E7F]/g, '').trim();
}
function buildHeaderMap(headerRow) {
  const map = {};
  headerRow.eachCell((cell, colNumber) => {
    const key = normalize(cell && cell.value);
    if (key) map[key] = colNumber;
  });
  return map;
}
