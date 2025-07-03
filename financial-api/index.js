const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const http = require('http');
const { Server } = require('socket.io');

dotenv.config();

const app = express();
const server = http.createServer(app); // ✅ เปลี่ยนจาก app.listen → server.listen
const io = new Server(server, {
  cors: {
    origin: '*', // หรือใส่ origin ของ frontend
    methods: ['GET', 'POST']
  }
});

// 👉 ให้ทุก route สามารถเรียกใช้ io ได้ 
app.set('io', io);

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// JWT middleware
app.use((req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      req.user = { role: 'guest' };
    }
  }
  next();
});

// Logging
morgan.token('user', (req) => req.user?.username || 'anonymous');
morgan.token('role', (req) => req.user?.role || 'guest');
app.use(morgan(':remote-addr - :user [:role] ":method :url" :status :response-time ms'));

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
const ocrKbankRoute = require('./routes/ocrKbank');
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

// app.use('/downloads', express.static(path.join(__dirname, 'downloads')));

io.on('connection', (socket) => {
  socket.on('checklistUpdated', (data) => {
    socket.broadcast.emit('checklistUpdated', data);
  });

  socket.on('disconnect', () => {
    // console.log('❌ Client disconnected:', socket.id);
  });
});

// ✅ ใช้ server.listen แทน app.listen
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
