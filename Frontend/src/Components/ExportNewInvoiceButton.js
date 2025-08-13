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
        invoice_date: ['วันที่', 'date', 'invoice date'],
        customer_name: ['ชื่อลูกค้า', 'customer name', 'name'],
        customer_address: ['ที่อยู่', 'address', 'customer address', 'c.address'],
        customer_tax_id: ['เลขผู้เสียภาษี', 'tax id', 'tax_id', 'taxid', 'id ภาษี'],
        item_name: ['ชื่อสินค้า', 'item', 'item name', 'description'],
        item_unit: ['ประเภทสินค้า', 'unit', 'item unit', 'จำนวน'],
        total_cost: ['รวม', 'total', 'total cost', 'amount'],
        check_vat: ['รวมภาษี', 'vat included', 'vat check', 'รวม ภาษี'],
        vat: ['อัตราภาษี', 'vat', 'vat %', 'vat rate']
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
        for (const cand of candidates) {
          const candKey = normalize(cand);
          if (headerMap[candKey]) return headerMap[candKey];
          for (const headerKey in headerMap) {
            if (headerKey.includes(candKey) || candKey.includes(headerKey)) {
              return headerMap[headerKey];
            }
          }
        }
        const fallbackKey = normalize(field);
        for (const headerKey in headerMap) {
          if (headerKey.includes(fallbackKey) || fallbackKey.includes(headerKey)) return headerMap[headerKey];
        }
        console.warn(`❌ No column found for field: ${field}. Tried candidates:`, candidates);
        return null;
      };

      const setCell = (row, field, value) => {
        const col = getColumn(field);
        if (!col) return;
        const cell = row.getCell(col);
        cell.value = value ?? '';
        const source = sampleDataRow.getCell(col);
        copyCellStyle(source, cell);
      };

      for (const inv of selectedInvoices) {
        const invoiceItems = items[inv.id] || [];
        const rowsToAdd = invoiceItems.length > 0 ? invoiceItems : [{ item_name: '', item_unit: 1 }];

        for (const it of rowsToAdd) {
          const row = worksheet.getRow(currentRowNum);

          setCell(row, 'invoice_id', inv.invoice_id ?? inv.invoiceNumber ?? inv.number ?? '');
          setCell(row, 'invoice_date', inv.invoice_date ?? inv.date ?? '');
          setCell(row, 'customer_name', inv.customer_name ?? inv.name ?? '');
          setCell(row, 'customer_address', inv.customer_address ?? inv.address ?? inv.c?.address ?? '');
          setCell(row, 'customer_tax_id', inv.customer_tax_id ?? inv.tax_id ?? inv.taxId ?? (inv.c?.tax_id ?? ''));
          setCell(row, 'item_name', it.item_name ?? it.name ?? it.description ?? '');
          setCell(row, 'item_unit', it.item_unit ?? it.unit ?? it.type ?? 1);
          setCell(row, 'total_cost', it.total ?? it.price ?? inv.total_cost ?? inv.total ?? '');
          setCell(row, 'check_vat', (inv.vat && Number(inv.vat) > 0) || (it.vat && Number(it.vat) > 0) ? 'รวมภาษี' : 'ไม่มีภาษี');
          setCell(row, 'vat', it.vat_rate ?? it.vat ?? inv.vat ?? 0);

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
    // copy font, alignment, border, fill, numFmt where available
    if (source && source.font) {
      target.font = { ...source.font };
    } else {
      // ensure target has a font object so we can set color
      target.font = target.font ? { ...target.font } : {};
    }
    if (source && source.alignment) target.alignment = { ...source.alignment };
    if (source && source.border) target.border = { ...source.border };
    if (source && source.fill) target.fill = { ...source.fill };
    if (source && source.numFmt) target.numFmt = source.numFmt;

    // Force font color to black for data cells
    // ARGB format: 'FF' (alpha) + '000000' (black)
    target.font = { ...(target.font || {}), color: { argb: 'FF000000' } };
  } catch (e) {
    console.warn('Could not copy style or set font color:', e);
    // Ensure minimum: set black font if something went wrong
    try {
      target.font = { color: { argb: 'FF000000' } };
    } catch (_) {
      // ignore
    }
  }
}