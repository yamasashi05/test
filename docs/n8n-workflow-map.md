# n8n Workflow Map

## Imported workflow files

- `Aiagent3Logic (1).json`
- `NoteFlow_v2_fixed (1).json`
- `YP1Do.json`

## Recommended target ownership

### Workflow: Aiagent3Logic

Use for:

- account grouping suggestion from lead or canonical TB lines
- confidence scoring
- explanation text for review queue

Do not use for:

- creating master batch ownership
- deciding company or financial year
- deciding approval state
- writing final statement snapshot

Recommended webhook input:

- `workspace_id`
- `company_id`
- `financial_year`
- `source_document_id`
- `tb_snapshot_id`
- `rows`
- `group_master`
- `keyword_feedback`

Recommended webhook output:

- `workspace_id`
- `tb_snapshot_id`
- `decision_set_id`
- `results[]`

### Workflow: NoteFlow_v2_fixed

Use for:

- drafting note wording from approved current statement snapshot and approved prior statement snapshot
- turning note template blocks into final text

Do not use for:

- querying raw lead rows as source of truth forever
- choosing which prior year snapshot is valid
- writing balances directly back into raw excel rows

Recommended webhook input:

- `workspace_id`
- `company_id`
- `financial_year`
- `approved_current_snapshot_id`
- `approved_prior_snapshot_id`
- `selected_notes_config`
- `template_document_id`

Recommended webhook output:

- `workspace_id`
- `note_run_id`
- `notes[]`

### Workflow: YP1Do

Current purpose:

- copy values from one workbook/input into `YP1` in `excel_rows`

Recommendation:

- remove from n8n
- replace with backend normalization/import service

Reason:

- deterministic transformation
- should be versioned, audited, rerunnable, and testable in backend

## Final n8n set after cleanup

- `grouping_suggestion`
- `note_drafting`
- `anomaly_explainer` optional

Everything else belongs in backend services.
