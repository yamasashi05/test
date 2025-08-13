import React from 'react';
import ExcelJS from 'exceljs';

export default function ExportNewInvoiceButton({ selectedIds, invoices, items }) {
  const TEMPLATE_URL = 'https://jnbprozkciguaqlmsdgq.supabase.co/storage/v1/object/public/prod.ephemeral.user.uploads/5ebjxugpzjqcz9mgyowzg9.xlsx';

  const handleExport = async () => {
    if (!selectedIds || selectedIds.length === 0) {
      alert('Please select at least one invoice.');
      return;
    }

    const selectedInvoices = invoices.filter(inv => selectedIds.includes(inv.id));
    if (selectedInvoices.length === 0) {
      alert('No invoice data found.');
      return;
    }

    try {
      const response = await fetch(TEMPLATE_URL);
      if (!response.ok) throw new Error('Could not fetch template: ' + response.statusText);
      const arrayBuffer = await response.arrayBuffer();

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);

      const worksheet = workbook.getWorksheet('InvoiceTemplate') || workbook.worksheets[0];
      if (!worksheet) throw new Error('No worksheet found in template.');

      const fieldToHeader = {
        invoice_id: ['เลขที่ใบสั่งของ/แจ้งหนี้', 'เลขที่', 'invoice no', 'invoice_id', 'invoice number'],
        // include *วันที่ header variants
        invoice_date: ['วันที่', '*วันที่', 'date', 'invoice date', 'daymonthyear'],
        customer_name: ['ชื่อลูกค้า', 'customer name', 'name'],
        customer_address: ['ที่อยู่', 'address', 'customer address', 'c.address'],
        customer_tax_id: ['เลขผู้เสียภาษี', 'tax id', 'tax_id', 'taxid', 'id ภาษี'],
        item_name: ['ชื่อสินค้า', 'item', 'item name', 'description'],
        item_unit: ['จำนวน', 'unit', 'item unit'],
        // product_type / ประเภทสินค้า column (the "ประเภทสินค้า สินค้าขายนับสต๊อก งานบริการ" header)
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
      console.log('🔍 Header row:', headerRowNumber, 'Header Map:', headerMap);

      let sampleDataRow = worksheet.getRow(headerRowNumber + 1);
      if (!sampleDataRow || (sampleDataRow && sampleDataRow.values.every(v => v === null || v === undefined))) {
        sampleDataRow = headerRow;
      }

      let currentRowNum = headerRowNumber + 1;

      const getColumn = (field) => {
        const candidates = fieldToHeader[field] || [];

        // 1) Try exact normalized candidate -> headerMap key match
        for (const cand of candidates) {
          const candKey = normalize(cand);
          if (candKey && headerMap[candKey]) return headerMap[candKey];
        }

        // 2) Try substring/partial matches between candidate key and header keys (fallback)
        for (const cand of candidates) {
          const candKey = normalize(cand);
          if (!candKey) continue;
          for (const headerKey in headerMap) {
            if (!headerKey) continue;
            if (headerKey.includes(candKey) || candKey.includes(headerKey)) {
              return headerMap[headerKey];
            }
          }
        }

        // 3) Try matching by normalized field name itself (final fallback)
        const fallbackKey = normalize(field);
        if (fallbackKey) {
          if (headerMap[fallbackKey]) return headerMap[fallbackKey];
          for (const headerKey in headerMap) {
            if (headerKey.includes(fallbackKey) || fallbackKey.includes(headerKey)) {
              return headerMap[headerKey];
            }
          }
        }

        console.warn(`❌ No column found for field: ${field}. Tried candidates:`, candidates);
        return null;
      };

      // compute tax_condition and vat value from item/invoice (kept from previous logic)
      const computeTaxConditionAndVat = (it, inv) => {
        const raw = (it && (it.vat_rate ?? it.vat)) ?? (inv && (inv.vat ?? inv.vat_rate)) ?? '';
        const rawStr = raw === null || raw === undefined ? '' : String(raw).trim().toLowerCase();

        if (/ยกเว้น|exempt|ได้รับยกเว้น|exempted/.test(rawStr)) {
          return { taxCondition: 'ยกเว้น', vatValue: 0 };
        }

        const name = String(it?.item_name ?? it?.name ?? '').toLowerCase();
        const isGiftFlag = !!(it?.is_free || it?.is_gift);
        if (isGiftFlag || /แถม|free|gift/.test(name)) {
          const num = extractNumberFromText(rawStr);
          if (num !== null) {
            return { taxCondition: num === 0 ? String(0) : 'แถม', vatValue: num };
          }
          return { taxCondition: 'แถม', vatValue: 0 };
        }

        const hasรวม = /รวม/.test(rawStr);
        const hasแยก = /แยก/.test(rawStr);

        const num = extractNumberFromText(rawStr);

        if (num !== null) {
          if (Number(num) > 0) {
            return { taxCondition: '7', vatValue: Number(num) };
          } else {
            return { taxCondition: String(0), vatValue: 0 };
          }
        } else {
          if (hasรวม || hasแยก) {
            return { taxCondition: '7', vatValue: 0 };
          }
          if (!rawStr) return { taxCondition: String(0), vatValue: 0 };
          if (/ไม่มี|no ?tax/.test(rawStr)) {
            return { taxCondition: String(0), vatValue: 0 };
          }
          return { taxCondition: rawStr, vatValue: 0 };
        }
      };

      function extractNumberFromText(text) {
        if (!text) return null;
        const m = text.match(/([0-9]+(?:\.[0-9]+)?)/);
        if (!m) return null;
        const v = Number(m[1]);
        return Number.isFinite(v) ? v : null;
      }

      // parse date string or number into JS Date (attempt ISO, epoch, dd/mm/yyyy)
      function parseDateToJSDate(input) {
        if (input === null || input === undefined || input === '') return null;

        // If already a Date
        if (input instanceof Date && !isNaN(input)) return input;

        // If numeric (epoch ms or seconds)
        if (typeof input === 'number') {
          // treat as ms if large, else seconds
          if (input > 1000000000000) return new Date(input); // ms
          if (input > 1000000000) return new Date(input * 1000); // seconds
        }

        const s = String(input).trim();

        // ISO-like or yyyy-mm-dd
        const iso = new Date(s);
        if (!isNaN(iso)) return iso;

        // dd/mm/yyyy or d/m/yyyy
        const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
        if (m) {
          const day = parseInt(m[1], 10);
          const month = parseInt(m[2], 10) - 1;
          let year = parseInt(m[3], 10);
          if (year < 100) year += 2000;
          const d = new Date(year, month, day);
          if (!isNaN(d)) return d;
        }

        // fallback: cannot parse
        return null;
      }

      const setCell = (row, field, value) => {
        const col = getColumn(field);
        if (!col) return;
        const cell = row.getCell(col);
        const source = sampleDataRow.getCell(col);

        // Special handling for TAX ID: force text format (keeps previous behavior)
        if (field === 'customer_tax_id') {
          let taxVal = value ?? '';
          if (typeof taxVal === 'string' && /^[0-9.+-]+e[+\-]?\d+$/i.test(taxVal)) {
            const n = Number(taxVal);
            if (Number.isFinite(n)) taxVal = String(n);
          }
          if (typeof taxVal === 'number') taxVal = String(taxVal);

          cell.value = String(taxVal ?? '');
          copyCellStyle(source, cell);
          try {
            cell.numFmt = '@';
            cell.alignment = { ...(cell.alignment || {}), horizontal: 'left' };
          } catch (e) {}
          return;
        }

        // Special handling for invoice_date: write as Date with dd/mm/yyyy format when possible
        if (field === 'invoice_date') {
          const d = parseDateToJSDate(value);
          if (d) {
            cell.value = d;
            copyCellStyle(source, cell);
            try {
              // Excel date format day/month/year
              cell.numFmt = 'dd/mm/yyyy';
              cell.alignment = { ...(cell.alignment || {}), horizontal: 'left' };
            } catch (e) {}
            return;
          }
          // fallback to string if not parseable
          cell.value = value ?? '';
          copyCellStyle(source, cell);
          return;
        }

        // Default: numeric detection -> number, else string
        if (value !== null && value !== undefined && !Number.isNaN(Number(value)) && typeof value !== 'object' && String(value).trim() !== '') {
          const n = Number(value);
          cell.value = n;
        } else {
          cell.value = value ?? '';
        }
        copyCellStyle(source, cell);
      };

      for (const inv of selectedInvoices) {
        const invoiceItems = items[inv.id] || [];
        const rowsToAdd = invoiceItems.length > 0 ? invoiceItems : [{ item_name: '', item_unit: 1, total_cost: 0 }];

        for (const it of rowsToAdd) {
          const row = worksheet.getRow(currentRowNum);

          setCell(row, 'invoice_id', inv.invoice_id ?? inv.invoiceNumber ?? inv.number ?? '');

          // invoice_date -> *วันที่ in dd/mm/yyyy
          setCell(row, 'invoice_date', inv.invoice_date ?? inv.date ?? '');

          setCell(row, 'customer_name', inv.customer_name ?? inv.name ?? '');
          setCell(row, 'customer_address', inv.customer_address ?? inv.address ?? inv.c?.address ?? '');
          // tax id as text
          setCell(row, 'customer_tax_id', inv.customer_tax_id ?? inv.tax_id ?? inv.taxId ?? (inv.c?.tax_id ?? ''));

          setCell(row, 'item_name', it.item_name ?? it.name ?? it.description ?? '');
          setCell(row, 'item_unit', it.item_unit ?? it.unit ?? it.type ?? 1);

          // product_type / ประเภทสินค้า (insert "บริการ" by default, or use item-provided type)
          const productTypeValue = it.product_type ?? it.type ?? it.category ?? 'บริการ';
          setCell(row, 'product_type', productTypeValue);

          setCell(row, 'total_cost', it.total ?? it.price ?? inv.total_cost ?? inv.total ?? 0);

          const { taxCondition, vatValue } = computeTaxConditionAndVat(it, inv);
          setCell(row, 'tax_condition', taxCondition);
          setCell(row, 'vat', vatValue);

          setCell(row, 'check_vat', (inv.vat && Number(inv.vat) > 0) || (it.vat && Number(it.vat) > 0) ? 'รวมภาษี' : 'ไม่มีภาษี');

          row.commit();
          currentRowNum++;
        }
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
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

// Helper Functions
function findHeaderRow(worksheet, headerCandidates = []) {
  const candidateKeys = headerCandidates.map(normalize).filter(Boolean);
  let bestRow = 1;
  let bestMatchCount = 0;

  for (let r = 1; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    if (!row) continue;
    let matchCount = 0;
    row.eachCell((cell) => {
      const txt = normalize(cell && cell.value);
      if (!txt) return;
      for (const cand of candidateKeys) {
        if (txt.includes(cand) || cand.includes(txt)) {
          matchCount++;
          break;
        }
      }
    });
    if (matchCount > bestMatchCount) {
      bestMatchCount = matchCount;
      bestRow = r;
    }
    if (bestMatchCount >= Math.min(3, candidateKeys.length)) break;
  }

  if (bestMatchCount === 0) {
    console.warn('No obvious header row detected - defaulting to row 1. If your headers are in another row, add header label variants to fieldToHeader.');
  } else {
    console.log(`Detected header row ${bestRow} with ${bestMatchCount} matches`);
  }

  return bestRow;
}

function normalize(text) {
  if (text === undefined || text === null) return '';
  const s = (typeof text === 'object' && text.text) ? text.text : String(text);
  // keep latin letters, digits and Thai characters; remove other punctuation/whitespace
  return s.toString().trim().toLowerCase().replace(/[^a-z0-9ก-๙\u0E00-\u0E7Fa-z]/g, '');
}

function buildHeaderMap(headerRow) {
  const map = {};
  headerRow.eachCell((cell, colNumber) => {
    const key = normalize(cell && cell.value);
    if (key) map[key] = colNumber;
  });
  return map;
}

// Copies style and forces font color to black (ARGB 'FF000000')
function copyCellStyle(source, target) {
  if (!target) return;
  try {
    if (source && source.font) {
      target.font = { ...source.font };
    } else {
      target.font = target.font ? { ...target.font } : {};
    }
    if (source && source.alignment) target.alignment = { ...source.alignment };
    if (source && source.border) target.border = { ...source.border };
    if (source && source.fill) target.fill = { ...source.fill };
    if (source && source.numFmt) target.numFmt = source.numFmt;

    // Force font color to black for data cells
    target.font = { ...(target.font || {}), color: { argb: 'FF000000' } };
  } catch (e) {
    console.warn('Could not copy style or set font color:', e);
    try {
      target.font = { color: { argb: 'FF000000' } };
    } catch (_) {}
  }
}