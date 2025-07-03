const express = require('express');
const router = express.Router();
const multer = require('multer');
const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');
const morgan = require('morgan');

// Logging middleware
router.use(morgan('dev'));

const upload = multer({ dest: 'uploads/' });

router.post('/', upload.fields([
  { name: 'newData', maxCount: 1 },
  { name: 'oldData', maxCount: 1 }
]), (req, res) => {
  try {
    if (!req.files || !req.files['newData'] || !req.files['oldData']) {
      return res.status(400).json({ error: 'Both newData and oldData files are required.' });
    }

    const newFile = req.files['newData'][0].path;
    const oldFile = req.files['oldData'][0].path;

    const newStartRow = parseInt(req.body.newStartRow || '6');
    const oldStartRow = parseInt(req.body.oldStartRow || '6');

    const newWorkbook = xlsx.readFile(newFile);
    const oldWorkbook = xlsx.readFile(oldFile);

    const newData = xlsx.utils.sheet_to_json(
      newWorkbook.Sheets[newWorkbook.SheetNames[0]],
      { range: newStartRow - 1 }
    );
    const oldDataRaw = xlsx.utils.sheet_to_json(
      oldWorkbook.Sheets[oldWorkbook.SheetNames[0]],
      { range: oldStartRow - 1 }
    );

    const normalize = (s) => s?.toString().trim();
    const cleanKeys = (row) => {
      const cleaned = {};
      for (const key in row) cleaned[key.trim()] = row[key];
      return cleaned;
    };

    const oldData = oldDataRaw.map(cleanKeys);
    const oldMap = new Map();
    oldData.forEach(row => {
      const taxId = normalize(row['TAX ID']);
      if (taxId) {
        oldMap.set(taxId, {
          V: row['V'],
          Descliotion: row['Descliotion'],
          AccountCode: row['Account Code'],
          AccountName: row['ชื่อบัญชี']
        });
      }
    });

    const mergedData = newData.map(row => {
      const taxId = normalize(row['TAX ID']);
      const old = oldMap.get(taxId);
      return {
        ...row,
        V: old?.V || row['V'] || row[' V '] || '',
        Descliotion: old?.Descliotion || row['Descliotion'] || '',
        'Account Code': old?.AccountCode || row['Account Code'] || '',
        'ชื่อบัญชี': old?.AccountName || row['ชื่อบัญชี'] || ''
      };
    });

    const mergedSheet = xlsx.utils.json_to_sheet(mergedData);
    mergedSheet['!cols'] = Object.keys(mergedData[0]).map(key => ({ wch: key.length + 10 }));

    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, mergedSheet, 'Merged');
    const outputPath = path.join(__dirname, '../merged_by_taxid.xlsx');

    // ลบไฟล์เดิมถ้ามี
    try { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch (e) { console.warn('⚠️ Cannot delete previous output:', e.message); }

    xlsx.writeFile(workbook, outputPath);
    res.download(outputPath, 'merged_by_taxid.xlsx', () => {
      try { fs.unlinkSync(newFile); } catch {}
      try { fs.unlinkSync(oldFile); } catch {}
      try { fs.unlinkSync(outputPath); } catch {}
    });
  } catch (err) {
    console.error('❌ Merge failed:', err);
    res.status(500).json({ error: 'Merge failed' });
  }
});

module.exports = router;
