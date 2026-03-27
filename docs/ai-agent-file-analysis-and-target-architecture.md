# AI Agent Reporting Redesign Based on Real File Analysis

Date: 2026-03-27  
Repo: `WebsiteCompany`

## 1. Corpus actually analyzed

We inspected 63 real files from:

- `C:\Users\User\Downloads\งบการเงินปีก่อนทุกบริษัท`
- `C:\Users\User\OneDrive\Documents\Ai agent\data Ai agent`
- selected files in `C:\Users\User\Downloads`
- selected files in `C:\Users\User\OneDrive\Documents\Ai agent`

Breakdown:

- 23 Excel workbooks (`.xlsx`, `.xlsm`)
- 6 Word templates (`.docx`)
- 33 PDFs
- 1 legacy Word file (`.doc`)

## 2. What the real files tell us

The source set is not one format. It is at least six families.

### Family A: Current lead workbooks

Examples:

- `LEAD.Health.xlsm`
- `3 งบการเงิน บ้านพลู.xlsx`
- `77.ห้างหุ้นส่วนจำกัด โยโต ซัพพลาย 3.งบการเงิน YOTO68.xlsx`
- `80.บริษัท วีพี เทค จำกัด 3.งบการเงิน-vpt 68.xlsx`
- `88.บริษัท เวเลอร์ โฮลดิ้ง จำกัด3.งบการเงินปี2568.xlsx`

Observed patterns:

- sheets like `Input`, `Group`, `Lead`, `ADJ`, `Sum Lead`, `TempPL`
- some are already semi-normalized and grouped
- some carry prior-year columns like `YE2022`, `YP1`, `YP2`

Implication:

- these are not raw uploads anymore; they are working accounting models
- they should become `current_workbook` or `current_canonical_tb` sources

### Family B: Trial-balance workbooks

Examples:

- `60...งบการเงิน 2568.xlsx`
- `74...งบการเงิน 68 เค การเกษตร.xlsx`
- `75...งบการเงิน 68 แม่โขง.xlsx`
- `81...งบการเงิน68 (1).xlsx`
- `86...เวเลอร์ เฮลธ์ งบการเงิน_2568.xlsx`
- `89...งบ เวเลอร์ คลีนิก 2568.xlsx`

Observed patterns:

- sheets like `TB66`, `TB67`, `TB68`, `TB2566`, `TB2567`, `งบทดลอง`
- column names vary:
  - `Account code`, `Account name`, `Current balance`
  - `ชื่อบัญชี`, `รหัสบัญชี`, `เดบิต`, `เครดิต`
  - grouped columns already present: `Group`, `Group Name`, `Sub Group`
- some files store multiple years in separate sheets
- some files already embed prior-year values in the same sheet

Implication:

- TB parsing should not depend on one sheet name
- we need a parser registry for several TB layouts

### Family C: Combined FS + TB workbooks

Examples:

- `3.งบการเงิน 2568 Update.xlsx`
- `3.เวเลอร์ เฮลธ์ งบการเงิน_2567.xlsx`

Observed patterns:

- statements sheets: `Balance Sheet`, `Profit and Loss`, `change`, `notes`
- TB sheets also exist in the same workbook: `TB`, `TB66`, `TB67`, `TB68`

Implication:

- one file can play multiple roles
- ingestion must classify by sheet role, not by file name only

### Family D: Financial statement workbooks

Examples:

- `3.งบการเงิน 2567 (1).xlsx`
- `3.งบการเงิน 2567 - YIS.xlsx`

Observed patterns:

- statement sheets like `fs`, `งบดุล`, `งบกำไรขาดทุน`, `change`, `notes`
- some also carry historical TB sheets, notes sheets, and tax workpapers

Implication:

- prior-year FS parsing should read statement sheets first
- TB sheets inside these files are useful as fallback, but not the primary parse target

### Family E: DOCX templates

Examples:

- `1.ปกงบการเงิน (2).docx`
- `1.ปกงบการเงิน (4).docx`
- `2.รายงานผู้สอบ (2).docx`
- `2.รายงานผู้สอบ (4).docx`
- `4.หมายเหตุประกอบงบ (4).docx`
- `4.หมายเหตุประกอบงบ_Valor Healht 2567 (1).docx`

Observed patterns:

- cover files are mostly one table-based first page
- auditor report files are paragraph-driven and already structured
- notes templates are long narrative templates with section numbering and accounting policy text

Implication:

- DOCX should be treated as template assets, not data sources
- template extraction should preserve blocks, placeholders, and section order

### Family F: PDFs

Observed from 33 PDFs:

- 21 were text-extractable enough to classify and partially parse
- 12 behaved like scan/image PDFs with little or no text extraction

Examples that are text-extractable:

- `79...งบบ้านเนินปาย-PAI.pdf`
- `80...งบการเงิน-vpt 67.pdf`
- `83...งบการเงิน ฟอร์จูน 67.pdf`
- `87...งบการเงิน 2567.pdf`

Examples that are scan-like:

- `60...1.งบการเงิน 2567.pdf`
- `65...งบการเงิน.pdf`
- `74...1.งบการเงิน 2567.pdf`
- `82...1.งบการเงิน 2567.pdf`

Implication:

- PDF ingestion needs two paths:
  - text PDF parser
  - OCR-first parser
- OCR is mandatory if we want reliable prior-year support from PDFs

## 3. What should be treated as source of truth

Do not let UI or n8n infer these repeatedly.

- Company identity: `sme_company.id`
- Financial year: `reporting_workspaces.financial_year`
- Current active reporting run: `reporting_workspaces.id`
- Current approved TB basis: `canonical_tb_snapshots.id`
- Current approved statement output: `statement_snapshots.id` with `snapshot_kind='current'`
- Prior approved comparison basis: `statement_snapshots.id` with `snapshot_kind='prior'`

## 4. Target file roles

Every uploaded file should be classified into one of these roles:

- `current_tb_workbook`
- `current_lead_workbook`
- `prior_tb_workbook`
- `prior_fs_workbook`
- `prior_fs_pdf`
- `cover_template_docx`
- `auditor_report_template_docx`
- `notes_template_docx`
- `supporting_dbd_pdf`
- `unknown_needs_review`

This should be stored on `source_documents.source_role`.

## 5. Target parser registry

We should stop using one parser path for everything.

### TB parser families

- `lead_workbook_parser`
  - handles `Input`, `Lead`, `Sum Lead`, `ADJ`
- `multi_year_tb_parser`
  - handles `TB66`, `TB67`, `TB68`, `TB2566`, `TB2567`
- `thai_trial_balance_parser`
  - handles `ชื่อบัญชี`, `รหัสบัญชี`, `เดบิต`, `เครดิต`
- `grouped_tb_parser`
  - handles files that already contain `Group`, `Group Name`, `Sub Group`

### FS parser families

- `xlsx_statement_parser`
  - handles sheets like `Balance Sheet`, `Profit and Loss`, `งบดุล`, `fs`
- `pdf_text_statement_parser`
  - handles text-extractable PDF statements
- `pdf_ocr_statement_parser`
  - handles scan-like PDFs

### Template parser families

- `cover_docx_parser`
- `auditor_report_docx_parser`
- `notes_template_docx_parser`

## 6. Canonical models required

### canonical_trial_balance

One normalized line per account per source snapshot.

Required fields:

- `snapshot_id`
- `company_id`
- `financial_year`
- `account_code`
- `account_name`
- `raw_debit`
- `raw_credit`
- `raw_balance`
- `normalized_balance`
- `group_code_suggested`
- `group_code_approved`
- `source_file_id`
- `source_sheet_name`
- `source_row_ref`

### canonical_financial_statement_snapshot

One normalized line per statement row.

Required fields:

- `snapshot_id`
- `company_id`
- `financial_year`
- `statement_type`
- `section_code`
- `line_code`
- `line_label`
- `amount`
- `comparative_amount`
- `note_ref`
- `source_document_id`
- `source_ref_json`

### document_template_blocks

For DOCX templates.

Required fields:

- `template_id`
- `template_role`
- `block_order`
- `block_type`
- `section_key`
- `raw_text`
- `placeholder_keys`

## 7. What should stay in backend vs n8n

### Move into backend

These are deterministic and should not live in n8n long-term:

- workbook classification based on sheets and headers
- TB normalization
- year/company binding
- lead rebuild
- statement generation
- previous-year snapshot resolution
- YP1 carry-forward transforms
- any SQL-heavy ETL writes

`YP1Do.json` should be retired into backend code.

### Keep in n8n only for AI-assisted tasks

- grouping suggestion for hard-to-map accounts
- notes drafting from approved data
- anomaly explanation for reviewer assistance

`Aiagent3Logic (1).json` is too large and currently mixes AI, SQL, batching, and sheet mutation.  
It should be split into:

- `grouping-suggestion` workflow
- `optional-anomaly-review` workflow

`NoteFlow_v2_fixed (1).json` can stay temporarily, but only as a drafting workflow.  
The final data assembly should come from backend APIs, not direct workflow SQL.

## 8. New end-to-end workflow

1. Create reporting workspace
2. Register all source documents with explicit `company_id` and `financial_year`
3. Classify files into target roles
4. Normalize current TB into `canonical_tb_snapshots` and `canonical_tb_lines`
5. Run grouping rules first, AI second, human approval last
6. Generate current statement snapshot deterministically
7. Normalize prior source into `statement_snapshots`
8. Compare current vs prior only if prior snapshot is approved or explicitly selected
9. Generate notes draft from approved statement snapshot plus template blocks
10. Export Word/PDF/Excel from approved data only

## 9. Immediate design decisions from this corpus

- Do not rely on file names as primary metadata. Use them only as fallback hints.
- Treat scan PDFs as OCR jobs, not normal parse jobs.
- Treat DOCX as templates, not as truth for amounts.
- Support one file having multiple semantic roles if it contains both TB and FS sheets.
- Preserve raw files and raw workbook rows for audit, but do not generate business outputs from them directly.
- Never let AI finalize company, year, approval state, or prior snapshot selection.

## 10. Phase 1 implementation priority

1. Stabilize `reporting_workspaces` and `source_documents`
2. Add parser registry with at least 4 TB families from the files above
3. Convert previous-year resolution to use source document role plus approved snapshot only
4. Split `AiAnalyzeExcel.js` into separate pages for:
   - File intake
   - Grouping review
   - Financial statements
   - Notes explorer
5. Reduce n8n to AI-only tasks

## 11. Files that are useful vs clutter

Useful production inputs:

- Excel TB workbooks
- Excel FS workbooks
- DOCX cover/auditor/notes templates
- PDFs that are text-based or worth OCR

Should be converted or de-prioritized:

- `.doc` notes file such as `4.หมายเหตุประกอบงบ (2).doc`
- scan-only PDFs without OCR path
- duplicate statement workbooks that differ only by naming but not business role

## 12. Core conclusion

The current system is not dealing with one accounting format. It is dealing with a document ecosystem:

- raw TB workbooks
- lead workbooks
- mixed TB+FS workbooks
- prior-year FS workbooks
- text PDFs
- scan PDFs
- cover/auditor/notes templates

So the redesign must be based on:

- a workspace-centered model
- a parser registry
- canonical TB and statement snapshots
- reviewable AI suggestions
- strict approval gates

Without that, every new company file will continue to create one-off logic and fragile fallbacks.
