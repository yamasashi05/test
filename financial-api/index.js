const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');

dotenv.config();

const app = express();
const server = http.createServer(app); // ✅ เปลี่ยนจาก app.listen → server.listen
// ... (code เดิม)
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'] }
});
app.set('io', io);

// === ให้ Socket.io Join Room ตามทีม ===
io.on('connection', (socket) => {
  socket.on('join-team', (teamId) => {
    if (teamId) socket.join(`team:${teamId}`);
  });
  socket.on('leave-team', (teamId) => {
    if (teamId) socket.leave(`team:${teamId}`);
  });
  // ถ้ามี reason เฉพาะ log เพิ่มได้
});


// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


const internshipApplicants = require('./routes/internshipApplicants');

app.use('/api/internship-applicants', internshipApplicants);
// JWT middleware
// JWT Middleware (ก่อน route ทุกอัน)
app.use((req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      req.user = { role: 'guest' };
    }
  } else {
    req.user = { role: 'guest' };
  }
  next();
});

// ✅ Route ที่ไม่ต้องล็อกอิน เช่น login/register
app.use('/api/auth', require('./auth'));

// 🔒 Middleware: Block guest ยกเว้น login/register
app.use((req, res, next) => {
  const allowedRoles = ['admin', 'head', 'member'];

  // อนุญาตเฉพาะ login/register ไม่ต้องตรวจ role
  if (req.path.startsWith('/api/auth/login') || req.path.startsWith('/api/auth/register')) {
    return next();
  }

  // ถ้า role ไม่ถูกต้อง → Block
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Access denied: unauthorized' });
  }

  next();
});



morgan.token('thaidate', () => {
  return new Date().toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok'
  });
});
const accessLogStream = fs.createWriteStream(path.join(__dirname, 'logs.txt'), { flags: 'a' });

// Logging
morgan.token('user', (req) => req.user?.username || 'anonymous');
morgan.token('role', (req) => req.user?.role || 'guest');
const format = ':thaidate :remote-addr - :user [:role] ":method :url" :status :response-time ms';

// 🔁 เขียน log ทั้งลงไฟล์และ console พร้อมกัน
app.use(morgan(format, {
  stream: {
    write: (message) => {
      process.stdout.write(message); // เขียนลง console
      accessLogStream.write(message); // เขียนลงไฟล์ logs.txt
    }
  }
}));
// Routes
const ocrRoutes = require('./routes/ocrRoutes');
const financialRoutes = require('./routes/financialRoutes');
const mergeRoutes = require('./routes/mergeRoutes');
const authRoutes = require('./auth');
const ocrDocumentsRouter = require('./routes/ocr-documents');
const ocrexports = require('./routes/ocrexports');
const ocrtaxcertRoute = require('./routes/ocrtaxcert');
const ocrtaxcertExportRoute = require('./routes/ocrtaxcertexport');
const compareRoute = require('./routes/compare');
const userRoutes = require('./routes/users');
const ocrcredit = require('./routes/ocrcredit');
const lineWebhook = require('./routes/linewebhook');
const lineMessages = require('./routes/linemessages');
const userlineRoutes = require('./routes/userline');
const messageslineRoutes = require('./routes/mesagesline');
const pushRoutes = require('./routes/pushMessage');
const markReadRoute = require('./routes/markRead');
const linkuser = require('./routes/linkuser');
const ocrKbankRoute = require('./routes/ocrKbank_statements_geminiai'); // ✅ ใช้ไฟล์นี้แทน ocrKbank_statements.js
const ocrBBLBankRoute = require('./routes/ocrBBLbank_statements_geminiai'); // ✅ ใช้ไฟล์นี้แทน ocrBBLbank_statements.js
const ocrUOBbankRoute = require('./routes/ocrUOBbank_statements_geminiai');
const ocrKrungsriBankRoute = require('./routes/ocrKrungsribank_statements_geminiai'); // ✅ ใช้ไฟล์นี้แทน ocrKrungsribank_statements.js
const companiesRoutes = require('./routes/companies');       // ✅ ต้องมีไฟล์นี้ด้วย
const exportCustomRent = require('./routes/exportCustomRent');
const templateExport = require('./routes/templateExport')
const tasksRouter = require('./routes/tasks')
const companyTasks = require('./routes/companyTasks');
const notesRoute = require('./routes/notes');
const monthlyTaxChecklists = require('./routes/monthlyTaxChecklists');
const excelEditorRoutes = require('./routes/excelEditor');
const ledgerProcessRoute = require('./routes/ledger-process');
const reconcileRoute = require('./routes/reconcile');
const paymentRoute = require('./routes/payment-process');
const matchInvoiceRoute = require('./routes/match-invoice');
const reconcileUobRoute = require('./routes/paymentReconcile');
const paymentReceiptsRoute = require('./routes/payment-receipts');
const chartOfAccountsRoute = require('./routes/chart-of-accouts');
const meRoute = require('./routes/me');
const logsRoute = require('./routes/logs');
const smeCompanyDetail = require('./routes/sme_company_detail');
const taskRoutes = require('./routes/tasksme');
const profileRoutes = require('./routes/profile');
const quotationsRoute = require('./routes/quotations');
const invoiceRoutes = require('./routes/invoices');
const receiptRoutes = require('./routes/receipts');
const chartOfAccountsSub = require('./routes/chartOfAccountsSub');
const customersRoutes = require('./routes/customers');
const dashboardsme = require('./routes/dashboardsme');
const timesheetRoutes = require('./routes/timesheet');

app.use('/api/assign', require('./routes/assignments'));
app.use('/api/ts/admin', require('./routes/timesheet_admin'));
app.use('/api', timesheetRoutes);
app.use('/api/dashboardsme', dashboardsme);
app.use('/api/customers', customersRoutes);
app.use('/api/chart-of-accounts-sub', chartOfAccountsSub);
app.use('/api/credit-notes', require('./routes/creditnotes'));
app.use('/api/receipts', receiptRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api', require('./routes/quotation_items'));
app.use('/api/quotations', quotationsRoute);
app.use('/api/profile', profileRoutes);
app.use('/api/tasksme', taskRoutes);
app.use('/api/team-users', require('./routes/team_users'));
app.use('/api/sme_company', smeCompanyDetail);
app.use('/api/logs', logsRoute);
app.use('/api/me', meRoute);
app.use('/api/chart-of-accounts', chartOfAccountsRoute);
app.use('/api/sme_company', require('./routes/sme_company'));
app.use('/api/usersdashboard', require('./routes/usersdashboard'));
app.use('/api/teams', require('./routes/teams'));
app.use('/api/payment-receipts', paymentReceiptsRoute);
app.use('/api/reconcilepayment', reconcileUobRoute);
app.use('/api/reconcilepayment', matchInvoiceRoute);
app.use('/api/reconcilepayment', paymentRoute);
app.use('/api/reconcile', reconcileRoute);
app.use('/api', ledgerProcessRoute);
app.use('/api/excel-editor', excelEditorRoutes);
app.use('/api/monthly-tax-checklists', monthlyTaxChecklists);
app.use('/api/notes', notesRoute);
app.use('/api/company-tasks', companyTasks);
app.use('/api/tasks', tasksRouter);
app.use('/api/template', templateExport);
app.use('/api/export', exportCustomRent);
app.use('/api/companies', companiesRoutes);
app.use('/api/ocrKbank', ocrKbankRoute);
app.use('/api/ocrBBLbank', ocrBBLBankRoute);
app.use('/api/ocrUOBbank', ocrUOBbankRoute);
app.use('/api/ocrKrungsribank', ocrKrungsriBankRoute); // ✅ ใช้ไฟล์นี้แทน ocrKrungsribank_statements.js
app.use('/api/linkuser', linkuser)
app.use('/api/line-messages', markReadRoute);
app.use('/api/line/push', pushRoutes);
app.use('/api/line-users', userlineRoutes);
app.use('/api/line-messages', messageslineRoutes);
app.use('/api/line-messages', lineMessages);
app.use('/api/webhook', lineWebhook);
app.use('/api/ocrcredit', ocrcredit);
app.use('/api/users', userRoutes);
app.use('/api/ocrtaxcert', ocrtaxcertExportRoute); // ✅ export /:id/export
app.use('/api/ocrtaxcert', ocrtaxcertRoute);
app.use('/api/ocrexports', ocrexports);
app.use('/api/ocr-documents', ocrDocumentsRouter);
app.use('/api/ocr-results', ocrRoutes);
app.use('/api/financials', financialRoutes);
app.use('/api/merge', mergeRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/compare', compareRoute);
app.use('/api/template', ocrexports);
app.use('/api/sales-tasks', require('./routes/salesTasks'));

// app.use('/downloads', express.static(path.join(__dirname, 'downloads')));
const { startReminderCron } = require('./routes/reminderScheduler');
startReminderCron();

io.on('connection', (socket) => {
  socket.on('checklistUpdated', (data) => {
    socket.broadcast.emit('checklistUpdated', data);
  });

  socket.on('disconnect', () => {
    // console.log('❌ Client disconnected:', socket.id);
  });
});
app.use((req, res, next) => {
  res.status(404).json({ error: 'Not Found' });
});
// ✅ ใช้ server.listen แทน app.listen
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
