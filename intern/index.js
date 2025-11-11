const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(express.json());

// --- สร้างโฟลเดอร์ uploads ถ้ายังไม่มี ---
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// --- ตั้งค่า multer สำหรับอัปโหลดไฟล์ ---
const storage = multer.diskStorage({
    destination: (_, __, cb) => cb(null, uploadDir),
    filename: (_, file, cb) => {
        const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, file.fieldname + "-" + unique + ext);
    }
});

const upload = multer({
    storage,
    fileFilter: (_, file, cb) => {
        const allowed = [
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "image/jpeg",
            "image/png"
        ];
        if (allowed.includes(file.mimetype)) cb(null, true);
        else cb(new Error("Unsupported file type"));
    }
}).fields([
    { name: "resume", maxCount: 1 },
    { name: "transcript", maxCount: 1 }
]);

// --- สร้างการเชื่อมต่อ MySQL ---
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME
});

// --- ทดสอบการเชื่อมต่อ DB ---
db.connect((err) => {
    if (err) console.error("❌ Database connection failed:", err);
    else console.log("✅ Connected to database!");
});

// --- Route: Health check ---
app.get("/health", (_, res) => res.json({ ok: true }));

// --- Route: รับข้อมูลผู้สมัคร ---
app.post('/internship-applicants', (req, res) => {
    upload(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message });

        const {
            name, surname, email, position, start, finish, phone, education, desc,
        } = req.body;

        const resumeFile = req.files?.resume?.[0]?.filename || null;
        const transcriptFile = req.files?.transcript?.[0]?.filename || null;

        // ⛳️ ตรวจดูค่าที่รับมาจริง (ดีบั๊กได้)
        console.log({ name, surname, email, position, start, finish, phone, education, desc });
        console.log('FILES:', req.files && Object.keys(req.files));

        const sql = `
      INSERT INTO internship_applicants
      (name, surname, email, position, start_date, finish_date, phone, education, resume_file, transcript_file, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

        // ⛔️ สำคัญ: ให้มี "11 ค่า" เท่านั้น และ "ลำดับต้องตรงกับคอลัมน์"
        const params = [
            name,              // 1
            surname,           // 2
            email,             // 3
            position,          // 4
            start,             // 5  -> start_date
            finish,            // 6  -> finish_date
            phone,             // 7
            education,         // 8
            resumeFile,        // 9
            transcriptFile,    // 10
            desc || null       // 11
        ];
        db.query(sql, params, (e, r) => {
            if (e) {
                console.error('❌ Insert error:', e);
                return res.status(500).json({ error: 'Database insert failed' });
            }
            res.json({ ok: true, id: r.insertId });
        });
    });
});


// --- เริ่มเซิร์ฟเวอร์ ---
app.listen(process.env.PORT, () => {
    console.log(`🚀 Backend running at http://localhost:${process.env.PORT}`);
});
