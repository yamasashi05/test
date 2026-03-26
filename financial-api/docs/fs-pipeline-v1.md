# FS Pipeline V1

## 1. Run migration

Apply:

- `financial-api/sql/20260326_fs_pipeline_v1.sql`

## 2. Start API

```powershell
cd financial-api
npm start
```

## 3. Start worker

Continuous mode:

```powershell
cd financial-api
npm run worker:fs-pipeline
```

Single item:

```powershell
cd financial-api
npm run worker:fs-pipeline:once
```

## 4. Main endpoints

All endpoints require normal API auth.

### Register source file

`POST /api/fs-pipeline/source-files`

Form-data:

- `file`
- `company_id`
- `financial_year`
- `file_role`

Supported `file_role`:

- `prev_fs_pdf`
- `prev_fs_xlsx`
- `prev_tb_xlsx`
- `curr_fs_xlsx`
- `curr_tb_xlsx`

### List source files

`GET /api/fs-pipeline/source-files`

Query:

- `company_id`
- `financial_year`
- `file_role`
- `limit`

### Create import job

`POST /api/fs-pipeline/import-jobs`

Body:

```json
{
  "job_type": "backfill_prev_fs",
  "source_file_ids": [1, 2, 3]
}
```

### List jobs

`GET /api/fs-pipeline/import-jobs`

### Job detail

`GET /api/fs-pipeline/import-jobs/:id`

### Run one worker cycle from API

`POST /api/fs-pipeline/workers/run-once`

Useful for testing before running the background worker.

### Review queue

`GET /api/fs-pipeline/review-queue`

Query:

- `company_id`
- `financial_year`
- `review_status`
- `limit`

### List snapshots

`GET /api/fs-pipeline/snapshots`

Query:

- `company_id`
- `financial_year`
- `snapshot_type`
- `limit`

### Approve snapshot

`POST /api/fs-pipeline/snapshots/:id/approve`

### Reject snapshot

`POST /api/fs-pipeline/snapshots/:id/reject`

Body:

```json
{
  "resolution_note": "Wrong company / wrong year"
}
```

### Rebuild snapshot

`POST /api/fs-pipeline/snapshots/:id/rebuild`

This creates a new import job from the original source file.

## 5. V1 behavior

- Excel financial statement files are parsed into `fs_snapshots` and `fs_snapshot_lines`
- Excel TB files are parsed into `tb_snapshots` and `tb_snapshot_lines`
- PDF previous-year files are registered and pushed to review queue because OCR/vision extraction is not implemented in worker v1
- Auto-approve is only basic in v1
- Review queue is the expected path for low-confidence or PDF-based imports
