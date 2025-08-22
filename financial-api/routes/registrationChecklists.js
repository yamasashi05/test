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
      SELECT c.*, h.id as header_id, h.company_id, h.year, h.month, h.invoice_by, h.prepared_date,
             cl.id as checklist_id, cl.item_type, cl.prepared_by, cl.invoice_fee, cl.invoice_service, cl.start_time, cl.end_time, cl.time_gap, cl.remarks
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

// 📌 GET: Fetch checklist summary with header + checklist data
router.get('/summary', authenticateToken, async (req, res) => {
  try {
    const { company_id, month, item_type } = req.query;

    if (!company_id || !month || !item_type) {
      return res.status(400).json({ error: 'Missing required query params (company_id, month, item_type)' });
    }

    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);

    const [rows] = await db.promise().query(
      `
      SELECT 
        h.prepared_date,
        h.invoice_by,
        c.prepared_by,
        c.invoice_fee,
        c.invoice_service,
        c.remarks,
        c.start_time,
        c.end_time,
        c.time_gap
      FROM registration_checklists c
      JOIN registration_headers h 
        ON c.header_id = h.id
      WHERE h.company_id = ? 
        AND c.item_type = ? 
        AND h.year = ? 
        AND h.month = ?
      `,
      [company_id, item_type, year, monthNum]
    );

    if (rows.length === 0) {
      return res.status(200).json({
        prepared_date: null,
        invoice_by: null,
        prepared_by: null,
        invoice_fee: null,
        invoice_service: null,
        remarks: null,
        start_time: null,
        end_time: null,
        time_gap: null
      });
    }

    // ✅ Ensure all fields exist and default to null if missing
    const summary = rows.map(row => ({
      prepared_date: row.prepared_date ?? null,
      invoice_by: row.invoice_by ?? null,
      prepared_by: row.prepared_by ?? null,
      invoice_fee: row.invoice_fee ?? null,
      invoice_service: row.invoice_service ?? null,
      remarks: row.remarks ?? null,
      start_time: row.start_time ?? null,
      end_time: row.end_time ?? null,
      time_gap: row.time_gap ?? null
    }));

    res.json(summary);
  } catch (err) {
    console.error('Error fetching checklist summary:', err.sqlMessage || err.message);
    res.status(500).json({ error: err.sqlMessage || err.message });
  }
});





router.get('/summary/prepared-date', authenticateToken, async (req, res) => {
  try {
    let { company_id, month, item_type, prepared_date } = req.query;

    if (!company_id || !month || !item_type || !prepared_date) {
      return res.status(400).json({ error: 'Missing required query params (company_id, month, item_type, prepared_date)' });
    }

    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);
    const preparedDate = parseMySQLDate(prepared_date); // Ensure date is in correct format

    const [rows] = await db.promise().query(
      `
      SELECT 
        h.invoice_by,
        c.prepared_by,
        c.invoice_fee,
        c.invoice_service,
        c.remarks,
        c.start_time,
        c.end_time,
        c.time_gap
      FROM registration_checklists c
      JOIN registration_headers h 
        ON c.header_id = h.id
      WHERE h.company_id = ? 
        AND c.item_type = ? 
        AND h.year = ? 
        AND h.month = ?
        AND h.prepared_date = ?
      `,
      [company_id, item_type, year, monthNum, preparedDate]
    );

    if (rows.length === 0) {
      // ✅ Always return array with one "empty" object
      summary = [{
        prepared_date: preparedDate,
        invoice_by: null,
        prepared_by: null,
        invoice_fee: null,
        invoice_service: null,
        remarks: null,
        start_time: null,
        end_time: null,
        time_gap: null
      }];
    } else {
      summary = rows.map(row => ({
        prepared_date: preparedDate,
        invoice_by: row.invoice_by ?? null,
        prepared_by: row.prepared_by ?? null,
        invoice_fee: row.invoice_fee ?? null,
        invoice_service: row.invoice_service ?? null,
        remarks: row.remarks ?? null,
        start_time: row.start_time ?? null,
        end_time: row.end_time ?? null,
        time_gap: row.time_gap ?? null
      }));
    }

    res.json(summary);
  } catch (err) {
    console.error('Error fetching checklist summary:', err.sqlMessage || err.message);
    res.status(500).json({ error: err.sqlMessage || err.message });
  }
});


// Helper function to parse MySQL time format "HH:MM:SS" into a Date object
function parseMySQLTime(timeStr){
  const [hours, minutes, seconds] = timeStr.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, seconds, 0);
  return date;
}

// Helper function to parse MySQL date format "YYYY-MM-DD" into a Date object
function parseMySQLDate(dateStr) {
  if (!dateStr) return null;

  // 🔹 Convert to string if it's a Date object
  if (dateStr instanceof Date) {
    const y = dateStr.getFullYear();
    const mo = String(dateStr.getMonth() + 1).padStart(2, '0');
    const d = String(dateStr.getDate()).padStart(2, '0');
    return `${y}-${mo}-${d}`;
  }

  // 🔹 Make sure it's a string
  if (typeof dateStr !== 'string') {
    dateStr = String(dateStr);
  }

  // Already yyyy-mm-dd
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

  // dd/mm/yyyy
  const m = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const d = m[1].padStart(2, '0');
    const mo = m[2].padStart(2, '0');
    const y = m[3];
    return `${y}-${mo}-${d}`;
  }

  // yyyy-mm-ddTHH:mm:ss or with ms/Z
  if (/^\d{4}-\d{2}-\d{2}T/.test(dateStr)) {
    return dateStr.slice(0, 10);
  }

  // LAST RESORT: try Date parsing but use local, not UTC
  const dt = new Date(dateStr);
  if (!isNaN(dt)) {
    const y = dt.getFullYear();
    const mo = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${mo}-${d}`;
  }

  // If unknown format, just return as-is
  return dateStr;
}



// 📌 POST: เพิ่มหรืออัปเดต header + checklist
router.post('/', authenticateToken, async (req, res) => {
    const { company_id, item_type, month: monthString, invoice_by, prepared_by, prepared_date, remarks, invoice_fee, invoice_service, start_time, end_time, time_gap } = req.body;
    const preparedDate = parseMySQLDate(prepared_date); // Ensure date is in correct format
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
      SELECT * FROM registration_headers WHERE company_id = ? AND year = ? AND month = ? AND prepared_date = ?`, 
      [company_id, year, month, preparedDate]);

        let header_id;
        if (!header) {
            const [result] = await db.promise().query(`
    INSERT INTO registration_headers (company_id, year, month, invoice_by, prepared_date)
    VALUES (?, ?, ?, ?, ?)`, [company_id, year, month, invoice_by || '', preparedDate]);
            header_id = result.insertId;
            console.log('✅ Header created for', { company_id, year, month, header_id });
        } else {
            header_id = header.id;
            if ((typeof invoice_by !== 'undefined' && invoice_by !== header.invoice_by) || 
            (typeof preparedDate !== 'undefined' && preparedDate !== header.preparedDate)) {
                await db.promise().query(`UPDATE registration_headers SET invoice_by = ?, prepared_date = ? WHERE id = ?`,
                   [invoice_by || '', preparedDate || '', header_id]);
                console.log('🔄 invoice_by and prepared_date updated on existing header_id:', header_id);
            }

        }

        console.log('🧾 Received:', {
            company_id, year, month, invoice_by
        });


        // 🔄 เพิ่มหรืออัปเดต checklist
        await db.promise().query(`
      INSERT INTO registration_checklists 
        (header_id, item_type, prepared_by, invoice_fee, invoice_service, start_time, end_time, time_gap, remarks) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        item_type = VALUES(item_type), 
        prepared_by = VALUES(prepared_by),
        invoice_fee = VALUES(invoice_fee),
        invoice_service = VALUES(invoice_service),
        start_time = VALUES(start_time),
        end_time = VALUES(end_time),
        time_gap = VALUES(time_gap),
        remarks = VALUES(remarks)

    `, [
            header_id,
            item_type,
            prepared_by || '',
            invoice_fee || '',
            invoice_service || '',
            start_time || null,
            end_time || null,
            time_gap || null,
            remarks || ''
        ]);

        const io = req.app.get('io');
        io.emit('checklistUpdated', {
            company_id,
            item_type,
            action: 'add'
        });

        res.json({ success: true,
                    message: 'Saved checklist successfully',
                    prepared_date: preparedDate,
                  });
    } catch (err) {
        console.error('DB error:', err);
        res.status(500).json({ error: 'Database error', detail: err.message });
    }
});

// 📌 DELETE: ลบ checklist รายการเดียว
router.post('/delete', authenticateToken, async (req, res) => {
    const { company_id, item_type, month: monthStr, prepared_date } = req.body;
    try {
        const [yearStr, monthNumStr] = (monthStr || '').split('-');
        const year = parseInt(yearStr, 10);
        const month = parseInt(monthNumStr, 10);
        const preparedDate = parseMySQLDate(prepared_date);

        if (!company_id || !item_type || !year || !month) {
            return res.status(400).json({ error: 'Missing or invalid fields' });
        }

        const [[header]] = await db.promise().query(`
      SELECT id FROM registration_headers WHERE company_id = ? AND year = ? AND month = ? AND prepared_date = ?`,
            [company_id, year, month, preparedDate]);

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
  try {
    // Generate current local time
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    const local = new Date(now.getTime() - offset)
      .toISOString()
      .slice(11, 19); // hh:mm:ss

    res.json({
      success: true,
      message: 'Timer started',
      start_time: local
    });
  } catch (err) {
    console.error('Timer error:', err);
    res.status(500).json({ error: 'Timer error' });
  }
});

// 📌 Finish timer
// 📌 Finish timer (no DB update)
router.post('/finish', authenticateToken, async (req, res) => {
  const { start_time } = req.body; // <-- we need start_time from client since we won't fetch it from DB

  try {
    if (!start_time) {
      return res.status(400).json({ error: 'Missing start_time' });
    }

    // Parse times
    const startTime = parseMySQLTime(start_time);
    const endTime = new Date(); // current time
    
    const offsetStart = startTime.getTimezoneOffset() * 60000;
    const localStart = new Date(startTime.getTime() - offsetStart)
      .toISOString()
      .slice(11, 19);

    const offsetEnd = endTime.getTimezoneOffset() * 60000;
    const localEnd = new Date(endTime.getTime() - offsetEnd)
      .toISOString()
      .slice(11, 19);

    // Calculate duration
    const diffMs = endTime - startTime;
    const diffSec = Math.floor(diffMs / 1000);
    const hours = Math.floor(diffSec / 3600);
    const minutes = Math.floor((diffSec % 3600) / 60);
    const seconds = diffSec % 60;

    const duration = `${hours}h ${minutes}m ${seconds}s`;

    res.json({
      success: true,
      message: 'Timer stopped',
      start_time: localStart,
      end_time: localEnd,
      time_gap: duration
    });
  } catch (err) {
    console.error('Timer error:', err);
    res.status(500).json({ error: 'Timer calculation error' });
  }
});


// 📌 Manual Timer (start + finish in one go, no DB update)
router.post('/manual-timer', authenticateToken, async (req, res) => {
  const { start_time, end_time } = req.body;

  try {
    if (!start_time || !end_time) {
      return res.status(400).json({ error: 'Missing required fields (start_time, end_time)' });
    }

    const startTime = parseMySQLTime(start_time);
    const endTime = parseMySQLTime(end_time);

    if (endTime < startTime) {
      return res.status(400).json({ error: 'end_time cannot be before start_time' });
    }

    // Convert to local
    const offsetStart = startTime.getTimezoneOffset() * 60000;
    const localStart = new Date(startTime.getTime() - offsetStart)
      .toISOString()
      .slice(11, 19);

    const offsetEnd = endTime.getTimezoneOffset() * 60000;
    const localEnd = new Date(endTime.getTime() - offsetEnd)
      .toISOString()
      .slice(11, 19);

    // Duration
    const diffMs = endTime - startTime;
    const diffSec = Math.floor(diffMs / 1000);
    const hours = Math.floor(diffSec / 3600);
    const minutes = Math.floor((diffSec % 3600) / 60);
    const seconds = diffSec % 60;
    const duration = `${hours}h ${minutes}m ${seconds}s`;

    res.json({
      success: true,
      message: 'Manual timer calculated',
      start_time: localStart,
      end_time: localEnd,
      time_gap: duration
    });
  } catch (err) {
    console.error('Timer error:', err);
    res.status(500).json({ error: 'Timer calculation error' });
  }
});

// 📌 GET: Item types + grand totals for a month
router.get('/item-types', authenticateToken, async (req, res) => {
  try {
    const { month } = req.query;
    if (!month) return res.status(400).json({ error: 'Missing month' });

    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);

    const [rows] = await db.promise().query(`
      SELECT 
        cl.item_type,
        SUM(cl.invoice_fee) as grand_total_invoice_fee
      FROM registration_checklists cl
      JOIN registration_headers h ON cl.header_id = h.id
      WHERE h.year = ? AND h.month = ?
      GROUP BY cl.item_type
      ORDER BY grand_total_invoice_fee DESC
    `, [year, monthNum]);

    res.json(rows);
  } catch (err) {
    console.error('Error fetching item types:', err.sqlMessage || err.message);
    res.status(500).json({ error: err.sqlMessage || err.message });
  }
});

// 📌 GET: Companies for an item_type (with totals + details)
router.get('/item-types/companies', authenticateToken, async (req, res) => {
  try {
    const { item_type, month } = req.query;

    if (!item_type || !month) {
      return res.status(400).json({ error: 'Missing required query params (item_type, month)' });
    }

    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);

    // 🟢 First: company totals
    const [companies] = await db.promise().query(
      `
      SELECT 
        c.id as company_id,
        SUM(cl.invoice_fee) as total_invoice_fee
      FROM registration_checklists cl
      JOIN registration_headers h ON cl.header_id = h.id
      JOIN companies c ON c.id = h.company_id
      WHERE cl.item_type = ?
        AND h.year = ?
        AND h.month = ?
      GROUP BY c.id
      ORDER BY total_invoice_fee DESC
      `,
      [item_type, year, monthNum]
    );

    // 🟢 Then: fetch details for each company
    const [details] = await db.promise().query(
      `
      SELECT 
        c.id as company_id,
        h.prepared_date,
        h.invoice_by,
        cl.prepared_by,
        cl.invoice_fee,
        cl.invoice_service,
        cl.remarks,
        cl.start_time,
        cl.end_time,
        cl.time_gap
      FROM registration_checklists cl
      JOIN registration_headers h ON cl.header_id = h.id
      JOIN companies c ON c.id = h.company_id
      WHERE cl.item_type = ?
        AND h.year = ?
        AND h.month = ?
      ORDER BY c.id, h.prepared_date
      `,
      [item_type, year, monthNum]
    );

    // 🟢 Attach details to each company
    const companiesWithDetails = companies.map(company => ({
      ...company,
      details: details.filter(d => d.company_id === company.company_id)
    }));

    // 🟢 Grand total across all companies
    const grandTotal = companies.reduce((sum, row) => sum + (row.total_invoice_fee || 0), 0);

    res.json({
      grand_total_invoice_fee: grandTotal,
      companies: companiesWithDetails
    });
  } catch (err) {
    console.error('Error fetching companies by item_type:', err.sqlMessage || err.message);
    res.status(500).json({ error: err.sqlMessage || err.message });
  }
});

// 📌 GET: Company details for an item_type
// 📌 GET: Fetch checklist summary (current / prev / next prepared_date)
router.get('/item-types/companies/details', authenticateToken, async (req, res) => {
  try {
    const { company_id, month, item_type, prepared_date, direction } = req.query;

    if (!company_id || !month || !item_type || !prepared_date || !direction) {
      return res.status(400).json({
        error: 'Missing required query params (company_id, month, item_type, prepared_date, direction)'
      });
    }

    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);
    const preparedDate = parseMySQLDate(prepared_date);

    let query = `
      SELECT 
        h.prepared_date,
        h.invoice_by,
        c.prepared_by,
        c.invoice_fee,
        c.invoice_service,
        c.remarks,
        c.start_time,
        c.end_time,
        c.time_gap
      FROM registration_checklists c
      JOIN registration_headers h 
        ON c.header_id = h.id
      WHERE h.company_id = ? 
        AND c.item_type = ? 
        AND h.year = ? 
        AND h.month = ?
    `;
    const params = [company_id, item_type, year, monthNum];

    if (direction === "current") {
      query += " AND h.prepared_date = ?";
      params.push(preparedDate);
    } else if (direction === "prev") {
      query += " AND h.prepared_date < ? ORDER BY h.prepared_date DESC LIMIT 1";
      params.push(preparedDate);
    } else if (direction === "next") {
      query += " AND h.prepared_date > ? ORDER BY h.prepared_date ASC LIMIT 1";
      params.push(preparedDate);
    } else {
      return res.status(400).json({ error: "Invalid direction (use current|prev|next)" });
    }

    const [rows] = await db.promise().query(query, params);

    if (rows.length === 0) {
      return res.status(200).json({
        record: null,
        hasPrev: false,
        hasNext: false,
        position: direction || "current"
      });
    }

    const record = {
      prepared_date: parseMySQLDate(rows[0].prepared_date),
      invoice_by: rows[0].invoice_by ?? null,
      prepared_by: rows[0].prepared_by ?? null,
      invoice_fee: rows[0].invoice_fee ?? null,
      invoice_service: rows[0].invoice_service ?? null,
      remarks: rows[0].remarks ?? null,
      start_time: rows[0].start_time ?? null,
      end_time: rows[0].end_time ?? null,
      time_gap: rows[0].time_gap ?? null
    };

    // 🔹 Check if prev/next records exist relative to this record
    const [[prevCheck]] = await db.promise().query(
      `
      SELECT 1 FROM registration_headers h
      JOIN registration_checklists c ON c.header_id = h.id
      WHERE h.company_id = ? AND c.item_type = ? AND h.year = ? AND h.month = ? AND h.prepared_date < (?)
      LIMIT 1
      `,
      [company_id, item_type, year, monthNum, record.prepared_date]
    );

    const [[nextCheck]] = await db.promise().query(
      `
      SELECT 1 FROM registration_headers h
      JOIN registration_checklists c ON c.header_id = h.id
      WHERE h.company_id = ? AND c.item_type = ? AND h.year = ? AND h.month = ? AND h.prepared_date > (?)
      LIMIT 1
      `,
      [company_id, item_type, year, monthNum, record.prepared_date]
    );

    res.json({
      record,
      hasPrev: !!prevCheck,
      hasNext: !!nextCheck,
      position: direction || "current"
    });
  } catch (err) {
    console.error('Error fetching checklist prepared-date:', err.sqlMessage || err.message);
    res.status(500).json({ error: err.sqlMessage || err.message });
  }
});





module.exports = router;
