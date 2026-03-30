const fs = require("fs");
const path = require("path");
const XLSX = require("xlsx");
const pdfParse = require("pdf-parse");
const PizZip = require("pizzip");
const { resolveParserForClassification } = require("./parserRegistry");

const CLASSIFIER_VERSION = "2026-03-30.1";

const EXPLICIT_ROLE_CANONICAL_MAP = {
  current_tb_excel: {
    canonical_role: "current_lead_workbook",
    compatibility_source_role: "current_tb_excel",
  },
  prev_tb_excel: {
    canonical_role: "prior_tb_workbook",
    compatibility_source_role: "prev_tb_excel",
  },
  prev_tb_xlsx: {
    canonical_role: "prior_tb_workbook",
    compatibility_source_role: "prev_tb_xlsx",
  },
  prev_fs_xlsx: {
    canonical_role: "prior_fs_workbook",
    compatibility_source_role: "prev_fs_xlsx",
  },
  prev_fs_pdf: {
    canonical_role: "prior_statement_pdf_text",
    compatibility_source_role: "prev_fs_pdf",
  },
  cover_template_docx: {
    canonical_role: "cover_template_docx",
    compatibility_source_role: "cover_template_docx",
  },
  auditor_report_template_docx: {
    canonical_role: "auditor_report_template_docx",
    compatibility_source_role: "auditor_report_template_docx",
  },
  notes_template_docx: {
    canonical_role: "notes_template_docx",
    compatibility_source_role: "notes_template_docx",
  },
};

function normalizeText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function flattenUnique(values = []) {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").trim())
        .filter(Boolean)
    )
  );
}

function extractPossibleYears(value) {
  const raw = String(value || "");
  const matches = raw.match(/(?:25\d{2}|20\d{2}|\b6[0-9]\b|\b5[0-9]\b)/g) || [];
  const years = new Set();

  for (const match of matches) {
    const year = Number(match);
    if (!Number.isFinite(year)) continue;
    if (year >= 2500) {
      years.add(year);
      years.add(year - 543);
      continue;
    }
    if (year >= 2000) {
      years.add(year);
      years.add(year + 543);
      continue;
    }
    if (year >= 50 && year <= 99) {
      years.add(2500 + year);
      years.add(2000 + year);
    }
  }

  return Array.from(years).sort((a, b) => a - b);
}

function inferSourceKind({ filePath, mimeType, originalName }) {
  const filePathExt = String(path.extname(filePath || "") || "").toLowerCase();
  const originalNameExt = String(path.extname(originalName || "") || "").toLowerCase();
  const ext = filePathExt || originalNameExt;
  const mime = String(mimeType || "").toLowerCase();

  if ([".xlsx", ".xlsm", ".xls"].includes(ext)) return "excel_workbook";
  if (ext === ".pdf" || mime.includes("pdf")) return "pdf_document";
  if (ext === ".docx") return "docx_template";
  if (ext === ".doc") return "word_legacy_document";
  return "other_document";
}

function detectTemplateRoleFromName(name) {
  const value = normalizeText(name);
  if (!value) return null;
  if (value.includes("หมายเหตุ")) return "notes_template_docx";
  if (value.includes("รายงานผู้สอบ")) return "auditor_report_template_docx";
  if (value.includes("ปก")) return "cover_template_docx";
  return null;
}

function inferWorkbookRoleHints(originalName = "") {
  const normalizedName = normalizeText(originalName);
  const compactName = normalizedName.replace(/\s+/g, "");

  const nameImpliesTbWorkbook =
    normalizedName.includes("trial balance") ||
    normalizedName.includes("input") ||
    normalizedName.includes("lead") ||
    compactName.includes("tb") ||
    compactName.includes("งบทดลอง");

  const nameImpliesStatementWorkbook =
    compactName.includes("3.") ||
    normalizedName.includes("งบการเงิน") ||
    normalizedName.includes("financial statement") ||
    normalizedName.includes("statement") ||
    normalizedName.includes("งบ ") ||
    normalizedName.includes(" งบ");

  return {
    normalized_name: normalizedName,
    name_implies_tb_workbook: nameImpliesTbWorkbook,
    name_implies_statement_workbook: nameImpliesStatementWorkbook && !nameImpliesTbWorkbook,
  };
}

function extractDocxText(buffer) {
  const zip = new PizZip(buffer.toString("binary"));
  const xml = zip.file("word/document.xml")?.asText?.() || "";
  return xml
    .replace(/<w:tab\/>/g, " ")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildWorkbookSignals(sheetNames = [], sheetSamples = [], originalName = "") {
  const normalizedSheets = sheetNames.map((sheetName) => normalizeText(sheetName));
  const sampleText = sheetSamples
    .flatMap((sheet) => (sheet.rows || []).flatMap((row) => row.values || []))
    .map((value) => normalizeText(value));
  const allText = `${normalizeText(originalName)} ${normalizedSheets.join(" ")} ${sampleText.join(" ")}`.trim();

  const hasLeadFlow =
    normalizedSheets.some((name) => ["input", "lead", "sum lead", "adj", "tempsumlead"].some((token) => name.includes(token))) ||
    sampleText.some((value) => ["account code", "account name", "current balance", "group name"].every((token) => value.includes(token)));

  const hasStatementSheets = normalizedSheets.some((name) =>
    [
      "balance sheet",
      "profit and loss",
      "งบดุล",
      "งบฐานะการเงิน",
      "งบกำไรขาดทุน",
      "fs",
      "change",
      "notes",
      "note",
    ].some((token) => name.includes(token))
  );

  const hasTrialBalanceSheets = normalizedSheets.some((name) =>
    [
      "tb",
      "tb66",
      "tb67",
      "tb68",
      "tb2565",
      "tb2566",
      "tb2567",
      "งบทดลอง",
      "gltrial",
      "lead66",
    ].some((token) => name.includes(token))
  );

  const hasThaiTbHeaders = allText.includes("ชื่อบัญชี") || allText.includes("รหัสบัญชี") || allText.includes("เดบิต") || allText.includes("เครดิต");
  const hasEnglishTbHeaders = allText.includes("account code") || allText.includes("account name") || allText.includes("current balance");
  const hasGroupingColumns = allText.includes("group name") || allText.includes("sub group") || allText.includes("groupping");
  const detectedYears = flattenUnique(extractPossibleYears(allText).map(String)).map(Number);
  const nameHints = inferWorkbookRoleHints(originalName);

  return {
    sheet_names: sheetNames,
    has_lead_flow: hasLeadFlow,
    has_statement_sheets: hasStatementSheets,
    has_trial_balance_sheets: hasTrialBalanceSheets,
    has_thai_tb_headers: hasThaiTbHeaders,
    has_english_tb_headers: hasEnglishTbHeaders,
    has_grouping_columns: hasGroupingColumns,
    detected_years: detectedYears,
    normalized_name: nameHints.normalized_name,
    name_implies_tb_workbook: nameHints.name_implies_tb_workbook,
    name_implies_statement_workbook: nameHints.name_implies_statement_workbook,
    signal_text: allText.slice(0, 4000),
  };
}

function classifyWorkbookSignature(signals = {}) {
  const reasons = [];

  if (signals.has_lead_flow) {
    reasons.push("Detected Input/Lead/ADJ/Sum Lead workbook structure");
    return {
      canonical_role: "current_lead_workbook",
      compatibility_source_role: "current_tb_excel",
      confidence: 0.98,
      needs_review: false,
      reasons,
    };
  }

  if (signals.has_statement_sheets && signals.has_trial_balance_sheets) {
    reasons.push("Workbook contains both statement sheets and TB sheets");
    return {
      canonical_role: "current_or_prior_combined_workbook",
      compatibility_source_role: "prev_fs_xlsx",
      confidence: 0.9,
      needs_review: false,
      reasons,
    };
  }

  if (signals.has_statement_sheets) {
    reasons.push("Detected financial statement sheet names");
    return {
      canonical_role: "prior_fs_workbook",
      compatibility_source_role: "prev_fs_xlsx",
      confidence: 0.88,
      needs_review: false,
      reasons,
    };
  }

  if (signals.name_implies_statement_workbook && !signals.has_trial_balance_sheets && !signals.has_thai_tb_headers && !signals.has_english_tb_headers) {
    reasons.push("Workbook file name indicates prior-year financial statements");
    return {
      canonical_role: "prior_fs_workbook",
      compatibility_source_role: "prev_fs_xlsx",
      confidence: 0.82,
      needs_review: false,
      reasons,
    };
  }

  if (signals.has_trial_balance_sheets || signals.has_thai_tb_headers || signals.has_english_tb_headers || signals.name_implies_tb_workbook) {
    reasons.push("Detected TB sheet names or TB header patterns");
    if (signals.has_grouping_columns) {
      reasons.push("Grouping columns already exist in workbook");
    }
    return {
      canonical_role: "prior_tb_workbook",
      compatibility_source_role: "prev_tb_xlsx",
      confidence: signals.has_grouping_columns ? 0.9 : 0.84,
      needs_review: false,
      reasons,
    };
  }

  reasons.push("Workbook structure is irregular and needs manual review");
  return {
    canonical_role: "excel_needs_manual_review",
    compatibility_source_role: null,
    confidence: 0.42,
    needs_review: true,
    reasons,
  };
}

function classifyDocxSignature({ originalName = "", text = "", tableCount = 0 }) {
  const reasons = [];
  const nameHint = detectTemplateRoleFromName(originalName);
  const normalizedText = normalizeText(text);

  if (nameHint === "cover_template_docx" || (tableCount > 0 && normalizedText.includes("รายงานของผู้สอบบัญชีรับอนุญาตและงบการเงิน"))) {
    reasons.push("DOCX looks like a cover template");
    return {
      canonical_role: "cover_template_docx",
      compatibility_source_role: "cover_template_docx",
      confidence: 0.95,
      needs_review: false,
      reasons,
    };
  }

  if (nameHint === "auditor_report_template_docx" || normalizedText.includes("รายงานของผู้สอบบัญชีรับอนุญาต")) {
    reasons.push("DOCX contains auditor report structure");
    return {
      canonical_role: "auditor_report_template_docx",
      compatibility_source_role: "auditor_report_template_docx",
      confidence: 0.94,
      needs_review: false,
      reasons,
    };
  }

  if (nameHint === "notes_template_docx" || normalizedText.includes("หมายเหตุประกอบงบการเงิน") || normalizedText.includes("1. ข้อมูลทั่วไป")) {
    reasons.push("DOCX contains notes/disclosure structure");
    return {
      canonical_role: "notes_template_docx",
      compatibility_source_role: "notes_template_docx",
      confidence: 0.94,
      needs_review: false,
      reasons,
    };
  }

  reasons.push("DOCX role is ambiguous");
  return {
    canonical_role: "docx_needs_manual_review",
    compatibility_source_role: null,
    confidence: 0.45,
    needs_review: true,
    reasons,
  };
}

function classifyPdfSignature({ originalName = "", text = "", pageCount = 0 }) {
  const reasons = [];
  const normalizedName = normalizeText(originalName);
  const normalizedText = normalizeText(text);

  if (normalizedName.includes("รายการย่อ dbd")) {
    reasons.push("File name indicates DBD summary/supporting filing");
    return {
      canonical_role: "supporting_dbd_pdf",
      compatibility_source_role: null,
      confidence: 0.96,
      needs_review: false,
      reasons,
    };
  }

  if (normalizedName.includes("หมายเหตุ") || normalizedName.includes("note") || normalizedText.includes("หมายเหตุประกอบงบการเงิน")) {
    reasons.push("PDF appears to be notes or disclosure PDF");
    return {
      canonical_role: "notes_pdf",
      compatibility_source_role: null,
      confidence: 0.88,
      needs_review: false,
      reasons,
    };
  }

  if (normalizedName.includes("รายงานผู้สอบ") || normalizedText.includes("รายงานของผู้สอบบัญชีรับอนุญาต")) {
    reasons.push("PDF appears to be an auditor report");
    return {
      canonical_role: "auditor_report_pdf",
      compatibility_source_role: null,
      confidence: 0.88,
      needs_review: false,
      reasons,
    };
  }

  const fileNameLooksLikeStatement =
    (normalizedName.includes("3.") || normalizedName.includes("งบ")) &&
    (normalizedName.includes("งบการเงิน") || normalizedName.includes("งบ") || normalizedName.includes("statement"));

  if (fileNameLooksLikeStatement) {
    reasons.push("PDF file name indicates financial statements");
    return {
      canonical_role: normalizedText ? "prior_statement_pdf_text" : "prior_statement_pdf_ocr",
      compatibility_source_role: "prev_fs_pdf",
      confidence: normalizedText ? 0.84 : 0.8,
      needs_review: !normalizedText,
      reasons,
    };
  }

  if (!normalizedText) {
    reasons.push("PDF has weak or empty text extraction and likely needs OCR");
    return {
      canonical_role: "prior_statement_pdf_ocr",
      compatibility_source_role: "prev_fs_pdf",
      confidence: 0.81,
      needs_review: true,
      reasons,
    };
  }

  if (normalizedText.includes("งบฐานะการเงิน") || normalizedText.includes("งบกำไรขาดทุน") || normalizedText.includes("สินทรัพย์") || normalizedText.includes("liabilities")) {
    reasons.push("PDF text contains financial statement line structure");
    return {
      canonical_role: "prior_statement_pdf_text",
      compatibility_source_role: "prev_fs_pdf",
      confidence: pageCount > 1 ? 0.86 : 0.72,
      needs_review: false,
      reasons,
    };
  }

  reasons.push("PDF role is ambiguous");
  return {
    canonical_role: "manual_review_required",
    compatibility_source_role: null,
    confidence: 0.4,
    needs_review: true,
    reasons,
  };
}

async function inspectWorkbook(filePath, originalName) {
  const workbook = XLSX.readFile(filePath, {
    sheetRows: 12,
    cellText: true,
    cellFormula: false,
    cellNF: false,
    cellStyles: false,
    dense: false,
  });

  const sheetNames = (workbook.SheetNames || []).slice(0, 20);
  const sheetSamples = [];

  for (const sheetName of sheetNames.slice(0, 6)) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      blankrows: false,
      defval: "",
      range: 0,
    })
      .slice(0, 8)
      .map((row) => ({
        values: row
          .slice(0, 8)
          .map((value) => String(value || "").trim())
          .filter(Boolean),
      }))
      .filter((row) => row.values.length);

    sheetSamples.push({ title: sheetName, rows });
  }

  return buildWorkbookSignals(sheetNames, sheetSamples, originalName);
}

async function inspectDocx(filePath) {
  const buffer = await fs.promises.readFile(filePath);
  const zip = new PizZip(buffer.toString("binary"));
  const documentXml = zip.file("word/document.xml")?.asText?.() || "";
  const tableCount = (documentXml.match(/<w:tbl>/g) || []).length;
  const text = extractDocxText(buffer);
  return { text, table_count: tableCount };
}

async function inspectPdf(filePath) {
  const buffer = await fs.promises.readFile(filePath);
  const parsed = await pdfParse(buffer).catch(() => ({ text: "", numpages: 0 }));
  const text = String(parsed?.text || "").replace(/\s+/g, " ").trim();
  return { text: text.slice(0, 8000), page_count: Number(parsed?.numpages || 0) || 0 };
}

function buildClassificationResult(base = {}) {
  const parsers = resolveParserForClassification(base);
  return {
    classifier_version: CLASSIFIER_VERSION,
    source_kind: base.source_kind || "other_document",
    canonical_role: base.canonical_role || "unknown_document",
    compatibility_source_role: base.compatibility_source_role || null,
    confidence: Number(base.confidence || 0),
    needs_review: !!base.needs_review,
    reasons: flattenUnique(base.reasons || []),
    detected_years: Array.isArray(base.detected_years) ? base.detected_years : [],
    signals: base.signals || {},
    parsers,
    recommended_parser_key: parsers[0]?.parser_key || null,
  };
}

function applyExplicitSourceRoleHint(base = {}, explicitSourceRole = null) {
  const normalizedRole = String(explicitSourceRole || "").trim().toLowerCase();
  const mapped = EXPLICIT_ROLE_CANONICAL_MAP[normalizedRole];
  if (!mapped) return base;

  return {
    ...base,
    canonical_role: mapped.canonical_role,
    compatibility_source_role: mapped.compatibility_source_role,
  };
}

async function classifySourceFile({
  filePath,
  originalName = null,
  mimeType = null,
  explicitSourceRole = null,
}) {
  const sourceKind = inferSourceKind({ filePath, mimeType, originalName });
  const ext =
    String(path.extname(filePath || "") || "").toLowerCase() ||
    String(path.extname(originalName || "") || "").toLowerCase();
  const identity = {
    source_kind: sourceKind,
    file_extension: ext,
    original_name: originalName || path.basename(filePath || "") || null,
    mime_type: mimeType || null,
  };

  if (!filePath || !fs.existsSync(filePath)) {
    return buildClassificationResult({
      ...identity,
      canonical_role: explicitSourceRole ? "manual_review_required" : "unknown_document",
      compatibility_source_role: explicitSourceRole || null,
      confidence: 0,
      needs_review: true,
      reasons: ["File path is missing or unreadable"],
      signals: identity,
    });
  }

  let base = null;

  if (sourceKind === "excel_workbook") {
    const signals = await inspectWorkbook(filePath, originalName);
    base = classifyWorkbookSignature(signals);
    base = applyExplicitSourceRoleHint(base, explicitSourceRole);
    base.detected_years = signals.detected_years || [];
    base.signals = { ...identity, ...signals };
  } else if (sourceKind === "docx_template") {
    const signals = await inspectDocx(filePath);
    base = classifyDocxSignature({
      originalName: identity.original_name,
      text: signals.text,
      tableCount: signals.table_count,
    });
    base = applyExplicitSourceRoleHint(base, explicitSourceRole);
    base.detected_years = extractPossibleYears(`${identity.original_name} ${signals.text}`);
    base.signals = { ...identity, table_count: signals.table_count, text_excerpt: signals.text.slice(0, 1200) };
  } else if (sourceKind === "pdf_document") {
    const signals = await inspectPdf(filePath);
    base = classifyPdfSignature({
      originalName: identity.original_name,
      text: signals.text,
      pageCount: signals.page_count,
    });
    base = applyExplicitSourceRoleHint(base, explicitSourceRole);
    base.detected_years = extractPossibleYears(`${identity.original_name} ${signals.text}`);
    base.signals = { ...identity, page_count: signals.page_count, text_excerpt: signals.text.slice(0, 1200) };
  } else if (sourceKind === "word_legacy_document") {
    base = {
      canonical_role: "legacy_notes_doc",
      compatibility_source_role: null,
      confidence: 0.92,
      needs_review: true,
      reasons: ["Legacy .doc file should be converted to .docx before using it in the new flow"],
      detected_years: extractPossibleYears(identity.original_name),
      signals: identity,
    };
  } else {
    base = {
      canonical_role: "unknown_document",
      compatibility_source_role: null,
      confidence: 0.15,
      needs_review: true,
      reasons: ["Unsupported file type"],
      detected_years: extractPossibleYears(identity.original_name),
      signals: identity,
    };
  }

  if (explicitSourceRole) {
    base.reasons = flattenUnique([...(base.reasons || []), `Explicit source_role requested: ${explicitSourceRole}`]);
  }

  return buildClassificationResult({
    ...base,
    source_kind: sourceKind,
  });
}

function mergeMetadataWithClassification(metadata, classification) {
  const next = metadata && typeof metadata === "object" && !Array.isArray(metadata) ? { ...metadata } : {};
  next.source_classification = classification;
  next.classifier_version = classification?.classifier_version || CLASSIFIER_VERSION;
  return next;
}

module.exports = {
  CLASSIFIER_VERSION,
  inferSourceKind,
  classifyWorkbookSignature,
  classifyDocxSignature,
  classifyPdfSignature,
  classifySourceFile,
  mergeMetadataWithClassification,
};
