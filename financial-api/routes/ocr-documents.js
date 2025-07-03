const express = require('express');
const router = express.Router();
const db = require('../db'); 

// GET /api/ocr-documents?documentType=thai_doc&q=optional
router.get('/', async (req, res) => {
  try {
    const { documentType, q } = req.query;
    const conditions = [];
    const values = [];

    if (documentType) {
      conditions.push('document_type = ?');
      values.push(documentType);
    }
    if (q) {
      conditions.push('filename LIKE ?');
      values.push(`%${q}%`);
    }

    const whereClause = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const [rows] = await db.promise().query(
      `SELECT id, filename, content, document_type, created_at FROM ocr_documents ${whereClause} ORDER BY created_at DESC`,
      values
    );
    res.json(rows);
  } catch (err) {
    console.error('Failed to fetch documents:', err);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

module.exports = router;
