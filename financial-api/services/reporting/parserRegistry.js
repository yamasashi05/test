const PARSER_REGISTRY = [
  {
    parser_key: "lead_workbook_parser",
    parser_family: "trial_balance",
    owned_by: "backend",
    input_kinds: ["excel_workbook", "pipeline_source_file"],
    canonical_roles: ["current_lead_workbook", "prior_tb_workbook"],
    outputs: ["canonical_tb_snapshots", "canonical_tb_lines"],
    maturity: "active",
    notes: "For workbooks containing Input, Lead, ADJ, or Sum Lead sheets.",
  },
  {
    parser_key: "multi_year_tb_parser",
    parser_family: "trial_balance",
    owned_by: "backend",
    input_kinds: ["excel_workbook", "pipeline_source_file"],
    canonical_roles: ["prior_tb_workbook", "current_or_prior_combined_workbook"],
    outputs: ["canonical_tb_snapshots", "canonical_tb_lines"],
    maturity: "active",
    notes: "For workbooks with TB66/TB67/TB68 or TB2566/TB2567 sheet patterns.",
  },
  {
    parser_key: "thai_trial_balance_parser",
    parser_family: "trial_balance",
    owned_by: "backend",
    input_kinds: ["excel_workbook", "pipeline_source_file"],
    canonical_roles: ["prior_tb_workbook"],
    outputs: ["canonical_tb_snapshots", "canonical_tb_lines"],
    maturity: "active",
    notes: "For Thai-labeled trial balance sheets with เดบิต/เครดิต/ชื่อบัญชี headers.",
  },
  {
    parser_key: "grouped_tb_parser",
    parser_family: "trial_balance",
    owned_by: "backend",
    input_kinds: ["excel_workbook", "pipeline_source_file"],
    canonical_roles: ["prior_tb_workbook", "current_lead_workbook"],
    outputs: ["canonical_tb_snapshots", "canonical_tb_lines"],
    maturity: "active",
    notes: "For workbooks that already include Group/Group Name/Sub Group columns.",
  },
  {
    parser_key: "combined_workbook_splitter",
    parser_family: "hybrid",
    owned_by: "backend",
    input_kinds: ["excel_workbook", "pipeline_source_file"],
    canonical_roles: ["current_or_prior_combined_workbook"],
    outputs: ["canonical_tb_snapshots", "statement_snapshots"],
    maturity: "active",
    notes: "Splits hybrid workbooks into TB-oriented and FS-oriented parse candidates by sheet role.",
  },
  {
    parser_key: "xlsx_statement_parser",
    parser_family: "financial_statement",
    owned_by: "backend",
    input_kinds: ["excel_workbook", "pipeline_source_file"],
    canonical_roles: ["prior_fs_workbook", "current_or_prior_combined_workbook", "excel_needs_manual_review"],
    outputs: ["statement_snapshots", "statement_snapshot_lines"],
    maturity: "active",
    notes: "For workbooks with Balance Sheet/Profit and Loss/fs/งบดุล sheets.",
  },
  {
    parser_key: "pdf_text_statement_parser",
    parser_family: "financial_statement",
    owned_by: "backend",
    input_kinds: ["pdf_document", "pipeline_source_file"],
    canonical_roles: ["prior_statement_pdf_text"],
    outputs: ["statement_snapshots", "statement_snapshot_lines"],
    maturity: "active",
    notes: "For PDFs with extractable text and enough line structure to parse directly.",
  },
  {
    parser_key: "pdf_ocr_statement_parser",
    parser_family: "financial_statement",
    owned_by: "backend",
    input_kinds: ["pdf_document", "pipeline_source_file"],
    canonical_roles: ["prior_statement_pdf_ocr"],
    outputs: ["statement_snapshots", "statement_snapshot_lines", "ocr_artifacts"],
    maturity: "planned",
    notes: "For scan-like PDFs that require OCR before building statement snapshots.",
  },
  {
    parser_key: "cover_docx_parser",
    parser_family: "template",
    owned_by: "backend",
    input_kinds: ["docx_template"],
    canonical_roles: ["cover_template_docx"],
    outputs: ["document_template_blocks"],
    maturity: "active",
    notes: "Parses cover templates and preserves table-based first-page layout.",
  },
  {
    parser_key: "auditor_report_docx_parser",
    parser_family: "template",
    owned_by: "backend",
    input_kinds: ["docx_template"],
    canonical_roles: ["auditor_report_template_docx"],
    outputs: ["document_template_blocks"],
    maturity: "active",
    notes: "Parses auditor report templates into reusable paragraph blocks.",
  },
  {
    parser_key: "notes_template_docx_parser",
    parser_family: "template",
    owned_by: "backend",
    input_kinds: ["docx_template"],
    canonical_roles: ["notes_template_docx"],
    outputs: ["document_template_blocks"],
    maturity: "active",
    notes: "Parses note section ordering and reusable disclosure text blocks.",
  },
  {
    parser_key: "manual_review_router",
    parser_family: "routing",
    owned_by: "backend",
    input_kinds: ["excel_workbook", "pdf_document", "docx_template", "pipeline_source_file", "other_document"],
    canonical_roles: ["manual_review_required", "legacy_notes_doc", "unknown_document"],
    outputs: ["review_tasks_v2"],
    maturity: "active",
    notes: "Fallback router when a file is ambiguous or needs operator attention.",
  },
];

function listParserRegistry() {
  return PARSER_REGISTRY.slice();
}

function resolveParserForClassification(classification = {}) {
  const role = String(classification.canonical_role || "").trim();
  const kind = String(classification.source_kind || "").trim();

  const matches = PARSER_REGISTRY.filter((item) => {
    const roleOk = item.canonical_roles.includes(role);
    const kindOk = !kind || item.input_kinds.includes(kind);
    return roleOk && kindOk;
  });

  return matches.length ? matches : [PARSER_REGISTRY.find((item) => item.parser_key === "manual_review_router")].filter(Boolean);
}

module.exports = {
  PARSER_REGISTRY,
  listParserRegistry,
  resolveParserForClassification,
};
