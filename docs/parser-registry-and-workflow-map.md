# Parser Registry And Workflow Map

Date: 2026-03-27

This document translates the real file corpus into an implementable backend and n8n flow.

## 1. Target modules

### Backend-owned modules

- `ingestion`
- `source-classification`
- `tb-normalization`
- `grouping`
- `statement-generation`
- `prior-year-resolution`
- `template-management`
- `notes-generation`
- `export`

### n8n-owned workflows

- `grouping-suggestion`
- `notes-drafting`
- `anomaly-explainer` optional

## 2. Parser registry

Each parser must expose one interface:

```text
parse(sourceDocument) -> {
  parser_name,
  parser_version,
  confidence_score,
  detected_company_name,
  detected_financial_year,
  extracted_payload,
  warnings[],
  needs_review
}
```

## 3. Parsers to implement first

### TB parsers

#### `lead_workbook_parser`

Use for:

- `LEAD.Health.xlsm`
- files with `Input`, `Lead`, `ADJ`, `Sum Lead`

Output:

- `canonical_tb_snapshots`
- `canonical_tb_lines`

Notes:

- should read approved group mapping if already present
- should not rebuild business logic in frontend

#### `multi_year_tb_parser`

Use for:

- files with sheets like `TB66`, `TB67`, `TB68`, `TB2566`, `TB2567`

Examples:

- `60...2568.xlsx`
- `74...68 เค การเกษตร.xlsx`
- `81...งบการเงิน68 (1).xlsx`

Detection rules:

- pick sheet closest to requested financial year
- fall back to nearest prior year if explicitly asked for prior normalization

#### `thai_trial_balance_parser`

Use for:

- files with Thai labels like `ชื่อบัญชี`, `รหัสบัญชี`, `เดบิต`, `เครดิต`

Examples:

- `83...งบการเงิน 68.xlsx`
- `78...งบการเงิน 68.xlsx`

#### `grouped_tb_parser`

Use for:

- files that already contain `Group`, `Group Name`, `Sub Group`

Examples:

- `74...68 เค การเกษตร.xlsx`
- `86...เวเลอร์ เฮลธ์ งบการเงิน_2568.xlsx`

Behavior:

- preserve supplied grouping as `suggested_group_code`
- still send low-confidence lines to grouping review if structure is inconsistent

### FS parsers

#### `xlsx_statement_parser`

Use for:

- workbooks with sheets like `Balance Sheet`, `Profit and Loss`, `งบดุล`, `fs`

Examples:

- `3.งบการเงิน 2567 (1).xlsx`
- `3.งบการเงิน 2567 - YIS.xlsx`
- `3.เวเลอร์ เฮลธ์ งบการเงิน_2567.xlsx`

Output:

- `statement_snapshots`
- `statement_snapshot_lines`

#### `pdf_text_statement_parser`

Use for:

- PDFs where `pdf-parse` or equivalent returns usable text

Examples:

- `80...งบการเงิน-vpt 67.pdf`
- `83...งบการเงิน ฟอร์จูน 67.pdf`
- `87...งบการเงิน 2567.pdf`

#### `pdf_ocr_statement_parser`

Use for:

- scan-like PDFs with weak or empty text extraction

Examples:

- `60...1.งบการเงิน 2567.pdf`
- `65...งบการเงิน.pdf`
- `74...1.งบการเงิน 2567.pdf`

Requirement:

- OCR result must be stored as an intermediate artifact
- final snapshot remains `review_required` until approved

### Template parsers

#### `cover_docx_parser`

Use for:

- `1.ปกงบการเงิน (2).docx`
- `1.ปกงบการเงิน (4).docx`

#### `auditor_report_docx_parser`

Use for:

- `2.รายงานผู้สอบ (2).docx`
- `2.รายงานผู้สอบ (4).docx`

#### `notes_template_docx_parser`

Use for:

- `4.หมายเหตุประกอบงบ (4).docx`
- `4.หมายเหตุประกอบงบ_Valor Healht 2567 (1).docx`

Output:

- template blocks
- placeholder tokens
- section sequence

## 4. Workflow map

### Step 1: workspace bootstrap

Backend:

- `POST /api/reporting/workspaces`
- or bootstrap from current file

Must require:

- `company_id`
- `financial_year`

Never infer these as final values from file name alone.

### Step 2: source registration

Backend:

- `POST /api/reporting/workspaces/:id/source-documents`

Stored fields:

- `source_role`
- `source_kind`
- `company_id`
- `financial_year`
- `original_name`
- `storage_path`
- `mime_type`

### Step 3: classification

Backend-only.

Do not place this in n8n.

Why:

- it is rule-heavy
- it depends on workbook structure and template signatures
- it must be repeatable and testable

### Step 4: normalization

Backend-only.

Routes:

- `POST /api/reporting/workspaces/:id/normalize-current`
- `POST /api/reporting/workspaces/:id/normalize-prior`

Results:

- current TB snapshot
- prior TB snapshot or prior FS snapshot

### Step 5: grouping suggestion

n8n workflow: `grouping-suggestion`

Inputs from backend:

- canonical TB lines that still need mapping
- chart/group dictionary
- keyword feedback

Outputs back to backend:

- suggested group code
- confidence
- explanation

What should not happen in n8n:

- direct writes into many legacy tables
- direct sheet mutation
- final approval

### Step 6: grouping review

Backend-only approval flow.

Final approved mapping should live in backend tables, not inside n8n state.

### Step 7: current statement generation

Backend-only.

Input:

- approved canonical TB
- approved grouping decision set

Output:

- `statement_snapshots` with `snapshot_kind='current'`

### Step 8: prior-year resolution

Backend-only.

Input:

- workspace company/year
- attached prior source documents

Rules:

- prefer approved snapshot
- if source exists but snapshot missing, enqueue normalization
- if more than one candidate exists, stop and require explicit selection

### Step 9: notes drafting

n8n workflow: `notes-drafting`

Input:

- approved current statement snapshot
- approved prior snapshot if available
- parsed notes template blocks
- company metadata

Output:

- draft note sections only

Final assembly:

- backend merges amounts into template blocks
- backend stores reviewable draft version

### Step 10: export

Backend-only.

Exports:

- Word
- PDF
- Excel pack

Input:

- approved cover template
- approved auditor report template
- approved current statement snapshot
- approved notes draft/version

## 5. Mapping current repo to target design

### Keep and refactor

- `financial-api/routes/reporting/filesExcel.js`
- `financial-api/services/reporting/parseExcel.js`
- `financial-api/routes/reporting/generateFinancialStatement.js`
- `financial-api/services/reporting/fsPipelineService.js`
- `financial-api/services/reporting/reportingWorkspaceService.js`

### Reduce over time

- `Frontend/src/Ai/AiAnalyzeExcel.js`
- `financial-api/routes/reporting/n8nProxy.js`
- `financial-api/routes/reporting/financialStatementAdj.js`

### Retire from critical path

- `YP1Do.json`
- SQL-heavy logic in `Aiagent3Logic (1).json`
- workflow-owned business state

## 6. What n8n should look like after cleanup

### Workflow A: grouping-suggestion

Steps:

1. webhook from backend
2. fetch pending TB lines
3. fetch group dictionary and keyword feedback
4. call Gemini for ambiguous lines only
5. return suggestions to backend

### Workflow B: notes-drafting

Steps:

1. webhook from backend
2. fetch approved statement payload
3. fetch template blocks
4. call Gemini to draft narrative text
5. return note draft blocks to backend

### Workflow C: anomaly-explainer optional

Steps:

1. webhook from backend
2. receive mismatch payload
3. return reviewer-friendly explanation

## 7. What should never be delegated to AI

- company binding
- financial year approval
- prior snapshot selection
- final account grouping approval
- statement totals
- statement math
- export composition order
- audit trail updates

## 8. Immediate implementation order

1. implement `source-classification` service
2. implement TB parser registry
3. implement prior statement parser registry
4. move `YP1Do` logic into backend
5. shrink `Aiagent3Logic` to pure suggestion flow
6. move notes generation to backend + template blocks, keep n8n only for narrative drafting
