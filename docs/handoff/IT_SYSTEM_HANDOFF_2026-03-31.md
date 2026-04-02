# OA Financial Automation IT Documentation

เอกสารฉบับนี้เป็นเอกสาร handoff สำหรับส่งต่อระบบ **AI ออกงบการเงินอัตโนมัติ** ใน repo นี้ให้ทีมพัฒนาคนถัดไป โดยอิงจากโค้ดและโครงสร้างที่ใช้งานจริงใน branch ปัจจุบัน

## 1. Document Control

- ชื่อเอกสาร: `OA Financial Automation IT Documentation`
- วันที่จัดทำ: `31 มีนาคม 2026`
- Repository: `WebsiteCompany`
- Branch สำหรับส่งต่อ: `yam_TestAiagent`
- จุดประสงค์: ใช้เป็นเอกสาร handoff เพื่อให้ทีมสามารถรับช่วงพัฒนา แก้ปัญหา และต่อยอดระบบได้โดยไม่ต้องเริ่มอ่านจากศูนย์
- รูปแบบไฟล์ต้นฉบับ: Markdown
- รูปแบบไฟล์ส่งมอบ: Word-compatible `.doc`

## 2. Executive Summary

ระบบใน repo นี้ไม่ใช่มีแค่งานงบการเงิน แต่มีทั้งงานบัญชี รายงานพนักงาน OCR เอกสารการเงิน LINE integration และงานภายในบริษัท อย่างไรก็ตาม เอกสารฉบับนี้จะโฟกัสที่ **Financial Automation Flow** ซึ่งครอบคลุมงานต่อไปนี้

- เก็บข้อมูลกิจการและข้อมูลผู้สอบบัญชี
- รับไฟล์งบทดลองปีปัจจุบันและปีก่อน
- ใช้ AI/N8N ช่วยจำแนกบัญชี
- ให้ผู้ใช้ตรวจสอบและแก้ไขรายการที่ AI ไม่มั่นใจ
- สร้างงบการเงิน
- สร้างหมายเหตุประกอบงบ
- เตรียม export และเอกสารประกอบ

สถานะล่าสุดของสถาปัตยกรรมคือระบบกำลังอยู่ในช่วง **migration จาก legacy flow ไปสู่ workspace-based reporting flow** โดยยังคง route และตารางเก่าบางส่วนไว้เพื่อ compatibility

## 3. Branch And Delivery Status

- Branch ปัจจุบันที่ใช้ทำงาน: `yam_TestAiagent`
- สถานะ ณ วันที่จัดทำเอกสาร: พร้อมส่งต่อทีม
- แนวทาง branch ที่แนะนำต่อจากนี้:
  - `main` ใช้สำหรับ release ที่พร้อมใช้งาน
  - `dev` ใช้สำหรับ integration
  - branch นี้ใช้เป็น handoff branch สำหรับงาน reporting/UI refactor ระยะล่าสุด
- สิ่งสำคัญ: ก่อน merge ให้ทีมตรวจ `git diff` เทียบกับ `dev` และทดสอบ flow หลัก 4 step ของระบบงบการเงินอีกครั้ง

## 4. Repository Map

โฟลเดอร์หลักที่เกี่ยวข้องมีดังนี้

- `financial-api`
  - Backend API หลักของระบบ
  - มี route ทั่วทั้งองค์กรและ route เฉพาะ reporting
- `Frontend`
  - React admin app
  - หน้า `AiAnalyzeExcel.js` คือหน้าใหญ่ของระบบงบการเงินอัตโนมัติ
- `mysql`
  - migration ของ schema ใหม่
- `docs`
  - เอกสารเดิมของระบบ
- `officedatabase.sql`
  - dump schema legacy ขนาดใหญ่ของระบบเดิม
- `docker-compose.yml`
  - compose สำหรับ MySQL, backend, frontend, n8n และ phpMyAdmin

โมดูลอื่นใน repo เช่น `FrontendCustomer`, `FrontendThaiTax-Law`, `Intern`, `OCR`, `Tracking` ยังคงอยู่และใช้งานในองค์กร แต่ไม่ใช่แกนหลักของเอกสาร handoff ฉบับนี้

## 5. System Scope For This Handoff

### 5.1 In Scope

- ระบบงบการเงินอัตโนมัติใน `Frontend/src/Ai/AiAnalyzeExcel.js`
- Reporting backend ใน `financial-api/routes/reporting/*`
- Reporting services ใน `financial-api/services/reporting/*`
- Legacy table และ workspace table ที่เกี่ยวกับ flow ออกงบ
- N8N workflow ที่เชื่อมกับการจัดกลุ่มบัญชีและ notes

### 5.2 Out Of Scope

- ระบบใบเสนอราคา/ใบแจ้งหนี้/ใบเสร็จ
- Dashboard พนักงานและ Timesheet
- OCR flow อื่นที่ไม่เกี่ยวกับ reporting โดยตรง
- Frontend อื่นนอกเหนือจากเมนูงานงบ

## 6. Architecture Overview

### 6.1 Frontend

Frontend หลักของระบบงบอยู่ในไฟล์เดียวขนาดใหญ่

- ไฟล์หลัก: `Frontend/src/Ai/AiAnalyzeExcel.js`
- หน้าที่:
  - แสดง top workflow UI
  - ฟอร์มข้อมูลกิจการ
  - upload current/prior files
  - เรียก AI วิเคราะห์
  - review queue
  - แสดงงบการเงิน
  - แสดงหมายเหตุประกอบงบ
  - pipeline import
  - settings

หน้า active ที่ render จริงใน `App()` มีดังนี้

- `WorkflowIntakePage`
- `QueuePage`
- `FinancialPage`
- `NotesExplorerPage`
- `PipelinePage`
- `SettingsPage`

ข้อควรระวัง:

- `AiAnalyzeExcel.js` เป็น monolith file
- มีโค้ด legacy UI ค้างอยู่บางส่วน แม้บาง component จะไม่ได้ถูก render แล้ว
- การ refactor ต่อควรแยก page/module ออกเป็นไฟล์ย่อย ไม่ควรขยาย logic เพิ่มในไฟล์เดียวต่อไปเรื่อย ๆ

### 6.2 Backend

Backend หลักใช้ Express

- entrypoint: `financial-api/index.js`
- database connection: `financial-api/db.js`
- auth middleware:
  - `financial-api/verifyToken.js`
  - `financial-api/middleware/authenticateToken.js`

ใน `index.js` มีการ mount route หลักของ reporting ดังนี้

- `/api/reporting` -> `reportingWorkspaces.js`
- `/api/lead-group-review-queue` -> `leadGroupReviewQueue.js`
- `/api/financial` -> `generateFinancialStatement.js`
- `/api/document-cover` -> `document-cover.js`
- `/api/fs-pipeline` -> `fsPipeline.js`
- `/api/n8n` -> `n8nProxy.js`
- `/api` และ `/api/sheets` -> `sheetsExcel.js`

### 6.3 Database

ฐานข้อมูลปัจจุบันเป็น hybrid ระหว่าง legacy schema และ workspace schema ใหม่

- Legacy schema source: `officedatabase.sql`
- Workspace migration source: `mysql/migrations/20260327_reporting_workspace_phase1.sql`

หลักคิดที่ใช้งานจริง:

- legacy tables ยังต้องอยู่เพื่อ compatibility
- canonical/source-of-truth ใหม่อยู่ใน workspace tables

### 6.4 N8N

ใช้สำหรับงาน AI suggestion เป็นหลัก ไม่ควรเป็นเจ้าของ metadata หลักของระบบ

workflow ที่เกี่ยวข้อง:

- `Aiagent3Logic`
- `NoteFlow_v2_fixed`
- `YP1Do`

สถานะทางสถาปัตยกรรม:

- `Aiagent3Logic` ยังใช้ได้สำหรับ grouping suggestion
- `NoteFlow_v2_fixed` ใช้ได้สำหรับ notes drafting
- `YP1Do` ควรถูกย้ายออกจาก n8n ไป backend service ในระยะถัดไป

### 6.5 Docker And Local Runtime

`docker-compose.yml` ปัจจุบันประกอบด้วย:

- `mysql`
- `phpmyadmin`
- `backend`
- `frontend`
- `userfrontend`
- `ttlfrontend`
- `intern`
- `n8n`
- `n8n-backend-local-proxy`

หมายเหตุ:

- ตอนนี้มีการใช้ `n8n-backend-local-proxy` เพื่อให้ n8n ใน container เรียก backend ที่รันบน host ได้ผ่าน `localhost:3000` จากฝั่ง n8n

## 7. Financial Automation End-To-End Flow

### 7.1 Step 1: ข้อมูลกิจการ + อัปโหลดข้อมูล

หน้า active:

- `WorkflowIntakePage`

สิ่งที่ทำ:

- เก็บชื่อบริษัท เลขทะเบียน ปีบัญชี วันสิ้นสุดรอบบัญชี
- เก็บข้อมูลกรรมการ
- เก็บข้อมูลผู้สอบบัญชี
- รับไฟล์งบทดลองปีปัจจุบัน
- รับไฟล์งบทดลองปีก่อน

backend ที่เกี่ยว:

- `document-cover.js`
- `filesExcel.js`
- `sheetsExcel.js`
- `reportingWorkspaces.js`

### 7.2 Step 2: AI วิเคราะห์

หน้า active:

- `QueuePage`

สิ่งที่ทำ:

- เลือกไฟล์งบทดลอง
- ส่งงานไป `POST /api/n8n/process-sheet`
- ดึง review queue
- auto-approve รายการที่ confidence สูง
- เปิดให้ผู้ใช้ตรวจรายการที่เหลือ

backend ที่เกี่ยว:

- `n8nProxy.js`
- `leadGroupReviewQueue.js`
- `financialStatementAdj.js`

### 7.3 Step 3: ตรวจสอบบัญชี

ปัจจุบัน step 3 รวมอยู่ใน `QueuePage` เช่นกัน

สิ่งที่ทำ:

- ตรวจสอบการจัดกลุ่มบัญชี
- อนุมัติ ปฏิเสธ หรือแก้ไข group/sub-group
- apply ลง sheet/lead
- recompute data สำหรับส่งต่อไปหน้า financial

หมายเหตุ:

- ด้าน UI ได้เริ่มปรับภาษาและ section ให้กลายเป็น flow `ตรวจสอบบัญชี` แทนคำเดิมแบบ `AI จัดกลุ่มบัญชี`

### 7.4 Step 4: งบการเงิน

หน้า active:

- `FinancialPage`

สิ่งที่ทำ:

- ดึง summary ของงบจาก `/api/financial/summary/:fileId`
- บันทึก snapshot ของงบ
- แสดง comparative current vs prior
- เปิดดูรายละเอียดรายบรรทัดบัญชี

backend ที่เกี่ยว:

- `generateFinancialStatement.js`
- `currentContextResolver.js`
- `snapshotResolver.js`
- `statementGenerationService.js`

### 7.5 Notes

หน้า active:

- `NotesExplorerPage`

สิ่งที่ทำ:

- อ่าน context ของ notes
- ดึง summary/detail ราย group
- sync notes draft
- แสดง notes จาก current/prior context

backend ที่เกี่ยว:

- `excelNote.js`
- `notesDraftService.js`

### 7.6 Pipeline Import

หน้า active:

- `PipelinePage`

สิ่งที่ทำ:

- import ไฟล์ปีก่อน
- classify source
- สร้าง import jobs
- review queue สำหรับ snapshot/review issues
- monitor parser health

backend ที่เกี่ยว:

- `fsPipeline.js`
- `fsPipelineService.js`
- `reportingWorkspaceService.js`
- `sourceDocumentClassifier.js`
- `sourceNormalizationService.js`

## 8. Source Of Truth And Data Ownership

อ้างอิงจาก `docs/reporting-refactor-cutover.md` และโค้ดปัจจุบัน

- company identity
  - canonical: `sme_company.id`
  - legacy compatibility: `customers.id`, `document_cover.sme_company_id` บางเคสยังสะท้อน legacy meaning
- financial year
  - canonical: `reporting_workspaces.financial_year`
- current working dataset
  - canonical: `reporting_workspaces` + `source_documents`
- approved current output
  - canonical: `statement_snapshots` where current snapshot is approved
- approved prior output
  - canonical: `statement_snapshots` where prior snapshot is approved

กฎใช้งานจริงใน phase ปัจจุบัน

- ใช้ workspace เป็น context root
- ใช้ canonical/source documents/snapshots เป็นแกนใหม่
- legacy tables ยัง read-support อยู่

## 9. Active vs Legacy Components

### 9.1 Active Path

- Frontend:
  - `AiAnalyzeExcel.js`
  - `FinancialStatementPreview.js`
- Backend routes:
  - `reportingWorkspaces.js`
  - `generateFinancialStatement.js`
  - `document-cover.js`
  - `excelNote.js`
  - `fsPipeline.js`
  - `leadGroupReviewQueue.js`
  - `n8nProxy.js`
- Backend services:
  - `currentContextResolver.js`
  - `snapshotResolver.js`
  - `reportingWorkspaceService.js`
  - `sourceNormalizationService.js`
  - `statementGenerationService.js`
  - `notesDraftService.js`
  - `fsPipelineService.js`
  - `sourceDocumentClassifier.js`

### 9.2 Legacy But Still Used

- `excel_files`
- `excel_sheets`
- `excel_rows`
- `lead_group_review_queue`
- `document_cover`
- `fs_source_files`
- `tb_snapshots`
- `fs_snapshots`
- `financial_statement_snapshots`

### 9.3 Safe To Deprecate Later

- filename-based year inference เป็นตัวตัดสิน final context
- direct dependence on sheet name `Input` หรือ `Lead` เป็น source of truth หลัก
- fallback chain ที่กระจายอยู่ใน frontend หลายชั้น
- snapshot logic เก่าที่แยกเก็บหลายตารางซ้ำกัน

## 10. Backend Documentation

### 10.1 Key Routes In Reporting

#### `filesExcel.js`

หน้าที่:

- upload ไฟล์ Excel
- list files
- list sheets ของไฟล์
- export/delete/import lead

route สำคัญ:

- `POST /api/files`
- `GET /api/files`
- `GET /api/files/:fileId/sheets`

#### `sheetsExcel.js`

หน้าที่:

- read/write columns
- read/write rows
- preview/export sheet
- recompute sum lead

#### `financialStatementAdj.js`

หน้าที่:

- อ่าน input accounts
- build lead from input
- recompute lead
- manage adjustment rows

route สำคัญ:

- `POST /api/adj/files/:fileId/build-lead-from-input`
- `POST /api/adj/files/:fileId/recompute-lead`

#### `leadGroupReviewQueue.js`

หน้าที่:

- list review queue
- list groups
- edit/approve/reject queue rows
- apply result back to sheet
- approve-all/apply-and-recompute
- optional LLM assist

route สำคัญ:

- `GET /api/lead-group-review-queue`
- `GET /api/lead-group-review-queue/groups`
- `PUT /api/lead-group-review-queue/:queueId/status`
- `PUT /api/lead-group-review-queue/:queueId/edit`
- `POST /api/lead-group-review-queue/apply-and-recompute`
- `POST /api/lead-group-review-queue/llm-assist`

#### `generateFinancialStatement.js`

หน้าที่:

- summary ของงบ
- save snapshot
- PDF/Word payload generation
- comparative current/prior

route สำคัญ:

- `GET /api/financial/summary/:fileId`
- `POST /api/financial/snapshot/:fileId`
- `POST /api/financial/pdf/:fileId`
- `POST /api/financial/word/:fileId`
- `GET /api/financial/:fileId/pdf-payload`

#### `document-cover.js`

หน้าที่:

- read/write cover data
- company list
- bridge legacy cover กับ workspace context

route สำคัญ:

- `GET /api/document-cover/:fileId`
- `POST /api/document-cover/:fileId`

#### `excelNote.js`

หน้าที่:

- notes context
- notes summary
- detail per group code
- create/update/delete notes

route สำคัญ:

- `GET /api/fin-notes/:fileId/context`
- `GET /api/fin-notes/:fileId/summary`
- `GET /api/fin-notes/:fileId/detail/:groupCode`

#### `fsPipeline.js`

หน้าที่:

- import source files/templates
- import jobs
- worker trigger
- review queue
- snapshots
- parser health

route สำคัญ:

- `POST /api/fs-pipeline/source-files`
- `GET /api/fs-pipeline/source-files`
- `POST /api/fs-pipeline/import-jobs`
- `POST /api/fs-pipeline/workers/run-once`
- `GET /api/fs-pipeline/review-queue`
- `GET /api/fs-pipeline/snapshots`
- `GET /api/fs-pipeline/health`

#### `reportingWorkspaces.js`

หน้าที่:

- classify source
- create/list workspaces
- bootstrap workspace from legacy excel
- normalize current/prior
- attach sources
- generate statements
- prepare export
- notes draft generation

route สำคัญ:

- `GET /api/reporting/workspaces`
- `POST /api/reporting/workspaces`
- `POST /api/reporting/bootstrap/current-excel/:fileId`
- `POST /api/reporting/workspaces/:id/normalize`
- `POST /api/reporting/workspaces/:id/generate-statements`
- `POST /api/reporting/workspaces/:id/prepare-export`
- `GET /api/reporting/workspaces/:id/export-context`

#### `n8nProxy.js`

หน้าที่:

- bridge frontend/backend to n8n
- process-sheet
- note-balancesheet
- import-lead

route สำคัญ:

- `POST /api/n8n/process-sheet`

### 10.2 Key Services In Reporting

#### `currentContextResolver.js`

ใช้สำหรับ:

- resolve legacy file -> customer/company -> year -> workspace
- canonicalize mixed company IDs
- repair workspace company mapping บางกรณี
- suggest compare file แบบ deterministic ขึ้น

#### `snapshotResolver.js`

ใช้สำหรับ:

- ensure current statement exists for context
- resolve prior snapshot for current context
- แยก current-year generation ออกจาก prior-year resolution

#### `reportingWorkspaceService.js`

ใช้สำหรับ:

- create/list/get workspace
- bootstrap workspace จาก legacy excel
- register/reclassify source documents
- attach sources
- auto attach prior source
- import prior source folder

#### `sourceNormalizationService.js`

ใช้สำหรับ:

- normalize legacy excel/TB/FS/PDF/docx
- build canonical TB snapshot
- build statement snapshot
- create/update review tasks

#### `statementGenerationService.js`

ใช้สำหรับ:

- aggregate canonical TB lines
- build summary/buckets
- create statement snapshot lines

#### `fsPipelineService.js`

ใช้สำหรับ:

- register source file/template
- create and process import jobs
- create legacy snapshots
- parser review queue
- snapshot approval/rebuild

#### `notesDraftService.js`

ใช้สำหรับ:

- generate workspace notes draft
- save notes draft
- compose notes sections จาก statement snapshot และ canonical TB

#### `sourceDocumentClassifier.js`

ใช้สำหรับ:

- detect source kind
- infer workbook/pdf/docx role
- classify source as current TB, prior TB, prior FS, templates, etc.

## 11. Frontend Documentation

### 11.1 Primary File

- `Frontend/src/Ai/AiAnalyzeExcel.js`

บทบาท:

- เป็น top-level workflow UI ของระบบงบทั้งชุด
- มี axios client ในตัว
- รวบรวม page components หลายตัวไว้ในไฟล์เดียว

### 11.2 Active Pages

#### `WorkflowIntakePage`

หน้าที่:

- รวม `ข้อมูลกิจการ` และ `อัปโหลดข้อมูล`
- เป็น step 1 ของ workflow

#### `QueuePage`

หน้าที่:

- step 2 และ step 3
- trigger AI analysis
- review/approve/edit rows

#### `FinancialPage`

หน้าที่:

- step 4 financial statements
- show summary and detail modal

#### `NotesExplorerPage`

หน้าที่:

- notes context
- compare/current files
- note detail summaries

#### `PipelinePage`

หน้าที่:

- prior-year source import
- worker trigger
- parser health/review

#### `SettingsPage`

หน้าที่:

- ค่า default ของงานเอกสารและข้อมูลที่เกี่ยวข้องกับการออกงบ

### 11.3 Frontend Technical Debt

- component monolith สูงมาก
- hooks และ state จำนวนมากในไฟล์เดียว
- UI legacy กับ UI ใหม่ยังปนกัน
- warnings จำนวนมากใน build output

คำแนะนำ:

- แยกไฟล์ต่อไปเป็น
  - `WorkflowIntakePage.jsx`
  - `QueuePage.jsx`
  - `FinancialPage.jsx`
  - `NotesExplorerPage.jsx`
  - `PipelinePage.jsx`
  - `SettingsPage.jsx`
  - `shared/ui.js`

## 12. Database Documentation

### 12.1 Legacy Tables That Still Matter

จาก `officedatabase.sql`

- `customers`
  - ลูกค้า/บริษัทแบบ legacy
- `sme_company`
  - company master ฝั่ง canonical ใหม่
- `excel_files`
  - ไฟล์ Excel ที่อัปโหลดเข้า legacy flow
- `excel_sheets`
  - ชีทของไฟล์
- `excel_rows`
  - แถวข้อมูลของชีท
- `lead_group_review_queue`
  - review queue ของ AI grouping
- `document_cover`
  - ข้อมูลหน้าปก/บริษัท/ผู้สอบบัญชี

หมายเหตุ:

- ใน dump ที่ค้นได้ชัดเจนมี `customers`, `excel_files`, `excel_rows`, `excel_sheets`, `lead_group_review_queue`, `sme_company`
- ตาราง legacy บางตัวเช่น `fs_source_files`, `tb_snapshots`, `fs_snapshots`, `financial_statement_snapshots` ถูกใช้งานจริงจากโค้ด แม้จะไม่ได้ค้นชื่อ create table จากคำสั่งสรุปเดียวกันรอบนี้

### 12.2 Workspace Schema New Tables

จาก migration `20260327_reporting_workspace_phase1.sql`

- `reporting_workspaces`
- `source_documents`
- `canonical_tb_snapshots`
- `canonical_tb_lines`
- `statement_snapshots`
- `statement_snapshot_lines`
- `review_tasks_v2`

### 12.3 Canonical Relationships

- 1 workspace = 1 company + 1 financial year
- workspace ผูกกับ current/prior source ผ่าน `source_documents`
- source ที่ normalize แล้วสร้าง `canonical_tb_snapshots`
- statement outputs อยู่ใน `statement_snapshots`
- lines ของ statement อยู่ใน `statement_snapshot_lines`

## 13. N8N Documentation

อ้างอิงจาก `docs/n8n-workflow-map.md`

### 13.1 Recommended Ownership

ใช้ n8n สำหรับ:

- grouping suggestion
- notes drafting
- anomaly explanation แบบ optional

ไม่ควรใช้ n8n สำหรับ:

- source classification
- company/year ownership
- deterministic import/normalization
- final statement snapshot ownership

### 13.2 Operational Note

ตอนนี้มี proxy `n8n-backend-local-proxy` ใน compose เพื่อให้ node ใน n8n ที่ยิง `localhost:3000` วิ่งเข้า backend บน host ได้

## 14. Environment Configuration

### 14.1 Backend

ไฟล์สำคัญ:

- `financial-api/.env`
- `financial-api/.env.example`

ค่าที่ต้องมีอย่างน้อย:

- `DB_HOST`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `PORT`
- `JWT_SECRET`
- `CLIENT_URL`
- `OPENAI_API_KEY` หรือ `GEMINI_API_KEY` ถ้าจะใช้ LLM

### 14.2 Frontend

ไฟล์สำคัญ:

- `Frontend/.env`

ค่าหลัก:

- `REACT_APP_API_URL`

### 14.3 Compose Runtime

ไฟล์หลัก:

- `docker-compose.yml`

port สำคัญ:

- backend `3000`
- frontend `3001`
- customer `3002`
- ttl `3003`
- phpMyAdmin `8080`
- n8n `5678`

## 15. Runbook

### 15.1 Start Backend Local

1. เข้า `financial-api`
2. ติดตั้ง package ถ้ายังไม่ครบ
3. รัน `npm run dev`

### 15.2 Start Frontend Local

1. เข้า `Frontend`
2. รัน `npm start`

### 15.3 Start Compose Stack

1. เตรียม `.env` ให้ครบ
2. รัน `docker compose up -d`

### 15.4 Reporting Smoke Test Checklist

1. เปิดหน้า step 1 และบันทึกข้อมูลกิจการ
2. อัปโหลด current TB
3. กดวิเคราะห์บัญชีใหม่
4. ตรวจว่ามี review queue
5. approve/edit รายการ
6. เปิดหน้า financial summary
7. save snapshot
8. ตรวจหน้า notes
9. ทดสอบ prior-year pipeline import ถ้าจำเป็น

## 16. Troubleshooting

### 16.1 Frontend เห็นข้อมูลคนละชุด

สาเหตุที่เคยเจอจริง:

- มี backend มากกว่า 1 ตัวรันพร้อมกันบน `3000`

วิธีตรวจ:

- เช็ก process ที่จับ port 3000
- เช็กว่า frontend ชี้ backend ตัวไหน

### 16.2 N8N ส่งผลกลับ backend ไม่ได้

สาเหตุที่เคยเจอจริง:

- `POST Sheet` ใน n8n ยิง `localhost:3000` ผิด target

วิธีแก้ที่ใช้อยู่:

- ใช้ `n8n-backend-local-proxy`

### 16.3 LLM Assist 401

สาเหตุ:

- `OPENAI_API_KEY` ไม่ถูกต้อง

สถานะโค้ดปัจจุบัน:

- ถ้า LLM ใช้ไม่ได้ ระบบจะ fallback เป็น heuristic จากงบปีก่อนในบาง flow

### 16.4 UI ไม่เปลี่ยนหลังแก้โค้ด

สาเหตุ:

- browser cache หรือ dev server ถือ bundle เก่า

วิธีแก้:

- restart frontend dev server
- กด `Ctrl+F5`

## 17. Current State Of This Branch

สิ่งที่ branch `yam_TestAiagent` เน้นเป็นพิเศษ:

- ปรับ phase 1 ของ reporting architecture ให้ใช้ resolver/context กลางมากขึ้น
- เชื่อม workspace/source/snapshot flow ให้ชัดขึ้น
- ปรับ prior-year handling และ pipeline import
- ปรับหน้า workflow UI ของระบบงบให้ใกล้ mockup ใหม่
- เริ่มเปลี่ยนหน้า review จากคำเดิมแนว `AI grouping` ไปสู่ flow `ตรวจสอบบัญชี`

จุดที่ยังเป็นงานต่อ:

- แยก `AiAnalyzeExcel.js`
- เก็บ legacy UI code ที่ไม่ใช้แล้ว
- ลด frontend warnings
- ทำ notes/detail route ให้ใช้ resolver กลางเต็มขึ้น
- เพิ่มเอกสารเชิง API แบบละเอียดกว่านี้ถ้าจะเปิดให้ทีมภายนอกใช้

## 18. Handoff Checklist For Next Developer

### 18.1 Read First

- `docs/handoff/IT_SYSTEM_HANDOFF_2026-03-31.md`
- `docs/reporting-refactor-cutover.md`
- `docs/parser-registry-and-workflow-map.md`
- `docs/n8n-workflow-map.md`
- `financial-api/index.js`
- `Frontend/src/Ai/AiAnalyzeExcel.js`

### 18.2 Backend Files To Read First

- `financial-api/routes/reporting/reportingWorkspaces.js`
- `financial-api/routes/reporting/generateFinancialStatement.js`
- `financial-api/routes/reporting/document-cover.js`
- `financial-api/routes/reporting/fsPipeline.js`
- `financial-api/routes/reporting/excelNote.js`
- `financial-api/routes/reporting/leadGroupReviewQueue.js`
- `financial-api/services/reporting/currentContextResolver.js`
- `financial-api/services/reporting/snapshotResolver.js`
- `financial-api/services/reporting/reportingWorkspaceService.js`
- `financial-api/services/reporting/sourceNormalizationService.js`
- `financial-api/services/reporting/statementGenerationService.js`

### 18.3 Frontend Files To Read First

- `Frontend/src/Ai/AiAnalyzeExcel.js`
- `Frontend/src/Ai/FinancialStatementPreview.js`
- `Frontend/src/Ai/AIAgent.js`

### 18.4 Database Files To Read First

- `officedatabase.sql`
- `mysql/migrations/20260327_reporting_workspace_phase1.sql`

### 18.5 Safe Next Tasks

- แยก frontend pages จาก monolith
- ทำ API documentation แบบละเอียดต่อ route
- ทำ data dictionary ของ table reporting ทั้ง legacy/new
- เพิ่ม automated smoke test ของ financial flow
- ทำ deployment note แยก production/staging/local ให้ชัดกว่า README เดิม

## 19. Suggested Delivery Package To Team

ไฟล์ที่ควรส่งให้เพื่อนในทีม:

- เอกสารนี้
- ไฟล์ Word ที่ generate จากเอกสารนี้
- branch name: `yam_TestAiagent`
- commit hash ล่าสุดของ branch ตอนจะส่งจริง
- screenshot หรือ screen recording ของ 4-step flow
- รายชื่อ env vars ที่ทีมต้องมีเพื่อรันระบบ

## 20. Appendix: Useful Commands

### 20.1 Backend

```bash
cd financial-api
npm run dev
npm run worker:fs-pipeline:once
npm run backfill:reporting-workspaces
npm run backfill:source-classification
npm run backfill:source-normalization
```

### 20.2 Frontend

```bash
cd Frontend
npm start
npm run build
```

### 20.3 Docker

```bash
docker compose up -d
docker compose ps
docker compose logs -f backend
docker compose logs -f n8n
```

### 20.4 Useful URLs

- Admin frontend: `http://localhost:3001`
- Backend API: `http://localhost:3000`
- phpMyAdmin: `http://localhost:8080`
- n8n: `http://localhost:5678`

## 21. Final Note

ถ้าทีมจะรับช่วงต่อ ให้ยึดหลักนี้ก่อน:

- workspace เป็น context root
- source documents/canonical snapshots/statement snapshots เป็น source of truth ใหม่
- legacy tables ยังไม่ควรถูกลบทันที
- frontend ควร refactor แยกไฟล์ก่อนเพิ่ม feature ใหญ่รอบต่อไป

เอกสารนี้เป็นเอกสารอ้างอิงหลักสำหรับ handoff ณ วันที่ `2026-03-31`
