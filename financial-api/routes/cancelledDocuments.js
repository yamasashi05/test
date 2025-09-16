'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// GET /api/cancelled-documents
// Unified cancelled documents list with optional type filtering
// Query params:
// - company_id (required)
// - team_id (required)
// - page, limit (optional, defaults 1,25)
// - type: 'quotation' | 'invoice' (optional)
router.get('/', authenticateToken, async (req, res) => {
  const { company_id, team_id } = req.query;
  const page = parseInt(req.query.page || '1', 10);
  const limit = parseInt(req.query.limit || '25', 10);
  const type = (req.query.type || '').toString().toLowerCase();

  if (!company_id) return res.status(400).json({ error: 'company_id is required' });
  if (!team_id) return res.status(400).json({ error: 'team_id is required' });

  try {
    // Ensure user is in the team
    const [check] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [req.user.id, team_id]
    );
    if (check.length === 0) {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดูทีมนี้' });
    }

    const offset = (page - 1) * limit;

    // If type is specified, query that archive table only
    if (type === 'quotation') {
      const [rows] = await db.promise().query(
        `SELECT 
           'quotation' AS doc_type,
           cq.id AS cancelled_id,
           cq.orig_quotation_id AS orig_id,
           cq.company_id, cq.team_id,
           cq.quotation_no AS ref,
           cq.quotation_date AS doc_date,
           cq.customer_name,
           cq.subtotal, cq.discount, cq.vat, cq.total,
           cq.quotation_status, cq.invoice_status, cq.is_invoice,
           cq.cancelled_by, cq.cancelled_reason,
           cq.cancelled_at,
           DATE_FORMAT(DATE_ADD(cq.cancelled_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS cancelled_at_th
         FROM cancelled_quotations cq
         WHERE cq.company_id = ? AND cq.team_id = ?
         ORDER BY cq.cancelled_at DESC
         LIMIT ? OFFSET ?`,
        [company_id, team_id, limit, offset]
      );
      const [[count]] = await db.promise().query(
        'SELECT COUNT(*) AS total FROM cancelled_quotations WHERE company_id = ? AND team_id = ?',
        [company_id, team_id]
      );
      return res.json({ data: rows, total: count.total || 0, page, limit });
    }

    if (type === 'invoice') {
      const [rows] = await db.promise().query(
        `SELECT 
           'invoice' AS doc_type,
           ci.id AS cancelled_id,
           ci.orig_invoice_id AS orig_id,
           ci.company_id, ci.team_id,
           ci.invoice_ref AS ref,
           ci.invoice_date AS doc_date,
           ci.customer_name,
           ci.subtotal, ci.discount, ci.vat, ci.total,
           ci.quotation_status, ci.invoice_status, ci.is_invoice,
           ci.cancelled_by, ci.cancelled_reason,
           ci.cancelled_at,
           DATE_FORMAT(DATE_ADD(ci.cancelled_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS cancelled_at_th
         FROM cancelled_invoices ci
         WHERE ci.company_id = ? AND ci.team_id = ?
         ORDER BY ci.cancelled_at DESC
         LIMIT ? OFFSET ?`,
        [company_id, team_id, limit, offset]
      );
      const [[count]] = await db.promise().query(
        'SELECT COUNT(*) AS total FROM cancelled_invoices WHERE company_id = ? AND team_id = ?',
        [company_id, team_id]
      );
      return res.json({ data: rows, total: count.total || 0, page, limit });
    }

    // Combined list when no type is specified
    const [rows] = await db.promise().query(
      `SELECT * FROM (
         SELECT 
           'quotation' AS doc_type,
           cq.id AS cancelled_id,
           cq.orig_quotation_id AS orig_id,
           cq.company_id, cq.team_id,
           cq.quotation_no AS ref,
           cq.quotation_date AS doc_date,
           cq.customer_name,
           cq.subtotal, cq.discount, cq.vat, cq.total,
           cq.quotation_status, cq.invoice_status, cq.is_invoice,
           cq.cancelled_by, cq.cancelled_reason,
           cq.cancelled_at,
           DATE_FORMAT(DATE_ADD(cq.cancelled_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS cancelled_at_th
         FROM cancelled_quotations cq
         WHERE cq.company_id = ? AND cq.team_id = ?
         UNION ALL
         SELECT 
           'invoice' AS doc_type,
           ci.id AS cancelled_id,
           ci.orig_invoice_id AS orig_id,
           ci.company_id, ci.team_id,
           ci.invoice_ref AS ref,
           ci.invoice_date AS doc_date,
           ci.customer_name,
           ci.subtotal, ci.discount, ci.vat, ci.total,
           ci.quotation_status, ci.invoice_status, ci.is_invoice,
           ci.cancelled_by, ci.cancelled_reason,
           ci.cancelled_at,
           DATE_FORMAT(DATE_ADD(ci.cancelled_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS cancelled_at_th
         FROM cancelled_invoices ci
         WHERE ci.company_id = ? AND ci.team_id = ?
       ) x
       ORDER BY x.cancelled_at DESC
       LIMIT ? OFFSET ?`,
      [company_id, team_id, company_id, team_id, limit, offset]
    );

    const [[qCount]] = await db.promise().query(
      'SELECT COUNT(*) AS total FROM cancelled_quotations WHERE company_id = ? AND team_id = ?',
      [company_id, team_id]
    );
    const [[iCount]] = await db.promise().query(
      'SELECT COUNT(*) AS total FROM cancelled_invoices WHERE company_id = ? AND team_id = ?',
      [company_id, team_id]
    );

    return res.json({ data: rows, total: (qCount.total || 0) + (iCount.total || 0), page, limit });
  } catch (err) {
    console.error('❌ GET /api/cancelled-documents error:', err);
    return res.status(500).json({ error: 'Failed to fetch cancelled documents' });
  }
});

// GET /api/cancelled-documents/quotations — only cancelled quotations
router.get('/quotations', authenticateToken, async (req, res) => {
  const { company_id, team_id } = req.query;
  const page = parseInt(req.query.page || '1', 10);
  const limit = parseInt(req.query.limit || '25', 10);

  if (!company_id) return res.status(400).json({ error: 'company_id is required' });
  if (!team_id) return res.status(400).json({ error: 'team_id is required' });

  try {
    const [check] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [req.user.id, team_id]
    );
    if (check.length === 0) return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดูทีมนี้' });

    const offset = (page - 1) * limit;
    const [rows] = await db.promise().query(
      `SELECT 
         cq.*,
         DATE_FORMAT(DATE_ADD(cq.cancelled_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS cancelled_at_th
       FROM cancelled_quotations cq
       WHERE cq.company_id = ? AND cq.team_id = ?
       ORDER BY cq.cancelled_at DESC
       LIMIT ? OFFSET ?`,
      [company_id, team_id, limit, offset]
    );
    const [[count]] = await db.promise().query(
      'SELECT COUNT(*) AS total FROM cancelled_quotations WHERE company_id = ? AND team_id = ?',
      [company_id, team_id]
    );
    res.json({ data: rows, total: count.total || 0, page, limit });
  } catch (err) {
    console.error('❌ GET /api/cancelled-documents/quotations error:', err);
    res.status(500).json({ error: 'Failed to fetch cancelled quotations' });
  }
});

// GET /api/cancelled-documents/invoices — only cancelled invoices
router.get('/invoices', authenticateToken, async (req, res) => {
  const { company_id, team_id } = req.query;
  const page = parseInt(req.query.page || '1', 10);
  const limit = parseInt(req.query.limit || '25', 10);

  if (!company_id) return res.status(400).json({ error: 'company_id is required' });
  if (!team_id) return res.status(400).json({ error: 'team_id is required' });

  try {
    const [check] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [req.user.id, team_id]
    );
    if (check.length === 0) return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดูทีมนี้' });

    const offset = (page - 1) * limit;
    const [rows] = await db.promise().query(
      `SELECT 
         ci.*,
         DATE_FORMAT(DATE_ADD(ci.cancelled_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS cancelled_at_th
       FROM cancelled_invoices ci
       WHERE ci.company_id = ? AND ci.team_id = ?
       ORDER BY ci.cancelled_at DESC
       LIMIT ? OFFSET ?`,
      [company_id, team_id, limit, offset]
    );
    const [[count]] = await db.promise().query(
      'SELECT COUNT(*) AS total FROM cancelled_invoices WHERE company_id = ? AND team_id = ?',
      [company_id, team_id]
    );
    res.json({ data: rows, total: count.total || 0, page, limit });
  } catch (err) {
    console.error('❌ GET /api/cancelled-documents/invoices error:', err);
    res.status(500).json({ error: 'Failed to fetch cancelled invoices' });
  }
});

module.exports = router;
