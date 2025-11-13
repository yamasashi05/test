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
      if (Array.isArray(documentType)) {
        conditions.push(`document_type IN (${documentType.map(() => '?').join(', ')})`);
        values.push(...documentType);
      } else {
        conditions.push('document_type = ?');
        values.push(documentType);
      }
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

// DELETE /api/ocr-documents/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: 'Document id is required' });
    }

    const [result] = await db.promise().query(
      'DELETE FROM ocr_documents WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Failed to delete OCR document:', err);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

module.exports = router;
