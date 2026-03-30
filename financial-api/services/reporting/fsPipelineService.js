"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ExcelJS = require("exceljs");
const pdfParse = require("pdf-parse");
const pool = require("../../db");

const db = pool.promise();

const PIPELINE_UPLOAD_DIR = path.join(__dirname, "..", "uploads", "fs_pipeline");
const TEMPLATE_UPLOAD_DIR = path.join(__dirname, "..", "uploads", "fs_templates");

function ensureUploadDir() {
  if (!fs.existsSync(PIPELINE_UPLOAD_DIR)) {
    fs.mkdirSync(PIPELINE_UPLOAD_DIR, { recursive: true });
  }
}

function ensureTemplateUploadDir() {
  if (!fs.existsSync(TEMPLATE_UPLOAD_DIR)) {
    fs.mkdirSync(TEMPLATE_UPLOAD_DIR, { recursive: true });
  }
}

function safeJson(value, fallback = null) {
  if (value == null) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function normalizeText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .replace(/[()]/g, " ")
    .trim()
    .toLowerCase();
}

function normalizeLineCode(statementType, lineName, order) {
  const slug = normalizeText(lineName)
    .replace(/[^a-z0-9ก-๙]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return `${statementType}_${slug || `line_${order}`}`;
}

function parseNumeric(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw || raw === "-" || raw === "–") return null;
  const cleaned = raw.replace(/,/g, "").replace(/[()]/g, "");
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return raw.includes("(") && raw.includes(")") ? -num : num;
}

function detectStatementType(sheetName, rowText = "") {
  const target = `${sheetName || ""} ${rowText || ""}`.toLowerCase();
  if (
    target.includes("ฐานะการเงิน") ||
    target.includes("balance sheet") ||
    target.includes("statement of financial position")
  ) {
    return target.includes("หนี้สิน") || target.includes("liab") ? "BS_LIAB_EQUITY" : "BS_ASSET";
  }
  if (
    target.includes("กำไรขาดทุน") ||
    target.includes("income statement") ||
    target.includes("profit") ||
    target.includes("loss")
  ) {
    return "PL";
  }
  if (
    target.includes("เปลี่ยนแปลงส่วนของผู้ถือหุ้น") ||
    target.includes("equity")
  ) {
    return "EQ";
  }
  if (
    target.includes("กระแสเงินสด") ||
    target.includes("cash flow")
  ) {
    return "CF";
  }
  return null;
}

function deriveSectionCode(statementType, lineName) {
  const text = normalizeText(lineName);
  if (statementType === "BS_ASSET") {
    if (text.includes("หมุนเวียน")) return "current_asset";
    return "asset";
  }
  if (statementType === "BS_LIAB_EQUITY") {
    if (text.includes("หนี้สิน")) return "liability";
    if (text.includes("ผู้ถือหุ้น") || text.includes("ทุน")) return "equity";
    return "liability_equity";
  }
  if (statementType === "PL") {
    if (text.includes("รายได้")) return "income";
    if (text.includes("ต้นทุน")) return "cogs";
    if (text.includes("ค่าใช้จ่าย")) return "expense";
    return "pl";
  }
  return statementType.toLowerCase();
}

function extractPossibleYears(value) {
  const raw = String(value || "");
  if (!raw) return [];

  const matches = raw.match(/(?:25\d{2}|20\d{2})/g) || [];
  const years = new Set();
  matches.forEach((match) => {
    const year = Number(match);
    if (!Number.isFinite(year)) return;
    if (year >= 2500) {
      years.add(year);
      years.add(year - 543);
      return;
    }
    years.add(year);
    years.add(year + 543);
  });
  return Array.from(years);
}

function buildTargetYears(financialYear) {
  const year = Number(financialYear || 0);
  const years = new Set();
  if (!Number.isFinite(year) || year <= 0) return years;
  years.add(year);
  if (year >= 2500) {
    years.add(year - 543);
  } else if (year >= 1900) {
    years.add(year + 543);
  }
  return years;
}

function isMostlyDigits(value) {
  const text = String(value || "").trim();
  if (!text) return false;
  return /^[0-9\s,()./-]+$/.test(text);
}

function isLikelyHeaderLabel(value) {
  const text = normalizeText(value);
  if (!text) return true;
  return [
    "หมายเหตุ",
    "note",
    "หน่วย",
    "unit",
    "บาท",
    "baht",
    "งบการเงิน",
    "บริษัท",
    "สำหรับปี",
    "for the year",
    "สิ้นสุดวันที่",
    "ended",
    "ending",
  ].some((token) => text.includes(token));
}

function pickLineNameAndNote(values) {
  const textEntries = values
    .map((raw, index) => ({ index: index + 1, text: String(raw ?? "").trim() }))
    .filter((entry) => entry.text && !isMostlyDigits(entry.text));

  if (!textEntries.length) {
    return { lineName: null, noteNo: null };
  }

  const filtered = textEntries.filter((entry) => !isLikelyHeaderLabel(entry.text));
  const candidates = filtered.length ? filtered : textEntries;
  const first = candidates[0];
  const second = candidates[1];

  if (
    first &&
    second &&
    /^หมายเหตุ$|^note$|^[0-9]{1,3}$|^[0-9]{1,3}[./-][0-9]{1,3}$/.test(first.text.toLowerCase())
  ) {
    return { lineName: second.text, noteNo: first.text };
  }

  return { lineName: first.text, noteNo: null };
}

function findYearColumns(sheet, targetYears) {
  const hits = new Map();
  const scanLimit = Math.min(sheet.rowCount || 0, 12);

  for (let rowNumber = 1; rowNumber <= scanLimit; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];
    values.forEach((value, index) => {
      const years = extractPossibleYears(value);
      if (!years.length) return;
      if (!years.some((year) => targetYears.has(year))) return;
      const column = index + 1;
      hits.set(column, (hits.get(column) || 0) + 1);
    });
  }

  return Array.from(hits.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0] - b[0];
    })
    .map(([column]) => column);
}

function pickAmountFromRow(values, preferredColumns) {
  const numericEntries = values
    .map((raw, index) => ({ column: index + 1, value: parseNumeric(raw) }))
    .filter((entry) => entry.value !== null);

  if (!numericEntries.length) return null;

  if (preferredColumns.length) {
    const preferred = numericEntries.filter((entry) => preferredColumns.includes(entry.column));
    if (preferred.length) {
      return preferred[preferred.length - 1].value;
    }
  }

  return numericEntries[numericEntries.length - 1].value;
}

function shouldSkipFinancialLine(lineName, amount) {
  const text = normalizeText(lineName);
  if (!text || amount === null) return true;
  if (lineName.length > 255) return true;

  const blockedTokens = [
    "งบแสดงฐานะ",
    "งบกำไรขาดทุน",
    "งบกระแสเงินสด",
    "งบการเปลี่ยนแปลง",
    "หมายเหตุประกอบ",
    "หน่วย",
    "unit",
    "บาท",
    "baht",
    "บริษัท",
    "สำหรับปี",
    "for the year",
    "สิ้นสุดวันที่",
  ];
  if (blockedTokens.some((token) => text.includes(token))) return true;
  if (extractPossibleYears(lineName).length) return true;
  return false;
}

async function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const buffer = await fs.promises.readFile(filePath);
  hash.update(buffer);
  return hash.digest("hex");
}

async function getSmeCompanyById(companyId) {
  const id = Number(companyId || 0);
  if (!id) return null;
  const [[row]] = await db.query(
    `SELECT id, company_name, tax_id
     FROM sme_company
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return row || null;
}

async function getCustomerCompanyById(customerId) {
  const id = Number(customerId || 0);
  if (!id) return null;
  const [[row]] = await db.query(
    `SELECT
        id,
        prefix,
        name AS company_name,
        tax_id,
        business_type,
        contact_name,
        email,
        address,
        subdistrict,
        district,
        province,
        zipcode,
        branch
     FROM customers
     WHERE id = ?
       AND entity_type = 'นิติบุคคล'
     LIMIT 1`,
    [id]
  );
  return row || null;
}

function buildCustomerAddress(customer = {}) {
  return [
    customer.address,
    customer.subdistrict,
    customer.district,
    customer.province,
    customer.zipcode,
  ]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(" ");
}

async function ensureSmeCompanyForCustomer(customerId) {
  const customer = await getCustomerCompanyById(customerId);
  if (!customer) {
    const err = new Error(`customer_id ${customerId} not found in customers`);
    err.code = "CUSTOMER_NOT_FOUND";
    throw err;
  }

  const params = [];
  const where = [];

  if (customer.tax_id) {
    where.push("tax_id COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci");
    params.push(customer.tax_id);
  }
  where.push("REPLACE(TRIM(company_name), ' ', '') COLLATE utf8mb4_unicode_ci = REPLACE(TRIM(?), ' ', '') COLLATE utf8mb4_unicode_ci");
  params.push(customer.company_name);

  const [[existing]] = await db.query(
    `SELECT id, company_name, tax_id
     FROM sme_company
     WHERE ${where.join(" OR ")}
     ORDER BY
       CASE
         WHEN ? IS NOT NULL AND ? <> '' AND tax_id COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci THEN 0
         ELSE 1
       END,
       id ASC
     LIMIT 1`,
    [...params, customer.tax_id || null, customer.tax_id || "", customer.tax_id || ""]
  );

  if (existing?.id) {
    return {
      smeCompanyId: existing.id,
      customer,
      created: false,
    };
  }

  const [insertResult] = await db.query(
    `INSERT INTO sme_company
      (company_name, prefix, tax_id, name_en, address, branch, tel, email, website, vat, wht)
     VALUES (?, ?, ?, NULL, ?, ?, NULL, ?, NULL, ?, ?)`,
    [
      customer.company_name,
      customer.prefix || null,
      customer.tax_id || null,
      buildCustomerAddress(customer) || null,
      customer.branch || "00000",
      customer.email || null,
      0,
      0,
    ]
  );

  return {
    smeCompanyId: insertResult.insertId,
    customer,
    created: true,
  };
}

function normalizeFsSourceFileRole(fileRole, { preferPrior = false } = {}) {
  const role = String(fileRole || "").trim().toLowerCase();
  if (!role) return null;

  const directMap = {
    prev_fs_pdf: "prev_fs_pdf",
    prev_fs_xlsx: "prev_fs_xlsx",
    prev_tb_xlsx: "prev_tb_xlsx",
    curr_fs_xlsx: "curr_fs_xlsx",
    curr_tb_xlsx: "curr_tb_xlsx",
    current_tb_excel: preferPrior ? "prev_tb_xlsx" : "curr_tb_xlsx",
    current_tb_xlsx: preferPrior ? "prev_tb_xlsx" : "curr_tb_xlsx",
    prev_tb_excel: "prev_tb_xlsx",
    current_fs_excel: preferPrior ? "prev_fs_xlsx" : "curr_fs_xlsx",
    current_fs_xlsx: preferPrior ? "prev_fs_xlsx" : "curr_fs_xlsx",
  };

  return directMap[role] || null;
}

async function listPipelineCompanies({ limit = 500 } = {}) {
  const [rows] = await db.query(
    `SELECT
        c.id AS customer_id,
        c.name AS company_name,
        c.tax_id,
        c.business_type,
        c.prefix,
        mapped.id AS sme_company_id,
        mapped.company_name AS sme_company_name,
        mapped.tax_id AS sme_company_tax_id
     FROM customers c
     LEFT JOIN sme_company mapped
       ON mapped.id = (
         SELECT sc.id
         FROM sme_company sc
         WHERE (
           c.tax_id IS NOT NULL
           AND c.tax_id <> ''
           AND sc.tax_id COLLATE utf8mb4_unicode_ci = c.tax_id COLLATE utf8mb4_unicode_ci
         ) OR (
           (c.tax_id IS NULL OR c.tax_id = '')
           AND REPLACE(TRIM(sc.company_name), ' ', '') COLLATE utf8mb4_unicode_ci =
               REPLACE(TRIM(c.name), ' ', '') COLLATE utf8mb4_unicode_ci
         )
         ORDER BY
           CASE
             WHEN c.tax_id IS NOT NULL
              AND c.tax_id <> ''
              AND sc.tax_id COLLATE utf8mb4_unicode_ci = c.tax_id COLLATE utf8mb4_unicode_ci
             THEN 0
             ELSE 1
           END,
           sc.id ASC
         LIMIT 1
       )
     WHERE c.entity_type = 'นิติบุคคล'
     ORDER BY c.name ASC
     LIMIT ?`,
    [Number(limit) || 500]
  );

  return rows.map((row) => ({
    id: row.sme_company_id || "",
    customer_id: row.customer_id,
    company_name: row.company_name,
    tax_id: row.tax_id || "",
    business_type: row.business_type || "",
    prefix: row.prefix || "",
    sme_company_id: row.sme_company_id || null,
    sme_company_name: row.sme_company_name || null,
    is_mapped: !!row.sme_company_id,
  }));
}

async function registerSourceFile({
  companyId,
  financialYear,
  fileRole,
  originalName,
  storagePath,
  mimeType,
  uploadedBy,
}) {
  const normalizedFileRole = normalizeFsSourceFileRole(fileRole);
  if (!normalizedFileRole) {
    const err = new Error(`Unsupported fs_source_files.file_role: ${fileRole}`);
    err.status = 422;
    err.code = "UNSUPPORTED_FS_SOURCE_FILE_ROLE";
    throw err;
  }

  const fileHash = await sha256File(storagePath);
  const [result] = await db.query(
    `INSERT INTO fs_source_files
       (company_id, financial_year, file_role, original_name, storage_path, mime_type, file_hash, uploaded_by, parser_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'uploaded')`,
    [
      companyId,
      financialYear,
      normalizedFileRole,
      originalName,
      storagePath,
      mimeType || null,
      fileHash,
      uploadedBy || null,
    ]
  );
  return result.insertId;
}

async function registerDocumentTemplate({
  companyId,
  templateRole,
  templateName,
  originalName,
  storagePath,
  mimeType,
  uploadedBy,
}) {
  const fileHash = await sha256File(storagePath);
  const [result] = await db.query(
    `INSERT INTO fs_document_templates
       (company_id, template_role, template_name, original_name, storage_path, mime_type, file_hash, uploaded_by, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      companyId || null,
      templateRole,
      templateName,
      originalName,
      storagePath,
      mimeType || null,
      fileHash,
      uploadedBy || null,
    ]
  );
  return result.insertId;
}

async function listDocumentTemplates({ companyId, templateRole, activeOnly = false, limit = 200 } = {}) {
  const where = [];
  const params = [];
  if (companyId) {
    where.push("(t.company_id = ? OR t.company_id IS NULL)");
    params.push(companyId);
  }
  if (templateRole) {
    where.push("t.template_role = ?");
    params.push(templateRole);
  }
  if (activeOnly) {
    where.push("t.is_active = 1");
  }
  params.push(Number(limit) || 200);

  const [rows] = await db.query(
    `SELECT t.*, sc.company_name
     FROM fs_document_templates t
     LEFT JOIN sme_company sc ON sc.id = t.company_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY t.template_role ASC, t.is_active DESC, t.id DESC
     LIMIT ?`,
    params
  );
  return rows;
}

async function getDocumentTemplateDetail(templateId) {
  const [[row]] = await db.query(
    `SELECT t.*, sc.company_name
     FROM fs_document_templates t
     LEFT JOIN sme_company sc ON sc.id = t.company_id
     WHERE t.id = ?`,
    [templateId]
  );
  if (!row) return null;

  const detail = {
    ...row,
    preview_type: "none",
    preview: null,
  };

  try {
    const ext = String(path.extname(row.storage_path || row.original_name || "") || "").toLowerCase();
    if (ext === ".docx") {
      const PizZip = require("pizzip");
      const content = await fs.promises.readFile(row.storage_path, "binary");
      const zip = new PizZip(content);
      const xml = zip.file("word/document.xml")?.asText?.() || "";
      detail.preview_type = "docx";
      detail.preview = {
        text_excerpt: String(xml || "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 1600),
      };
      return detail;
    }

    const stat = await fs.promises.stat(row.storage_path);
    detail.preview_type = "file";
    detail.preview = { size_bytes: stat.size };
    return detail;
  } catch (err) {
    detail.preview_type = "error";
    detail.preview = { message: err.message };
    return detail;
  }
}

async function activateDocumentTemplate(templateId) {
  const [[row]] = await db.query(`SELECT * FROM fs_document_templates WHERE id = ?`, [templateId]);
  if (!row) throw new Error("Template not found");

  if (row.company_id) {
    await db.query(
      `UPDATE fs_document_templates
       SET is_active = 0
       WHERE template_role = ?
         AND company_id = ?`,
      [row.template_role, row.company_id]
    );
  } else {
    await db.query(
      `UPDATE fs_document_templates
       SET is_active = 0
       WHERE template_role = ?
         AND company_id IS NULL`,
      [row.template_role]
    );
  }

  await db.query(`UPDATE fs_document_templates SET is_active = 1 WHERE id = ?`, [templateId]);
  return templateId;
}

async function listSourceFiles({ companyId, financialYear, fileRole, limit = 100 } = {}) {
  const where = [];
  const params = [];
  if (companyId) {
    where.push("sf.company_id = ?");
    params.push(companyId);
  }
  if (financialYear) {
    where.push("sf.financial_year = ?");
    params.push(financialYear);
  }
  if (fileRole) {
    where.push("sf.file_role = ?");
    params.push(fileRole);
  }
  params.push(Number(limit) || 100);

  const [rows] = await db.query(
    `SELECT sf.*, sc.company_name
     FROM fs_source_files sf
     JOIN sme_company sc ON sc.id = sf.company_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY sf.id DESC
     LIMIT ?`,
    params
  );
  return rows;
}

async function getSourceFileDetail(sourceFileId) {
  const [[row]] = await db.query(
    `SELECT sf.*, sc.company_name
     FROM fs_source_files sf
     JOIN sme_company sc ON sc.id = sf.company_id
     WHERE sf.id = ?`,
    [sourceFileId]
  );
  if (!row) return null;

  const ext = String(path.extname(row.storage_path || row.original_name || "") || "").toLowerCase();
  const detail = {
    ...row,
    preview_type: "none",
    preview: null,
  };

  try {
    if (ext === ".xlsx" || ext === ".xlsm" || ext === ".xls") {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(row.storage_path);
      const worksheets = workbook.worksheets.map((sheet) => {
        const rows = [];
        sheet.eachRow({ includeEmpty: false }, (excelRow, rowNumber) => {
          if (rows.length >= 8) return;
          const values = Array.isArray(excelRow.values) ? excelRow.values.slice(1, 9) : [];
          rows.push({
            row_number: rowNumber,
            values: values.map((v) => (v == null ? "" : String(v).trim())).filter((v) => v !== ""),
          });
        });
        return {
          name: sheet.name,
          row_count: sheet.rowCount,
          column_count: sheet.columnCount,
          sample_rows: rows,
        };
      });
      detail.preview_type = "xlsx";
      detail.preview = { worksheets };
      return detail;
    }

    if (ext === ".pdf") {
      const buffer = await fs.promises.readFile(row.storage_path);
      const parsed = await pdfParse(buffer);
      detail.preview_type = "pdf";
      detail.preview = {
        numpages: parsed.numpages || 0,
        info: parsed.info || null,
        text_excerpt: String(parsed.text || "").replace(/\s+/g, " ").trim().slice(0, 1200),
        has_text: Boolean(String(parsed.text || "").trim()),
      };
      return detail;
    }

    const stat = await fs.promises.stat(row.storage_path);
    detail.preview_type = "file";
    detail.preview = { size_bytes: stat.size };
    return detail;
  } catch (err) {
    detail.preview_type = "error";
    detail.preview = { message: err.message };
    return detail;
  }
}

async function createImportJob({ jobType, requestedBy, sourceFileIds = [] }) {
  if (!Array.isArray(sourceFileIds) || sourceFileIds.length === 0) {
    throw new Error("sourceFileIds is required");
  }

  const placeholders = sourceFileIds.map(() => "?").join(",");
  const [files] = await db.query(
    `SELECT id, company_id, financial_year
     FROM fs_source_files
     WHERE id IN (${placeholders})`,
    sourceFileIds
  );

  if (!files.length) throw new Error("No source files found");

  const [jobResult] = await db.query(
    `INSERT INTO import_jobs (job_type, requested_by, scope_json, status, total_items)
     VALUES (?, ?, ?, 'queued', ?)`,
    [jobType, requestedBy || null, JSON.stringify({ source_file_ids: sourceFileIds }), files.length]
  );

  for (const file of files) {
    await db.query(
      `INSERT INTO import_job_items
         (job_id, company_id, financial_year, source_file_id, stage, status)
       VALUES (?, ?, ?, ?, 'queued', 'queued')`,
      [jobResult.insertId, file.company_id, file.financial_year, file.id]
    );
    await db.query(
      `UPDATE fs_source_files
       SET parser_status = 'queued', parser_message = NULL
       WHERE id = ?`,
      [file.id]
    );
  }

  return jobResult.insertId;
}

async function listImportJobs(limit = 50) {
  const [rows] = await db.query(
    `SELECT *
     FROM import_jobs
     ORDER BY id DESC
     LIMIT ?`,
    [Number(limit) || 50]
  );
  return rows;
}

async function getImportJob(jobId) {
  const [[job]] = await db.query(`SELECT * FROM import_jobs WHERE id = ?`, [jobId]);
  if (!job) return null;
  const [items] = await db.query(
    `SELECT iji.*, sf.original_name, sf.file_role, sc.company_name
     FROM import_job_items iji
     JOIN fs_source_files sf ON sf.id = iji.source_file_id
     JOIN sme_company sc ON sc.id = iji.company_id
     WHERE iji.job_id = ?
     ORDER BY iji.id ASC`,
    [jobId]
  );
  return { ...job, items };
}

async function getImportJobTimeline(jobId) {
  const [[job]] = await db.query(`SELECT * FROM import_jobs WHERE id = ?`, [jobId]);
  if (!job) return null;

  const [items] = await db.query(
    `SELECT iji.*, sf.original_name, sf.file_role, sc.company_name
     FROM import_job_items iji
     JOIN fs_source_files sf ON sf.id = iji.source_file_id
     JOIN sme_company sc ON sc.id = iji.company_id
     WHERE iji.job_id = ?
     ORDER BY iji.id ASC`,
    [jobId]
  );

  const events = [];
  const pushEvent = (time, type, payload) => {
    if (!time) return;
    events.push({
      at: time,
      type,
      ...payload,
    });
  };

  pushEvent(job.created_at, "job_created", {
    label: `Job #${job.id} created`,
    status: job.status,
  });
  pushEvent(job.started_at, "job_started", {
    label: `Job #${job.id} started`,
    status: job.status,
  });
  pushEvent(job.finished_at, "job_finished", {
    label: `Job #${job.id} finished`,
    status: job.status,
  });

  for (const item of items) {
    pushEvent(item.started_at, "item_started", {
      item_id: item.id,
      company_id: item.company_id,
      company_name: item.company_name,
      source_file_id: item.source_file_id,
      original_name: item.original_name,
      file_role: item.file_role,
      stage: item.stage,
      status: item.status,
      label: `${item.company_name} / ${item.original_name} started`,
    });
    pushEvent(item.finished_at, "item_finished", {
      item_id: item.id,
      company_id: item.company_id,
      company_name: item.company_name,
      source_file_id: item.source_file_id,
      original_name: item.original_name,
      file_role: item.file_role,
      stage: item.stage,
      status: item.status,
      error_code: item.error_code,
      error_message: item.error_message,
      label: `${item.company_name} / ${item.original_name} -> ${item.status}`,
    });
  }

  events.sort((a, b) => {
    const atA = new Date(a.at).getTime();
    const atB = new Date(b.at).getTime();
    return atB - atA;
  });

  const itemStats = {
    total_items: items.length,
    queued_items: items.filter((item) => item.status === "queued").length,
    running_items: items.filter((item) => item.status === "running").length,
    success_items: items.filter((item) => item.status === "success").length,
    review_items: items.filter((item) => item.status === "review_required").length,
    failed_items: items.filter((item) => item.status === "failed").length,
  };

  return {
    job,
    item_stats: itemStats,
    events,
  };
}

async function getNextVersion(tableName, companyId, financialYear, snapshotType) {
  const sql =
    tableName === "fs_snapshots"
      ? `SELECT COALESCE(MAX(version_no), 0) AS max_version
         FROM fs_snapshots
         WHERE company_id = ? AND financial_year = ? AND snapshot_type = ?`
      : `SELECT COALESCE(MAX(version_no), 0) AS max_version
         FROM tb_snapshots
         WHERE company_id = ? AND financial_year = ?`;
  const params = tableName === "fs_snapshots"
    ? [companyId, financialYear, snapshotType]
    : [companyId, financialYear];
  const [[row]] = await db.query(sql, params);
  return Number(row?.max_version || 0) + 1;
}

async function createReviewIssue({
  snapshotType,
  snapshotId,
  jobItemId,
  companyId,
  financialYear,
  issueCode,
  issueDetail,
  severity = "medium",
}) {
  await db.query(
    `INSERT INTO snapshot_review_queue
       (snapshot_type, snapshot_id, job_item_id, company_id, financial_year, issue_code, issue_detail, severity, review_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
    [snapshotType, snapshotId || null, jobItemId || null, companyId, financialYear, issueCode, issueDetail || null, severity]
  );
}

async function ensureReviewIssueForReviewRequired({
  snapshotType,
  snapshotId,
  jobItemId,
  companyId,
  financialYear,
  issueCode,
  issueDetail,
  severity = "medium",
}) {
  const [[existing]] = await db.query(
    `SELECT id
     FROM snapshot_review_queue
     WHERE job_item_id <=> ?
       AND snapshot_type = ?
       AND issue_code = ?
     ORDER BY id DESC
     LIMIT 1`,
    [jobItemId || null, snapshotType, issueCode]
  );
  if (existing?.id) return existing.id;

  await createReviewIssue({
    snapshotType,
    snapshotId,
    jobItemId,
    companyId,
    financialYear,
    issueCode,
    issueDetail,
    severity,
  });
  return null;
}

async function recomputeJobTotals(jobId) {
  const [[stats]] = await db.query(
    `SELECT
        COUNT(*) AS total_items,
        SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) AS success_items,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_items,
        SUM(CASE WHEN status = 'review_required' THEN 1 ELSE 0 END) AS review_items,
        SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) AS running_items,
        SUM(CASE WHEN status = 'queued' THEN 1 ELSE 0 END) AS queued_items
     FROM import_job_items
     WHERE job_id = ?`,
    [jobId]
  );

  let nextStatus = "queued";
  if ((stats.running_items || 0) > 0) nextStatus = "running";
  else if ((stats.queued_items || 0) > 0) nextStatus = "queued";
  else if ((stats.failed_items || 0) > 0 && ((stats.success_items || 0) > 0 || (stats.review_items || 0) > 0)) nextStatus = "completed_with_errors";
  else if ((stats.failed_items || 0) > 0 && (stats.success_items || 0) === 0 && (stats.review_items || 0) === 0) nextStatus = "failed";
  else nextStatus = "completed";

  await db.query(
    `UPDATE import_jobs
     SET status = ?,
         total_items = ?,
         success_items = ?,
         failed_items = ?,
         started_at = CASE WHEN started_at IS NULL AND ? = 'running' THEN NOW() ELSE started_at END,
         finished_at = CASE WHEN ? IN ('completed','completed_with_errors','failed') THEN NOW() ELSE finished_at END
     WHERE id = ?`,
    [
      nextStatus,
      Number(stats.total_items || 0),
      Number(stats.success_items || 0),
      Number(stats.failed_items || 0) + Number(stats.review_items || 0),
      nextStatus,
      nextStatus,
      jobId,
    ]
  );
}

async function claimQueuedJobItem() {
  const [[candidate]] = await db.query(
    `SELECT id, job_id
     FROM import_job_items
     WHERE status = 'queued'
     ORDER BY id ASC
     LIMIT 1`
  );
  if (!candidate) return null;

  const [update] = await db.query(
    `UPDATE import_job_items
     SET status = 'running', stage = 'extract', started_at = NOW()
     WHERE id = ? AND status = 'queued'`,
    [candidate.id]
  );
  if (!update.affectedRows) return null;

  await db.query(
    `UPDATE import_jobs
     SET status = 'running',
         started_at = COALESCE(started_at, NOW())
     WHERE id = ?`,
    [candidate.job_id]
  );
  return candidate.id;
}

async function loadJobItem(jobItemId) {
  const [[item]] = await db.query(
    `SELECT iji.*, sf.original_name, sf.storage_path, sf.file_role, sf.mime_type, sf.company_id AS sf_company_id,
            sc.company_name
     FROM import_job_items iji
     JOIN fs_source_files sf ON sf.id = iji.source_file_id
     JOIN sme_company sc ON sc.id = iji.company_id
     WHERE iji.id = ?`,
    [jobItemId]
  );
  return item || null;
}

async function parseFinancialWorkbook(filePath, financialYear) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const lines = [];
  const statementTypes = new Set();
  const worksheets = [];
  const targetYears = buildTargetYears(financialYear);
  let displayOrder = 1;

  workbook.worksheets.forEach((sheet, sheetIndex) => {
    let inheritedType = detectStatementType(sheet.name);
    const yearColumns = findYearColumns(sheet, targetYears);
    let parsedLineCount = 0;

    sheet.eachRow((row, rowNumber) => {
      const values = Array.isArray(row.values) ? row.values.slice(1) : [];
      const textCells = values.map((v) => String(v ?? "").trim()).filter(Boolean);
      if (!textCells.length) return;

      if (!inheritedType) {
        inheritedType = detectStatementType(sheet.name, textCells.join(" "));
      }
      const statementType = inheritedType || detectStatementType(sheet.name, textCells.join(" "));
      if (!statementType) return;

      const { lineName, noteNo } = pickLineNameAndNote(values);
      const amount = pickAmountFromRow(values, yearColumns);
      if (shouldSkipFinancialLine(lineName, amount)) return;

      statementTypes.add(statementType);
      parsedLineCount += 1;
      lines.push({
        statement_type: statementType,
        section_code: deriveSectionCode(statementType, lineName),
        parent_line_code: null,
        line_code: normalizeLineCode(statementType, lineName, displayOrder),
        line_name_th: lineName,
        line_name_en: null,
        note_no: noteNo,
        amount,
        display_order: displayOrder++,
        sign_hint: "normal",
        source_page: sheetIndex + 1,
        confidence_score: yearColumns.length ? 92 : 78,
        raw_text_json: {
          sheet_name: sheet.name,
          row_number: rowNumber,
          amount_columns: yearColumns,
          values,
        },
      });
    });

    worksheets.push({
      name: sheet.name,
      statement_type: inheritedType || null,
      year_columns: yearColumns,
      parsed_line_count: parsedLineCount,
    });
  });

  return {
    statementTypes: Array.from(statementTypes),
    lines,
    worksheets,
    targetYears: Array.from(targetYears),
  };
}

async function parseTrialBalanceWorkbook(filePath) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const sheet = workbook.worksheets[0];
  const lines = [];

  if (!sheet) return { lines, balanced: false };

  sheet.eachRow((row, rowNumber) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];
    const textCells = values.map((v) => String(v ?? "").trim()).filter(Boolean);
    const numericCells = values.map((v) => parseNumeric(v)).filter((v) => v !== null);

    if (textCells.length < 1 || numericCells.length < 1) return;

    lines.push({
      account_code: textCells[0] || null,
      account_name: textCells[1] || textCells[0],
      debit: numericCells[0] || 0,
      credit: numericCells[1] || 0,
      ending_balance: numericCells[numericCells.length - 1] || 0,
      mapped_statement_type: null,
      mapped_line_code: null,
      mapping_confidence: null,
      raw_row_json: { row_number: rowNumber, values },
    });
  });

  const totals = lines.reduce(
    (acc, line) => {
      acc.debit += Number(line.debit || 0);
      acc.credit += Number(line.credit || 0);
      return acc;
    },
    { debit: 0, credit: 0 }
  );

  return {
    lines,
    balanced: Math.abs(totals.debit - totals.credit) < 0.01,
    totals,
  };
}

async function createFsSnapshotFromParsed(item, parsed, extractedBy = "xlsx_parser") {
  const versionNo = await getNextVersion("fs_snapshots", item.company_id, item.financial_year, "prev_year_fs");
  const confidence = parsed.lines.length >= 10 && parsed.statementTypes.length >= 2 ? 88 : 65;
  const status = confidence >= 85 ? "approved" : "review_required";

  const validation = {
    line_count: parsed.lines.length,
    statement_types: parsed.statementTypes,
    confidence,
    source_file_name: item.original_name,
    target_years: parsed.targetYears || [],
    worksheets: parsed.worksheets || [],
  };

  const [result] = await db.query(
    `INSERT INTO fs_snapshots
       (company_id, financial_year, snapshot_type, version_no, source_file_id, source_job_item_id, statement_set_status, is_active, extracted_by, validation_json, approved_at)
     VALUES (?, ?, 'prev_year_fs', ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.company_id,
      item.financial_year,
      versionNo,
      item.source_file_id,
      item.id,
      status,
      status === "approved" ? 1 : 0,
      extractedBy,
      JSON.stringify(validation),
      status === "approved" ? new Date() : null,
    ]
  );

  if (status === "approved") {
    await db.query(
      `UPDATE fs_snapshots
       SET is_active = 0,
           statement_set_status = CASE WHEN id <> ? AND statement_set_status = 'approved' THEN 'superseded' ELSE statement_set_status END
       WHERE company_id = ? AND financial_year = ? AND snapshot_type = 'prev_year_fs' AND id <> ? AND is_active = 1`,
      [result.insertId, item.company_id, item.financial_year, result.insertId]
    );
  }

  for (const line of parsed.lines) {
    await db.query(
      `INSERT INTO fs_snapshot_lines
         (snapshot_id, statement_type, section_code, parent_line_code, line_code, line_name_th, line_name_en, note_no, amount, display_order, sign_hint, source_page, confidence_score, raw_text_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        result.insertId,
        line.statement_type,
        line.section_code,
        line.parent_line_code,
        line.line_code,
        line.line_name_th,
        line.line_name_en,
        line.note_no,
        line.amount,
        line.display_order,
        line.sign_hint,
        line.source_page,
        line.confidence_score,
        JSON.stringify(line.raw_text_json || {}),
      ]
    );
  }

  return {
    snapshotId: result.insertId,
    status,
    confidence,
    validation,
  };
}

async function createTbSnapshotFromParsed(item, parsed) {
  const versionNo = await getNextVersion("tb_snapshots", item.company_id, item.financial_year);
  const confidence = parsed.lines.length >= 10 && parsed.balanced ? 90 : 70;
  const status = confidence >= 85 ? "approved" : "review_required";

  const [result] = await db.query(
    `INSERT INTO tb_snapshots
       (company_id, financial_year, version_no, source_file_id, source_job_item_id, status, is_active, extracted_by, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'xlsx_parser', ?)`,
    [
      item.company_id,
      item.financial_year,
      versionNo,
      item.source_file_id,
      item.id,
      status,
      status === "approved" ? 1 : 0,
      status === "approved" ? new Date() : null,
    ]
  );

  if (status === "approved") {
    await db.query(
      `UPDATE tb_snapshots
       SET is_active = 0,
           status = CASE WHEN id <> ? AND status = 'approved' THEN 'superseded' ELSE status END
       WHERE company_id = ? AND financial_year = ? AND id <> ? AND is_active = 1`,
      [result.insertId, item.company_id, item.financial_year, result.insertId]
    );
  }

  for (const line of parsed.lines) {
    await db.query(
      `INSERT INTO tb_snapshot_lines
         (tb_snapshot_id, account_code, account_name, debit, credit, ending_balance, mapped_statement_type, mapped_line_code, mapping_confidence, raw_row_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        result.insertId,
        line.account_code,
        line.account_name,
        line.debit,
        line.credit,
        line.ending_balance,
        line.mapped_statement_type,
        line.mapped_line_code,
        line.mapping_confidence,
        JSON.stringify(line.raw_row_json || {}),
      ]
    );
  }

  return {
    snapshotId: result.insertId,
    status,
    confidence,
    balanced: parsed.balanced,
    totals: parsed.totals,
  };
}

async function markItemStatus(item, status, stage, payload = null, errorCode = null, errorMessage = null, confidence = null) {
  await db.query(
    `UPDATE import_job_items
     SET status = ?, stage = ?, payload_json = ?, error_code = ?, error_message = ?, confidence_score = ?, finished_at = NOW()
     WHERE id = ?`,
    [
      status,
      stage,
      payload ? JSON.stringify(payload) : null,
      errorCode,
      errorMessage,
      confidence,
      item.id,
    ]
  );

  const sourceStatus =
    status === "success" || status === "review_required"
      ? "parsed"
      : status === "failed"
        ? "failed"
        : "processing";
  await db.query(
    `UPDATE fs_source_files
     SET parser_status = ?, parser_message = ?
     WHERE id = ?`,
    [sourceStatus, errorMessage, item.source_file_id]
  );
  await recomputeJobTotals(item.job_id);
}

async function processImportJobItem(jobItemId) {
  const item = await loadJobItem(jobItemId);
  if (!item) throw new Error("Job item not found");

  const role = String(item.file_role || "").toLowerCase();
  try {
    if (role.endsWith("_pdf")) {
      let textLength = 0;
      try {
        const buffer = await fs.promises.readFile(item.storage_path);
        const parsedPdf = await pdfParse(buffer);
        textLength = String(parsedPdf.text || "").trim().length;
      } catch {
        textLength = 0;
      }

      const versionNo = await getNextVersion("fs_snapshots", item.company_id, item.financial_year, "prev_year_fs");
      const [snapshot] = await db.query(
        `INSERT INTO fs_snapshots
           (company_id, financial_year, snapshot_type, version_no, source_file_id, source_job_item_id, statement_set_status, is_active, extracted_by, validation_json)
         VALUES (?, ?, 'prev_year_fs', ?, ?, ?, 'review_required', 0, 'ocr', ?)`,
        [
          item.company_id,
          item.financial_year,
          versionNo,
          item.source_file_id,
          item.id,
          JSON.stringify({
            ocr_ready: false,
            parsed_text_length: textLength,
            message: "PDF requires OCR/vision extraction in v1",
          }),
        ]
      );

      await createReviewIssue({
        snapshotType: "fs",
        snapshotId: snapshot.insertId,
        jobItemId: item.id,
        companyId: item.company_id,
        financialYear: item.financial_year,
        issueCode: "OCR_LOW_CONFIDENCE",
        issueDetail: "PDF file was registered but OCR/vision extraction is not implemented in worker v1",
        severity: "high",
      });

      await markItemStatus(
        item,
        "review_required",
        "review",
        { snapshot_id: snapshot.insertId, extracted_by: "ocr", parsed_text_length: textLength },
        "OCR_REQUIRED",
        "PDF requires OCR/vision extraction",
        25
      );
      return { ok: true, reviewRequired: true, snapshotType: "fs", snapshotId: snapshot.insertId };
    }

    if (role.includes("tb")) {
      const parsed = await parseTrialBalanceWorkbook(item.storage_path);
      const saved = await createTbSnapshotFromParsed(item, parsed);
      if (!parsed.balanced) {
        await createReviewIssue({
          snapshotType: "tb",
          snapshotId: saved.snapshotId,
          jobItemId: item.id,
          companyId: item.company_id,
          financialYear: item.financial_year,
          issueCode: "TB_NOT_BALANCED",
          issueDetail: `Debit ${parsed.totals.debit} != Credit ${parsed.totals.credit}`,
          severity: "high",
        });
      }
      if (saved.status !== "approved") {
        await ensureReviewIssueForReviewRequired({
          snapshotType: "tb",
          snapshotId: saved.snapshotId,
          jobItemId: item.id,
          companyId: item.company_id,
          financialYear: item.financial_year,
          issueCode: !parsed.balanced ? "TB_NOT_BALANCED" : "MAPPING_LOW_CONFIDENCE",
          issueDetail: !parsed.balanced
            ? `Debit ${parsed.totals.debit} != Credit ${parsed.totals.credit}`
            : "Trial balance snapshot requires review before it can be used",
          severity: !parsed.balanced ? "high" : "medium",
        });
      }

      await markItemStatus(
        item,
        saved.status === "approved" ? "success" : "review_required",
        saved.status === "approved" ? "approved" : "review",
        { snapshot_id: saved.snapshotId, balanced: parsed.balanced, totals: parsed.totals },
        null,
        saved.status === "approved" ? null : "Trial balance requires review",
        saved.confidence
      );
      return { ok: true, snapshotType: "tb", snapshotId: saved.snapshotId, reviewRequired: saved.status !== "approved" };
    }

    const parsed = await parseFinancialWorkbook(item.storage_path, item.financial_year);
    const saved = await createFsSnapshotFromParsed(item, parsed, "xlsx_parser");
    if (parsed.lines.length < 10 || parsed.statementTypes.length < 2) {
      await createReviewIssue({
        snapshotType: "fs",
        snapshotId: saved.snapshotId,
        jobItemId: item.id,
        companyId: item.company_id,
        financialYear: item.financial_year,
        issueCode: "STATEMENT_MISSING",
        issueDetail: "Workbook parsing found too few lines or not enough statement types",
        severity: "medium",
      });
    }
    if (!parsed.worksheets.some((sheet) => Array.isArray(sheet.year_columns) && sheet.year_columns.length)) {
      await createReviewIssue({
        snapshotType: "fs",
        snapshotId: saved.snapshotId,
        jobItemId: item.id,
        companyId: item.company_id,
        financialYear: item.financial_year,
        issueCode: "YEAR_MISMATCH",
        issueDetail: "Workbook parser could not find a matching year column for the selected financial year",
        severity: "medium",
      });
    }
    if (saved.status !== "approved") {
      await ensureReviewIssueForReviewRequired({
        snapshotType: "fs",
        snapshotId: saved.snapshotId,
        jobItemId: item.id,
        companyId: item.company_id,
        financialYear: item.financial_year,
        issueCode: "UNKNOWN_LAYOUT",
        issueDetail: "Financial statement snapshot requires manual review before it can be used",
        severity: "medium",
      });
    }

    await markItemStatus(
      item,
      saved.status === "approved" ? "success" : "review_required",
      saved.status === "approved" ? "approved" : "review",
      { snapshot_id: saved.snapshotId, validation: saved.validation },
      null,
      saved.status === "approved" ? null : "Financial statement snapshot requires review",
      saved.confidence
    );
    return { ok: true, snapshotType: "fs", snapshotId: saved.snapshotId, reviewRequired: saved.status !== "approved" };
  } catch (err) {
    await markItemStatus(item, "failed", "failed", null, "PROCESSING_ERROR", err.message, null);
    throw err;
  }
}

async function listReviewQueue({ companyId, financialYear, status = "open", limit = 100 } = {}) {
  const where = [];
  const params = [];
  if (companyId) {
    where.push("rq.company_id = ?");
    params.push(companyId);
  }
  if (financialYear) {
    where.push("rq.financial_year = ?");
    params.push(financialYear);
  }
  if (status) {
    where.push("rq.review_status = ?");
    params.push(status);
  }
  params.push(Number(limit) || 100);

  const [rows] = await db.query(
    `SELECT rq.*, sc.company_name, iji.source_file_id, sf.original_name
     FROM snapshot_review_queue rq
     JOIN sme_company sc ON sc.id = rq.company_id
     LEFT JOIN import_job_items iji ON iji.id = rq.job_item_id
     LEFT JOIN fs_source_files sf ON sf.id = iji.source_file_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY rq.id DESC
     LIMIT ?`,
    params
  );
  return rows;
}

async function exportReviewQueueCsv({ companyId, financialYear, status } = {}) {
  const rows = await listReviewQueue({
    companyId,
    financialYear,
    status: status ?? "",
    limit: 5000,
  });

  const escapeCsv = (value) => {
    const str = String(value == null ? "" : value);
    if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, "\"\"")}"`;
    return str;
  };

  const headers = [
    "id",
    "company_id",
    "company_name",
    "financial_year",
    "snapshot_type",
    "snapshot_id",
    "job_item_id",
    "issue_code",
    "issue_detail",
    "severity",
    "review_status",
    "assigned_to",
    "resolution_note",
    "source_file_id",
    "original_name",
    "created_at",
    "resolved_at",
  ];

  const lines = rows.map((row) => [
    row.id,
    row.company_id,
    row.company_name,
    row.financial_year,
    row.snapshot_type,
    row.snapshot_id,
    row.job_item_id,
    row.issue_code,
    row.issue_detail,
    row.severity,
    row.review_status,
    row.assigned_to,
    row.resolution_note,
    row.source_file_id,
    row.original_name,
    row.created_at,
    row.resolved_at,
  ].map(escapeCsv).join(","));

  return `\uFEFF${headers.join(",")}\r\n${lines.join("\r\n")}`;
}

async function getParserHealthSummary({ companyId, financialYear } = {}) {
  const where = [];
  const params = [];
  if (companyId) {
    where.push("sf.company_id = ?");
    params.push(companyId);
  }
  if (financialYear) {
    where.push("sf.financial_year = ?");
    params.push(financialYear);
  }

  const [rows] = await db.query(
    `SELECT
        sf.id,
        sf.file_role,
        sf.parser_status,
        sf.company_id,
        sf.financial_year,
        latest_item.status AS latest_job_status
     FROM fs_source_files sf
     LEFT JOIN import_job_items latest_item
       ON latest_item.id = (
         SELECT iji.id
         FROM import_job_items iji
         WHERE iji.source_file_id = sf.id
         ORDER BY iji.id DESC
         LIMIT 1
       )
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY sf.id DESC`,
    params
  );

  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.file_role)) {
      grouped.set(row.file_role, {
        file_role: row.file_role,
        total_files: 0,
        uploaded: 0,
        queued: 0,
        processing: 0,
        parsed: 0,
        failed: 0,
        success_items: 0,
        review_items: 0,
        failed_items: 0,
      });
    }
    const bucket = grouped.get(row.file_role);
    bucket.total_files += 1;
    if (row.parser_status === "uploaded") bucket.uploaded += 1;
    if (row.parser_status === "queued") bucket.queued += 1;
    if (row.parser_status === "processing") bucket.processing += 1;
    if (row.parser_status === "parsed") bucket.parsed += 1;
    if (row.parser_status === "failed") bucket.failed += 1;
    if (row.latest_job_status === "success") bucket.success_items += 1;
    if (row.latest_job_status === "review_required") bucket.review_items += 1;
    if (row.latest_job_status === "failed") bucket.failed_items += 1;
  }

  const byRole = Array.from(grouped.values()).map((item) => ({
    ...item,
    fail_rate: item.total_files ? Number(((item.failed / item.total_files) * 100).toFixed(2)) : 0,
    parsed_rate: item.total_files ? Number(((item.parsed / item.total_files) * 100).toFixed(2)) : 0,
    success_rate: item.total_files ? Number(((item.success_items / item.total_files) * 100).toFixed(2)) : 0,
  }));

  const totals = byRole.reduce((acc, item) => {
    acc.total_files += item.total_files;
    acc.uploaded += item.uploaded;
    acc.queued += item.queued;
    acc.processing += item.processing;
    acc.parsed += item.parsed;
    acc.failed += item.failed;
    acc.success_items += item.success_items;
    acc.review_items += item.review_items;
    acc.failed_items += item.failed_items;
    return acc;
  }, {
    total_files: 0,
    uploaded: 0,
    queued: 0,
    processing: 0,
    parsed: 0,
    failed: 0,
    success_items: 0,
    review_items: 0,
    failed_items: 0,
  });

  return {
    totals: {
      ...totals,
      fail_rate: totals.total_files ? Number(((totals.failed / totals.total_files) * 100).toFixed(2)) : 0,
      parsed_rate: totals.total_files ? Number(((totals.parsed / totals.total_files) * 100).toFixed(2)) : 0,
      success_rate: totals.total_files ? Number(((totals.success_items / totals.total_files) * 100).toFixed(2)) : 0,
    },
    by_role: byRole,
  };
}

async function listSnapshots({ companyId, financialYear, snapshotType, limit = 100 } = {}) {
  const where = [];
  const params = [];
  if (companyId) {
    where.push("s.company_id = ?");
    params.push(companyId);
  }
  if (financialYear) {
    where.push("s.financial_year = ?");
    params.push(financialYear);
  }
  if (snapshotType) {
    where.push("s.snapshot_type = ?");
    params.push(snapshotType);
  }
  params.push(Number(limit) || 100);

  const [rows] = await db.query(
    `SELECT s.*, sc.company_name, sf.original_name
     FROM fs_snapshots s
     JOIN sme_company sc ON sc.id = s.company_id
     JOIN fs_source_files sf ON sf.id = s.source_file_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY s.id DESC
     LIMIT ?`,
    params
  );
  return rows;
}

async function getSnapshotDetail(snapshotId) {
  const [[snapshot]] = await db.query(
    `SELECT s.*, sc.company_name, sf.original_name
     FROM fs_snapshots s
     JOIN sme_company sc ON sc.id = s.company_id
     JOIN fs_source_files sf ON sf.id = s.source_file_id
     WHERE s.id = ?`,
    [snapshotId]
  );
  if (!snapshot) return null;

  const [lines] = await db.query(
    `SELECT *
     FROM fs_snapshot_lines
     WHERE snapshot_id = ?
     ORDER BY statement_type ASC, display_order ASC, id ASC`,
    [snapshotId]
  );

  const [notes] = await db.query(
    `SELECT *
     FROM fs_snapshot_notes
     WHERE snapshot_id = ?
     ORDER BY id ASC`,
    [snapshotId]
  );

  return { ...snapshot, lines, notes };
}

async function buildSnapshotRenderPayload(snapshotId) {
  const snapshot = await getSnapshotDetail(snapshotId);
  if (!snapshot) return null;

  const [templates, previousSnapshots] = await Promise.all([
    listDocumentTemplates({
      companyId: snapshot.company_id,
      activeOnly: true,
      limit: 50,
    }),
    db.query(
      `SELECT id, financial_year, snapshot_type, version_no, statement_set_status
       FROM fs_snapshots
       WHERE company_id = ?
         AND financial_year = ?
         AND snapshot_type = 'prev_year_fs'
         AND is_active = 1
       ORDER BY id DESC
       LIMIT 1`,
      [snapshot.company_id, Number(snapshot.financial_year || 0) - 1]
    ),
  ]);

  const templateMap = (templates || []).reduce((acc, row) => {
    acc[row.template_role] = {
      id: row.id,
      template_name: row.template_name,
      original_name: row.original_name,
      company_id: row.company_id,
      is_active: row.is_active,
    };
    return acc;
  }, {});

  const groupedLines = (snapshot.lines || []).reduce((acc, line) => {
    const key = line.statement_type || "UNKNOWN";
    if (!acc[key]) acc[key] = [];
    acc[key].push({
      line_code: line.line_code,
      line_name_th: line.line_name_th,
      line_name_en: line.line_name_en,
      note_no: line.note_no,
      amount: line.amount,
      display_order: line.display_order,
      source_page: line.source_page,
    });
    return acc;
  }, {});

  const totals = Object.entries(groupedLines).reduce((acc, [statementType, rows]) => {
    acc[statementType] = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
    return acc;
  }, {});

  return {
    meta: {
      snapshot_id: snapshot.id,
      company_id: snapshot.company_id,
      company_name: snapshot.company_name,
      financial_year: snapshot.financial_year,
      snapshot_type: snapshot.snapshot_type,
      version_no: snapshot.version_no,
      statement_set_status: snapshot.statement_set_status,
      source_file_name: snapshot.original_name,
    },
    templates: templateMap,
    current: {
      grouped_lines: groupedLines,
      totals,
      notes: (snapshot.notes || []).map((note) => ({
        note_no: note.note_no,
        note_title: note.note_title,
        note_type: note.note_type,
      })),
    },
    previous: previousSnapshots?.[0]?.[0] || null,
  };
}

async function updateReviewQueueItem(reviewQueueId, { assignedTo, reviewStatus, resolutionNote }) {
  const [[item]] = await db.query(`SELECT * FROM snapshot_review_queue WHERE id = ?`, [reviewQueueId]);
  if (!item) throw new Error("Review queue item not found");

  const nextAssignedTo = assignedTo === undefined ? item.assigned_to : (assignedTo || null);
  const nextReviewStatus = reviewStatus || item.review_status;
  const nextResolutionNote = resolutionNote === undefined ? item.resolution_note : resolutionNote;
  const resolvedAt = ["approved", "rejected", "fixed"].includes(nextReviewStatus) ? "NOW()" : "NULL";

  await db.query(
    `UPDATE snapshot_review_queue
     SET assigned_to = ?,
         review_status = ?,
         resolution_note = ?,
         resolved_at = ${resolvedAt}
     WHERE id = ?`,
    [nextAssignedTo, nextReviewStatus, nextResolutionNote || null, reviewQueueId]
  );

  if (item.snapshot_type === "tb" && item.snapshot_id) {
    if (nextReviewStatus === "approved") {
      const [[snapshot]] = await db.query(`SELECT * FROM tb_snapshots WHERE id = ?`, [item.snapshot_id]);
      if (snapshot) {
        await db.query(
          `UPDATE tb_snapshots
           SET is_active = 0,
               status = CASE WHEN id <> ? AND status = 'approved' THEN 'superseded' ELSE status END
           WHERE company_id = ?
             AND financial_year = ?
             AND id <> ?
             AND is_active = 1`,
          [item.snapshot_id, snapshot.company_id, snapshot.financial_year, item.snapshot_id]
        );

        await db.query(
          `UPDATE tb_snapshots
           SET status = 'approved',
               is_active = 1,
               approved_at = NOW()
           WHERE id = ?`,
          [item.snapshot_id]
        );
      }
    } else if (nextReviewStatus === "rejected") {
      await db.query(
        `UPDATE tb_snapshots
         SET status = 'rejected',
             is_active = 0
         WHERE id = ?`,
        [item.snapshot_id]
      );
    }
  }

  const [[updated]] = await db.query(`SELECT * FROM snapshot_review_queue WHERE id = ?`, [reviewQueueId]);
  return updated;
}

async function bulkUpdateReviewQueueItems(reviewQueueIds = [], { assignedTo, reviewStatus, resolutionNote }) {
  const ids = Array.isArray(reviewQueueIds) ? reviewQueueIds.map(Number).filter(Boolean) : [];
  if (!ids.length) throw new Error("reviewQueueIds is required");

  for (const id of ids) {
    await updateReviewQueueItem(id, { assignedTo, reviewStatus, resolutionNote });
  }

  const placeholders = ids.map(() => "?").join(",");
  const [rows] = await db.query(
    `SELECT *
     FROM snapshot_review_queue
     WHERE id IN (${placeholders})
     ORDER BY id DESC`,
    ids
  );
  return rows;
}

async function approveFsSnapshot(snapshotId, userId) {
  const [[snapshot]] = await db.query(`SELECT * FROM fs_snapshots WHERE id = ?`, [snapshotId]);
  if (!snapshot) throw new Error("Snapshot not found");

  await db.query(
    `UPDATE fs_snapshots
     SET statement_set_status = 'superseded',
         is_active = 0
     WHERE company_id = ?
       AND financial_year = ?
       AND snapshot_type = ?
       AND is_active = 1
       AND id <> ?`,
    [snapshot.company_id, snapshot.financial_year, snapshot.snapshot_type, snapshotId]
  );

  await db.query(
    `UPDATE fs_snapshots
     SET statement_set_status = 'approved',
         is_active = 1,
         approval_user_id = ?,
         approved_at = NOW()
     WHERE id = ?`,
    [userId || null, snapshotId]
  );

  await db.query(
    `UPDATE snapshot_review_queue
     SET review_status = 'approved',
         assigned_to = COALESCE(assigned_to, ?),
         resolved_at = NOW()
     WHERE snapshot_type = 'fs' AND snapshot_id = ? AND review_status IN ('open','in_review')`,
    [userId || null, snapshotId]
  );
}

async function rejectFsSnapshot(snapshotId, userId, resolutionNote) {
  await db.query(
    `UPDATE fs_snapshots
     SET statement_set_status = 'rejected',
         is_active = 0,
         approval_user_id = ?,
         approved_at = NOW()
     WHERE id = ?`,
    [userId || null, snapshotId]
  );

  await db.query(
    `UPDATE snapshot_review_queue
     SET review_status = 'rejected',
         assigned_to = COALESCE(assigned_to, ?),
         resolution_note = ?,
         resolved_at = NOW()
     WHERE snapshot_type = 'fs' AND snapshot_id = ? AND review_status IN ('open','in_review')`,
    [userId || null, resolutionNote || null, snapshotId]
  );
}

async function enqueueRebuild(snapshotId, userId) {
  const [[snapshot]] = await db.query(`SELECT * FROM fs_snapshots WHERE id = ?`, [snapshotId]);
  if (!snapshot) throw new Error("Snapshot not found");
  return createImportJob({
    jobType: "rebuild_snapshot",
    requestedBy: userId || null,
    sourceFileIds: [snapshot.source_file_id],
  });
}

async function bulkApproveFsSnapshots(snapshotIds = [], userId) {
  const ids = Array.isArray(snapshotIds) ? snapshotIds.map(Number).filter(Boolean) : [];
  if (!ids.length) throw new Error("snapshotIds is required");
  for (const id of ids) {
    await approveFsSnapshot(id, userId);
  }
  return ids;
}

async function bulkRejectFsSnapshots(snapshotIds = [], userId, resolutionNote) {
  const ids = Array.isArray(snapshotIds) ? snapshotIds.map(Number).filter(Boolean) : [];
  if (!ids.length) throw new Error("snapshotIds is required");
  for (const id of ids) {
    await rejectFsSnapshot(id, userId, resolutionNote);
  }
  return ids;
}

async function bulkRebuildFsSnapshots(snapshotIds = [], userId) {
  const ids = Array.isArray(snapshotIds) ? snapshotIds.map(Number).filter(Boolean) : [];
  if (!ids.length) throw new Error("snapshotIds is required");
  const jobIds = [];
  for (const id of ids) {
    jobIds.push(await enqueueRebuild(id, userId));
  }
  return jobIds;
}

module.exports = {
  PIPELINE_UPLOAD_DIR,
  ensureUploadDir,
  listPipelineCompanies,
  getSmeCompanyById,
  getCustomerCompanyById,
  ensureSmeCompanyForCustomer,
  normalizeFsSourceFileRole,
  registerSourceFile,
  listSourceFiles,
  getSourceFileDetail,
  registerDocumentTemplate,
  listDocumentTemplates,
  getDocumentTemplateDetail,
  activateDocumentTemplate,
  createImportJob,
  listImportJobs,
  getImportJob,
  getImportJobTimeline,
  claimQueuedJobItem,
  processImportJobItem,
  listReviewQueue,
  exportReviewQueueCsv,
  getParserHealthSummary,
  listSnapshots,
  getSnapshotDetail,
  buildSnapshotRenderPayload,
  updateReviewQueueItem,
  bulkUpdateReviewQueueItems,
  approveFsSnapshot,
  rejectFsSnapshot,
  enqueueRebuild,
  bulkApproveFsSnapshots,
  bulkRejectFsSnapshots,
  bulkRebuildFsSnapshots,
  safeJson,
  TEMPLATE_UPLOAD_DIR,
  ensureTemplateUploadDir,
};
