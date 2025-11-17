const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require('../db');
const { ipDailyRateLimit } = require("../middlewares/ipDailyRateLimit");
const authenticateToken = require('../middlewares/authenticateToken');



// === เตรียมโฟลเดอร์อัปโหลด ===
const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// === ตั้งค่า multer ===
const storage = multer.diskStorage({
    destination: (_, __, cb) => cb(null, uploadDir),
    filename: (_, file, cb) => {
        const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, file.fieldname + "-" + unique + path.extname(file.originalname));
    },
});

const allowed = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
];

const fileFilter = (_, file, cb) =>
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error("Unsupported file type"));

const upload = multer({
    storage,
    fileFilter,

    limits: { fileSize: 10 * 1024 * 1024 },
}).fields([
    { name: "resume", maxCount: 1 },
    { name: "transcript", maxCount: 1 },
    { name: "extraFiles", maxCount: 15 },
]);

// === สมัคร + แนบไฟล์ทั้งหมดในครั้งเดียว ===
router.post("/", ipDailyRateLimit, authenticateToken, (req, res) => {
    upload(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message });


        let {
            name,
            surname,
            email,
            position,
            start,
            finish,
            phone,
            education,
            desc,
            extraNote,
        } = req.body;


        if (Array.isArray(position)) position = position[0];

        const resume = req.files?.resume?.[0] || null;
        const transcript = req.files?.transcript?.[0] || null;
        const extras = req.files?.extraFiles || [];




        const insertApplicant = `
      INSERT INTO internship_applicants
      (name, surname, email, position, start_date, finish_date, phone, education,
       resume_file, transcript_file, description, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
        const params = [
            name,
            surname,
            email,
            position,
            start,
            finish,
            phone,
            education,
            resume?.filename || null,
            transcript?.filename || null,
            desc || null,
            "pending",
        ];



        db.query(insertApplicant, params, (e1, r1) => {
            if (e1) {
                console.error("❌ Database insert failed (applicant):", e1);
                return res.status(500).json({ error: "Database insert failed" });
            }

            const applicantId = r1.insertId;


            if (!extras.length) {
                return res.json({
                    ok: true,
                    id: applicantId,
                    extraCount: 0,
                    resumeFile: resume?.filename || null,
                    transcriptFile: transcript?.filename || null,
                    resumeUrl: resume ? `/uploads/${resume.filename}` : null,
                    transcriptUrl: transcript ? `/uploads/${transcript.filename}` : null,
                    extraFiles: [],
                });
            }

            const values = extras.map((f) => [
                applicantId,
                f.filename,
                f.originalname,
                f.mimetype,
                extraNote || desc || null
            ]);

            const insertFiles = `
        INSERT INTO applicant_extra_files
        (applicant_id, file_path, original_name, mime_type, note)
        VALUES ?
      `;

            db.query(insertFiles, [values], (e2) => {
                if (e2) {
                    console.error("❌ Files insert failed:", e2);
                    return res.status(500).json({ error: "Files insert failed" });
                }
                res.json({
                    ok: true,
                    id: applicantId,
                    extraCount: extras.length,
                    resumeFile: resume?.filename || null,
                    transcriptFile: transcript?.filename || null,
                    resumeUrl: resume ? `/uploads/${resume.filename}` : null,
                    transcriptUrl: transcript ? `/uploads/${transcript.filename}` : null,
                    extraFiles: extras.map((f) => ({
                        filePath: f.filename,
                        originalName: f.originalname,
                        mimeType: f.mimetype,
                        url: `/uploads/${f.filename}`,
                    })),
                });
            });
        });
    });
});

// === ดึงข้อมูลผู้สมัครทั้งหมด + ไฟล์แนบ + URL ===
router.get("/", authenticateToken, (req, res) => {
    const sqlApplicants = `
    SELECT id, name, surname, email, position, start_date, finish_date,
           phone, education, resume_file, transcript_file, description, status, created_at
    FROM internship_applicants
    ORDER BY created_at DESC
  `;

    db.query(sqlApplicants, (err, applicants) => {
        if (err) {
            console.error("❌ Database select failed:", err);
            return res.status(500).json({ error: "Database select failed" });
        }

        if (!applicants.length) {
            return res.json([]);
        }

        const ids = applicants.map(a => a.id);
        const sqlExtras = `
      SELECT id, applicant_id, file_path, original_name, mime_type, note, created_at
      FROM applicant_extra_files
      WHERE applicant_id IN (?)
    `;

        db.query(sqlExtras, [ids], (err2, extraRows) => {
            if (err2) {
                console.error("❌ Extra files select failed:", err2);
                return res.status(500).json({ error: "Extra files select failed" });
            }

            const extrasByApplicant = {};
            extraRows.forEach(r => {
                if (!extrasByApplicant[r.applicant_id]) {
                    extrasByApplicant[r.applicant_id] = [];
                }
                extrasByApplicant[r.applicant_id].push({
                    id: r.id,
                    filePath: r.file_path,
                    originalName: r.original_name,
                    mimeType: r.mime_type,
                    note: r.note,
                    url: `/uploads/${r.file_path}`,
                    createdAt: r.created_at,
                });
            });

            const result = applicants.map(a => ({
                ...a,
                resumeUrl: a.resume_file ? `/uploads/${a.resume_file}` : null,
                transcriptUrl: a.transcript_file ? `/uploads/${a.transcript_file}` : null,
                extraFiles: extrasByApplicant[a.id] || [],
            }));

            res.json(result);
        });
    });
});

// === อัปเดตสถานะ ===
router.put("/:id", authenticateToken, (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    const statusMap = {
        "ตอบรับ": "accepted",
        "ไม่ตอบรับ": "rejected",
        "รอดำเนินการ": "pending",

        "accepted": "accepted",
        "rejected": "rejected",
        "pending": "pending",
    };

    const dbStatus = statusMap[status];

    if (!dbStatus) {
        return res.status(400).json({ error: "Invalid status value" });
    }

    const sql = `
    UPDATE internship_applicants
    SET status = ?
    WHERE id = ?
  `;

    db.query(sql, [dbStatus, id], (err, result) => {
        if (err) {
            console.error("❌ Database update failed:", err);
            return res.status(500).json({
                error: "Database update failed",
                detail: err.sqlMessage || String(err)
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "Applicant not found" });
        }

        res.json({
            ok: true,
            id,
            status: dbStatus,
        });
    });

});



module.exports = router;
