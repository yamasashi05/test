# 🧩 User Stories for Financial Automation Platform

This document outlines the main user stories developed during the internship project.  
Each story includes **Business Value** and **Acceptance Criteria** in Agile format.

---

## 🧾 Module 1: Invoice Automation

### 🧠 User Story 1.1 – Auto Invoice Generation
**As an** accounting officer  
**I want** the system to automatically generate monthly invoices from service contracts  
**So that** I can reduce manual workload and avoid numbering errors.  

**Business Value:**  
- Reduces repetitive data entry by automating invoice creation.  
- Ensures consistency and accuracy in monthly billing cycles.  
- Improves operational efficiency for accounting teams.  

**Acceptance Criteria:**  
- [ ] System automatically generates invoices at the start of each billing cycle.  
- [ ] Each invoice includes accurate company, customer, and service details.  
- [ ] Invoice numbers follow `IVYYMM###` format from sequence table.  
- [ ] Generated invoices are saved to the database and appear in dashboard.  

---

### 💰 User Story 1.2 – PromptPay QR Code Integration
**As a** customer  
**I want** invoices to include PromptPay QR codes  
**So that** I can pay conveniently using mobile banking without typing account details.  

**Business Value:**  
- Enhances customer payment experience.  
- Reduces payment delays and errors.  

**Acceptance Criteria:**  
- [ ] Each invoice PDF includes a scannable PromptPay QR code.  
- [ ] The QR correctly encodes amount and company PromptPay ID.  
- [ ] Payments made through QR reflect accurately in reconciliation logs.  

---

### 💬 User Story 1.3 – LINE Invoice Notification
**As an** accounting manager  
**I want** invoices to be sent automatically to customers via LINE OA  
**So that** clients receive timely and traceable notifications.  

**Business Value:**  
- Improves communication efficiency.  
- Reduces missed payments through automated reminders.  

**Acceptance Criteria:**  
- [ ] LINE message includes invoice PDF link and amount.  
- [ ] System logs delivery status (success/failure) per recipient.  
- [ ] Notifications follow LINE OA rate limits and message formats.  

---

## 📅 Module 2: Registration Checklist & Compliance Tracking

### 📊 User Story 2.1 – Task Monitoring
**As an** accounting supervisor  
**I want** to see the monthly progress of DBD, RD, SSO, Visa-Work, and Permit tasks  
**So that** I can monitor team performance and client compliance.  

**Business Value:**  
- Centralizes task management across multiple companies.  
- Improves accountability and deadline tracking.  

**Acceptance Criteria:**  
- [ ] Dashboard shows all tasks grouped by company and item type.  
- [ ] Task completion status is updated in real time.  
- [ ] Filter options by month, team, and item type are available.  

---

### ⏱️ User Story 2.2 – Time Tracking
**As an** accountant  
**I want** to start and stop a timer for each task  
**So that** my working time is automatically recorded for evaluation.  

**Business Value:**  
- Enables fair workload measurement and time analysis.  
- Improves transparency and accountability in operations.  

**Acceptance Criteria:**  
- [ ] “Start” and “Finish” buttons trigger database time updates.  
- [ ] Duration (time_gap) is calculated automatically.  
- [ ] Each record shows who prepared and reviewed the task.  

---

## 🤖 Module 3: AI Assistant & Automation

### 💬 User Story 3.1 – AI Query Support
**As a** user  
**I want** to ask natural-language questions to the AI Assistant  
**So that** I can quickly retrieve information without navigating menus.  

**Business Value:**  
- Reduces time spent searching manually.  
- Makes the platform more interactive and intelligent.  

**Acceptance Criteria:**  
- [ ] AI Assistant responds in both Thai and English.  
- [ ] Can handle questions about invoices, OCR data, and compliance.  
- [ ] Chat history is stored for session continuity.  

---

### ✍️ User Story 3.2 – Smart Message Drafting
**As a** finance staff  
**I want** Gemini AI to draft bilingual (Thai-English) email or LINE messages  
**So that** I can communicate with clients professionally and efficiently.  

**Business Value:**  
- Saves time on message preparation.  
- Ensures tone consistency and correctness in communication.  

**Acceptance Criteria:**  
- [ ] Messages include invoice details, due dates, and polite closing.  
- [ ] Generated content can be reviewed and edited before sending.  
- [ ] Output aligns with business tone and language standards.  

---

## 🧠 Module 4: OCR & Bank Statement Processing

### 📄 User Story 4.1 – OCR Upload
**As a** data entry operator  
**I want** to upload bank statement PDFs or images  
**So that** the system can automatically extract transaction data.  

**Business Value:**  
- Eliminates manual data entry for bank reconciliation.  
- Improves accuracy and speed in monthly financial reports.  

**Acceptance Criteria:**  
- [ ] System accepts multiple bank formats (BBL, KBank, Krungsri, UOB).  
- [ ] OCR result is structured as JSON and stored in MySQL.  
- [ ] Errors are logged and displayed for failed OCR attempts.  

---

### 📈 User Story 4.2 – JSON & Excel Output
**As an** accountant  
**I want** to export OCR results in both JSON and Excel formats  
**So that** I can easily verify transactions and reconcile balances.  

**Business Value:**  
- Provides flexibility for audit and reporting.  
- Ensures compatibility with accounting software.  

**Acceptance Criteria:**  
- [ ] Excel includes columns for date, particulars, deposit, withdrawal, balance.  
- [ ] JSON follows consistent schema for all bank types.  
- [ ] File is downloadable through frontend interface.  

---

## 🗄️ Module 5: Backend & Database Management

### 🔐 User Story 5.1 – Secure Authentication
**As a** user  
**I want** JWT-based authentication  
**So that** only authorized personnel can access the system.  

**Business Value:**  
- Protects sensitive financial data.  
- Supports role-based access (admin, accountant, viewer).  

**Acceptance Criteria:**  
- [ ] Login tokens expire after defined duration.  
- [ ] Unauthorized access returns HTTP 401.  
- [ ] Role permissions are validated on each route.  

---

### 🔢 User Story 5.2 – Sequential Document Numbering
**As a** developer  
**I want** an automated sequence generator for invoice and receipt numbers  
**So that** document references remain unique and traceable.  

**Business Value:**  
- Prevents duplication and manual numbering errors.  
- Ensures auditability of documents.  

**Acceptance Criteria:**  
- [ ] New records follow pattern `IVYYMM###`.  
- [ ] Each company/team has separate sequence tracking.  
- [ ] Reset logic applies monthly.  

---

### 📋 User Story 5.3 – API Logs & Monitoring
**As a** system administrator  
**I want** detailed API logs  
**So that** I can monitor system behavior and troubleshoot errors efficiently.  

**Business Value:**  
- Improves debugging and accountability.  
- Helps maintain platform stability.  

**Acceptance Criteria:**  
- [ ] Each API call logs method, user, and response time.  
- [ ] Admins can view and filter logs by date range.  
- [ ] Errors trigger alerts for developer review.  

---
