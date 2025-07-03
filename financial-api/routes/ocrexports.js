// ✅ Export API รองรับ Template Mapping และ HeaderRow พร้อมกำหนด startRow จากฝั่ง client
const ExcelJS = require('exceljs');
const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../db');

// 🔧 Template Defaults และ Mapping ตั้งต้น
const defaultTemplates = {
  invoice: {
    file: 'Inv_template.xlsx',
    startRow: 6,
    mapping: {
      A: 'invoice_id',
      B: 'invoice_date',
      C: 'customer_name',
      D: 'customer_address',
      E: 'customer_tax_id',
      F: '',
      G: '',
      H: '',
      I: '',
      J: '',
      K: 'discount',
      L: '',
      M: '',
      N: '',
      O: ''
    }
  },
  expense: {
    file: 'ExpenseTemplate.xlsx',
    startRow: 3,
    mapping: {
      A: 'invoice_id',
      B: 'invoice_date',
      C: 'issuer_name',
      D: 'issuer_address',
      E: 'issuer_tax_id',
      F: '',
      G: '',
      H: '',
      I: '',
      J: 'grand_total',
      K: 'discount',
      L: '',
      M: '',
      N: '',
      O: '',
      T: 'invoice_book'
    }
  }
};

// 🔠 แปลงเลขคอลัมน์เป็นตัวอักษร (1 -> A, 27 -> AA)
function columnNumberToLetter(column) {
  let letter = '';
  while (column > 0) {
    let temp = (column - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    column = Math.floor((column - 1) / 26);
  }
  return letter;
}

const upload = multer({ dest: 'uploads/' });

// ✅ Save Mapping Preset
router.post('/save-mapping', async (req, res) => {
  try {
    const { name, mapping } = req.body;
    if (!name || !mapping || typeof mapping !== 'object') {
      return res.status(400).json({ error: 'Invalid mapping format' });
    }
    await db.promise().query(
      'INSERT INTO export_mapping_presets (name, mapping_json) VALUES (?, ?)',
      [name, JSON.stringify(mapping)]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Save mapping failed:', err);
    res.status(500).json({ error: 'Save mapping failed' });
  }
});

// ✅ Load Mapping Presets
router.get('/mapping-presets', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT id, name, mapping_json FROM export_mapping_presets ORDER BY id DESC'
    );
    res.json({ presets: rows });
  } catch (err) {
    console.error('Load mapping presets failed:', err);
    res.status(500).json({ error: 'Load mapping presets failed' });
  }
});

// ✅ Export
router.post('/export', upload.single('templateFile'), async (req, res) => {
  try {
    const { ids, template, row, startRow, mapping } = req.body;
    const parsedIds = JSON.parse(ids);
    const parsedMapping = JSON.parse(mapping);
    if (!Array.isArray(parsedIds) || parsedIds.length === 0) {
      return res.status(400).json({ error: 'No IDs provided for export' });
    }

    const templateDef = defaultTemplates[template] || defaultTemplates.invoice;
    const templatePath = req.file
      ? path.join(__dirname, '../', req.file.path)
      : path.join(__dirname, '../template', templateDef.file);
    const actualStartRow = parseInt(startRow) || templateDef.startRow;
    const columnMap = parsedMapping || templateDef.mapping;

    const placeholders = parsedIds.map(() => '?').join(',');
    const [invoices] = await db.promise().query(
      `SELECT * FROM ocr_invoices WHERE id IN (${placeholders}) ORDER BY id DESC`,
      parsedIds
    );
    const [items] = await db.promise().query(
      `SELECT * FROM ocr_invoice_items WHERE invoice_id IN (${placeholders}) ORDER BY invoice_id, item_no`,
      parsedIds
    );

    const itemsMap = {};
    for (const item of items) {
      if (!itemsMap[item.invoice_id]) itemsMap[item.invoice_id] = [];
      itemsMap[item.invoice_id].push(item);
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    const sheet = workbook.getWorksheet(1);

    let currentRow = actualStartRow;
    for (const invoice of invoices) {
      const itemList = itemsMap[invoice.id] || [{}];

      for (const item of itemList) {
        const row = sheet.getRow(currentRow);
        for (const [col, field] of Object.entries(columnMap)) {
          if (!col || !field) continue;
          const value = item[field] ?? invoice[field] ?? row.getCell(col).value;
          row.getCell(col).value = value;
        }
        row.commit();
        currentRow++;
      }
    }

    const exportPath = path.join(__dirname, '../ocr_invoice_template_filled.xlsx');
    await workbook.xlsx.writeFile(exportPath);
    res.download(exportPath, 'exported_template.xlsx', () => {
      fs.unlinkSync(exportPath);
      if (req.file) fs.unlinkSync(templatePath);
    });
  } catch (err) {
    console.error('Export failed:', err);
    res.status(500).json({ error: 'Export failed' });
  }
});

// ✅ Header reader
router.post('/headers', upload.single('templateFile'), async (req, res) => {
  try {
    const { template, row } = req.body;
    const templateDef = defaultTemplates[template] || defaultTemplates.invoice;
    const templatePath = req.file
      ? path.join(__dirname, '../', req.file.path)
      : path.join(__dirname, '../template', templateDef.file);
    const headerRow = parseInt(row) || templateDef.startRow - 1;

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    const sheet = workbook.getWorksheet(1);

    const rowData = sheet.getRow(headerRow);
    const headers = [];

    rowData.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const colLetter = columnNumberToLetter(colNumber);
      headers.push({ col: colLetter, name: cell.value?.richText ? cell.value.richText.map(rt => rt.text).join('') : cell.value || '' });
    });

    if (req.file) fs.unlinkSync(templatePath);
    res.json({ headers, mapping: templateDef.mapping });
  } catch (err) {
    console.error('Failed to read headers:', err);
    res.status(500).json({ error: 'Failed to read template headers' });
  }
});

// ✅ Preview
router.post('/preview', async (req, res) => {
  try {
    const { ids, template, mapping } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'No IDs provided' });
    }

    const templateDef = defaultTemplates[template] || defaultTemplates.invoice;
    const headerKeys = Object.keys(mapping || templateDef.mapping);

    const placeholders = ids.map(() => '?').join(',');
    const [invoices] = await db.promise().query(
      `SELECT * FROM ocr_invoices WHERE id IN (${placeholders}) ORDER BY id DESC`,
      ids
    );
    const [items] = await db.promise().query(
      `SELECT * FROM ocr_invoice_items WHERE invoice_id IN (${placeholders}) ORDER BY invoice_id, item_no`,
      ids
    );

    const itemsMap = {};
    for (const item of items) {
      if (!itemsMap[item.invoice_id]) itemsMap[item.invoice_id] = [];
      itemsMap[item.invoice_id].push(item);
    }

    const preview = [];

    for (const invoice of invoices) {
      const itemList = itemsMap[invoice.id] || [{}];

      for (const item of itemList) {
        const row = {};
        for (const col of headerKeys) {
          const field = mapping[col];
          row[col] = item[field] ?? invoice[field] ?? '';
        }
        preview.push(row);
        if (preview.length >= 5) break;
      }
      if (preview.length >= 5) break;
    }

    res.json({ preview, mapping: templateDef.mapping });
  } catch (err) {
    console.error('Preview failed:', err);
    res.status(500).json({ error: 'Preview failed' });
  }
});

router.post('/export-invoice-only', upload.single('templateFile'), async (req, res) => {
  try {
    const { ids, template, startRow, mapping } = req.body;
    const parsedIds = JSON.parse(ids);
    const parsedMapping = JSON.parse(mapping);
    if (!Array.isArray(parsedIds) || parsedIds.length === 0) {
      return res.status(400).json({ error: 'No IDs provided for export' });
    }

    const templateDef = defaultTemplates[template] || defaultTemplates.invoice;
    const templatePath = req.file
      ? path.join(__dirname, '../', req.file.path)
      : path.join(__dirname, '../template', templateDef.file);
    const actualStartRow = parseInt(startRow) || templateDef.startRow;
    const columnMap = parsedMapping || templateDef.mapping;

    const placeholders = parsedIds.map(() => '?').join(',');
    const [invoices] = await db.promise().query(
      `SELECT * FROM ocr_invoices WHERE id IN (${placeholders}) ORDER BY id DESC`,
      parsedIds
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    const sheet = workbook.getWorksheet(1);

    let currentRow = actualStartRow;
    for (const invoice of invoices) {
      const row = sheet.getRow(currentRow);
      for (const [col, field] of Object.entries(columnMap)) {
        if (!col || !field) continue;
        const value = invoice[field] ?? row.getCell(col).value;
        row.getCell(col).value = value;
      }
      row.commit();
      currentRow++;
    }

    const exportPath = path.join(__dirname, '../ocr_invoice_template_filled.xlsx');
    await workbook.xlsx.writeFile(exportPath);
    res.download(exportPath, 'exported_invoice_only.xlsx', () => {
      fs.unlinkSync(exportPath);
      if (req.file) fs.unlinkSync(templatePath);
    });
  } catch (err) {
    console.error('Export invoice only failed:', err);
    res.status(500).json({ error: 'Export invoice only failed' });
  }
});
module.exports = router;
