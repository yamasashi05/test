const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const fs = require('fs');
const os = require('os');
const morgan = require('morgan');
const axios = require('axios');
const jwt = require('jsonwebtoken');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// External Financial API Base URL
const FIN_API_BASE_URL = process.env.FIN_API_BASE_URL || 'http://localhost:3000';


app.use(cors({
  origin: '*',
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));


// -------------------------------
// Logging
// -------------------------------
morgan.token('thaidate', () =>
  new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })
);
morgan.token('user', (req) => req.user?.username || 'anonymous');
morgan.token('role', (req) => req.user?.role || 'guest');

const logFormat =
  ':thaidate :remote-addr - :user [:role] ":method :url" :status :response-time ms';

app.use(morgan(logFormat));

// Forward logs to Financial API server
app.use((req, res, next) => {
  res.on('finish', async () => {
    try {
      await axios.post(`${FIN_API_BASE_URL}/api/intern-log`, {
        method: req.method,
        path: req.originalUrl || req.url,
        status: res.statusCode,
        ip: req.ip,
        time: new Date().toISOString(),
      });
    } catch (err) {
      console.log('Forward log to 3000 failed:', err.message);
    }
  });

  next();
});

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

function authenticateDownload(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) return res.status(401).send("Missing token");

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).send("Invalid token");
    req.user = user;
    next();
  });
}

app.use('/uploads', express.static(uploadsDir));

const internshipApplicants = require('./routes/applicants');
app.use('/api/internship-applicants', internshipApplicants);

const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

app.get('/', (req, res) => {
  res.send('Internship API is running');
});

app.get("/secure-file/:name", authenticateDownload, (req, res) => {
  const fileName = req.params.name;
  const filePath = path.join(uploadsDir, fileName);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send("File not found");
  }

  res.sendFile(filePath);
});

const clr = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  fg: {
    magenta: '\x1b[35m',
    green: '\x1b[32m',
    cyan: '\x1b[36m',
    gray: '\x1b[90m',
  },
};

function getLocalIPv4() {
  const nets = os.networkInterfaces();
  const addrs = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) addrs.push(net.address);
    }
  }
  return addrs;
}

function thaiNow() {
  return new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
}

function pad(str, len) {
  const s = String(str);
  const n = Math.max(0, len - s.length);
  return s + ' '.repeat(n);
}

function printBanner({ port }) {
  const cols = Math.max(80, process.stdout.columns || 80);
  const w = Math.min(cols, 100);
  const line = '─'.repeat(w - 2);
  const title = `${clr.bold}${clr.fg.magenta}  API SERVER  ${clr.reset}`;
  const node = process.version;
  const mode = process.env.NODE_ENV || 'development';
  const ips = getLocalIPv4();

  const row = (text) => {
    const out = pad(text, w - 4);
    console.log(`┇ ${out} ┇`);
  };

  console.log(`${clr.fg.magenta}┏${line}┓${clr.reset}`);
  row(`${title} app`);
  row(`${clr.fg.cyan}Node${clr.reset}: ${node}   ${clr.fg.cyan}Mode${clr.reset}: ${mode}`);
  row(`${clr.fg.cyan}Time${clr.reset}: ${thaiNow()}`);
  row(`${clr.fg.cyan}CORS${clr.reset}: *`);
  console.log(`┣${'━'.repeat(w - 2)}┫`);

  row(`${clr.fg.green}Local${clr.reset}:   http://localhost:${port}`);
  ips.forEach((ip, i) =>
    row(`${i === 0 ? clr.fg.green + 'Network' + clr.reset + ':' : '         '} http://${ip}:${port}`)
  );

  console.log(`┣${'━'.repeat(w - 2)}┫`);
  row(`${clr.fg.gray}PID${clr.reset}: ${process.pid}   ${clr.fg.gray}Workdir${clr.reset}: ${process.cwd()}`);
  console.log(`${clr.fg.magenta}┗${line}┛${clr.reset}`);
}

app.listen(PORT, () => {
  printBanner({ port: PORT });
});

