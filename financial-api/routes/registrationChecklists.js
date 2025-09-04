const express = require('express');
const router = express.Router();
const db = require('../db');
const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');
const authenticateToken = require('../middleware/authenticateToken');

// Convert "1h 20m 15s" to seconds
function timeGapToSeconds(timeStr) {
  if (!timeStr) return 0;
  const h = (timeStr.match(/(\d+)h/) || [0,0])[1] || 0;
  const m = (timeStr.match(/(\d+)m/) || [0,0])[1] || 0;
  const s = (timeStr.match(/(\d+)s/) || [0,0])[1] || 0;
  return parseInt(h)*3600 + parseInt(m)*60 + parseInt(s);
}

// Convert seconds back to "hh:mm:ss"
function secondsToTimeGap(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}h ${m}m ${s}s`;
}
// 📌 GET: Pull checklist data
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { month } = req.query;
        if (!month) return res.status(400).json({ error: 'Missing month' });

        const [yearStr, monthStr] = month.split('-');
        const year = parseInt(yearStr, 10);
        const monthNum = parseInt(monthStr, 10);

        const [rows] = await db.promise().query(`
          SELECT 
          c.*, 
          h.id as header_id,
          h.company_id,
          h.year,
          h.month,
          cl.invoice_by, cl.id as checklist_id, cl.item_type, cl.prepared_by,
          cl.reviewed_by, cl.invoice_fee, cl.invoice_service, cl.start_time, cl.end_time, cl.time_gap, cl.remarks 
        FROM registration_headers h
        JOIN financialsubmission2024 c ON c.id = h.company_id
        LEFT JOIN registration_checklists cl ON cl.header_id = h.id
        WHERE h.year = ? AND h.month = ?
    `, [year, monthNum]);

        // --- Aggregate total time per company
        const companyTimeMap = {};
        rows.forEach(r => {
          const sec = timeGapToSeconds(r.time_gap);
          if (!companyTimeMap[r.company_id]) companyTimeMap[r.company_id] = 0;
          companyTimeMap[r.company_id] += sec;
        });

        // --- Attach total_time to each row
        const enriched = rows.map(r => ({
          ...r,
          total_time: secondsToTimeGap(companyTimeMap[r.company_id] || 0)
        }));

        res.json(enriched);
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
        c.header_id,
        c.invoice_by,
        c.invoice_by_user_id,
        c.prepared_by,
        c.prepared_by_user_id,
        c.reviewed_by,
        c.reviewed_by_user_id,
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
        header_id: null,
        invoice_by: null,
        invoice_by_user_id: null,
        prepared_by: null,
        prepared_by_user_id: null,
        reviewed_by: null,
        reviewed_by_user_id: null,
        invoice_fee: null,
        invoice_service: null,
        remarks: null,
        start_time: null,
        end_time: null,
        time_gap: null
      });
    }

    res.json(rows[0]);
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
// function parseMySQLDate(dateStr) {
//   if (!dateStr) return null;

//   // 🔹 Convert to string if it's a Date object
//   if (dateStr instanceof Date) {
//     const y = dateStr.getFullYear();
//     const mo = String(dateStr.getMonth() + 1).padStart(2, '0');
//     const d = String(dateStr.getDate()).padStart(2, '0');
//     return `${y}-${mo}-${d}`;
//   }

//   // 🔹 Make sure it's a string
//   if (typeof dateStr !== 'string') {
//     dateStr = String(dateStr);
//   }

//   // Already yyyy-mm-dd
//   if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

//   // dd/mm/yyyy
//   const m = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
//   if (m) {
//     const d = m[1].padStart(2, '0');
//     const mo = m[2].padStart(2, '0');
//     const y = m[3];
//     return `${y}-${mo}-${d}`;
//   }

//   // yyyy-mm-ddTHH:mm:ss or with ms/Z
//   if (/^\d{4}-\d{2}-\d{2}T/.test(dateStr)) {
//     return dateStr.slice(0, 10);
//   }

//   // LAST RESORT: try Date parsing but use local, not UTC
//   const dt = new Date(dateStr);
//   if (!isNaN(dt)) {
//     const y = dt.getFullYear();
//     const mo = String(dt.getMonth() + 1).padStart(2, '0');
//     const d = String(dt.getDate()).padStart(2, '0');
//     return `${y}-${mo}-${d}`;
//   }

//   // If unknown format, just return as-is
//   return dateStr;
// }


// helper to fetch user_id by username


async function getUserIdByName(db, username) {
  if (!username) return null;
  const [rows] = await db.promise().query(
    'SELECT id FROM users WHERE username = ? LIMIT 1',
    [username]
  );
  return rows.length ? rows[0].id : null;
}

// 📌 POST: เพิ่มหรืออัปเดต header + checklist
router.post('/', authenticateToken, async (req, res) => {
    const { company_id, item_type, month: monthString, invoice_by, prepared_by, reviewed_by, remarks, invoice_fee, invoice_service, start_time, end_time, time_gap } = req.body;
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
      SELECT * FROM registration_headers WHERE company_id = ? AND year = ? AND month = ?
    `, [company_id, year, month]);

        let header_id;
        if (!header) {
            const [result] = await db.promise().query(`
    INSERT INTO registration_headers (company_id, year, month)
    VALUES (?, ?, ?)`, [company_id, year, month]);
            header_id = result.insertId;
            console.log('✅ Header created for', { company_id, year, month, header_id });
        } else {
            header_id = header.id;
        }

        console.log('🧾 Received:', {
            company_id, year, month
        });

        const [rows] = await db.promise().query(
          `SELECT invoice_by, invoice_by_user_id, prepared_by, prepared_by_user_id, reviewed_by, reviewed_by_user_id
          FROM registration_checklists WHERE header_id = ? LIMIT 1`, 
          [header_id]
        );

        let current = rows[0] || {};

         // resolve user_ids by comparing with current values
        const invoice_by_user_id =
          invoice_by === '' ? null :
          invoice_by && invoice_by !== current.invoice_by
            ? await getUserIdByName(db, invoice_by)
            : current.invoice_by_user_id;

        const prepared_by_user_id =
          prepared_by === '' ? null :
          prepared_by && prepared_by !== current.prepared_by
            ? await getUserIdByName(db, prepared_by)
            : current.prepared_by_user_id;

        const reviewed_by_user_id =
          reviewed_by === '' ? null :
          reviewed_by && reviewed_by !== current.reviewed_by
            ? await getUserIdByName(db, reviewed_by)
            : current.reviewed_by_user_id;


        // 🔄 เพิ่มหรืออัปเดต checklist
        await db.promise().query(`
      INSERT INTO registration_checklists 
        (header_id, item_type, invoice_by, invoice_by_user_id, prepared_by, prepared_by_user_id, reviewed_by, reviewed_by_user_id, invoice_fee, invoice_service, start_time, end_time, time_gap, remarks) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        item_type = VALUES(item_type),
        invoice_by = VALUES(invoice_by),
        invoice_by_user_id = VALUES(invoice_by_user_id),
        prepared_by = VALUES(prepared_by),
        prepared_by_user_id = VALUES(prepared_by_user_id),
        reviewed_by = VALUES(reviewed_by),
        reviewed_by_user_id = VALUES(reviewed_by_user_id),
        invoice_fee = VALUES(invoice_fee),
        invoice_service = VALUES(invoice_service),
        start_time = VALUES(start_time),
        end_time = VALUES(end_time),
        time_gap = VALUES(time_gap),
        remarks = VALUES(remarks)

    `, [
            header_id,
            item_type,
            invoice_by,
            invoice_by_user_id,
            prepared_by || '',
            prepared_by_user_id,
            reviewed_by || '',
            reviewed_by_user_id,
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

        res.json({ success: true });
    } catch (err) {
        console.error('DB error:', err);
        res.status(500).json({ error: 'Database error', detail: err });
    }
});

// 📌 DELETE: ลบ checklist รายการเดียว
router.post('/delete', authenticateToken, async (req, res) => {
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
      SELECT id as header_id, year, month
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
    console.error('DB error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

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
      JOIN financialsubmission2024 c ON c.id = h.company_id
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
        cl.invoice_by,
        cl.invoice_by_user_id,
        cl.prepared_by,
        cl.prepared_by_user_id,
        cl.reviewed_by,
        cl.reviewed_by_user_id,
        cl.invoice_fee,
        cl.invoice_service,
        cl.remarks,
        cl.start_time,
        cl.end_time,
        cl.time_gap
      FROM registration_checklists cl
      JOIN registration_headers h ON cl.header_id = h.id
      JOIN financialsubmission2024 c ON c.id = h.company_id
      WHERE cl.item_type = ?
        AND h.year = ?
        AND h.month = ?
      ORDER BY c.id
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
      item_type,
      grand_total_invoice_fee: grandTotal,
      companies: companiesWithDetails
    });
  } catch (err) {
    console.error('Error fetching companies by item_type:', err.sqlMessage || err.message);
    res.status(500).json({ error: err.sqlMessage || err.message });
  }
});

// 📌 GET: Usernames from users table
router.get('/usernames', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT id, username FROM users ORDER BY username ASC`
    );

    res.json(rows); // returns an array of { id, username }
  } catch (err) {
    console.error('Error fetching usernames:', err);
    res.status(500).json({ error: 'Database error', detail: err.message });
  }
});

// 📌 GET: Company names from financialsubmission2024
router.get('/company-names', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM financialsubmission2024 ORDER BY id ASC`
    );

    res.json(rows); // returns an array of { id, username }
  } catch (err) {
    console.error('Error fetching usernames:', err);
    res.status(500).json({ error: 'Database error', detail: err.message });
  }
});


// 📌 GET: Export to Excel
router.get('/excel/export', authenticateToken, async (req, res) => {

  try {
    const { month, fields } = req.query;
    if (!month) {
      return res.status(400).json({ error: 'Missing month' });
    }

    const selectedFields = fields
      ? (Array.isArray(fields) ? fields:  fields.split(',').map(f => f.trim())).filter(f => f)
      : [];
      if(selectedFields.length === 0) {
        return res.status(400).json({ error: 'No fields selected for export'});
      }

    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);

    // 🔹 Query all checklists for this month
    const [rows] = await db.promise().query(
      `
      SELECT 
        f.id as company_id,
        f.company_name,
        cl.item_type,
        cl.invoice_fee,
        cl.invoice_by,
        cl.prepared_by,
        cl.reviewed_by,
        cl.invoice_service,
        cl.time_gap
      FROM registration_headers h
      JOIN financialsubmission2024 f ON f.id = h.company_id
      LEFT JOIN registration_checklists cl ON cl.header_id = h.id
      WHERE h.year = ? AND h.month = ?
      ORDER BY f.id
      `,
      [year, monthNum]
    );

    // Prepare a map to sum time per company
    const companyTimeMap = {};

    rows.forEach(r => {
      const companyId = r.company_id;
      const seconds = timeGapToSeconds(r.time_gap);
      if (!companyTimeMap[companyId]) companyTimeMap[companyId] = 0;
      companyTimeMap[companyId] += seconds;
    });

    if (rows.length === 0) {
      return res.status(404).json({ error: 'No data found for this month' });
    }

    // 🔹 Get ALL companies and item types (even if no data)
    const [allCompanies] = await db.promise().query(
      `SELECT id as company_id, company_name FROM financialsubmission2024 ORDER BY id ASC`
    );

    // Preferred order
    const preferredOrder = ["DBD", "RD", "SSO", "VISAWORK", "PERMIT"];

    const companies = allCompanies; // always include all companies
    const itemTypes = preferredOrder;

    // 🔹 Helper: check status of a company
    function classifyCompany(companyId) {
      const companyChecklists = rows.filter(r => r.company_id === companyId);

      if (companyChecklists.length === 0) {
        return 'notStarted';
      }

      let finishedCount = 0;

      itemTypes.forEach(item => {
        const checklist = companyChecklists.find(r => r.item_type === item);
        if (!checklist) return;

        // check if *all fields except id/header_id/company_id/item_type* are filled
        const fieldsToCheck = [
          'invoice_by',
          'prepared_by',
          'reviewed_by',
          'invoice_fee',
          'invoice_service',
          'time_gap'
        ];

        const isComplete = fieldsToCheck.every(field => {
          const val = checklist[field];
          return val !== null && val !== undefined && val !== '';
        });

        if (isComplete) {
          finishedCount++;
        }
      });

      if (finishedCount === itemTypes.length) {
        return 'finished';
      }

      return 'unfinished';
    }


      // 🔹 Group companies by status
    const finished = [];
    const unfinished = [];
    const notStarted = [];
    companies.forEach(company => {
      const status = classifyCompany(company.company_id);
      if (status === 'finished') finished.push(company);
      else if (status === 'unfinished') unfinished.push(company);
      else notStarted.push(company);
    });

    // 🔹 Create workbook
    const workbook = new ExcelJS.Workbook();
    // 🔹 Function to build sheet
    function buildSheet(sheetName, groupCompanies) {
      const sheet = workbook.addWorksheet(sheetName);

    // 🔹 First row = main headers (Company + merged item types)
    let firstRow = ['Company Name'];
    let mergeRanges = [];
    let colIndex = 2; // column index for merging
    
    itemTypes.forEach(item => {
      firstRow.push(item);
      const start = colIndex;
      const end = colIndex + selectedFields.length - 1;
      mergeRanges.push({ start, end });
      
      for (let i = 1; i < selectedFields.length; i++) {
        firstRow.push(null); // filler for merged cells
      }
      colIndex = end + 1;
    });
    sheet.addRow(firstRow);

    // 🔹 Second row = field names (sub-headers)
    let secondRow = [''];
    itemTypes.forEach(() => {
      selectedFields.forEach(field => {
        secondRow.push(field);
      });
    });
    sheet.addRow(secondRow);
    sheet.mergeCells(1, 1, 2, 1);  // (row1, col1, row2, col1)

    // 🔹 Apply merges for item types
    mergeRanges.forEach((range, i) => {
      sheet.mergeCells(1, range.start, 1, range.end);
    });

    // 🔹 Make header rows bold
    [1, 2].forEach(rowNum => {
      const row = sheet.getRow(rowNum);
      row.eachCell(cell => {
        cell.font = { bold: true };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });
    });        

     // 🔹 Set column widths
    let columns = [
      { header: 'Company Name', width: 80 }
    ];
    itemTypes.forEach(item => {
      selectedFields.forEach(field => {
        columns.push({ header: `${item}`, width: 20 });
      });
    });
    // Columns width
    columns.push({ header: 'Total Time', width: 20 });
    sheet.columns = columns;

    // 🔹 Fill data rows
    groupCompanies.forEach(company => {
        const rowData = [company.company_name];
        itemTypes.forEach(item => {
          const checklist = rows.find(r => r.company_id === company.company_id && r.item_type === item);
          selectedFields.forEach(field => {
            rowData.push(checklist ? checklist[field] || null : null);
          });
        });
        rowData.push(secondsToTimeGap(companyTimeMap[company.company_id] || 0));
        sheet.addRow(rowData);
      });


    // 🔹 Ensure all cells exist for every row
    const totalColumns = sheet.columnCount;  
    sheet.eachRow((row) => {
      for (let col = 1; col <= totalColumns; col++) {
        const cell = row.getCell(col);
        if (cell.value === undefined || cell.value === null) {
          cell.value = ""; // force cell to exist
        }
      }
    });

    // 🔹 Apply borders to all cells
    sheet.eachRow(row => {
      row.eachCell(cell => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
      });
    });

    // 🔹 Add borders around each item_type group
    mergeRanges.forEach(range => {
      const startCol = range.start;
      const endCol = range.end;

      // Apply thicker borders between item_type groups
      sheet.eachRow(row => {
        if (row.getCell(startCol)) {
          row.getCell(startCol).border = {
            ...row.getCell(startCol).border,
            left: { style: 'medium' }
          };
        }
        if (row.getCell(endCol)) {
          row.getCell(endCol).border = {
            ...row.getCell(endCol).border,
            right: { style: 'medium' }
          };
        }
      });
    });
  }
  // 🔹 Build sheets
    buildSheet('All Data', companies);
    buildSheet('Finished', finished);
    buildSheet('Unfinished', unfinished);
    buildSheet('Not Started', notStarted);


    // 🔹 Send Excel file to frontend
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=registration_checklist_${month}_${Date.now()}.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Excel export error:', err);
    res.status(500).json({ error: 'Failed to export Excel', detail: err.message });
  }
});




module.exports = router;