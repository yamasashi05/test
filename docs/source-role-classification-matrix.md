# Source Role Classification Matrix

Date: 2026-03-27

This matrix is based on the real files inspected from:

- `C:\Users\User\Downloads\งบการเงินปีก่อนทุกบริษัท`
- `C:\Users\User\OneDrive\Documents\Ai agent\data Ai agent`
- selected files in `C:\Users\User\Downloads`

## 1. Role definitions

- `current_lead_workbook`: active working file with `Input/Lead/ADJ/Sum Lead`
- `current_or_prior_combined_workbook`: one workbook contains both statements and TB
- `prior_tb_workbook`: prior-year TB or multi-year TB workbook
- `prior_fs_workbook`: prior-year statement workbook in Excel
- `cover_template_docx`: cover template
- `auditor_report_template_docx`: auditor report template
- `notes_template_docx`: notes template
- `prior_statement_pdf_text`: PDF with extractable text
- `prior_statement_pdf_ocr`: PDF that needs OCR
- `supporting_dbd_pdf`: DBD summary/supporting filing PDF
- `legacy_doc_needs_conversion`: old `.doc` template
- `manual_review_required`: format is irregular enough that auto-classification should be reviewed

## 2. Classified files

### current_lead_workbook

- `LEAD.Health.xlsm`
- `3 งบการเงิน บ้านพลู.xlsx`
- `77.ห้างหุ้นส่วนจำกัด โยโต ซัพพลาย 3.งบการเงิน YOTO68.xlsx`
- `80.บริษัท วีพี เทค จำกัด 3.งบการเงิน-vpt 68.xlsx`
- `88.บริษัท เวเลอร์ โฮลดิ้ง จำกัด3.งบการเงินปี2568.xlsx`

System action:

- parse as current working workbook
- extract `Input`, `Lead`, `ADJ`, `Sum Lead`, `Group`
- create `current_source_document`

### current_or_prior_combined_workbook

- `3.งบการเงิน 2568 Update.xlsx`
- `3.เวเลอร์ เฮลธ์ งบการเงิน_2567.xlsx`

System action:

- split by sheet role
- create both statement parse candidates and TB parse candidates
- do not assume one file = one role

### prior_tb_workbook

- `60.บริษัท เบสท์ อิควิปเม้นท์ เซอร์วิส (ประเทศไทย) จำกัด 3.งบการเงิน 2568.xlsx`
- `74.บริษัท เค การเกษตร จำกัด 3.งบการเงิน 68 เค การเกษตร.xlsx`
- `75.บริษัท แม่โขง อินเตอร์เทรด จำกัด 3.งบการเงิน 68 แม่โขง.xlsx`
- `76.บริษัท ลำปางฟู้ดมาร์เก็ตติ้ง จำกัด 3.งบการเงินปี 68 ลำปาง.xlsx`
- `81.บริษัท กรุงเทพหินทราย จำกัด 3.งบการเงิน68 (1).xlsx`
- `82.บริษัท สยามกรุงเทพ จำกัด 3.งบการเงิน68.xlsx`
- `83.บริษัท ฟอร์จูนปั้นจั่น จำกัด 3.งบการเงิน 68.xlsx`
- `84.ห้างหุ้นส่วนจำกัด ไทยสวอลโล่ เทรดดิ้ง งบการเงิน thai swallow 68.xlsx`
- `85.บริษัท หลิวเจริญ จำกัด 3.งบการเงิน  68.xlsx`
- `86.บริษัท เวเลอร์ เฮลธ์ จำกัด 3.เวเลอร์ เฮลธ์ งบการเงิน_2568.xlsx`
- `87.บริษัท เวเลอร์ เมด เอเยนซี่ จำกัด 3.งบการเงิน 2567.xlsx`
- `89.บริษัท เวเลอร์ คลินิก จำกัด 3.งบ เวเลอร์ คลีนิก 2568.xlsx`

System action:

- route to TB parser registry
- prefer year-specific sheet selection
- normalize into `canonical_tb_snapshots` and `canonical_tb_lines`

### prior_fs_workbook

- `3.งบการเงิน 2567 (1).xlsx`

System action:

- parse as statement workbook
- extract BS, PL, equity, notes references

### manual_review_required (Excel)

- `3.งบการเงิน 2567 - YIS.xlsx`
- `78.บริษัท ทรัพย์ริมวัง จำกัด 3.งบการเงิน 68.xlsx`
- `79.บริษัท บ้านเนินปาย จำกัด 3.งบบ้านเนินปาย-PAI.xlsx`

Why:

- mixed or irregular sheet naming
- unusual workbook structure
- likely still parseable, but should be routed through parser scoring plus review

### cover_template_docx

- `1.ปกงบการเงิน (2).docx`
- `1.ปกงบการเงิน (4).docx`

System action:

- parse template blocks
- preserve first-page layout and company/date placeholders

### auditor_report_template_docx

- `2.รายงานผู้สอบ (2).docx`
- `2.รายงานผู้สอบ (4).docx`

System action:

- parse paragraph blocks
- extract opinion section, basis section, management responsibility, auditor responsibility

### notes_template_docx

- `4.หมายเหตุประกอบงบ (4).docx`
- `4.หมายเหตุประกอบงบ_Valor Healht 2567 (1).docx`

System action:

- parse section numbering
- detect note headings and reusable narrative blocks
- store as `document_template_blocks`

### legacy_doc_needs_conversion

- `4.หมายเหตุประกอบงบ (2).doc`

System action:

- do not use directly in production path
- convert to `.docx` once, then archive the `.doc`

### prior_statement_pdf_text

- `79.บริษัท บ้านเนินปาย จำกัด 3.งบบ้านเนินปาย-PAI.pdf`
- `80.บริษัท วีพี เทค จำกัด 1.ปก_VPT67.pdf`
- `80.บริษัท วีพี เทค จำกัด 2.หน้ารายงาน_บจก.วีพี เทค67.pdf`
- `80.บริษัท วีพี เทค จำกัด 3.งบการเงิน-vpt 67.pdf`
- `83.บริษัท ฟอร์จูนปั้นจั่น จำกัด 2.รายงานผู้สอบ ฟอร์จูน 66.pdf`
- `83.บริษัท ฟอร์จูนปั้นจั่น จำกัด 3.งบการเงิน ฟอร์จูน 67.pdf`
- `83.บริษัท ฟอร์จูนปั้นจั่น จำกัด 4.หมายเหตุประกอบงบ ฟอร์จูน 67.pdf`
- `86.บริษัท เวเลอร์ เฮลธ์ จำกัด งบการเงิน Valor Health 2567.pdf`
- `87.บริษัท เวเลอร์ เมด เอเยนซี่ จำกัด 2.รายงานผู้สอบ.pdf`
- `87.บริษัท เวเลอร์ เมด เอเยนซี่ จำกัด 3.งบการเงิน 2567.pdf`
- `87.บริษัท เวเลอร์ เมด เอเยนซี่ จำกัด 4.หมายเหตุประกอบงบ.pdf`
- `88.บริษัท เวเลอร์ โฮลดิ้ง จำกัด1.ปก.pdf`
- `88.บริษัท เวเลอร์ โฮลดิ้ง จำกัด2.รายงานผู้สอบ.pdf`
- `88.บริษัท เวเลอร์ โฮลดิ้ง จำกัด3.งบการเงินปี2567.pdf`
- `88.บริษัท เวเลอร์ โฮลดิ้ง จำกัด4.หมายเหตุประกอบงบ.pdf`
- `89.บริษัท เวเลอร์ คลินิก จำกัด 2.รายงานผู้สอบ.pdf`
- `89.บริษัท เวเลอร์ คลินิก จำกัด 3.งบ เวเลอร์ คลีนิก 2566.pdf`
- `89.บริษัท เวเลอร์ คลินิก จำกัด 4.หมายเหตุประกอบงบ.pdf`
- `งบการเงิน Valor Health 2567.pdf`

System action:

- parse directly with text PDF parser first
- OCR only if text quality score is low

### prior_statement_pdf_ocr

- `60.บริษัท เบสท์ อิควิปเม้นท์ เซอร์วิส (ประเทศไทย) จำกัด 1.งบการเงิน 2567.pdf`
- `65.บริษัท บ้านพลูหลวงโอสถ จำกัดงบการเงิน.pdf`
- `65.บริษัท บ้านพลูหลวงโอสถ จำกัดรายงานบ้านพลูหลวง.pdf`
- `74.บริษัท เค การเกษตร จำกัด 1.งบการเงิน 2567.pdf`
- `75.บริษัท แม่โขง อินเตอร์เทรด จำกัด 1.งบการเงิน 2567.pdf`
- `76.บริษัท ลำปางฟู้ดมาร์เก็ตติ้ง จำกัด 1.งบการเงิน 2567.pdf`
- `77.ห้างหุ้นส่วนจำกัด โยโต ซัพพลาย 1.งบการเงิน 2567.pdf`
- `78.บริษัท ทรัพย์ริมวัง จำกัด 1.งบการเงิน 2567.pdf`
- `81.บริษัท กรุงเทพหินทราย จำกัด 1.งบการเงิน 2567.pdf`
- `82.บริษัท สยามกรุงเทพ จำกัด 1.งบการเงิน 2567.pdf`
- `84.ห้างหุ้นส่วนจำกัด ไทยสวอลโล่ เทรดดิ้ง งบการเงิน.pdf`
- `85.บริษัท หลิวเจริญ จำกัด 1.งบการเงิน 2567.pdf`

System action:

- send through OCR-first ingestion
- do not use plain `pdf-parse` as the primary extraction path

### supporting_dbd_pdf

- `รายการย่อ DBD2566.pdf`

System action:

- treat as supporting regulatory source
- use for metadata verification only
- do not use as the primary source of statement amounts

## 3. Classification rules that should exist in code

Priority order:

1. explicit user-selected role
2. stored source role from previous import
3. content signature
4. file name heuristics
5. manual review

Content signature examples:

- has `Input`, `Lead`, `ADJ`, `Sum Lead` => `current_lead_workbook`
- has `TB66/TB67/TB68` or `งบทดลอง` => `prior_tb_workbook`
- has `Balance Sheet` + `Profit and Loss` or `งบดุล` + `งบกำไรขาดทุน` => `prior_fs_workbook`
- docx with `รายงานของผู้สอบบัญชีรับอนุญาต` => `auditor_report_template_docx`
- docx with numbered note sections => `notes_template_docx`
- PDF with no extractable text => `prior_statement_pdf_ocr`

## 4. Files that can be archived later

After the new system is stable, the following can be archived rather than kept in the active operating folder:

- duplicate PDFs when the matching Excel statement workbook is already normalized
- scan-only PDFs after OCR result is approved and versioned
- legacy `.doc` notes files after one-time conversion

Do not delete raw originals from storage. Archive them.
