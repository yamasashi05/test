// index.js
// -------------------------------
// Bootstrapped Express + Socket.IO (JWT aware) with clean route ordering
// -------------------------------
const express = require("express");
const cors = require("cors");
const path = require("path");
const dotenv = require("dotenv");
const morgan = require("morgan");
const jwt = require("jsonwebtoken");
const http = require("http");
const { Server } = require("socket.io");
const multer = require('multer');
const fs = require("fs");
const os = require("os"); 

dotenv.config();

const app = express();
const server = http.createServer(app);

const documentCoverRoutes = require("./routes/document-cover");

// (optional) trust proxy if behind reverse proxy / load balancer
if (process.env.TRUST_PROXY) {
  app.set(
    "trust proxy",
    Number.isFinite(+process.env.TRUST_PROXY) ? +process.env.TRUST_PROXY : 1
  );
}

// -------------------------------
// Socket.IO (JWT-aware)
// -------------------------------
const allowOrigins = (process.env.FRONTEND_ORIGIN || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowOrigins.length ? allowOrigins : "*",
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true,
  },
  transports: ["polling"],   // ใช้ polling อย่างเดียว ไม่ upgrade WebSocket
  allowUpgrades: false,      // ปิด upgrade เด็ดขาด
  pingTimeout: 60000,        // เพิ่ม timeout กัน session หลุดบ่อย
  pingInterval: 25000,
});
app.set("io", io);

// Auth for Socket: expect token from `socket.handshake.auth.token` or `Authorization: Bearer`
io.use((socket, next) => {
  try {
    const authHeader = socket.handshake.headers?.authorization || "";
    const token =
      socket.handshake.auth?.token ||
      (authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null);
    if (!token) {
      socket.user = null;   // ✅ anonymous ได้ แต่ไม่มี room
      return next();
    }
    socket.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (err) {
    socket.user = null;     // ✅ token ผิดก็ไม่ crash
    return next();
  }
});

// Single connection block for ALL socket events
io.on("connection", (socket) => {
  // auto-join personal room
  if (socket.user?.username) {
    socket.join(`user:${socket.user.username}`);
  }

  // team rooms (ควรตรวจสิทธิ์จาก DB จริงก่อน join)
  socket.on("join-team", async (teamId) => {
    if (!teamId) return;
    // TODO: ตรวจสอบว่าผู้ใช้เป็นสมาชิกทีมนี้จริง
    const ok = true;
    if (ok) socket.join(`team:${teamId}`);
  });

  socket.on("leave-team", (teamId) => {
    if (teamId) socket.leave(`team:${teamId}`);
  });

  // broadcast checklistUpdated (คงของเดิม)
  socket.on("checklistUpdated", (data) => {
    socket.broadcast.emit("checklistUpdated", data);
  });

  socket.on("disconnect", () => {
    // console.log('Socket disconnected:', socket.id);
  });
});



// -------------------------------
// Core middlewares (ก่อน routes)
// -------------------------------
app.use(
  cors({
    origin: allowOrigins.length ? allowOrigins : "*",
    credentials: true,
  })
);

// Handle CORS preflight early so Gate doesn't block it
app.use((req, res, next) => {
  if (req.method === "OPTIONS") {
    // Let CORS headers from the cors() middleware apply, then end preflight
    return res.sendStatus(204);
  }
  next();
});

//  Bug tracking auto-500 middleware path)
const bugAuto500 = require("./middleware/bug-auto500");
app.use(
  bugAuto500({
    threshold: 3, // ครบ 3 ครั้งติด → เข้าสู่โหมดปิดเสียง
    windowSec: 300, // นับความ “ติดกัน” ใน 5 นาที
    muteTtlSec: 1800, // ปิดเสียงสูงสุด 30 นาที (ถ้าไม่มีใครปิดงาน)
    afterBatch: 3, // ระหว่างปิดเสียง: ทุกๆ 3 ครั้ง บันทึก 1 แถวให้ FE เห็น
  })
);

// รับ payload ใหญ่ (รองรับ dataURL รูปภาพจาก FE)
// เก็บ raw body สำหรับเส้นทางที่ต้องตรวจลายเซ็น (เช่น LINE webhook) โดยไม่กระทบ route อื่น
app.use(
  express.json({
    limit: "30mb",
    verify: (req, _res, buf) => {
      try {
        req.rawBody = Buffer.from(buf);
      } catch {
        /* noop */
      }
    },
  })
);

app.use(express.urlencoded({ extended: true }));

app.post('/api/intern-log', (req, res) => {
  let { method, path, status, time } = req.body || {};

  // ใช้ IP จริงจาก header → ถ้าไม่มี → ส่ง req.ip เป็น fallback
  const ip = getClientIP(req);

  const thTime = new Date(time).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    hour12: false,
  });

  const C = {
    reset: "\x1b[0m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    red: "\x1b[31m",
    cyan: "\x1b[36m",
    magenta: "\x1b[35m",
  };

  let statusColor = C.green;
  if (status >= 400 && status < 500) statusColor = C.yellow;
  if (status >= 500) statusColor = C.red;

  console.log(
    `${C.magenta}[💼INTERN]${C.reset} ` +
    `📅 ${C.cyan}${thTime}${C.reset} ` +
    `🌐 ${C.yellow}${ip}${C.reset} ` +
    `"${method} ${path}" ` +
    `${statusColor}(${status})${C.reset}`
  );

  res.sendStatus(204);
});



// Static uploads/media (เพิ่ม cache headers ให้ไฟล์รูปโหลดไวขึ้น)
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
const staticOpts = {
  maxAge: "30d",
  immutable: true,
  fallthrough: true,
};
app.use("/uploads", express.static(uploadsDir, staticOpts)); // legacy path
app.use("/media", express.static(uploadsDir, staticOpts)); // ใช้เป็น public base ของไฟล์รูป

// -------------------------------
// Logging (สีเฉพาะ console, ไฟล์เป็น plain)
// -------------------------------
const color = {
  reset: "\x1b[0m",
  fg: {
    red: "\x1b[31m",
    yellow: "\x1b[33m",
    green: "\x1b[32m",
    cyan: "\x1b[36m",
    gray: "\x1b[90m",
    magenta: "\x1b[35m",
  },
};

// เวลา/ผู้ใช้/บทบาท
morgan.token("thaidate", () =>
  new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })
);
morgan.token("user", (req) => req.user?.username || "anonymous");
morgan.token("role", (req) => req.user?.role || "guest");

// สีตามรหัสสถานะ
morgan.token("statusColored", (_req, res) => {
  const s = res.statusCode;
  let c = color.fg.green; // 2xx
  if (s >= 500) c = color.fg.red; // 5xx
  else if (s >= 400) c = color.fg.yellow; // 4xx
  else if (s >= 300) c = color.fg.cyan; // 3xx
  return `${c}${s}${color.reset}`;
});

// (ออปชัน) ใส่สีให้ method ให้อ่านง่ายขึ้น
morgan.token("methodColored", (req) => {
  const m = req.method || "";
  const map = {
    GET: color.fg.cyan,
    POST: color.fg.green,
    PUT: color.fg.yellow,
    PATCH: color.fg.magenta,
    DELETE: color.fg.red,
  };
  const c = map[m] || color.fg.gray;
  return `${c}${m}${color.reset}`;
});

// ฟอร์แมตสำหรับ console (มีสี)
const consoleFormat =
  ':thaidate :remote-addr - :user [:role] ":methodColored :url" :statusColored :response-time ms';

// ฟอร์แมตสำหรับไฟล์ (ไม่มีสี)
const fileFormat =
  ':thaidate :remote-addr - :user [:role] ":method :url" :status :response-time ms';

// สร้าง stream สำหรับไฟล์
const logFile = path.join(__dirname, "logs.txt");
const accessLogStream = fs.createWriteStream(logFile, { flags: "a" });

// ใช้งาน morgan: แยกคนละตัวคนละ stream
app.use(
  morgan(consoleFormat, {
    stream: { write: (msg) => process.stdout.write(msg) },
  })
);

app.use(
  morgan(fileFormat, {
    stream: accessLogStream,
  })
);

// -------------------------------
// JWT parse (ให้ทุก request มี req.user)
// -------------------------------
app.use((req, res, next) => {
  const authHeader = req.headers["authorization"] || "";
  const xAuthToken = req.headers["x-auth-token"] || "";

  let token = null;

  if (authHeader.startsWith("Bearer ")) {
    token = authHeader.split(" ")[1];
  } else if (xAuthToken) {
    token = xAuthToken;
  }

  if (!token) {
    req.user = { role: "guest" };
    return next();
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    req.user = { role: "guest" };
  }

  next();
});

// -------------------------------
// Route modules (requires)
// -------------------------------
const internshipApplicants = require("./routes/internshipApplicants");
const ocrRoutes = require("./routes/ocrRoutes");
const financialRoutes = require("./routes/financialRoutes");
const mergeRoutes = require("./routes/mergeRoutes");
const authRoutes = require("./auth");
const ocrDocumentsRouter = require("./routes/ocr-documents");
const ocrexports = require("./routes/ocrexports");
const ocrtaxcertRoute = require("./routes/ocrtaxcert");
const ocrtaxcertExportRoute = require("./routes/ocrtaxcertexport");
const compareRoute = require("./routes/compare");
const userRoutes = require("./routes/users");
const ocrcredit = require("./routes/ocrcredit");
const lineWebhook = require("./routes/linewebhook");
const lineMessages = require("./routes/linemessages");
const userlineRoutes = require("./routes/userline");
const messageslineRoutes = require("./routes/mesagesline");
const pushRoutes = require("./routes/pushMessage");
const markReadRoute = require("./routes/markRead");
const linkuser = require("./routes/linkuser");
const ocrKbankRoute = require("./routes/ocrKbank_statements_geminiai");
const ocrBBLBankRoute = require("./routes/ocrBBLbank_statements_geminiai");
const ocrUOBbankRoute = require("./routes/ocrUOBbank_statements_geminiai");
const ocrKrungsriBankRoute = require("./routes/ocrKrungsribank_statements_geminiai");
const companiesRoutes = require("./routes/companies");
const exportCustomRent = require("./routes/exportCustomRent");
const templateExport = require("./routes/templateExport");
const tasksRouter = require("./routes/tasks");
const companyTasks = require("./routes/companyTasks");
const notesRoute = require("./routes/notes");
const monthlyTaxChecklists = require("./routes/monthlyTaxChecklists");
const excelEditorRoutes = require("./routes/excelEditor");
const ledgerProcessRoute = require("./routes/ledger-process");
const reconcileRoute = require("./routes/reconcile");
const paymentRoute = require("./routes/payment-process");
const matchInvoiceRoute = require("./routes/match-invoice");
const reconcileUobRoute = require("./routes/paymentReconcile");
const paymentReceiptsRoute = require("./routes/payment-receipts");
const chartOfAccountsRoute = require("./routes/chart-of-accouts");
const meRoute = require("./routes/me");
const logsRoute = require("./routes/logs");
const smeCompanyDetail = require("./routes/sme_company_detail");
const taskRoutes = require("./routes/tasksme");
const profileRoutes = require("./routes/profile");
const quotationsRoute = require("./routes/quotationsUpdate");
const invoiceRoutes = require("./routes/invoicesUpdate");
const receiptRoutes = require("./routes/receiptsUpdate");
const chartOfAccountsSub = require("./routes/chartOfAccountsSub");
const customersRoutes = require("./routes/customers");
const dashboardsme = require("./routes/dashboardsme");
const timesheetRoutes = require("./routes/timesheet");
const assignmentsRoutes = require("./routes/assignments");
const tsAdminRoutes = require("./routes/timesheet_admin");
const usersDashboardRoutes = require("./routes/usersdashboard");
const teamsRoutes = require("./routes/teams");
const teamUsersRoutes = require("./routes/team_users");
const creditNotesRoutes = require("./routes/creditnotesUpdate");
const quotationItemsRoutes = require("./routes/quotation_items");
const cancelledDocumentsRoutes = require("./routes/cancelledDocuments");
const salesTasksRoutes = require("./routes/salesTasks");
const smeCompanyRoutes = require("./routes/sme_company");
const registrationChecklists = require("./routes/registrationChecklists");
const schedulerLineflex = require("./routes/schedulerlineflex");
const automationRoutes = require("./routes/serviceContractAutomation");
const bugTrackingRoutes = require("./routes/bugtracking");
const regisTypeRoutes = require("./routes/regisType");
const regisRoutes = require("./routes/regis");
const regisItemsRoutes = require("./routes/regisItems");


//ADJ
const adjRouter = require('./routes/financialStatementAdj');

app.use('/api/adj', adjRouter);

//AILeadreviewqueue
const leadGroupReviewQueue = require('./routes/leadGroupReviewQueue');

// n8n Proxy (แก้ CORS: Browser ไม่สามารถยิงตรงไป localhost:5678 ได้)
const n8nProxyRoutes = require("./routes/n8nProxy");

//Generate Financial Statement
const generateFinancialStatement = require('./routes/generateFinancialStatement');

//AIAGENT
const fileExcel = require('./routes/filesExcel')
const sheetsExcel = require('./routes/sheetsExcel')
const noteExcel = require('./routes/excelNote')
// ✅ FIX B7: ลบ duplicate mount ออก — mount จริงอยู่ด้านล่าง (app.use('/api/financial', generateFinancialStatement))
// app.use("/api/financial", require("./routes/generateFinancialStatement")); // REMOVED — duplicate



// const customerEmailsRouter = require('./routes/customerEmails');
// NEW: LINE Group Sender router (prefix /api/linegroup)
const linegroupRoutes = require('./routes/linegroup');
const assistantRoutes = require('./routes/assistant');
const internAccessRoutes = require('./routes/internAccess');

// -------------------------------
// Public routes (ไม่ตรวจ role)
// -------------------------------
app.use("/api/auth", authRoutes);
app.use("/api/internship-applicants", internshipApplicants);
app.use("/api/webhook", lineWebhook); // LINE webhook เก่า (public)
app.use("/api/scheduler", require("./routes/schedulerlineflex"));
// LINE Group Sender (prefix ใหม่ /api/linegroup)
app.use("/api/linegroup", linegroupRoutes);
app.use("/api/linegroup", require("./routes/linereminder"));

// app.use('/api/linegroup', linegroupRoutes);

// ✅ อนุญาต webhook ใหม่ของ linegroup ให้เป็น public เช่นกัน
// NOTE: เราจะปล่อยผ่าน Gate ด้วยเงื่อนไขด้านล่าง แต่การ mount router ยังทำหลัง Gate ได้
// ถ้าอยากกันความสับสน สามารถย้ายบรรทัด mount '/api/linegroup' มาก่อน Gate ได้เช่นกัน

// -------------------------------
// Gate: Protected routes (ตรวจ role หลังจากนี้)
// -------------------------------
app.use((req, res, next) => {
  // ให้ตรงกับฝั่ง FE: มี manager/employee ด้วย
  const allowedRoles = ['admin', 'manager', 'head', 'member', 'employee', 'intern', 'system'];

  // อนุญาต path ที่เป็น public
  const p = req.path || "";
  // เปิดสิทธิ์ให้อ่านใบแจ้งหนี้/ใบเสร็จได้โดยไม่ต้อง auth (GET/HEAD เท่านั้น)
  if (
    (req.method === "GET" || req.method === "HEAD") &&
    (p.startsWith("/api/invoices") || p.startsWith("/api/receipts"))
  ) {
    return next();
  }
  // เปิด static uploads/media ให้สาธารณะ รวมถึง preflight
  if (
    (req.method === "GET" ||
      req.method === "HEAD" ||
      req.method === "OPTIONS") &&
    (p.startsWith("/uploads") || p.startsWith("/media"))
  ) {
    return next();
  }
  // อนุญาตเส้นทางฟรอนท์เอนด์ที่ใช้สำหรับพิมพ์เอกสาร (React SPA)
  if (
    (req.method === "GET" || req.method === "HEAD") &&
    (p.startsWith("/invoice/") ||
      p.startsWith("/quotation/") ||
      p.startsWith("/receipt/") ||
      p.startsWith("/credit-note/") ||
      p === "/favicon.ico")
  ) {
    return next();
  }
  if (
    p.startsWith("/api/auth/login") ||
    p.startsWith("/api/auth/register") ||
    p.startsWith("/api/internship-applicants") ||
    p.startsWith("/api/webhook") || // เดิม
    p.startsWith("/api/linegroup/webhook") // ✅ เพิ่ม webhook ใหม่ให้ข้าม Gate
  ) {
    return next();
  }

  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ error: "Access denied: unauthorized" });
  }
  next();
});

// -------------------------------
// Protected routes (ทั้งหมดวางหลัง Gate)
// -------------------------------

// Timesheet + Assignments
app.use("/api/assign", assignmentsRoutes);
app.use("/api/ts/admin", tsAdminRoutes);
app.use("/api", timesheetRoutes);
app.use("/api/ts/user-dashboard", require("./routes/ts_user_dashboard"));

// SME dashboards & masters
app.use("/api/dashboardsme", dashboardsme);
app.use("/api/customers", customersRoutes);
// app.use('/api/customers', customerEmailsRouter);
app.use("/api/chart-of-accounts-sub", chartOfAccountsSub);
app.use("/api/chart-of-accounts", chartOfAccountsRoute);

// Accounting docs
app.use("/api/credit-notes", creditNotesRoutes);
app.use("/api/receipts", receiptRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/quotations", quotationsRoute);
app.use("/api", quotationItemsRoutes); // ระวัง path ย่อยซ้อนกับ '/api' อื่น ๆ
app.use("/api/cancelled-documents", cancelledDocumentsRoutes); // combined + subroutes /quotations, /invoices

// Profiles / Teams / Users
app.use('/api/profile', profileRoutes);
app.use('/api/tasksme', taskRoutes);
app.use('/api/team-users', teamUsersRoutes);
app.use('/api/teams', teamsRoutes);
app.use('/api/usersdashboard', usersDashboardRoutes);
app.use('/api/users', userRoutes);
app.use('/api/me', meRoute);
app.use('/api/logs', logsRoute);
app.use('/api/assistant', assistantRoutes);
app.use('/api/intern-access', internAccessRoutes);

// Company & Tasks
app.use("/api/company-tasks", companyTasks);
app.use("/api/tasks", tasksRouter);
app.use("/api/companies", companiesRoutes);
app.use("/api/sme_company", smeCompanyDetail);
app.use("/api/sme_company", smeCompanyRoutes); // NOTE: base ซ้ำกับ sme_company_detail ให้แน่ใจว่า path ย่อยไม่ชนกัน
// Notes / Checklists / Editor
app.use("/api/notes", notesRoute);
app.use("/api/excel-editor", excelEditorRoutes);
app.use("/api/monthly-tax-checklists", monthlyTaxChecklists);
app.use("/api/registration-checklists", registrationChecklists);
app.use("/api/regis", regisRoutes);
app.use("/api/regis-type", regisTypeRoutes);
app.use("/api/regis-items", regisItemsRoutes);

app.use("/api", require("./routes/chartOfAccounts"));
app.use("/api", require("./routes/companyContracts"));

// Reconcile / Payment
app.use("/api/reconcilepayment", reconcileUobRoute);
app.use("/api/reconcilepayment", matchInvoiceRoute);
app.use("/api/reconcilepayment", paymentRoute);
app.use("/api/reconcile", reconcileRoute);
app.use("/api/payment-receipts", paymentReceiptsRoute);
app.use("/api", ledgerProcessRoute);

// Ledger / Financials / Merge / Compare
app.use("/api/financials", financialRoutes);
app.use("/api/merge", mergeRoutes);
app.use("/api/compare", compareRoute);

//AILeadreviewqueue
app.use('/api/lead-group-review-queue', leadGroupReviewQueue);
// ✅ เปลี่ยนจาก /api/generate-financial → /api/financial
// (ไม่ชนกับ /api/financials ที่มีอยู่แล้ว)
app.use('/api/financial', generateFinancialStatement);
app.use('/api/document-cover', documentCoverRoutes);

// n8n Proxy — ส่ง FormData ต่อไปยัง n8n โดยไม่มีปัญหา CORS
app.use("/api/n8n", n8nProxyRoutes);

//AIAGENT
app.use("/api/files", fileExcel)

// ถ้ายังไม่มี route /api/companies สำหรับ sme_company CRUD
app.use("/api/companies", require("./routes/companies")); // เพิ่มใหม่

app.use("/api", sheetsExcel); 
app.use("/api/sheets", sheetsExcel)
// ✅ เก็บ /api/note-config ไว้เหมือนเดิม (ไม่ชนกับ /api/notes ที่เป็น task notes)
// เพิ่ม /api/fin-notes เป็น alias ใหม่สำหรับ financial notes โดยเฉพาะ
// /api/note-config (เก่า) ย้ายไป /api/fin-notes แล้ว
app.use("/api/fin-notes", noteExcel)  // financial notes (excelNote.js)

// OCR & Exports
app.use("/api/ocrKbank", ocrKbankRoute);
app.use("/api/ocrBBLbank", ocrBBLBankRoute);
app.use("/api/ocrUOBbank", ocrUOBbankRoute);
app.use("/api/ocrKrungsribank", ocrKrungsriBankRoute);
app.use("/api/ocrcredit", ocrcredit);
app.use("/api/ocr-documents", ocrDocumentsRouter);
app.use("/api/ocrtaxcert", ocrtaxcertExportRoute); // export /:id/export
app.use("/api/ocrtaxcert", ocrtaxcertRoute);
app.use("/api/ocrexports", ocrexports);
app.use("/api/ocr-results", ocrRoutes);

// LINE (ต้อง auth หลังจากนี้ ยกเว้น webhook)
app.use("/api/line-messages", markReadRoute);
app.use("/api/line/push", pushRoutes);
app.use("/api/line-users", userlineRoutes);
app.use("/api/line-messages", messageslineRoutes);
app.use("/api/line-messages", lineMessages);

// LINE Group Sender (prefix ใหม่ /api/linegroup)
app.use("/api/linegroup", linegroupRoutes);

// Template / Export
app.use("/api/template", templateExport);
app.use("/api/export", exportCustomRent);
app.use("/api/sales-tasks", salesTasksRoutes);
app.use("/api/automation", automationRoutes);

// Linkuser
app.use("/api/linkuser", linkuser);

// Bug Tracking
app.use("/api/bug-tracking", bugTrackingRoutes);

// -------------------------------
// Reminder Cron
// -------------------------------
const { startReminderCron } = require("./routes/reminderScheduler");
const {
  startServiceContractInvoiceCron,
} = require("./routes/serviceContractInvoiceScheduler");
startReminderCron();
startServiceContractInvoiceCron({ io });

// -------------------------------
// 404 handler (หลัง mounts)
// -------------------------------
app.use((req, res) => {
  res.status(404).json({ error: "Not Found" });
});

// -------------------------------
// Start server + Fancy Banner
// -------------------------------
const PORT = process.env.PORT || 3000;

const clr = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  fg: {
    blue: "\x1b[34m",
    cyan: "\x1b[36m",
    green: "\x1b[32m",
    magenta: "\x1b[35m",
    yellow: "\x1b[33m",
    red: "\x1b[31m",
    gray: "\x1b[90m",
    white: "\x1b[37m",
  },
  bg: {
    blue: "\x1b[44m",
    magenta: "\x1b[45m",
  },
};

function getLocalIPv4() {
  const nets = os.networkInterfaces();
  const addrs = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) addrs.push(net.address);
    }
  }
  return addrs;
}

// -------------------------------
// Helper functions
// -------------------------------
function getClientIP(req) {
  let ip =
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.headers['x-real-ip'] ||
    req.ip ||
    req.connection?.remoteAddress ||
    '';

  // Normalize
  if (ip === '::1') ip = '127.0.0.1';
  if (ip.startsWith('::ffff:')) ip = ip.replace('::ffff:', '');

  return ip;
}


function thaiNow() {
  return new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" });
}

function pad(str, len) {
  const s = String(str);
  const n = Math.max(0, len - s.length);
  return s + " ".repeat(n);
}

function printBanner({ port, allowOrigins, hasSocket = true }) {
  const cols = Math.max(80, process.stdout.columns || 80);
  const w = Math.min(cols, 100);
  const line = "─".repeat(w - 2);
  const title = `${clr.bg.magenta}${clr.bold}  API SERVER  ${clr.reset}`;
  const name = process.env.npm_package_name || "app";
  const ver = process.env.npm_package_version
    ? `v${process.env.npm_package_version}`
    : "";
  const node = process.version;
  const mode = process.env.NODE_ENV || "development";
  const origins =
    allowOrigins && allowOrigins.length ? allowOrigins.join(", ") : "*";
  const ips = getLocalIPv4();

  const row = (left, right = "") => {
    const text = `${left}${right ? "  " + right : ""}`;
    const content = pad(text, w - 4);
    console.log(`┇ ${content} ┇`);
  };

  console.log(`${clr.fg.magenta}┏${line}┓${clr.reset}`);
  row(`${title}  ${clr.bold}${name}${ver ? " " + ver : ""}${clr.reset}`);
  row(
    `${clr.fg.cyan}Node${clr.reset}: ${node}   ${clr.fg.cyan}Mode${clr.reset}: ${mode}`
  );
  row(`${clr.fg.cyan}Time${clr.reset}: ${thaiNow()}`);
  row(`${clr.fg.cyan}CORS${clr.reset}: ${origins}`);
  row(
    `${clr.fg.cyan}Socket.IO${clr.reset}: ${hasSocket ? clr.fg.green + "enabled (JWT-aware)" + clr.reset : "disabled"
    }`
  );
  console.log(`┣${"━".repeat(w - 2)}┫`);

  // URLs
  row(`${clr.fg.green}Local${clr.reset}:   http://localhost:${port}`);
  getLocalIPv4().forEach((ip, i) =>
    row(
      `${i === 0 ? clr.fg.green + "Network" + clr.reset + ":" : "         "
      } http://${ip}:${port}`
    )
  );

  console.log(`┣${"━".repeat(w - 2)}┫`);
  row(
    `${clr.fg.gray}PID${clr.reset}: ${process.pid}   ${clr.fg.gray}Workdir${clr.reset
    }: ${process.cwd()}`
  );
  console.log(`${clr.fg.magenta}┗${line}┛${clr.reset}`);
}

//  bugtracking
// --- Global error handler (เคารพ status เดิม และ map Multer เป็น 400) ---
app.use((err, req, res, next) => {
  const isMulter =
    err instanceof multer.MulterError ||
    /Unexpected field/i.test(String(err?.message || ""));

  const status = err.status || err.statusCode || (isMulter ? 400 : 500);

  res.locals.__errorMessage = err?.message || "Internal Server Error";
  res.locals.__errorStack = err?.stack || null;

  if (res.headersSent) return next(err);

  const msg = isMulter
    ? `Invalid upload fields: ${err.code || res.locals.__errorMessage}`
    : res.locals.__errorMessage;

  res.status(status).json({ error: msg });
});


server.listen(PORT, () => {
  printBanner({ port: PORT, allowOrigins, hasSocket: true });
});