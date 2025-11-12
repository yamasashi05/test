const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const path = require("path");
require("dotenv").config();
const applicantRoute = require('./routes/applicants');

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(express.json());

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    charset: 'utf8mb4'
});
db.connect((err) => {
    if (err) console.error("❌ Database connection failed:", err);
    else console.log("✅ Connected to database!");
});
app.set("db", db);

app.use("api/internship-applicants",applicantRoute);

app.listen(process.env.PORT, () => {
    console.log(`🚀 Backend running at http://localhost:${process.env.PORT}`);
});
