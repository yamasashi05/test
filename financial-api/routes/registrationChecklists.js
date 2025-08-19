const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');


// 📌 GET: Pull checklist data
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { month } = req.query;
        if (!month) return res.status(400).json({ error: 'Missing month' });

        const [yearStr, monthStr] = month.split('-');
        const year = parseInt(yearStr, 10);
        const monthNum = parseInt(monthStr, 10);

        const [rows] = await db.promise().query(`
      SELECT c.*, h.id as header_id, h.company_id, h.year, h.month, h.invoice_by,
             cl.id as checklist_id, cl.item_type, cl.prepared_by, cl.invoice_free, cl.invoice_service, cl.start_time, cl.end_time, cl.time_gap, cl.remarks
      FROM registration_headers h
      JOIN companies c ON c.id = h.company_id
      LEFT JOIN registration_checklists cl ON cl.header_id = h.id
      WHERE h.year = ? AND h.month = ?
    `, [year, monthNum]);

        res.json(rows);
    } catch (err) {
        console.error('DB error:', err.sqlMessage || err);
        res.status(500).json({ error: 'Database error', detail: err.sqlMessage || err });
    }
});

// 📌 POST: เพิ่มหรืออัปเดต header + checklist
router.post('/', authenticateToken, async (req, res) => {
    const { company_id, month: monthString, item_type, prepared_by, invoice_free, invoice_service, invoice_by, remarks } = req.body;
    console.log(req.body)
    try {
        const [yearStr, monthStr] = (monthString || '').split('-');
        const year = parseInt(yearStr, 10);
        const month = parseInt(monthStr, 10);

        if (!company_id || !item_type || !year || !month) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // 🔎 ตรวจสอบ header
        const [[header]] = await db.promise().query(`
      SELECT * FROM registration_headers WHERE company_id = ? AND year = ? AND month = ?`, [company_id, year, month]);

        let header_id;
        if (!header) {
            const [result] = await db.promise().query(`
    INSERT INTO registration_headers (company_id, year, month, invoice_by)
    VALUES (?, ?, ?, ?)`, [company_id, year, month, invoice_by || '']);
            header_id = result.insertId;
            console.log('✅ Header created for', { company_id, year, month, header_id });
        } else {
            header_id = header.id;
            if (typeof invoice_by !== 'undefined' && invoice_by !== header.invoice_by) {
                await db.promise().query(`UPDATE registration_headers SET invoice_by = ? WHERE id = ?`, [invoice_by || '', header_id]);
                console.log('🔄 invoice_by updated on existing header_id:', header_id);
            }

        }

        console.log('🧾 Received:', {
            company_id, year, month, invoice_by
        });


        // 🔄 เพิ่มหรืออัปเดต checklist
        await db.promise().query(`
      INSERT INTO registration_checklists 
        (header_id, item_type, prepared_by, invoice_free, invoice_service, start_time, end_time, remarks) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)
      ON DUPLICATE KEY UPDATE 
        prepared_by = VALUES(prepared_by),
        invoice_free = VALUES(invoice_free),
        invoice_service = VALUES(invoice_service),
        remarks = VALUES(remarks)

    `, [
            header_id,
            item_type,
            prepared_by || '',
            invoice_free || '',
            invoice_service || '',
            remarks || ''
        ]);

        const io = req.app.get('io');
        io.emit('checklistUpdated', {
            company_id,
            item_type,
            action: 'add'
        });

        res.json({ success: true });
    } catch (err) {
        console.error('DB error:', err);
        res.status(500).json({ error: 'Database error', detail: err });
    }
});

// 📌 DELETE: ลบ checklist รายการเดียว
router.delete('/', authenticateToken, async (req, res) => {
    const { company_id, item_type, month: monthStr } = req.body;
    try {
        const [yearStr, monthNumStr] = (monthStr || '').split('-');
        const year = parseInt(yearStr, 10);
        const month = parseInt(monthNumStr, 10);

        if (!company_id || !item_type || !year || !month) {
            return res.status(400).json({ error: 'Missing or invalid fields' });
        }

        const [[header]] = await db.promise().query(`
      SELECT id FROM registration_headers WHERE company_id = ? AND year = ? AND month = ?`,
            [company_id, year, month]);

        if (!header) {
            return res.status(404).json({ error: 'Header not found' });
        }

        await db.promise().query(`
      DELETE FROM registration_checklists 
      WHERE header_id = ? AND item_type = ?`, [header.id, item_type]);

        const io = req.app.get('io');
        io.emit('checklistUpdated', {
            company_id,
            item_type,
            action: 'remove'
        });

        res.json({ message: 'Deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to delete item' });
    }
});
// 📌 GET: ดึง headers ของบริษัท
router.get('/headers/:company_id', authenticateToken, async (req, res) => {
    const { company_id } = req.params;
    try {
        const [rows] = await db.promise().query(`
      SELECT id as header_id, year, month, invoice_by 
      FROM registration_headers 
      WHERE company_id = ? 
      ORDER BY year DESC, month DESC`, [company_id]);
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// 📌 Start timer
router.post('/start', authenticateToken, async (req, res) => {
  const { company_id, item_type, month: monthStr } = req.body;
  try {
    const [yearStr, monthNumStr] = (monthStr || '').split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthNumStr, 10);

    if (!company_id || !item_type || !year || !month) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Find header
    const [[header]] = await db.promise().query(
      `SELECT id FROM registration_headers WHERE company_id = ? AND year = ? AND month = ?`,
      [company_id, year, month]
    );

    if (!header) {
      return res.status(404).json({ error: 'Header not found' });
    }

    // Generate timestamp in JS so we can return it directly
    const startTime = new Date();
    const offset = startTime.getTimezoneOffset() * 60000;
    const local = new Date(startTime.getTime() - offset).toISOString().slice(0, 19).replace('T', ' ');

    // Update or insert checklist with start_time
    await db.promise().query(`
      UPDATE registration_checklists
      SET start_time = '${local}', end_time = NULL
      WHERE header_id = ? AND item_type = ?
    `, [header.id, item_type]);

    res.json({ success: true, message: 'Timer started', start_time: local});
  } catch (err) {
    console.error('DB error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// 📌 Finish timer
router.post('/finish', authenticateToken, async (req, res) => {
  const { company_id, item_type, month: monthStr, start_time } = req.body;
  try {
    const [yearStr, monthNumStr] = (monthStr || '').split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthNumStr, 10);

    if (!company_id || !item_type || !year || !month) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Find header
    const [[header]] = await db.promise().query(
      `SELECT id FROM registration_headers WHERE company_id = ? AND year = ? AND month = ?`,
      [company_id, year, month]
    );

    if (!header) {
      return res.status(404).json({ error: 'Header not found' });
    }

    // Update checklist with end_time
    await db.promise().query(`
      UPDATE registration_checklists
      SET end_time = NOW()
      WHERE header_id = ? AND item_type = ? AND start_time = ?
    `, [header.id, item_type, start_time]);

    // Get the updated record
    const [[updated]] = await db.promise().query(
      `SELECT start_time, end_time
       FROM registration_checklists
       WHERE header_id = ? AND item_type = ? AND start_time = ?`,
      [header.id, item_type, start_time]
    );

    if (!updated) {
      return res.status(404).json({ error: 'Checklist not found' });
    }

    // Calculate time gap
    const startTime = new Date(updated.start_time);
    const offset = startTime.getTimezoneOffset() * 60000;
    const local = new Date(startTime.getTime() - offset).toISOString().slice(0, 19).replace('T', ' ');
    const endTime = new Date(updated.end_time);
    const endOffset = endTime.getTimezoneOffset() * 60000;
    const localEnd = new Date(endTime.getTime() - endOffset).toISOString().slice(0, 19).replace('T', ' ');
    const diffMs = endTime - startTime;
    const diffSec = Math.floor(diffMs / 1000);
    const hours = Math.floor(diffSec / 3600);
    const minutes = Math.floor((diffSec % 3600) / 60);
    const seconds = diffSec % 60;

    const duration = `${hours}h ${minutes}m ${seconds}s`;

    // Update checklist with time_gap
    await db.promise().query(`
      UPDATE registration_checklists
      SET time_gap = '${duration}'
      WHERE header_id = ? AND item_type = ? AND start_time = ? AND end_time = ?
    `, [header.id, item_type, start_time, updated.end_time]);

    res.json({ success: true, message: 'Timer stopped', start_time: local,
        end_time: localEnd, time_gap: duration });
  } catch (err) {
    console.error('DB error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// 📌 Manual Timer (start + finish in one go)
router.post('/manual-timer', authenticateToken, async (req, res) => {
  const { company_id, item_type, month: monthStr, start_time, end_time } = req.body;

  try {
    const [yearStr, monthNumStr] = (monthStr || '').split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthNumStr, 10);

    if (!company_id || !item_type || !year || !month || !start_time || !end_time) {
      return res.status(400).json({ error: 'Missing required fields (company_id, item_type, month, start_time, end_time)' });
    }

    // Find header
    const [[header]] = await db.promise().query(
      `SELECT id FROM registration_headers WHERE company_id = ? AND year = ? AND month = ?`,
      [company_id, year, month]
    );

    if (!header) {
      return res.status(404).json({ error: 'Header not found' });
    }

    // Calculate time gap
    const startTime = new Date(start_time);
    const endTime = new Date(end_time);
    if (endTime < startTime) {
      return res.status(400).json({ error: 'end_time cannot be before start_time' });
    }

    const diffMs = endTime - startTime;
    const diffSec = Math.floor(diffMs / 1000);
    const hours = Math.floor(diffSec / 3600);
    const minutes = Math.floor((diffSec % 3600) / 60);
    const seconds = diffSec % 60;
    const duration = `${hours}h ${minutes}m ${seconds}s`;

    // Update checklist with manual times
    await db.promise().query(`
      UPDATE registration_checklists
      SET start_time = ?, end_time = ?, time_gap = ?
      WHERE header_id = ? AND item_type = ?
    `, [start_time, end_time, duration, header.id, item_type]);

    res.json({
      success: true,
      message: 'Manual timer saved',
      start_time,
      end_time,
      time_gap: duration
    });
  } catch (err) {
    console.error('DB error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});


module.exports = router;
