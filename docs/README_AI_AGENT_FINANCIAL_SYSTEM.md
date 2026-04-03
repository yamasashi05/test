# ระบบอัตโนมัติสำหรับจัดทำงบการเงินและหมายเหตุประกอบงบด้วยปัญญาประดิษฐ์ (AI Agent)
## Development of Automated Financial Statement and Notes Generation System using Artificial Intelligence (AI Agent)

ระบบนี้เป็น Web Application สำหรับช่วยนักบัญชีจัดทำงบการเงินและหมายเหตุประกอบงบจากข้อมูลงบทดลอง โดยใช้ AI ช่วยวิเคราะห์และจัดกลุ่มบัญชีเบื้องต้น ก่อนให้ผู้ใช้งานตรวจสอบ อนุมัติ และนำผลไปสร้างงบการเงินภายใน workflow เดียว

---

## ภาพรวมระบบ

ระบบรองรับการทำงานหลักดังนี้

- กรอกข้อมูลกิจการ
- อัปโหลดงบทดลองปีปัจจุบันและปีเปรียบเทียบ
- วิเคราะห์และจัดกลุ่มบัญชีด้วย AI
- ตรวจสอบและอนุมัติผลการจำแนกบัญชี
- สร้างงบการเงิน
- จัดทำหมายเหตุประกอบงบ
- รองรับข้อมูลปีก่อนสำหรับการเปรียบเทียบ
- มี OA Assistant สำหรับช่วยตอบคำถามเบื้องต้นในระบบ

---

## โครงสร้างโปรเจกต์

```text
WebsiteCompany/
├── Frontend/                        # React frontend
│   └── src/
│       ├── Ai/
│       │   ├── AiAnalyzeExcel.js
│       │   ├── FinancialStatementPreview.js
│       │   ├── AIAssistantChat.js
│       │   └── AIAgent.js
│       ├── App.js
│       └── api.js
├── financial-api/                   # Node.js / Express backend
│   ├── index.js
│   ├── db.js
│   ├── verifyToken.js
│   ├── routes/
│   │   └── reporting/
│   │       ├── filesExcel.js
│   │       ├── sheetsExcel.js
│   │       ├── document-cover.js
│   │       ├── leadGroupReviewQueue.js
│   │       ├── generateFinancialStatement.js
│   │       ├── fsPipeline.js
│   │       ├── reportingWorkspaces.js
│   │       ├── excelNote.js
│   │       └── n8nProxy.js
│   └── services/
│       └── reporting/
│           ├── parseExcel.js
│           ├── fsPipelineService.js
│           ├── reportingWorkspaceService.js
│           ├── sourceNormalizationService.js
│           ├── statementGenerationService.js
│           ├── currentContextResolver.js
│           └── snapshotResolver.js
├── mysql/
│   └── migrations/
├── docker-compose.yml
└── officedatabase.sql
```

---

## เทคโนโลยีที่ใช้

### Frontend
- React
- Axios
- SweetAlert2
- Bootstrap / UI libraries

### Backend
- Node.js
- Express
- JWT
- MySQL2

### Database / Tools
- MySQL
- phpMyAdmin
- Docker
- Docker Compose

### AI / Workflow
- n8n
- OpenAI / Gemini
- OCR / Document Parsing

---

## Workflow หลักของระบบ

```text
กรอกข้อมูลกิจการ
-> อัปโหลดงบทดลอง
-> ระบบอ่านและเตรียมข้อมูล
-> AI วิเคราะห์และจัดกลุ่มบัญชี
-> สร้าง Review Queue
-> ผู้ใช้งานตรวจสอบและอนุมัติ
-> สร้างงบการเงิน
-> จัดทำหมายเหตุประกอบงบ
```

---

## หน้าจอหลักของระบบ

1. ข้อมูลกิจการ
2. อัปโหลดข้อมูลงบทดลอง
3. AI วิเคราะห์บัญชี
4. ตรวจสอบบัญชี
5. งบการเงิน
6. หมายเหตุประกอบงบ
7. Pipeline Import
8. OA Assistant

---

## โครงสร้างฐานข้อมูลหลัก

### กลุ่มนำเข้าไฟล์ Excel
- `excel_files`
- `excel_sheets`
- `excel_rows`
- `excel_columns`

### กลุ่ม AI จัดกลุ่มบัญชี
- `account_groups`
- `lead_group_batch`
- `lead_group_review_queue`

### กลุ่มข้อมูลกิจการ
- `customers`
- `sme_company`
- `document_cover`

### กลุ่ม pipeline / snapshot แบบเดิม
- `fs_source_files`
- `fs_snapshots`
- `fs_snapshot_lines`
- `tb_snapshots`
- `tb_snapshot_lines`
- `snapshot_review_queue`
- `financial_statement_snapshots`

### กลุ่ม workspace schema ใหม่
- `reporting_workspaces`
- `source_documents`
- `canonical_tb_snapshots`
- `canonical_tb_lines`
- `statement_snapshots`
- `statement_snapshot_lines`
- `review_tasks_v2`

### ความสัมพันธ์สำคัญ

```text
excel_files -> excel_sheets -> excel_rows
excel_rows -> lead_group_review_queue
reporting_workspaces -> source_documents
source_documents -> canonical_tb_snapshots -> canonical_tb_lines
canonical_tb_snapshots -> statement_snapshots -> statement_snapshot_lines
```

---

## การติดตั้งระบบ

### 1) ตั้งค่า environment

สร้างไฟล์ `.env` ให้กับ service ที่เกี่ยวข้อง เช่น

- `financial-api/.env`
- `Frontend/.env`

ค่าหลักที่ควรมี เช่น

```env
DB_HOST=localhost
DB_USER=admin
DB_PASSWORD=2314
DB_NAME=officedatabase
PORT=3000
JWT_SECRET=your_jwt_secret
CLIENT_URL=http://localhost:3001
OPENAI_API_KEY=
GEMINI_API_KEY=
TZ=Asia/Bangkok
```

Frontend:

```env
REACT_APP_API_URL=http://localhost:3000
PORT=3001
```

---

### 2) รันด้วย Docker Compose

```bash
docker compose build
docker compose up -d
```

Service หลักที่ใช้งาน:

- Backend API: `http://localhost:3000`
- Frontend: `http://localhost:3001`
- phpMyAdmin: `http://localhost:8080`
- n8n: `http://localhost:5678`

---

### 3) รันแบบ Local

#### Backend

```bash
cd financial-api
npm install
npm run dev
```

#### Frontend

```bash
cd Frontend
npm install
npm start
```

---

## Route สำคัญของระบบ

### Excel / Input
- `filesExcel.js`
- `sheetsExcel.js`

### Company / Metadata
- `document-cover.js`

### AI Review
- `leadGroupReviewQueue.js`

### Financial Statement
- `generateFinancialStatement.js`

### Pipeline / Prior-year
- `fsPipeline.js`
- `reportingWorkspaces.js`

### Notes
- `excelNote.js`

### n8n Integration
- `n8nProxy.js`

---

## Service สำคัญของระบบ

- `parseExcel.js` สำหรับอ่านไฟล์ Excel และแปลงข้อมูลเข้า database
- `fsPipelineService.js` สำหรับจัดการ import pipeline, snapshot และ review
- `reportingWorkspaceService.js` สำหรับจัดการ workspace ของแต่ละบริษัท/ปีบัญชี
- `sourceNormalizationService.js` สำหรับ normalize ข้อมูลต้นทาง
- `statementGenerationService.js` สำหรับสร้างข้อมูลงบการเงิน
- `currentContextResolver.js` สำหรับ resolve context งานปัจจุบัน
- `snapshotResolver.js` สำหรับเลือก snapshot ที่เหมาะสมมาใช้งาน

---

## การใช้งานระบบโดยสรุป

1. เปิดหน้า `ข้อมูลกิจการ` แล้วกรอกข้อมูลบริษัท
2. อัปโหลดงบทดลองปีปัจจุบัน และถ้ามีให้เพิ่มปีเปรียบเทียบ
3. กดให้ระบบวิเคราะห์บัญชีด้วย AI
4. ตรวจสอบผลการจัดกลุ่มบัญชีในหน้า Review Queue
5. อนุมัติผลลัพธ์ก่อนเข้าสู่ขั้นตอนจัดทำงบ
6. เปิดหน้า `งบการเงิน` เพื่อตรวจสอบงบฐานะการเงิน งบกำไรขาดทุน และงบแสดงการเปลี่ยนแปลงส่วนของผู้ถือหุ้น
7. เปิดหน้า `หมายเหตุประกอบงบ` เพื่อจัดการ notes และข้อมูลเปรียบเทียบ
8. ใช้ `Pipeline Import` เมื่อต้องการนำเข้าข้อมูลปีก่อนหรือเอกสารอ้างอิงเพิ่มเติม

---

## จุดเด่นของระบบ

- ลดงานซ้ำซ้อนในการจัดกลุ่มบัญชี
- เชื่อม workflow จากงบทดลองไปจนถึงงบการเงิน
- รองรับการตรวจสอบโดยผู้ใช้งานก่อนใช้งานจริง
- รองรับข้อมูลปีก่อนเพื่อเปรียบเทียบ
- แยกโครงสร้างข้อมูลระหว่าง legacy flow และ workspace schema ใหม่
- มี OA Assistant สำหรับช่วยตอบคำถามเบื้องต้น

---

## หมายเหตุ

- ผลการวิเคราะห์จาก AI เป็นเพียงข้อเสนอแนะเบื้องต้น
- ผู้ใช้งานยังต้องตรวจสอบและอนุมัติผลก่อนนำไปสร้างงบการเงินจริง
- ระบบรองรับการขยายผลไปสู่การสร้างเอกสารส่งออกอัตโนมัติในอนาคต

---

## ผู้พัฒนา

โครงงานนี้พัฒนาขึ้นในหัวข้อ

**การพัฒนาระบบอัตโนมัติสำหรับจัดทำงบการเงินและหมายเหตุประกอบงบด้วยปัญญาประดิษฐ์ (AI Agent)**  
**Development of Automated Financial Statement and Notes Generation System using Artificial Intelligence (AI Agent)**
