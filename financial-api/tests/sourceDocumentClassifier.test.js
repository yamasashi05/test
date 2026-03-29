const {
  classifyWorkbookSignature,
  classifyDocxSignature,
  classifyPdfSignature,
  inferSourceKind,
  classifySourceFile,
} = require("../services/reporting/sourceDocumentClassifier");
const fs = require("fs");
const os = require("os");
const path = require("path");
const XLSX = require("xlsx");

describe("sourceDocumentClassifier", () => {
  test("classifies lead workbook signatures", () => {
    const result = classifyWorkbookSignature({
      has_lead_flow: true,
      has_statement_sheets: false,
      has_trial_balance_sheets: true,
      has_grouping_columns: true,
    });

    expect(result.canonical_role).toBe("current_lead_workbook");
    expect(result.compatibility_source_role).toBe("current_tb_excel");
    expect(result.needs_review).toBe(false);
  });

  test("classifies trial balance workbook signatures", () => {
    const result = classifyWorkbookSignature({
      has_lead_flow: false,
      has_statement_sheets: false,
      has_trial_balance_sheets: true,
      has_grouping_columns: false,
      has_thai_tb_headers: true,
      has_english_tb_headers: false,
    });

    expect(result.canonical_role).toBe("prior_tb_workbook");
    expect(result.compatibility_source_role).toBe("prev_tb_xlsx");
  });

  test("classifies notes template docx", () => {
    const result = classifyDocxSignature({
      originalName: "4.หมายเหตุประกอบงบ (4).docx",
      text: "1. ข้อมูลทั่วไป หมายเหตุประกอบงบการเงิน",
      tableCount: 0,
    });

    expect(result.canonical_role).toBe("notes_template_docx");
    expect(result.compatibility_source_role).toBe("notes_template_docx");
  });

  test("classifies scan-like pdf as OCR path", () => {
    const result = classifyPdfSignature({
      originalName: "60.บริษัท เบสท์ อิควิปเม้นท์ เซอร์วิส (ประเทศไทย) จำกัด 1.งบการเงิน 2567.pdf",
      text: "",
      pageCount: 19,
    });

    expect(result.canonical_role).toBe("prior_statement_pdf_ocr");
    expect(result.compatibility_source_role).toBe("prev_fs_pdf");
    expect(result.needs_review).toBe(true);
  });

  test("infers source kind from original name when storage path has no extension", () => {
    const kind = inferSourceKind({
      filePath: "uploadfiles\\98664423beb87cafbdd9d37a87ceb4cb",
      originalName: "TB_A_2567.xlsx",
      mimeType: null,
    });

    expect(kind).toBe("excel_workbook");
  });

  test("explicit prev_tb_xlsx role keeps canonical role as prior_tb_workbook", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "classifier-"));
    const tempFile = path.join(tempDir, "TB_A_2566.xlsx");
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet([
      ["Account code", "Account name", "Current balance"],
      ["1111010", "เงินสด", "15543.76"],
    ]);
    XLSX.utils.book_append_sheet(workbook, worksheet, "Input");
    XLSX.writeFile(workbook, tempFile);

    const result = await classifySourceFile({
      filePath: tempFile,
      originalName: "TB_A_2566.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      explicitSourceRole: "prev_tb_xlsx",
    });

    expect(result.canonical_role).toBe("prior_tb_workbook");
    expect(result.compatibility_source_role).toBe("prev_tb_xlsx");

    fs.rmSync(tempDir, { recursive: true, force: true });
  });
});
