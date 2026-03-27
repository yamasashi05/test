# Reporting Refactor Cutover

## Keep now

- `excel_files`, `excel_sheets`, `excel_rows`, `excel_columns`
- `lead_group_review_queue`
- `document_cover`
- `customers`
- `sme_company`
- routes:
  - `filesExcel.js`
  - `financialStatementAdj.js`
  - `generateFinancialStatement.js`
  - `fsPipeline.js`
  - `n8nProxy.js`

## Add now

- `reporting_workspaces`
- `source_documents`
- `canonical_tb_snapshots`
- `canonical_tb_lines`
- `statement_snapshots`
- `statement_snapshot_lines`
- `review_tasks_v2`
- route `reportingWorkspaces.js`
- service `reportingWorkspaceService.js`

## Move later

- move current-year statement generation from `generateFinancialStatement.js` into a dedicated statement service
- move prior-year resolution out of route fallback chain into prior-year resolver service
- move TB detection and sheet inference into normalization service
- move frontend orchestration out of `AiAnalyzeExcel.js` into dedicated pages/modules

## Delete later, not now

- direct dependence on sheet name `Input`
- direct dependence on sheet name `Lead` as primary source of truth
- previous-year fallback chain based on file name inference
- separate snapshot storage concepts split across:
  - `fs_snapshots`
  - `tb_snapshots`
  - `financial_statement_snapshots`

## Legacy tables to phase out after migration

- `fs_source_files`
- `fs_snapshots`
- `fs_snapshot_lines`
- `tb_snapshots`
- `tb_snapshot_lines`
- `financial_statement_snapshots`

These should not be dropped yet. Backfill them into the new canonical tables first.

## n8n workflow decision

### Keep temporarily

- `Aiagent3Logic`
  - use only for account grouping suggestion
  - stop using it as the owner of batch/source metadata

- `NoteFlow_v2_fixed`
  - keep only for note drafting if needed
  - it should consume approved statement snapshot data, not query arbitrary lead rows directly forever

### Move out of n8n into backend

- `YP1Do`
  - this is deterministic data transformation
  - it should become a backend normalization/import job, not an LLM workflow

### n8n target end-state

- one workflow for grouping suggestion
- one workflow for note drafting
- one optional workflow for anomaly explanation

Everything else should move to backend services for auditability and repeatability.

## Data ownership rules

- company identity: `sme_company.id`
- financial year: `reporting_workspaces.financial_year`
- current working dataset: workspace + source document binding
- approved current output: `statement_snapshots` where `snapshot_kind='current' and status='approved'`
- approved prior output: `statement_snapshots` where `snapshot_kind='prior' and status='approved'`
