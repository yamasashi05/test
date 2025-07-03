const express = require('express');
const router = express.Router();
const db = require('../db');
const XLSX = require('xlsx');

// GET: รายการ ocr_credit_docs ทั้งหมด
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM ocr_credit_docs ORDER BY id DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error('Failed to fetch ocr_credit_docs:', err);
    res.status(500).json({ error: 'Database query failed' });
  }
});

// GET: Export jsonraw to Excel
router.get('/:id/jsonraw/export', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT jsonraw, filename FROM ocr_credit_docs WHERE id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });

    const json = rows[0].jsonraw;
    const filename = rows[0].filename.replace(/\.[^/.]+$/, '');
    const worksheet = XLSX.utils.json_to_sheet([json]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'JSONRaw');

    const filepath = `./temp/${filename}_jsonraw.xlsx`;
    XLSX.writeFile(workbook, filepath);
    res.download(filepath, `${filename}_jsonraw.xlsx`, () => {
      require('fs').unlinkSync(filepath);
    });
  } catch (err) {
    console.error('Failed to export jsonraw:', err);
    res.status(500).json({ error: 'Export failed' });
  }
});

module.exports = router;
