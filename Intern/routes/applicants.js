const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require('../db');
const { ipDailyRateLimit } = require("../middlewares/ipDailyRateLimit");
const authenticateToken = require('../middlewares/authenticateToken');
const nodemailer = require("nodemailer");



// === เตรียมโฟลเดอร์อัปโหลด ===
const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

//  === Email Transporter ===
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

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
    WHERE is_deleted = 0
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

// GET จำนวนผู้สมัครที่รอดำเนินการ (pending)
router.get('/pending-count', async (req, res) => {
    try {
        const sql = `SELECT COUNT(*) AS total FROM internship_applicants WHERE status = 'pending'`;

        db.query(sql, (err, result) => {
            if (err) {
                console.error("Error fetching pending count:", err);
                return res.status(500).json({ ok: false, error: "Database error" });
            }

            return res.json({
                ok: true,
                pending: result[0].total
            });
        });

    } catch (e) {
        return res.status(500).json({ ok: false, error: "Server error" });
    }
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


router.post("/:id/send-accept-email", authenticateToken, (req, res) => {
    const { id } = req.params;
    const { interviewDate, interviewTime, lineLink } = req.body || {};

    const sql = `
      SELECT id, name, surname, email, position, start_date, finish_date
      FROM internship_applicants
      WHERE id = ?
    `;

    const formatDateRange = (start, finish) => {
        if (!start && !finish) return "Not specified";

        const fmt = (dStr) => {
            if (!dStr) return "";
            const d = new Date(dStr);
            if (isNaN(d)) return dStr;
            return d.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "long",
                year: "numeric",
            });
        };

        const s = fmt(start);
        const f = fmt(finish);
        if (s && f) return `${s} - ${f}`;
        if (s && !f) return s;
        if (!s && f) return f;
        return "Not specified";
    };

    const getPreparationListHtml = (position) => {
        const prepMap = {
            "Accountant": [
                "Review key Excel functions used in accounting (SUM, IF, VLOOKUP, PivotTable).",
                "Refresh essential accounting principles, including double-entry bookkeeping.",
                "Familiarize yourself with basic accounting software.",
                "Study fundamental tax concepts such as withholding tax and VAT."
            ],

            "IT Support": [
                "Understand basic programming concepts (JavaScript or Python).",
                "Practice reading simple scripts (Batch, PowerShell, Shell, Node.js).",
                "Learn basic REST API usage and JSON response interpretation.",
                "Understand backend structure to support API or database troubleshooting.",
                "Review common error logs to identify basic system issues."
            ],

            "Software Developer": [
                "Review core programming concepts (variables, functions, loops, conditions).",
                "Study Clean Code principles and proper naming conventions.",
                "Practice using Git (commit, branch, merge, pull request).",
                "Understand RESTful API fundamentals and HTTP status codes.",
                "Use Postman or Thunder Client to test simple APIs."
            ],

            "Data Engineering": [
                "Review SQL fundamentals, including JOINs and aggregate functions.",
                "Understand basic data modeling (normalization, star schema).",
                "Practice data cleaning using Excel or Google Sheets.",
                "Use Python pandas for fundamental data processing tasks.",
                "Understand basic ETL concepts and simple pipeline design."
            ],
        };

        if (!prepMap[position]) {
            return `<h3>Pre-Internship Preparation</h3><p>No preparation topics available for this position.</p>`;
        }

        const items = prepMap[position]
            .map(item => `<li>${item}</li>`)
            .join("");

        return `
    <h3 style="color:#c62828; margin-top:24px;">Pre-Internship Preparation for ${position}</h3>
    <ol style="margin-top:8px; padding-left:20px; line-height:1.6;">
      ${items}
    </ol>
  `;
    };

    db.query(sql, [id], (err, rows) => {
        if (err) {
            console.error("❌ DB select failed:", err);
            return res.status(500).json({ error: "Database error" });
        }

        if (!rows.length) {
            return res.status(404).json({ error: "Applicant not found" });
        }

        const applicant = rows[0];

        // =============================
        //   สร้าง block วัน/เวลา สัมภาษณ์ + ลิงก์ไลน์
        // =============================

        let interviewBlock = "";

        if (interviewDate || interviewTime || lineLink) {
            let formattedDate = "";

            if (interviewDate) {
                const d = new Date(interviewDate);
                if (!isNaN(d)) {
                    formattedDate = d.toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                    });
                } else {
                    formattedDate = interviewDate;
                }
            }

            interviewBlock = `
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />

                <h3 style="color: #c62828;">Interview Appointment</h3>

                <p>
                  You are invited to attend an interview as part of the onboarding process.
                </p>

                <ul>
                  ${formattedDate ? `<li><b>Interview Date:</b> ${formattedDate}</li>` : ""}
                  ${interviewTime ? `<li><b>Interview Time:</b> ${interviewTime}</li>` : ""}
                  <li><b>Location:</b> Ladprao 48, Bangkok</li>
                  <li><b>Contact Person:</b> Noppamas (Director)</li>
                  ${lineLink
                    ? `<li><b>Line Contact:</b> <a href="${lineLink}" target="_blank" rel="noreferrer">${lineLink}</a></li>`
                    : ""
                }
                </ul>
            `;
        }

        // ✅ ใช้ช่วงเวลาฝึกงานจริงจาก DB
        const internshipPeriodText = formatDateRange(
            applicant.start_date,
            applicant.finish_date
        );

        // ✅ ใช้ list เตรียมตัวตามตำแหน่ง
        const preparationListHtml = getPreparationListHtml(applicant.position);

        // =============================
        //      HTML Email Template
        // =============================

        const html = `
        <div style="font-family: 'Segoe UI', Tahoma, sans-serif; background: #fafafa; padding: 25px;"> 

            <!-- Logo -->
            <div style="text-align: center; margin-bottom: 20px;">
                <img
                    src="cid:logo-oa@internship.orthai"
                    alt="Company Logo"
                    style="width: 120px; border-radius: 8px;"
                />
            </div>

            <!-- Content Box -->
            <div style="
                    background: white; 
                    max-width: 700px; 
                    margin: auto; 
                    padding: 30px;
                    border-radius: 12px; 
                    border: 1px solid #e6e6e6; 
                    box-shadow: 0 4px 10px rgba(0,0,0,0.06);
            ">
        
                <h2 style="color: #b71c1c; margin-top: 0; text-align: center;">
                    Internship Acceptance Confirmation
                </h2>

                <p>Dear <b>${applicant.name} ${applicant.surname}</b>,</p>

                <p>
                    We are pleased to confirm your internship placement at our organization.  
                    Please review the following details carefully:
                </p>

                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />

                <!-- Internship Details -->
                <h3 style="color: #c62828;">Internship Details</h3>

                <p><b>Position:</b> ${applicant.position}</p>
                <p><b>Location:</b> Ladprao 48, Bangkok</p>
                <p><b>Internship Period:</b> ${internshipPeriodText}</p>

                <ul>
                    <li><b>Standard Working Days:</b> Monday to Saturday (or as specified by the company policy)</li>
                    <li><b>Working Hours:</b> 08:30 AM - 05:30 PM</li>
                </ul>

                ${interviewBlock}

                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />

                <!-- Compensation -->
                <h3 style="color: #c62828;">Compensation</h3>

                <ul>
                    <li>
                        <b>Daily Allowance:</b> 250 THB 
                        <span style="color: gray;">
                        (including performance bonus, subject to conditions)
                        </span>
                    </li>
                </ul>

                <p style="font-style: italic; color: #666;">
                    *Bonus applies only when there is no absence, no lateness and no leave during the month.*
                </p>

                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />

                <!-- Dress Code -->
                <h3 style="color: #c62828;">Dress Code</h3>

                <ul>
                    <li>Proper attire: collared shirts & formal pants/skirts (no shorts)</li>
                    <li>No jeans or open-toe sandals</li>
                    <li>Bring indoor slippers</li>
                    <li>Bring reusable insulated water bottle</li>
                </ul>

                <!-- Preparation -->
                ${preparationListHtml}

                <p style="margin-top: 20px;">
                    The company certification letter is attached for university submission.
                </p>
                    <br/>
                    <p>Regards,<br/><b>Noppamas</b></p>
                </div>
            </div>
            `;

        // =============================
        //        Send Email
        // =============================

        transporter.sendMail(
            {
                from: process.env.SMTP_FROM,
                to: applicant.email,
                subject: "Internship Acceptance Confirmation",
                html,
                attachments: [
                    {
                        filename: "logo-oa.png",
                        path: path.join(__dirname, "..", "static", "logo-oa.png"),
                        cid: "logo-oa@internship.orthai",
                        contentType: "image/png",
                        contentDisposition: "inline"
                    },
                    {
                        filename: "68.7.3 หนังสือรับรองบริษัท_บจ.อรไทย.pdf",
                        path: path.join(__dirname, "..", "static", "68.7.3 หนังสือรับรองบริษัท_บจ.อรไทย.pdf")
                    }
                ]

            },
            (mailErr, info) => {
                if (mailErr) {
                    console.error("❌ Email send failed:", mailErr);
                    return res.status(500).json({ error: "Email send failed" });
                }

                console.log("📧 Email sent:", info.messageId);
                return res.json({ ok: true, message: "Email sent successfully" });
            }
        );
    });
});


// === ส่งอีเมลไม่ตอบรับนักศึกษาฝึกงาน ===
router.post("/:id/send-reject-email", authenticateToken, (req, res) => {
    const { id } = req.params;

    const sql = `
    SELECT id, name, surname, email, position
    FROM internship_applicants
    WHERE id = ?
  `;

    db.query(sql, [id], (err, rows) => {
        if (err) {
            console.error("❌ DB select failed:", err);
            return res.status(500).json({ error: "Database error" });
        }

        if (!rows.length) {
            return res.status(404).json({ error: "Applicant not found" });
        }

        const applicant = rows[0];

        const html = `
      <div style="font-family: 'Segoe UI', Tahoma, sans-serif; background: #fafafa; padding: 25px;">
      <div style="text-align: center; margin-bottom: 20px;">
            <img src="cid:logo-oa@internship.orthai"
            alt="Company Logo" 
            style="width: 120px; border-radius: 8px;" />
        </div>
        <div style="max-width: 700px; margin: auto; background: white; padding: 30px; border-radius: 12px;">
          <h2 style="color: #b71c1c; text-align: center;">Internship Application Result</h2>
          <p>Dear <b>${applicant.name} ${applicant.surname}</b>,</p>
          <p>
            Thank you for your interest in the internship position
            <b>${applicant.position}</b> at our company.
          </p>
          <p>
            We have carefully reviewed your application, and we regret to inform you
            that you have not been selected for this internship position at this time.
          </p>
          <p>
            We greatly appreciate the time and effort you invested in your application and encourage you to apply again for future opportunities.
          </p>
          <p style="margin-top: 20px;">Best regards,<br/><b>Noppamas</b></p>
        </div>
      </div>
    `;

        transporter.sendMail(
            {
                from: process.env.SMTP_FROM,
                to: applicant.email,
                subject: "Internship Application Result",
                html,
                attachments: [
                    {
                        filename: "logo-oa.png",
                        path: path.join(__dirname, "..", "static", "logo-oa.png"),
                        cid: "logo-oa@internship.orthai",
                        contentType: "image/png",
                        contentDisposition: "inline"
                    }
                ]
            },
            (mailErr, info) => {
                if (mailErr) {
                    console.error("❌ Reject email send failed:", mailErr);
                    return res.status(500).json({ error: "Email send failed" });
                }

                console.log("📧 Reject email sent:", info.messageId);
                return res.json({ ok: true, message: "Reject email sent successfully" });
            }
        );
    });
});

// === Soft delete applicant (ซ่อน แต่ไม่ลบข้อมูล) ===
router.put("/:id/soft-delete", authenticateToken, (req, res) => {
    const { id } = req.params;

    const sql = `
      UPDATE internship_applicants
      SET is_deleted = 1
      WHERE id = ?
    `;

    db.query(sql, [id], (err, result) => {
        if (err) {
            console.error("❌ Soft delete failed:", err);
            return res.status(500).json({ error: "Database update failed" });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "Applicant not found" });
        }

        res.json({ ok: true, id });
    });
});

// === Restore all soft-deleted applicants ===
router.post("/restore-all", authenticateToken, (req, res) => {
    const sql = `
      UPDATE internship_applicants
      SET is_deleted = 0
      WHERE is_deleted = 1
    `;

    db.query(sql, (err, result) => {
        if (err) {
            console.error("❌ Restore all failed:", err);
            return res.status(500).json({ error: "Database update failed" });
        }

        res.json({ ok: true, restored: result.affectedRows });
    });
});

module.exports = router;
