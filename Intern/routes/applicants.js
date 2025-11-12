const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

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
    // จะเพิ่ม/ลดลิมิตได้ตามนโยบาย (ตัวอย่าง 10MB/ไฟล์)
    limits: { fileSize: 10 * 1024 * 1024 },
}).fields([
    { name: "resume", maxCount: 1 },
    { name: "transcript", maxCount: 1 },
    { name: "extraFiles", maxCount: 15 }, // ✅ ไฟล์เพิ่มเติมหลายไฟล์
]);

// === สมัคร + แนบไฟล์ทั้งหมดในครั้งเดียว ===
router.post("/internship-applicants", (req, res) => {
    upload(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message });

        const db = req.app.get("db"); // ได้มาจาก app.set("db", connection) ใน index.js

        let {
            name,
            surname,
            email,
            position,
            start,
            finish,
            phone,
            education,
            desc,          // รายละเอียดเพิ่มเติม (textarea)
            extraNote,     // (ถ้าจะส่งโน้ตรวมของ extraFiles—ไม่บังคับ)
        } = req.body;

        // กันพลาด: บางครั้งฟรอนต์อาจส่ง position เป็น array
        if (Array.isArray(position)) position = position[0];

        const resume = req.files?.resume?.[0] || null;
        const transcript = req.files?.transcript?.[0] || null;
        const extras = req.files?.extraFiles || []; // ไฟล์เพิ่มเติม

        // 1) บันทึกผู้สมัครลงตารางหลัก
        const insertApplicant = `
      INSERT INTO internship_applicants
      (name, surname, email, position, start_date, finish_date, phone, education,
       resume_file, transcript_file, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        ];

        db.query(insertApplicant, params, (e1, r1) => {
            if (e1) {
                console.error("❌ Database insert failed (applicant):", e1);
                return res.status(500).json({ error: "Database insert failed" });
            }

            const applicantId = r1.insertId;

            // 2) ถ้ามีไฟล์เพิ่มเติม ให้บันทึกลงตารางลูก applicant_extra_files
            if (!extras.length) {
                return res.json({ ok: true, id: applicantId, extraCount: 0 });
            }

            const values = extras.map((f) => [
                applicantId,
                f.filename,       // file_path (ชื่อไฟล์ที่เก็บใน /uploads)
                f.originalname,   // original_name
                f.mimetype,       // mime_type
                extraNote || null // note (ถ้าต้องการส่งมาจากฟรอนต์รวม ๆ)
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
                res.json({ ok: true, id: applicantId, extraCount: extras.length });
            });
        });
    });
});

module.exports = router;
