import React, { useEffect, useMemo, useState, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "./AiAnalyzyeExcel.css";
import FinancialStatementPreview, { generateBalanceSheetPDF } from './FinancialStatementPreview';

// ===== CONFIG =====
const API_BASE_URL = "http://localhost:3000/api";

// const SHEET_KIND = {
//   INPUT: "Input",
//   LEAD: "Lead",
//   OTHER: "Other",
// };

// // ===== N8N WEBHOOKS =====
// const N8N_WEBHOOK_INPUT =
//   "http://localhost:5678/webhook/7c1777aa-7b05-4ad7-90f2-12fe0f765e1";

// const N8N_WEBHOOK_LEAD =
//   "http://localhost:5678/webhook/c6d10f99-23df-4878-8404-b5035268a411";

// // เลือก webhook ตามชนิดชีท
// const pickN8nUrlByKind = (kind) => {
//   if (kind === SHEET_KIND.INPUT) return N8N_WEBHOOK_INPUT;
//   if (kind === SHEET_KIND.LEAD) return N8N_WEBHOOK_LEAD;
//   return N8N_WEBHOOK_INPUT; // default เผื่อ OTHER
// };

// สร้าง axios instance แยก (ไม่แก้ defaults global)
const api = axios.create({
  baseURL: API_BASE_URL,
});

const STATUS_ORDER = ["pending", "edited", "rejected", "approved"];

// ✅ ปรับ regex ตามชื่อชีทจริงของคุณได้
// เช่น "Input", "INPUT_DATA", "sheet-input" -> INPUT
//     "Lead", "LEADS", "lead_data" -> LEAD

// const detectSheetKind = (sheetName = "") => {
//   const name = String(sheetName || "")
//     .trim()
//     .toLowerCase();
//   if (!name) return SHEET_KIND.OTHER;

//   if (/(^|[\s_-])(input|inputs)([\s_-]|$)/i.test(name)) return SHEET_KIND.INPUT;
//   if (/(^|[\s_-])(lead|leads)([\s_-]|$)/i.test(name)) return SHEET_KIND.LEAD;

//   return SHEET_KIND.OTHER;
// };

// const detectSheetKind = (sheetName = "") => {
//   const name = String(sheetName || "")
//     .trim()
//     .toLowerCase();
//   if (!name) return SHEET_KIND.OTHER;

//   // ให้ "input" มาก่อน กันชื่อที่มีทั้ง input+lead ปนกัน
//   if (name.includes("input")) return SHEET_KIND.INPUT;

//   // ครอบคลุม Lead, Sum Lead, TempSumLead, TempLead, Lead1 ฯลฯ
//   if (name.includes("lead")) return SHEET_KIND.LEAD;

//   return SHEET_KIND.OTHER;
// };

const sheetSummaryText = (sheet) => {
  if (!sheet) return "ไม่พบชีท";
  const name = sheet.sheet_name || "";
  return `"${name}" (sheetId: ${sheet.id}, index: ${sheet.sheet_index ?? "-"})`;
};

// ===== LAST SENT STORAGE (per excel file) =====
const getLastSentKey = (excelFileId) => `last_sent_sheet::file_${excelFileId}`;

const getLastSent = (excelFileId) => {
  try {
    return JSON.parse(
      localStorage.getItem(getLastSentKey(excelFileId)) || "null"
    );
  } catch {
    return null;
  }
};

const setLastSent = (excelFileId, payload) => {
  localStorage.setItem(getLastSentKey(excelFileId), JSON.stringify(payload));
};

// ===== PDF CONFIG & UTILS =====

// ⚠️ สำคัญ: ต้องใส่ Base64 ของ Font ภาษาไทยตรงนี้ (เช่น THSarabunNew) ไม่งั้นภาษาไทยจะเป็นตัวสี่เหลี่ยม
// คุณสามารถหาได้จากเว็บแปลงไฟล์ .ttf เป็น base64 หรือหาจาก Google "THSarabunNew base64 javascript"
const TH_FONT_BASE64 = ""; // <-- วาง String ยาวๆ ตรงนี้

// const getFontBase64 = async (url) => {
//   try {
//     const response = await fetch(url);

//     // เช็คว่าหาไฟล์เจอไหม
//     if (!response.ok) {
//       console.warn(`❌ หาไฟล์ฟอนต์ไม่เจอ (Status: ${response.status})`);
//       return null;
//     }

//     // 🔥 จุดสำคัญ: เช็คว่าเป็น HTML หรือไม่ (ถ้าใช่ แปลว่าวางไฟล์ผิดที่)
//     const contentType = response.headers.get("content-type");
//     if (contentType && contentType.includes("text/html")) {
//       console.error("❌ Error: ระบบโหลดได้ไฟล์ HTML แทนที่จะเป็น Font (โปรดเช็คว่าไฟล์ THSarabunNew.ttf อยู่ในโฟลเดอร์ public หรือไม่)");
//       return null;
//     }

//     const blob = await response.blob();
//     return new Promise((resolve) => {
//       const reader = new FileReader();
//       reader.onload = () => resolve(reader.result.split(',')[1]);
//       reader.readAsDataURL(blob);
//     });
//   } catch (e) {
//     console.error("Load font error:", e);
//     return null;
//   }
// };

// ✅ 2. ฟังก์ชันสร้าง PDF
// ✅ ฟังก์ชันช่วยโหลดไฟล์เป็น Base64
// const getFontBase64 = async (url) => {
//   try {
//     const response = await fetch(url);
//     if (!response.ok) throw new Error("HTTP error " + response.status);

//     // เช็คว่าเป็นไฟล์ฟอนต์จริงไหม (กันได้ไฟล์ HTML กลับมา)
//     const contentType = response.headers.get("content-type");
//     if (contentType && contentType.includes("text/html")) {
//       throw new Error("File is HTML, not Font");
//     }

//     const blob = await response.blob();
//     return new Promise((resolve) => {
//       const reader = new FileReader();
//       reader.onload = () => resolve(reader.result.split(',')[1]);
//       reader.readAsDataURL(blob);
//     });
//   } catch (error) {
//     console.warn("⚠️ Font Load Failed:", error.message);
//     return null;
//   }
// };

// const loadFont = async (path) => {
//   try {
//     const response = await fetch(path);
//     if (!response.ok) throw new Error(`หาไฟล์ไม่เจอ: ${path}`);
//     const blob = await response.blob();
//     return new Promise((resolve) => {
//       const reader = new FileReader();
//       reader.onloadend = () => resolve(reader.result.split(',')[1]); // ตัดหัว data:image/.. ออก เอาแต่เนื้อ
//       reader.readAsDataURL(blob);
//     });
//   } catch (e) {
//     console.error(e);
//     return null;
//   }
// };

// ✅ ฟังก์ชันสร้าง PDF ฉบับสมบูรณ์ (หน้าปก + รายงานผู้สอบ + งบดุลครบถ้วน)
// const generateBalanceSheetPDF = async (data, companyName = "บริษัท ตัวอย่าง จำกัด") => {
//   const doc = new jsPDF();
//   let activeFont = "helvetica";

//   // --- 1. โหลดฟอนต์ ---
//   try {
//     console.log("⏳ กำลังโหลดไฟล์ฟอนต์ .ttf ...");
//     const [fontNormal, fontBold] = await Promise.all([
//       loadFont('/fonts/THSarabun/THSarabunNew.ttf'),
//       loadFont('/fonts/THSarabun/THSarabunNew Bold.ttf')
//     ]);

//     if (fontNormal) {
//       doc.addFileToVFS("THSarabun.ttf", fontNormal);
//       doc.addFont("THSarabun.ttf", "THSarabun", "normal");
//       activeFont = "THSarabun";
//     }
//     if (fontBold) {
//       doc.addFileToVFS("THSarabun-Bold.ttf", fontBold);
//       doc.addFont("THSarabun-Bold.ttf", "THSarabun", "bold");
//     }
//     doc.setFont("THSarabun", "normal");
//     console.log("✅ ตั้งค่าฟอนต์ไทยเรียบร้อย");
//   } catch (err) {
//     console.error("Font Error:", err);
//     alert("เกิดข้อผิดพลาดในการโหลดฟอนต์");
//   }

//   // --- Helper Functions ---
//   const dateObj = new Date(data.meta?.report_date || new Date());
//   const dayNum = dateObj.getDate();
//   const monthThai = dateObj.toLocaleDateString('th-TH', { month: 'long' });
//   const yearBE = dateObj.getFullYear() + 543;
//   const yearStr = String(yearBE);
//   const reportDateText = `ณ วันที่ ${dayNum} ${monthThai} ${yearBE}`;

//   const fmt = (n) => (n === undefined || n === null) ? "" : Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2 });
//   // ฟังก์ชันป้องกัน [object Object]
//   const safeText = (val, defaultText) => (typeof val === 'string' && val.trim() !== "" ? val : defaultText);

//   // ✅ ฟังก์ชันวาดเส้นข้าง (Defined เพื่อไม่ให้ error)
//   const drawBlueLine = () => {
//     // สามารถเพิ่มเส้นขอบได้ที่นี่ถ้าต้องการ
//   };

//   // ==========================================
//   // 🟢 หน้าที่ 1: หน้าปก (Cover Page)
//   // ==========================================

//   // วาดเส้นแนวตั้ง (vertical line) - หนา 6px = ~2.1mm
//   doc.setDrawColor(0, 0, 0);
//   doc.setLineWidth(2.1);
//   doc.line(28, 15, 28, 130); // x=28mm, จาก y=15mm ถึง y=130mm (420px ≈ 115mm)

//   // วาดเส้นแนวนอน (horizontal line) - บาง 2px = ~0.7mm  
//   doc.setLineWidth(0.7);
//   doc.line(28, 15, 180, 15); // จาก x=28mm ถึง x=180mm, y=15mm (575px ≈ 152mm)

//   // ข้อความหน้าปก - จัดชิดซ้าย
//   doc.setFont("THSarabun", "normal");
//   doc.setFontSize(20);
//   doc.text(companyName, 35, 50);
//   doc.text("รายงานของผู้สอบบัญชีรับอนุญาต และงบการเงิน", 35, 62);
//   doc.text(`สำหรับปีสิ้นสุดวันที่ ${dayNum} ${monthThai} ${yearBE}`, 35, 74);

//   doc.addPage(); // จบหน้าปก ขึ้นหน้าใหม่

//   // ==========================================
//   // 🟢 หน้าที่ 2: รายงานผู้สอบบัญชี (Auditor's Report)
//   // ==========================================
//   let currentY = 25;

//   doc.setFont("THSarabun", "bold");
//   doc.setFontSize(20);
//   doc.text("รายงานของผู้สอบบัญชีรับอนุญาต", 20, currentY);
//   currentY += 12;

//   doc.setFontSize(16);
//   doc.text(`เสนอ ผู้ถือหุ้นของ ${companyName}`, 20, currentY);
//   currentY += 18;

//   // ส่วนเนื้อหา (ความเห็น)
//   doc.setFont("THSarabun", "bold");
//   doc.text("ความเห็น", 20, currentY);
//   currentY += 8;
//   doc.setFont("THSarabun", "normal");

//   const textOpinion1 = `ข้าพเจ้าได้ตรวจสอบงบการเงินของ ${companyName} (บริษัท) ซึ่งประกอบด้วยงบแสดงฐานะการเงิน ${reportDateText} งบกำไรขาดทุนและงบการเปลี่ยนแปลงส่วนของผู้ถือหุ้นสำหรับปีสิ้นสุดวันเดียวกัน และหมายเหตุประกอบงบการเงิน รวมถึงสรุปนโยบายการบัญชีที่สำคัญ`;

//   const textOpinion2 = `ข้าพเจ้าเห็นว่า งบการเงินข้างต้นนี้แสดงฐานะการเงินของ ${companyName} ${reportDateText} และผลการดำเนินงานสำหรับปีสิ้นสุดวันเดียวกันโดยถูกต้องตามที่ควรในสาระสำคัญตามมาตรฐานการรายงานทางการเงินสำหรับกิจการที่ไม่มีส่วนได้เสียสาธารณะ`;

//   // คำนวณความสูงของข้อความ
//   const lineHeight = 7;
//   const maxWidth = 170;

//   const lines1 = doc.splitTextToSize(textOpinion1, maxWidth);
//   doc.text(lines1, 20, currentY);
//   currentY += lines1.length * lineHeight + 5;

//   const lines2 = doc.splitTextToSize(textOpinion2, maxWidth);
//   doc.text(lines2, 20, currentY);
//   currentY += lines2.length * lineHeight + 12;

//   // ส่วนเนื้อหา (เกณฑ์)
//   doc.setFont("THSarabun", "bold");
//   doc.text("เกณฑ์ในการแสดงความเห็น", 20, currentY);
//   currentY += 8;
//   doc.setFont("THSarabun", "normal");

//   const textBasis1 = `ข้าพเจ้าได้ปฏิบัติงานตรวจสอบตามมาตรฐานการสอบบัญชี ความรับผิดชอบของข้าพเจ้าได้กล่าวไว้ในวรรคความรับผิดชอบของผู้สอบบัญชีต่อการตรวจสอบงบการเงินในรายงานของข้าพเจ้า`;

//   const textBasis2 = `ข้าพเจ้ามีความเป็นอิสระจากบริษัทตามประมวลจรรยาบรรณของผู้ประกอบวิชาชีพบัญชี ข้าพเจ้าเชื่อว่าหลักฐานการสอบบัญชีที่ข้าพเจ้าได้รับเพียงพอและเหมาะสมเพื่อใช้เป็นเกณฑ์ในการแสดงความเห็นของข้าพเจ้า`;

//   const lines3 = doc.splitTextToSize(textBasis1, maxWidth);
//   doc.text(lines3, 20, currentY);
//   currentY += lines3.length * lineHeight + 5;

//   const lines4 = doc.splitTextToSize(textBasis2, maxWidth);
//   doc.text(lines4, 20, currentY);
//   currentY += lines4.length * lineHeight + 40;

//   // ลายเซ็นผู้สอบบัญชี
//   const signY = Math.max(currentY, 220);
//   doc.text("(นายชื่อจอง กรมสรรพากร)", 105, signY, { align: "center" });
//   doc.text("ผู้สอบบัญชีรับอนุญาต", 105, signY + 8, { align: "center" });
//   doc.text(`วันที่ ${dayNum} ${monthThai} ${yearBE}`, 105, signY + 16, { align: "center" });

//   doc.addPage(); // จบหน้ารายงาน ขึ้นหน้าใหม่

//   // ==========================================
//   // 🟢 หน้าที่ 3: งบแสดงฐานะการเงิน - สินทรัพย์ (Assets Page)
//   // ==========================================

//   // Header
//   doc.setFont("THSarabun", "bold");
//   doc.setFontSize(18);
//   doc.text(companyName, 20, 22);

//   doc.setFontSize(16);
//   doc.text("งบแสดงฐานะการเงิน", 20, 30);

//   doc.setFont("THSarabun", "normal");
//   doc.setFontSize(14);
//   doc.text(reportDateText, 20, 38);
//   doc.text("(หน่วย: บาท)", 195, 45, { align: "right" });

//   // Table Header
//   const startYTable = 55;
//   doc.setFontSize(12);
//   doc.setFont("THSarabun", "bold");
//   doc.setTextColor(0, 0, 0);
//   doc.text("หมายเหตุ", 140, startYTable, { align: "center" });
//   doc.text(yearStr, 193, startYTable, { align: "right" });

//   doc.setDrawColor(0, 0, 0);
//   doc.setLineWidth(0.5);
//   doc.line(136, startYTable + 2, 144, startYTable + 2);
//   doc.line(187, startYTable + 2, 194, startYTable + 2);

//   // Helper functions for table
//   const addSectionHeader = (arr, text) => arr.push([{ content: text, styles: { fontStyle: 'bold', fontSize: 12 } }, "", ""]);
//   const addSubSectionHeader = (arr, text) => arr.push([{ content: text, styles: { fontStyle: 'bold', fontSize: 11, cellPadding: { left: 5 } } }, "", ""]);
//   const addItem = (arr, item) => arr.push([{ content: item.name || "", styles: { cellPadding: { left: 10 } } }, "", { content: fmt(item.amount_current), styles: { halign: 'right' } }]);
//   const addTotalRow = (arr, text, value) => arr.push([{ content: text, styles: { fontStyle: 'bold', cellPadding: { left: 5 } } }, "", { content: fmt(value), styles: { halign: 'right', fontStyle: 'bold' } }]);
//   const addEmptyRow = (arr) => arr.push([{ content: "", colSpan: 3, styles: { minCellHeight: 3 } }]);

//   // ========== Page 3: Assets Table ==========
//   const assetsTableBody = [];

//   // --- 1. สินทรัพย์ ---
//   addSectionHeader(assetsTableBody, safeText(data.assets?.title, "สินทรัพย์"));

//   const currTitle = safeText(data.assets?.current?.title, "สินทรัพย์หมุนเวียน");
//   addSubSectionHeader(assetsTableBody, currTitle);
//   if (data.assets?.current?.items) data.assets.current.items.forEach(item => addItem(assetsTableBody, item));
//   addTotalRow(assetsTableBody, "รวม" + currTitle, data.assets?.current?.total_curr);

//   addEmptyRow(assetsTableBody);

//   const nonCurrTitle = safeText(data.assets?.non_current?.title, "สินทรัพย์ไม่หมุนเวียน");
//   addSubSectionHeader(assetsTableBody, nonCurrTitle);
//   if (data.assets?.non_current?.items) data.assets.non_current.items.forEach(item => addItem(assetsTableBody, item));
//   addTotalRow(assetsTableBody, "รวม" + nonCurrTitle, data.assets?.non_current?.total_curr);

//   addEmptyRow(assetsTableBody);
//   addEmptyRow(assetsTableBody);

//   // รวมสินทรัพย์ (เส้นคู่)
//   addTotalRow(assetsTableBody, safeText(data.assets?.grand_total?.title, "รวมสินทรัพย์"), data.assets?.grand_total?.curr);

//   // --- Logic ขีดเส้นใต้สำหรับ Assets ---
//   const assetsGrandTotalIndices = [];
//   const assetsTotalIndices = [];

//   assetsTableBody.forEach((row, idx) => {
//     const text = row[0].content;
//     if (typeof text === 'string') {
//       if (text === safeText(data.assets?.grand_total?.title, "รวมสินทรัพย์")) {
//         assetsGrandTotalIndices.push(idx);
//       } else if (text.startsWith("รวม")) {
//         assetsTotalIndices.push(idx);
//       }
//     }
//   });

//   // สร้างตาราง Assets
//   autoTable(doc, {
//     startY: startYTable + 6,
//     body: assetsTableBody,
//     styles: { font: activeFont, fontSize: 11, cellPadding: 1.5, textColor: [0, 0, 0], lineWidth: 0 },
//     columnStyles: { 0: { cellWidth: 95 }, 1: { cellWidth: 40, halign: 'center' }, 2: { cellWidth: 50, halign: 'right' } },
//     theme: 'plain',
//     margin: { left: 20, right: 15 },
//     didDrawPage: function (data) { drawBlueLine(); },
//     didDrawCell: function (data) {
//       if (data.column.index === 2) {
//         doc.setDrawColor(0, 0, 0);
//         doc.setLineWidth(0.5);
//         const cellBottom = data.cell.y + data.cell.height;
//         const lineEnd = data.cell.x + data.cell.width - 2;
//         const lineStart = lineEnd - 18;

//         if (assetsGrandTotalIndices.includes(data.row.index)) {
//           doc.line(lineStart, cellBottom - 0.5, lineEnd, cellBottom - 0.5);
//           doc.line(lineStart, cellBottom + 0.5, lineEnd, cellBottom + 0.5);
//         } else if (assetsTotalIndices.includes(data.row.index)) {
//           doc.line(lineStart, cellBottom, lineEnd, cellBottom);
//         }
//       }
//     }
//   });

//   // Footer for Assets page
//   let assetsFooterY = doc.lastAutoTable?.finalY + 15 || 200;

//   doc.setFont("THSarabun", "normal");
//   doc.setFontSize(11);
//   doc.text("ข้อมูลในงบการเงินนี้ได้จัดทำขึ้นอย่างถูกต้องครบถ้วนตามความเป็นจริง และตามหลักมาตรฐานการบัญชี", 20, assetsFooterY);
//   doc.text("และตามการวินิจฉัยจากที่ปรึกษาบัญชีผู้ถือหุ้นครั้งที่ ________________ เมื่อวันที่ ________________", 20, assetsFooterY + 8);

//   assetsFooterY += 30;
//   doc.text("ลงชื่อ.................................................................กรรมการ", 20, assetsFooterY);
//   doc.text("(นายชื่อจอง กรมสรรพากร)", 50, assetsFooterY + 8);
//   doc.text("หมายเหตุประกอบงบการเงินเป็นส่วนหนึ่งของงบการเงินนี้", 20, assetsFooterY + 22);

//   // ==========================================
//   // 🟢 หน้าที่ 4: งบแสดงฐานะการเงิน - หนี้สินและส่วนของผู้ถือหุ้น
//   // ==========================================
//   doc.addPage();

//   // Header for Liabilities page
//   doc.setFont("THSarabun", "bold");
//   doc.setFontSize(18);
//   doc.text(companyName, 20, 22);

//   doc.setFontSize(16);
//   doc.text("งบแสดงฐานะการเงิน (ต่อ)", 20, 30);

//   doc.setFont("THSarabun", "normal");
//   doc.setFontSize(14);
//   doc.text(reportDateText, 20, 38);
//   doc.text("(หน่วย: บาท)", 195, 45, { align: "right" });

//   // Table Header for page 4
//   const startYTable2 = 55;
//   doc.setFontSize(12);
//   doc.setFont("THSarabun", "bold");
//   doc.setTextColor(0, 0, 0);
//   doc.text("หมายเหตุ", 140, startYTable2, { align: "center" });
//   doc.text(yearStr, 193, startYTable2, { align: "right" });

//   doc.setDrawColor(0, 0, 0);
//   doc.setLineWidth(0.5);
//   doc.line(136, startYTable2 + 2, 144, startYTable2 + 2);
//   doc.line(187, startYTable2 + 2, 194, startYTable2 + 2);

//   // ========== Page 4: Liabilities & Equity Table ==========
//   const liabTableBody = [];

//   // --- 2. หนี้สินและส่วนของผู้ถือหุ้น ---
//   addSectionHeader(liabTableBody, "หนี้สินและส่วนของผู้ถือหุ้น");

//   const liabCurrTitle = safeText(data.liabilities?.current?.title, "หนี้สินหมุนเวียน");
//   addSubSectionHeader(liabTableBody, liabCurrTitle);
//   if (data.liabilities?.current?.items) data.liabilities.current.items.forEach(item => addItem(liabTableBody, item));
//   addTotalRow(liabTableBody, "รวม" + liabCurrTitle, data.liabilities?.current?.total_curr);

//   addEmptyRow(liabTableBody);

//   const liabNonCurrTitle = safeText(data.liabilities?.non_current?.title, "หนี้สินไม่หมุนเวียน");
//   addSubSectionHeader(liabTableBody, liabNonCurrTitle);
//   if (data.liabilities?.non_current?.items) data.liabilities.non_current.items.forEach(item => addItem(liabTableBody, item));
//   addTotalRow(liabTableBody, "รวม" + liabNonCurrTitle, data.liabilities?.non_current?.total_curr);

//   // รวมหนี้สิน
//   addTotalRow(liabTableBody, safeText(data.liabilities?.grand_total?.title, "รวมหนี้สิน"), data.liabilities?.grand_total?.curr);

//   addEmptyRow(liabTableBody);

//   // --- 3. ส่วนของผู้ถือหุ้น ---
//   const equityTitle = safeText(data.equity?.title, "ส่วนของผู้ถือหุ้น");
//   addSubSectionHeader(liabTableBody, equityTitle);
//   if (data.equity?.items) data.equity.items.forEach(item => addItem(liabTableBody, item));
//   addTotalRow(liabTableBody, safeText(data.equity?.total?.title, "รวมส่วนของผู้ถือหุ้น"), data.equity?.total?.curr);

//   addEmptyRow(liabTableBody);

//   // รวมหนี้สินและส่วนของผู้ถือหุ้น (เส้นคู่)
//   addTotalRow(liabTableBody, safeText(data.total_liabilities_equity?.title, "รวมหนี้สินและส่วนของผู้ถือหุ้น"), data.total_liabilities_equity?.curr);

//   // --- Logic ขีดเส้นใต้สำหรับ Liabilities ---
//   const liabGrandTotalIndices = [];
//   const liabTotalIndices = [];

//   liabTableBody.forEach((row, idx) => {
//     const text = row[0].content;
//     if (typeof text === 'string') {
//       if (text === safeText(data.total_liabilities_equity?.title, "รวมหนี้สินและส่วนของผู้ถือหุ้น")) {
//         liabGrandTotalIndices.push(idx);
//       } else if (text.startsWith("รวม")) {
//         liabTotalIndices.push(idx);
//       }
//     }
//   });

//   // สร้างตาราง Liabilities & Equity
//   autoTable(doc, {
//     startY: startYTable2 + 6,
//     body: liabTableBody,
//     styles: { font: activeFont, fontSize: 11, cellPadding: 1.5, textColor: [0, 0, 0], lineWidth: 0 },
//     columnStyles: { 0: { cellWidth: 95 }, 1: { cellWidth: 40, halign: 'center' }, 2: { cellWidth: 50, halign: 'right' } },
//     theme: 'plain',
//     margin: { left: 20, right: 15 },
//     didDrawPage: function (data) { drawBlueLine(); },
//     didDrawCell: function (data) {
//       if (data.column.index === 2) {
//         doc.setDrawColor(0, 0, 0);
//         doc.setLineWidth(0.5);
//         const cellBottom = data.cell.y + data.cell.height;
//         const lineEnd = data.cell.x + data.cell.width - 2;
//         const lineStart = lineEnd - 18;

//         if (liabGrandTotalIndices.includes(data.row.index)) {
//           doc.line(lineStart, cellBottom - 0.5, lineEnd, cellBottom - 0.5);
//           doc.line(lineStart, cellBottom + 0.5, lineEnd, cellBottom + 0.5);
//         } else if (liabTotalIndices.includes(data.row.index)) {
//           doc.line(lineStart, cellBottom, lineEnd, cellBottom);
//         }
//       }
//     }
//   });

//   // ===== Footer (ลายเซ็นท้ายงบ) =====
//   let finalYLine = doc.lastAutoTable?.finalY + 15 || 200;
//   if (finalYLine > 250) { doc.addPage(); finalYLine = 40; }

//   doc.setFont("THSarabun", "normal");
//   doc.setFontSize(11);
//   doc.text("ข้อมูลในงบการเงินนี้ได้จัดทำขึ้นอย่างถูกต้องครบถ้วนตามความเป็นจริง และตามหลักมาตรฐานการบัญชี", 20, finalYLine);

//   doc.text("ลงชื่อ.................................................................กรรมการ", 20, finalYLine + 20);
//   doc.text("(นายชื่อจอง กรมสรรพากร)", 50, finalYLine + 28);
//   doc.text("หมายเหตุประกอบงบการเงินเป็นส่วนหนึ่งของงบการเงินนี้", 20, finalYLine + 40);

//   doc.save(`Financial_Report_${data.meta?.batch_id || 'final'}.pdf`);
// };

const LeadGroupReviewPage = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [groups, setGroups] = useState([]);

  // ===== QUEUE =====
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");
  const [queuePage, setQueuePage] = useState(1);
  const [queueLimit, setQueueLimit] = useState(10);
  const [queueHasMore, setQueueHasMore] = useState(true);
  const [queueTotalPages, setQueueTotalPages] = useState(1);

  // ===== FILES (excel_files) =====
  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesDeleting, setFilesDeleting] = useState(false);
  const [filesError, setFilesError] = useState("");
  const [selectedFileId, setSelectedFileId] = useState("");

  // ===== SHEETS (tabs) =====
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetsError, setSheetsError] = useState("");
  const [sheets, setSheets] = useState([]);
  const [activeSheetId, setActiveSheetId] = useState(null);

  // ===== ACTIVE SHEET COLUMNS =====
  const [columnsLoading, setColumnsLoading] = useState(false);
  const [columnsError, setColumnsError] = useState("");
  const [columns, setColumns] = useState([]);

  // ===== ACTIVE SHEET ROWS (pagination + limit) =====
  const [sheetRows, setSheetRows] = useState([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [rowsError, setRowsError] = useState("");
  const [page, setPage] = useState(1);
  const [rowsLimit, setRowsLimit] = useState(10);
  const [rowsHasMore, setRowsHasMore] = useState(true);

  const token = localStorage.getItem("token");

  const canShowSheets = Boolean(selectedFileId);

  const [sendingSheet, setSendingSheet] = useState(false);

  const [successOverlay, setSuccessOverlay] = useState(null);

  const fileInputRef = useRef(null);

  const [loadingMinimized, setLoadingMinimized] = useState(false);

  const minimizedDuringWorkRef = useRef(false);

  // const [isPreviewMode, setIsPreviewMode] = useState(false);
  // const [financialData, setFinancialData] = useState(null);

  // ===== QUEUE COLLAPSE =====
  const [queueCollapsed, setQueueCollapsed] = useState(false);

  // ===== EDIT STATE (QUEUE) =====
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    suggested_group_id: "",
    suggested_group_code: "",
    suggested_group_name: "",
  });

  // ===== EDIT STATE (SHEET GRID) =====
  const [editingCell, setEditingCell] = useState(null);
  const [cellDraft, setCellDraft] = useState("");
  const [dirtyCells, setDirtyCells] = useState({});

  // ===== EDIT SHEET + COLUMNS UI =====
  const [showSheetEditor, setShowSheetEditor] = useState(false);
  const [sheetNameDraft, setSheetNameDraft] = useState("");
  const [renamingSheet, setRenamingSheet] = useState(false);

  const [newColName, setNewColName] = useState("");
  const [newColType, setNewColType] = useState("");
  const [addingCol, setAddingCol] = useState(false);

  const [renameColId, setRenameColId] = useState("");
  const [renameColNewName, setRenameColNewName] = useState("");
  const [renameColType, setRenameColType] = useState("");
  const [renamingCol, setRenamingCol] = useState(false);

  const [deleteColId, setDeleteColId] = useState("");
  const [deletingCol, setDeletingCol] = useState(false);

  const [creatingSheet, setCreatingSheet] = useState(false);
  const [deletingSheet, setDeletingSheet] = useState(false);
  const [deletingAllSheets, setDeletingAllSheets] = useState(false);

  const [queueEnabled, setQueueEnabled] = useState(false);

  const [sheetCollapsed, setSheetCollapsed] = useState(false);

  const [pdfPreviewUrl, setPdfPreviewUrl] = useState(null);

  // const showSuccess = (text, ms = 1200) => {
  //   setSuccessOverlay({ text: text || "สำเร็จแล้ว" });
  //   window.setTimeout(() => setSuccessOverlay(null), ms);
  // };

  const handlePrintFinancialPDF = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");

    try {
      setLoading(true);

      const res = await api.get(`ai-jobs/financial-statement/sheet/${activeSheetId}`, {
        headers: getAuthHeader()
      });

      if (!res.data) return alert("ไม่พบข้อมูลสำหรับสร้าง PDF");

      // ✅ สร้าง PDF เป็น Blob (preview mode)
      const blob = await generateBalanceSheetPDF(
        res.data,
        res.data?.meta?.company_name,
        { mode: "preview" }
      );

      const url = URL.createObjectURL(blob);

      // ✅ เปิดแท็บใหม่ (จะเห็นปุ่ม Download/Print/Zoom เหมือนเปิด PDF ปกติ)
      window.open(url, "_blank", "noopener,noreferrer");

      // ✅ กัน memory leak: ค่อย revoke ทีหลัง
      setTimeout(() => URL.revokeObjectURL(url), 60_000);

    } catch (err) {
      alert("ไม่สามารถดึงข้อมูลได้: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const showSuccess = (text) => {
    setSuccessOverlay({
      text: text || "สำเร็จแล้ว",
      minimized: minimizedDuringWorkRef.current || loadingMinimized,
    });
  };

  const closeSuccess = () => setSuccessOverlay(null);

  // const [expandedReasons, setExpandedReasons] = useState({});

  // const toggleReason = (id) => {
  //   setExpandedReasons((prev) => ({
  //     ...prev,
  //     [id]: !prev[id],
  //   }));
  // };

  const createSheet = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    const name = prompt("ชื่อชีทใหม่", "New Sheet");
    if (name == null) return;

    try {
      setCreatingSheet(true);
      setError("");

      await api.post(
        `/sheets/files/${selectedFileId}/sheets`,
        { sheet_name: name },
        { headers: getAuthHeader() }
      );

      await fetchSheets(selectedFileId);
      // alert("สร้างชีทแล้ว");
      showSuccess("สร้างชีทแล้ว ✅");
    } catch (e) {
      console.error(e);
      setError("สร้างชีทไม่สำเร็จ");
    } finally {
      setCreatingSheet(false);
    }
  };

  const deleteActiveSheet = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    if (!window.confirm("ยืนยันลบชีทนี้? (rows/columns ในชีทจะถูกลบทั้งหมด)"))
      return;

    try {
      setDeletingSheet(true);
      setError("");

      await api.delete(`/sheets/${activeSheetId}`, {
        headers: getAuthHeader(),
      });

      // refresh tabs + clear view
      await fetchSheets(selectedFileId);
      setColumns([]);
      setSheetRows([]);
      setEditingCell(null);
      setDirtyCells({});
      showSuccess("ลบชีทแล้ว 🗑️");
    } catch (e) {
      console.error(e);
      setError("ลบชีทไม่สำเร็จ");
    } finally {
      setDeletingSheet(false);
    }
  };
  const deleteAllSheets = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    if (!sheets || sheets.length === 0) return alert("ไม่มีชีทให้ลบ");

    const ok = window.confirm(
      `ยืนยันลบชีททั้งหมด ${sheets.length} ชีท?\n` +
      `⚠️ rows/columns ในทุกชีทจะถูกลบทั้งหมด และไม่สามารถกู้คืนได้`
    );
    if (!ok) return;

    try {
      setDeletingAllSheets(true);
      setError("");

      // ลบทีละชีท (ปลอดภัยสุด)
      for (const sh of sheets) {
        await api.delete(`/sheets/${sh.id}`, {
          headers: getAuthHeader(),
        });
      }

      // เคลียร์ UI + รีโหลดรายการชีท
      setActiveSheetId(null);
      setColumns([]);
      setSheetRows([]);
      setEditingCell(null);
      setDirtyCells({});
      setPage(1);
      setRowsHasMore(false);

      await fetchSheets(selectedFileId);

      showSuccess("ลบชีททั้งหมดแล้ว 🗑️");
    } catch (e) {
      console.error(e);
      setError("ลบชีททั้งหมดไม่สำเร็จ");
    } finally {
      setDeletingAllSheets(false);
    }
  };

  // sync draft when active sheet changes
  useEffect(() => {
    setSheetNameDraft(activeSheet?.sheet_name || "");
    setNewColName("");
    setNewColType("");
    setRenameColId("");
    setRenameColNewName("");
    setRenameColType("");
    setDeleteColId("");
  }, [activeSheetId]); // eslint-disable-line react-hooks/exhaustive-deps

  const renameSheet = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    const name = String(sheetNameDraft || "").trim();
    if (!name) return alert("กรุณากรอกชื่อชีทใหม่");

    try {
      setRenamingSheet(true);
      setError("");

      await api.put(
        `/sheets/${activeSheetId}`,
        { sheet_name: name },
        { headers: getAuthHeader() }
      );

      // refresh sheets meta + keep active
      await fetchSheets(selectedFileId);
      showSuccess("เปลี่ยนชื่อชีทแล้ว ✏️");
    } catch (e) {
      console.error(e);
      setError("เปลี่ยนชื่อชีทไม่สำเร็จ");
    } finally {
      setRenamingSheet(false);
    }
  };

  const addColumn = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    const name = String(newColName || "").trim();
    if (!name) return alert("กรุณากรอกชื่อคอลัมน์");

    try {
      setAddingCol(true);
      setError("");

      await api.post(
        `/sheets/${activeSheetId}/columns`,
        { column_name: name, data_type: newColType || null },
        { headers: getAuthHeader() }
      );

      setNewColName("");
      setNewColType("");

      // reload columns + rows + sheet meta counts
      await fetchColumns(activeSheetId);
      await fetchSheetRows(activeSheetId, page, rowsLimit);
      await fetchSheets(selectedFileId);

      // alert("เพิ่มคอลัมน์แล้ว");
      // showSuccess("เพิ่มคอลัมน์แล้ว ➕");
    } catch (e) {
      console.error(e);
      setError("เพิ่มคอลัมน์ไม่สำเร็จ");
    } finally {
      setAddingCol(false);
    }
  };

  const renameColumn = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    const colId = Number(renameColId);
    if (!colId) return alert("กรุณาเลือกคอลัมน์ที่จะเปลี่ยนชื่อ");

    const newName = String(renameColNewName || "").trim();
    if (!newName) return alert("กรุณากรอกชื่อคอลัมน์ใหม่");

    try {
      setRenamingCol(true);
      setError("");

      await api.patch(
        `/sheets/${activeSheetId}/columns/${colId}`,
        {
          column_name: newName,
          data_type: renameColType || undefined,
          rename_in_rows: true, // ✅ migrate key ใน row_data + __formulas
        },
        { headers: getAuthHeader() }
      );

      setRenameColId("");
      setRenameColNewName("");
      setRenameColType("");

      await fetchColumns(activeSheetId);
      await fetchSheetRows(activeSheetId, page, rowsLimit);
      await fetchSheets(selectedFileId);

      // alert("เปลี่ยนชื่อคอลัมน์แล้ว");
      showSuccess("เปลี่ยนชื่อคอลัมน์แล้ว ✏️");
    } catch (e) {
      console.error(e);
      setError("เปลี่ยนชื่อคอลัมน์ไม่สำเร็จ");
    } finally {
      setRenamingCol(false);
    }
  };

  const deleteColumn = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    const colId = Number(deleteColId);
    if (!colId) return alert("กรุณาเลือกคอลัมน์ที่จะลบ");
    if (
      !window.confirm("ยืนยันลบคอลัมน์นี้? (ข้อมูลในทุกแถวจะถูกลบ key นี้ด้วย)")
    )
      return;

    try {
      setDeletingCol(true);
      setError("");

      await api.delete(`/sheets/${activeSheetId}/columns/${colId}`, {
        headers: getAuthHeader(),
      });

      setDeleteColId("");

      await fetchColumns(activeSheetId);
      await fetchSheetRows(activeSheetId, page, rowsLimit);
      await fetchSheets(selectedFileId);

      // alert("ลบคอลัมน์แล้ว");
      // showSuccess("ลบคอลัมน์แล้ว 🗑️");
    } catch (e) {
      console.error(e);
      setError("ลบคอลัมน์ไม่สำเร็จ");
    } finally {
      setDeletingCol(false);
    }
  };

  const fetchFileAsBlob = async (fileId) => {
    const res = await api.get(`/files/${fileId}/export`, {
      responseType: "blob",
      headers: getAuthHeader(),
    });
    return res.data; // Blob
  };

  const fetchGroups = async () => {
    const res = await api.get("/lead-group-review-queue/groups", {
      headers: getAuthHeader(),
    });

    // รองรับทั้งแบบ array ตรง ๆ และแบบ { rows: [...] }
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.rows)) return res.data.rows;
    return [];
  };

  const handleLogData = () => {
    // 1. เช็คว่ามีข้อมูลหน้าจอไหม
    if (!sheetRows || sheetRows.length === 0) {
      alert("⚠️ ไม่พบข้อมูลในตารางหน้าจอ\nกรุณาเลือกไฟล์และชีทที่มีข้อมูลก่อนกดปุ่ม");
      return;
    }

    console.clear();
    console.group("📊 Debug Financial Statement Data");

    // โครงสร้าง Report
    const report = {
      meta: { report_date: new Date().toISOString().split('T')[0], unit: "บาท" },
      assets: {
        current: { items: [], total_current: 0, total_prev: 0 },
        non_current: { items: [], total_current: 0, total_prev: 0 },
        grand_total_current: 0, grand_total_prev: 0
      },
      liabilities: {
        current: { items: [], total_current: 0, total_prev: 0 },
        non_current: { items: [], total_current: 0, total_prev: 0 },
        grand_total_current: 0, grand_total_prev: 0
      },
      equity: {
        items: [], total_current: 0, total_prev: 0
      },
      grand_total_liabilities_equity_current: 0,
      grand_total_liabilities_equity_prev: 0
    };

    // Helper: ค้นหา Key แบบไม่สนตัวเล็ก/ใหญ่ และตัดช่องว่าง
    const findValue = (obj, ...candidates) => {
      const keys = Object.keys(obj);
      for (const target of candidates) {
        // หา key ที่ตรงกัน (ตัด space, แปลง lower case)
        const foundKey = keys.find(k => k.trim().toLowerCase() === target.trim().toLowerCase());
        if (foundKey) return obj[foundKey];
      }
      return null;
    };

    const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
    let countProcessed = 0;

    // 2. วนลูปข้อมูล
    sheetRows.forEach((row, index) => {
      let d = {};
      try {
        d = typeof row.row_data === 'string' ? JSON.parse(row.row_data) : (row.row_data || {});
      } catch (e) { return; }

      // 🔍 Debug: แถวแรก ให้ปริ้นชื่อคอลัมน์ทั้งหมดออกมาดูเลย
      if (index === 0) {
        console.log("🧐 Column Keys Found:", Object.keys(d));
      }

      // ✅ ใช้ตัวช่วยดึงค่า (รองรับหลายชื่อ)
      const groupCode = String(findValue(d, "Group", "group", "รหัสกลุ่ม") || "").trim();
      const groupName = findValue(d, "Group Name", "Account Name", "group_name", "ชื่อบัญชี") || "Unknown";

      const amountCurr = parseFloat(findValue(d, "Sum of PY(Final)", "Sum of PY", "Amount", "จำนวนเงิน") || 0);
      const amountPrev = parseFloat(findValue(d, "Sum of YP1", "YP1", "Prev Amount") || 0);

      // ถ้าไม่มี Group Code ข้ามเลย
      if (!groupCode) return;

      const item = {
        code: groupCode,
        name: groupName,
        amount_current: amountCurr,
        amount_prev: amountPrev
      };

      countProcessed++;

      // --- Logic จัดลงตะกร้า ---
      if (groupCode.startsWith("A1")) {
        report.assets.current.items.push(item);
        report.assets.current.total_current += amountCurr;
        report.assets.current.total_prev += amountPrev;
      } else if (groupCode.startsWith("A2")) {
        report.assets.non_current.items.push(item);
        report.assets.non_current.total_current += amountCurr;
        report.assets.non_current.total_prev += amountPrev;
      } else if (groupCode.startsWith("L1")) {
        report.liabilities.current.items.push(item);
        report.liabilities.current.total_current += amountCurr;
        report.liabilities.current.total_prev += amountPrev;
      } else if (groupCode.startsWith("L2")) {
        report.liabilities.non_current.items.push(item);
        report.liabilities.non_current.total_current += amountCurr;
        report.liabilities.non_current.total_prev += amountPrev;
      } else if (groupCode.startsWith("O") || groupCode.startsWith("E") || groupCode.startsWith("R")) {
        report.equity.items.push(item);
        report.equity.total_current += amountCurr;
        report.equity.total_prev += amountPrev;
      }
    });

    // 3. รวมยอด (Aggregation)
    // Assets
    report.assets.grand_total_current = round(report.assets.current.total_current + report.assets.non_current.total_current);
    report.assets.grand_total_prev = round(report.assets.current.total_prev + report.assets.non_current.total_prev);

    // Liabilities
    report.liabilities.grand_total_current = round(report.liabilities.current.total_current + report.liabilities.non_current.total_current);
    report.liabilities.grand_total_prev = round(report.liabilities.current.total_prev + report.liabilities.non_current.total_prev);

    // Liab + Equity
    report.grand_total_liabilities_equity_current = round(report.liabilities.grand_total_current + report.equity.total_current);
    report.grand_total_liabilities_equity_prev = round(report.liabilities.grand_total_prev + report.equity.total_prev);

    // ปัดเศษ Sub-total
    report.assets.current.total_current = round(report.assets.current.total_current);
    report.assets.current.total_prev = round(report.assets.current.total_prev);
    // ... (ปัดเศษตัวอื่นๆ ตามต้องการ)

    // 4. แสดงผล
    console.log(`✅ พบข้อมูลที่จัดกลุ่มได้: ${countProcessed} รายการ`);
    console.log("📂 Result JSON:", [report]); // ครอบ Array เพื่อให้ Copy ไปใช้ได้เลย
    console.groupEnd();

    if (countProcessed === 0) {
      alert("⚠️ ไม่พบข้อมูลที่มี Group Code (A1, A2, L1...)\nลองกด F12 ดูที่ Console ว่าชื่อคอลัมน์ตรงกันหรือไม่");
    } else {
      alert("✅ ดึงข้อมูลสำเร็จ! กด F12 ดู Console ได้เลย");
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const g = await fetchGroups();
        setGroups(g);
      } catch (e) {
        console.error(e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGroupSelect = (e) => {
    const selectedId = e.target.value;

    // ถ้าเลือก "-- ไม่เลือก --"
    if (!selectedId) {
      setEditForm((prev) => ({
        ...prev,
        suggested_group_id: "",
        suggested_group_code: "",
        suggested_group_name: "",
      }));
      return;
    }

    const g = groups.find((x) => String(x.id) === String(selectedId));
    if (!g) return;

    setEditForm((prev) => ({
      ...prev,
      suggested_group_id: String(g.id ?? ""),
      suggested_group_code: String(g.group_code ?? ""),
      suggested_group_name: String(g.group_name ?? ""),
    }));
  };

  const sendActiveSheetToProcess = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");

    try {
      setLoadingMinimized(false);

      setSendingSheet(true);
      setError("");

      const excelFileId = Number(selectedFileId);
      const excelSheetId = Number(activeSheetId);

      // const sheetName = activeSheet?.sheet_name || "";
      // const kind = detectSheetKind(sheetName);

      // ✅ confirm ตาม kind
      // if (kind === SHEET_KIND.OTHER) {
      //   const ok = window.confirm(
      //     `⚠️ ชีทนี้ไม่ชัดว่าเป็น Input หรือ Lead\n` +
      //       `กำลังจะส่งชีท: ${sheetSummaryText(activeSheet)}\n\n` +
      //       `ต้องการส่งไปประมวลผลต่อหรือไม่?\n` +
      //       `หมายเหตุ: OTHER จะส่งเข้า INPUT webhook (default)`
      //   );
      //   if (!ok) return;
      // } else {
      //   const ok = window.confirm(
      //     `กำลังจะส่งชีทประเภท: ${kind.toUpperCase()}\n` +
      //       `ชีท: ${sheetSummaryText(activeSheet)}\n\n` +
      //       `ยืนยันส่งไปประมวลผล?`
      //   );
      //   if (!ok) return;
      // }

      const sheetName = activeSheet?.sheet_name || "";
      const ok = window.confirm(
        `ยืนยันส่งชีท "${sheetName || activeSheetId}" ไปประมวลผล?`
      );
      if (!ok) return;

      // ✅ token ล่าสุด
      const tokenNow = localStorage.getItem("token");
      if (!tokenNow) return alert("ไม่พบ token กรุณา login ใหม่");

      // ✅ ต้องมีไฟล์จริง (ไว้ส่งไป n8n)
      if (!selectedFile) return alert("กรุณาเลือกไฟล์ (File) ก่อน");

      // ✅ สร้างไฟล์ .xlsx จาก export API
      const blob = await fetchFileAsBlob(excelFileId);
      const filename =
        selectedFile?.original_name || `export_${excelFileId}.xlsx`;

      const realFile = new File([blob], filename, {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      // ✅ (optional) กันส่งซ้ำ: ถ้าชีทเดิม -> confirm
      const last = getLastSent(excelFileId);
      if (last && Number(last.excel_sheet_id) === Number(excelSheetId)) {
        const ok = window.confirm(
          `⚠️ คุณกำลังจะส่งชีทเดิมซ้ำ\n` +
          `ล่าสุดส่ง: "${last.sheet_name}" (${String(
            last.kind || ""
          ).toUpperCase()}) เวลา ${last.sent_at}\n\n` +
          `ยืนยันส่งซ้ำหรือไม่?`
        );
        if (!ok) return;
      }

      // ✅ ฟอร์มส่งไป n8n
      const n8nForm = new FormData();
      n8nForm.append("userId", String(userId));
      n8nForm.append("excel_file_id", String(excelFileId));
      n8nForm.append("excel_sheet_id", String(excelSheetId));
      n8nForm.append("file", realFile);
      n8nForm.append("sheet_name", sheetName);

      // ส่งข้อมูลช่วย debug/route
      // n8nForm.append("sheet_kind", kind);
      n8nForm.append("last_sent", JSON.stringify(last || null));
      n8nForm.append("token", tokenNow);

      n8nForm.append(
        "meta",
        JSON.stringify({
          userId,
          username,
          uploadedBy: username,
          note: "upload from React",
          originalFileName: selectedFile?.name,
          uploadedAt: new Date().toISOString(),
          excel_file_id: excelFileId,
          excel_sheet_id: excelSheetId,
          sheet_name: sheetName,
          // sheet_kind: kind,
          last_sent: last || null,
          token: tokenNow,
        })
      );

      // ✅ เลือก webhook ตาม kind (นี่แหละที่ต้องการ)
      const n8nUrl =
        "http://localhost:5678/webhook-test/7c1777aa-7b05-4ad7-90f2-12fe0f765e1";

      // console.log("[sendActiveSheetToProcess]", {
      //   excelFileId,
      //   excelSheetId,
      //   sheetName,
      //   // kind,
      //   n8nUrl,
      // });

      const resp = await fetch(
        "http://localhost:5678/webhook/7c1777aa-7b05-4ad7-90f2-12fe0f765e1",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenNow}`,
            "x-auth-token": tokenNow,
            "x-user-id": String(userId),
          },
          body: n8nForm,
        }
      );

      if (!resp.ok) {
        let msg = "";
        try {
          const j = await resp.json();
          msg = j?.message || JSON.stringify(j);
        } catch {
          msg = await resp.text().catch(() => "");
        }
        throw new Error(`n8n error ${resp.status}: ${msg}`);
      }

      // ✅ เก็บ last_sent (ไว้กันส่งซ้ำ / debug เฉย ๆ)
      setLastSent(excelFileId, {
        excel_sheet_id: excelSheetId,
        sheet_name: sheetName,
        // kind,
        sent_at: new Date().toISOString(),
      });

      // ✅ apply หลังส่ง n8n สำเร็จ (เหมือนเดิม)
      await applyGroupsToSheet(excelSheetId);

      // alert(
      //   `ส่งชีท "${
      //     sheetName || activeSheetId
      //   }" (${kind.toUpperCase()}) ไปประมวลผลแล้ว`
      // );
      showSuccess(`ส่งชีท "${sheetName || activeSheetId}" ไปประมวลผลแล้ว ✅`);

      setQueuePage(1);
      fetchQueue(1, queueLimit);

      setPage(1);
      fetchSheetRows(excelSheetId, 1, rowsLimit);

      if (activeSheetId) {
        fetchColumns(activeSheetId);
        fetchSheetRows(activeSheetId, 1, rowsLimit);
        fetchSheets(selectedFileId);
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || "ส่งชีทไม่เสร็จ");
    } finally {
      setSendingSheet(false);
      setLoadingMinimized(false);
    }
  };

  const handlePrintPDF = async () => {
    if (!sheetRows || sheetRows.length === 0) {
      alert("ไม่มีข้อมูลในตารางสำหรับพิมพ์ PDF");
      return;
    }

    // เรียกใช้ Function ที่ Import มาแทน
    await generateBalanceSheetPDF(sheetRows || [], "บริษัท ตัวอย่าง จำกัด"); // ใส่ data ที่ถูกต้องลงไป
  };

  const decodeToken = (token) => {
    try {
      const base64Url = token.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      return JSON.parse(jsonPayload);
    } catch (e) {
      console.error("❌ Error decoding token:", e);
      return null;
    }
  };

  const getUserInfo = () => {
    const usernameLocal = localStorage.getItem("username");

    if (!token) {
      return { id: null, username: usernameLocal || "ไม่ทราบชื่อผู้ใช้" };
    }

    const decoded = decodeToken(token);
    return {
      id: decoded?.id || null,
      username: decoded?.username || usernameLocal || "ไม่ทราบชื่อผู้ใช้",
    };
  };

  const { id: userId, username } = getUserInfo();

  // ---- auth header helper (อ่าน token ล่าสุดทุกครั้ง) ----
  const getAuthHeader = () => {
    const token = localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  // ===== FETCH QUEUE =====
  const fetchQueue = async (
    pageNo = queuePage,
    limitNo = queueLimit,
    fileId = selectedFileId
  ) => {
    if (!fileId) return;

    try {
      setLoading(true);
      setError("");

      const params = {
        page: pageNo,
        limit: limitNo,
        excel_file_id: Number(fileId),
      };
      if (statusFilter) params.status = statusFilter;

      const res = await api.get("/lead-group-review-queue", {
        params,
        headers: getAuthHeader(),
      });

      const data = res.data;
      const list = Array.isArray(data) ? data : data?.rows || [];

      setRows(list);

      // ✅ เปิดคิวเฉพาะเมื่อมีข้อมูลคิวของไฟล์นี้จริง ๆ
      // (ถ้า backend ส่ง total/total_pages มาด้วย ก็ใช้ร่วมได้)
      const hasAny =
        (Number.isFinite(data?.total) && data.total > 0) ||
        (Array.isArray(list) && list.length > 0);

      setQueueEnabled(hasAny);

      setQueuePage(data?.page ?? pageNo);
      setQueueLimit(data?.limit ?? limitNo);

      const totalPages =
        Number.isFinite(data?.total_pages) && data.total_pages > 0
          ? data.total_pages
          : Number.isFinite(data?.total)
            ? Math.max(1, Math.ceil(data.total / limitNo))
            : null;
      if (totalPages != null) setQueueTotalPages(totalPages);

      const pageNow = data?.page ?? pageNo;
      const hasMore =
        totalPages != null
          ? pageNow < totalPages
          : typeof data?.has_more === "boolean"
            ? data.has_more
            : list.length === limitNo;
      setQueueHasMore(hasMore);
    } catch (err) {
      console.error(err);
      setError("โหลดข้อมูลไม่สำเร็จ");
      setRows([]);
      setQueueEnabled(false); // ✅ ถ้าโหลดไม่สำเร็จ ก็ไม่แสดงคิว
    } finally {
      setLoading(false);
    }
  };

  const sortByStatusOrder = (data) => {
    return [...data].sort((a, b) => {
      const aIndex = STATUS_ORDER.indexOf(a.status);
      const bIndex = STATUS_ORDER.indexOf(b.status);
      if (aIndex === -1 && bIndex === -1) return 0;
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
  };

  // ===== FETCH FILES =====
  const fetchFiles = async () => {
    try {
      setFilesLoading(true);
      setFilesError("");

      const res = await api.get("/files", { headers: getAuthHeader() });
      const list = Array.isArray(res.data) ? res.data : [];
      setFiles(list);

      if (!selectedFileId && list[0]?.id) {
        setSelectedFileId(String(list[0].id));
      }
    } catch (err) {
      console.error(err);
      setFilesError("โหลดรายการไฟล์ไม่สำเร็จ");
    } finally {
      setFilesLoading(false);
    }
  };

  const deleteSelectedFile = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    if (!window.confirm("ยืนยันลบไฟล์และข้อมูลที่เกี่ยวข้องทั้งหมด?")) {
      return;
    }

    try {
      setFilesDeleting(true);
      setError("");
      await api.delete(`/files/${selectedFileId}`, {
        headers: getAuthHeader(),
      });

      setSelectedFileId("");
      setSheets([]);
      setActiveSheetId(null);
      setColumns([]);
      setSheetRows([]);
      setPage(1);
      setRowsHasMore(true);

      await fetchFiles();
    } catch (err) {
      console.error(err);
      setError("ลบไฟล์ไม่สำเร็จ");
    } finally {
      setFilesDeleting(false);
    }
  };

  const selectedFile = useMemo(() => {
    const idNum = Number(selectedFileId);
    return files.find((f) => Number(f.id) === idNum) || null;
  }, [files, selectedFileId]);

  const canShowQueue = useMemo(() => {
    return Boolean(selectedFileId) && queueEnabled;
  }, [selectedFileId, queueEnabled]);

  // ===== SHEETS (✅ FIX PATH for app.use("/api/sheets", sheetsExcel)) =====
  const fetchSheets = async (fileId) => {
    if (!fileId) return;

    try {
      setSheetsLoading(true);
      setSheetsError("");

      // ✅ จำชีทที่ผู้ใช้เลือกอยู่ตอนนี้ไว้
      const prevActiveId = activeSheetId;

      const res = await api.get(`/sheets/files/${fileId}/sheets`, {
        headers: getAuthHeader(),
      });

      const list = Array.isArray(res.data) ? res.data : [];
      setSheets(list);

      const stillExists = list.some(
        (s) => Number(s.id) === Number(prevActiveId)
      );
      if (prevActiveId && stillExists) {
        return;
      }

      if (list.length > 0) setActiveSheetId(list[0].id);
      else setActiveSheetId(null);
    } catch (err) {
      console.error(err);
      setSheetsError("โหลดชีทไม่สำเร็จ");
    } finally {
      setSheetsLoading(false);
    }
  };

  const activeSheet = useMemo(() => {
    if (!activeSheetId) return null;
    return sheets.find((s) => Number(s.id) === Number(activeSheetId)) || null;
  }, [sheets, activeSheetId]);

  // ===== COLUMNS =====
  const fetchColumns = async (sheetId) => {
    if (!sheetId) return;

    try {
      setColumnsLoading(true);
      setColumnsError("");
      setColumns([]);

      const res = await api.get(`/sheets/${sheetId}/columns`, {
        headers: getAuthHeader(),
      });

      const cols = Array.isArray(res.data) ? res.data : [];
      setColumns(cols);
    } catch (err) {
      console.error(err);
      setColumnsError("โหลดคอลัมน์ไม่สำเร็จ");
    } finally {
      setColumnsLoading(false);
    }
  };

  // ===== ROWS =====
  const fetchSheetRows = async (sheetId, pageNo = 1, limitNo = rowsLimit) => {
    if (!sheetId) {
      console.warn("[fetchSheetRows] missing sheetId");
      return;
    }

    try {
      setRowsLoading(true);
      setRowsError("");

      // console.log("[fetchSheetRows] request", {
      //   sheetId,
      //   pageNo,
      //   limitNo,
      //   url: `/sheets/${sheetId}/rows`,
      // });

      const res = await api.get(`/sheets/${sheetId}/rows`, {
        params: { page: pageNo, limit: limitNo },
        headers: getAuthHeader(),
      });

      // console.log("[fetchSheetRows] response status", res.status);
      // console.log("[fetchSheetRows] response data", res.data);

      const data = res.data || {};
      const list = Array.isArray(data?.rows)
        ? data.rows
        : Array.isArray(data)
          ? data
          : [];

      // console.log("[fetchSheetRows] parsed", {
      //   page: data?.page,
      //   limit: data?.limit,
      //   total: data?.total,
      //   rowsLength: list.length,
      //   firstRow: list[0],
      // });

      setSheetRows(list);
      setPage(data?.page ?? pageNo);

      const hasMore =
        typeof data?.has_more === "boolean"
          ? data.has_more
          : list.length === limitNo;

      setRowsHasMore(hasMore);

      // console.log("[fetchSheetRows] state set", {
      //   setPage: data?.page ?? pageNo,
      //   setRowsHasMore: hasMore,
      // });
    } catch (err) {
      console.error("[fetchSheetRows] error", err);
      // console.log(
      //   "[fetchSheetRows] error response",
      //   err?.response?.status,
      //   err?.response?.data
      // );

      setRowsError("โหลดข้อมูลแถวไม่สำเร็จ");
      setSheetRows([]);
      setRowsHasMore(false);
    } finally {
      setRowsLoading(false);
    }
  };

  // ===== DOWNLOAD EXPORT =====
  const downloadExportFile = async (fileId, originalName) => {
    if (!fileId) return;

    try {
      const res = await api.get(`/files/${fileId}/export`, {
        responseType: "blob",
        headers: getAuthHeader(),
      });

      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;

      const base =
        (originalName || `export_${fileId}`).replace(/\.[^/.]+$/, "") ||
        "export";
      a.download = `${base}.xlsx`;

      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setFilesError("Export ไม่สำเร็จ");
    }
  };

  const applyGroupsToSheet = async (sheetId) => {
    if (!sheetId) return;

    try {
      await api.post(
        "/lead-group-review-queue/apply-to-sheet",
        { excel_sheet_id: sheetId },
        { headers: getAuthHeader() }
      );
    } catch (err) {
      console.error(err);
      setError("Apply group to sheet failed");
    }
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const fetchSheetsForFile = async (fileId) => {
    const res = await api.get(`/sheets/files/${fileId}/sheets`, {
      headers: getAuthHeader(),
    });
    return Array.isArray(res.data) ? res.data : [];
  };

  // รอจน sheets ถูกสร้าง (กันกรณี backend parse async)
  const waitForSheets = async (
    fileId,
    { retries = 10, delayMs = 800 } = {}
  ) => {
    for (let i = 0; i < retries; i++) {
      const list = await fetchSheetsForFile(fileId);
      if (list.length > 0) return list;
      await sleep(delayMs);
    }
    return [];
  };

  const renderCell = (v) => {
    if (v === null || v === undefined) return "";
    if (
      typeof v === "string" ||
      typeof v === "number" ||
      typeof v === "boolean"
    ) {
      return String(v);
    }
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  };

  // ===== cell value parsing =====
  const parseUserValue = (raw) => {
    const s = String(raw ?? "");

    if (s === "") return "";
    if (s.toLowerCase() === "null") return null;

    if (s.toLowerCase() === "true") return true;
    if (s.toLowerCase() === "false") return false;

    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);

    const first = s.trim()[0];
    if (first === "{" || first === "[") {
      try {
        return JSON.parse(s);
      } catch {
        return s;
      }
    }

    return s;
  };

  const getRowObj = (r) => {
    try {
      return typeof r.row_data === "string"
        ? JSON.parse(r.row_data)
        : r.row_data || {};
    } catch {
      return {};
    }
  };

  const getCellKey = (row_index, col_name) => `${row_index}::${col_name}`;

  const getCellDisplayValue = (row_index, col_name, fallbackValue) => {
    const k = getCellKey(row_index, col_name);
    if (dirtyCells[k]) return renderCell(dirtyCells[k].value);
    return renderCell(fallbackValue);
  };

  const startEditCell = (row_index, col_name, currentValue) => {
    // ถ้ากำลังแก้อีก cell อยู่แล้ว และคลิ๊ก cell ใหม่ → ยกเลิกของเดิมก่อน (กัน save ผิดช่อง)
    if (
      editingCell &&
      (editingCell.row_index !== row_index || editingCell.col_name !== col_name)
    ) {
      cancelEditCell();
    }

    setEditingCell({ row_index, col_name });

    const k = getCellKey(row_index, col_name);
    const v = dirtyCells[k] ? dirtyCells[k].value : currentValue;
    setCellDraft(v === null || v === undefined ? "" : String(v));
  };

  const cancelEditCell = () => {
    setEditingCell(null);
    setCellDraft("");
  };

  const commitCellDraft = async ({ sheetId, row_index, col_name }) => {
    const valueParsed = parseUserValue(cellDraft);

    const k = getCellKey(row_index, col_name);
    setDirtyCells((prev) => ({
      ...prev,
      [k]: { row_index, col_name, value: valueParsed },
    }));

    try {
      await api.patch(
        `/sheets/${sheetId}/rows/${row_index}/cells`,
        { updates: { [col_name]: valueParsed } },
        { headers: getAuthHeader() }
      );

      setDirtyCells((prev) => {
        const cp = { ...prev };
        delete cp[k];
        return cp;
      });

      await fetchSheetRows(sheetId, page, rowsLimit);
    } catch (err) {
      console.error(err);
      setError("บันทึก cell ไม่สำเร็จ");
    } finally {
      cancelEditCell();
    }
  };

  const saveAllDirty = async () => {
    if (!activeSheetId) return;
    const sheetId = Number(activeSheetId);

    const list = Object.values(dirtyCells);
    if (list.length === 0) return alert("ไม่มีรายการที่แก้ค้างไว้");

    const grouped = new Map();
    for (const it of list) {
      if (!grouped.has(it.row_index)) grouped.set(it.row_index, {});
      grouped.get(it.row_index)[it.col_name] = it.value;
    }

    try {
      setRowsLoading(true);
      setError("");

      for (const [row_index, updates] of grouped.entries()) {
        await api.patch(
          `/sheets/${sheetId}/rows/${row_index}/cells`,
          { updates },
          { headers: getAuthHeader() }
        );
      }

      setDirtyCells({});
      await fetchSheetRows(sheetId, page, rowsLimit);
      alert("บันทึกทั้งหมดแล้ว");
    } catch (err) {
      console.error(err);
      setError("บันทึกทั้งหมดไม่สำเร็จ");
    } finally {
      setRowsLoading(false);
    }
  };

  const discardAllDirty = () => {
    if (Object.keys(dirtyCells).length === 0) return;
    if (!window.confirm("ยกเลิกการแก้ไขที่ยังไม่บันทึกทั้งหมด?")) return;
    setDirtyCells({});
    cancelEditCell();
  };

  // ===== LIFECYCLE =====
  useEffect(() => {
    setQueuePage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    if (!selectedFileId) {
      setRows([]);
      setQueueEnabled(false);
      setError("");
      return;
    }

    fetchQueue(queuePage, queueLimit, selectedFileId);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFileId, queuePage, queueLimit, statusFilter]);
  useEffect(() => {
    fetchFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // เปลี่ยนไฟล์ -> โหลด sheets + reset sheet paging
  useEffect(() => {
    setQueuePage(1);
    setRows([]);
    setQueueHasMore(false);

    setSheets([]);
    setActiveSheetId(null);
    setColumns([]);
    setSheetRows([]);
    setPage(1);
    setRowsHasMore(false);

    if (!selectedFileId) return;

    setQueueHasMore(true);
    setRowsHasMore(true);
    setDirtyCells({});
    cancelEditCell();

    setQueueEnabled(false);

    fetchSheets(selectedFileId);
    fetchQueue(1, queueLimit, selectedFileId);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFileId]);

  // เปลี่ยนชีท -> โหลด columns + rows หน้า 1
  useEffect(() => {
    if (!activeSheetId) return;
    setPage(1);
    setRowsHasMore(true);
    setDirtyCells({});
    cancelEditCell();
    fetchColumns(activeSheetId);
    fetchSheetRows(activeSheetId, 1, rowsLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSheetId]);

  // เปลี่ยน limit ของ sheet rows -> รีเซ็ตหน้า 1 แล้วโหลดใหม่
  useEffect(() => {
    if (!activeSheetId) return;
    setPage(1);
    setDirtyCells({});
    cancelEditCell();
    fetchSheetRows(activeSheetId, 1, rowsLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsLimit]);

  // ===== UPLOAD EXCEL =====
  const handleFileChange = (e) => {
    setFile(e.target.files[0] || null);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return alert("กรุณาเลือกไฟล์ Excel");

    try {
      minimizedDuringWorkRef.current = false;

      setLoadingMinimized(false);

      setUploading(true);
      setError("");

      const dbForm = new FormData();
      dbForm.append("userId", userId);
      dbForm.append("file", file);
      dbForm.append(
        "meta",
        JSON.stringify({
          userId,
          username,
          uploadedBy: username,
          note: `created by ${username || "someone"}`,
          originalFileName: file?.name,
          uploadedAt: new Date().toISOString(),
        })
      );

      const saveRes = await api.post("/files", dbForm, {
        headers: {
          ...getAuthHeader(),
          "Content-Type": "multipart/form-data",
        },
      });

      const excelFileId = saveRes?.data?.id;
      if (!excelFileId)
        throw new Error("Upload DB สำเร็จแต่ไม่ได้ file id กลับมา");

      // alert("อัปโหลดไฟล์สำเร็จ (ยังไม่ส่งชีท)");
      showSuccess("อัปโหลดไฟล์สำเร็จ ✨");

      await fetchFiles();
      setSelectedFileId(String(excelFileId));
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      const sheetList = await waitForSheets(excelFileId, {
        retries: 12,
        delayMs: 800,
      });
      if (sheetList.length > 0) {
        setSheets(sheetList);
        setActiveSheetId(sheetList[0].id);
      } else {
        await fetchSheets(String(excelFileId));
      }

      setQueuePage(1);
      fetchQueue(1, queueLimit);
    } catch (err) {
      console.error(err);
      setError(err?.message || "อัปโหลดไฟล์ไม่สำเร็จ");
    } finally {
      setUploading(false);
      setLoadingMinimized(false);
    }
  };

  const startEdit = (row) => {
    setEditingId(row.queue_id);
    setEditForm({
      suggested_group_id: row.suggested_group_id
        ? String(row.suggested_group_id)
        : "",
      suggested_group_code: row.suggested_group_code || "",
      suggested_group_name: row.suggested_group_name || "",
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({
      suggested_group_id: "",
      suggested_group_code: "",
      suggested_group_name: "",
    });
  };

  const saveEdit = async (queueId) => {
    try {
      await api.put(
        `/lead-group-review-queue/${queueId}/edit`,
        {
          suggested_group_id: editForm.suggested_group_id || null,
          suggested_group_code: editForm.suggested_group_code || null,
          suggested_group_name: editForm.suggested_group_name || null,
        },
        { headers: getAuthHeader() }
      );

      fetchQueue(queuePage, queueLimit);
      cancelEdit();
    } catch (err) {
      console.error(err);
      setError("บันทึกการแก้ไขไม่สำเร็จ");
    }
  };

  // ===== UPDATE STATUS =====
  const updateStatus = async (queueId, status, userId) => {
    if (!userId) {
      setError("กรุณาเข้าสู่ระบบก่อนทำรายการ");
      return;
    }

    try {
      await api.put(
        `/lead-group-review-queue/${queueId}/status`,
        { status, username },
        { headers: getAuthHeader() }
      );

      fetchQueue(queuePage, queueLimit);
      if (status === "approved" && activeSheetId) {
        fetchSheetRows(activeSheetId, page, rowsLimit);
      }
    } catch (err) {
      console.error(err);
      setError("เปลี่ยนสถานะไม่สำเร็จ");
    }
  };

  // ===== table headers from columns =====
  const tableHeaders = useMemo(() => {
    if (!columns || columns.length === 0) return [];
    return columns
      .slice()
      .sort((a, b) => (a.column_index ?? 0) - (b.column_index ?? 0))
      .map((c) => c.column_name);
  }, [columns]);

  const dirtyCount = Object.keys(dirtyCells).length;
  const PdfPreviewModal = ({ url, onClose, onDownload }) => {
    if (!url) return null;

    return (
      <div style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
        zIndex: 99999, display: "flex", alignItems: "center", justifyContent: "center"
      }}>
        <div style={{
          width: "min(980px, 96vw)", height: "90vh", background: "#fff",
          borderRadius: 12, overflow: "hidden", display: "flex", flexDirection: "column"
        }}>
          <div style={{
            padding: 10, borderBottom: "1px solid #eee",
            display: "flex", justifyContent: "space-between", alignItems: "center"
          }}>
            <div style={{ fontWeight: 700 }}>🔍 PDF Preview</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={onClose}>ปิด</button>
              <button onClick={onDownload}>ดาวน์โหลด PDF</button>
            </div>
          </div>

          <iframe title="pdf-preview" src={url} style={{ width: "100%", height: "100%", border: "none" }} />
        </div>
      </div>
    );
  };

  return (
    <div
      style={{ padding: 20, fontFamily: "sans-serif", background: "#fafafa" }}
    >
      {(uploading || sendingSheet) && (
        <CuteLoadingOverlay
          text={uploading ? "กำลังอัปโหลดไฟล์..." : "กำลังส่งไปประมวลผล..."}
          minimized={loadingMinimized}
          onMinimize={() => {
            setLoadingMinimized(true);
            minimizedDuringWorkRef.current = true;
          }}
        />
      )}

      {successOverlay && (
        <CuteSuccessOverlay
          text={successOverlay.text}
          minimized={!!successOverlay.minimized}
          onClose={() => setSuccessOverlay(null)}
        />
      )}
      {/* {pdfPreviewUrl && (
        <PdfPreviewModal
          url={pdfPreviewUrl}
          onClose={() => {
            setPdfPreviewUrl((prev) => {
              if (prev) URL.revokeObjectURL(prev);
              return null;
            });
          }}
          onDownload={() => {
            if (!financialData) return;
            generateBalanceSheetPDF(
              financialData,
              financialData?.meta?.company_name,
              { mode: "download" }
            );
          }}
        />
      )} */}


      <h1 style={{ marginTop: 0 }}>Lead Group Review</h1>

      {/* ===== UPLOAD + FILE PICKER ===== */}
      <div style={panelStyle}>
        <div style={panelHeaderStyle}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Excel Manager</div>
            <div style={{ color: "#666", fontSize: 12 }}>
              เลือกไฟล์ → เลือกชีท → แสดงข้อมูลทันที (คลิก cell เพื่อแก้)
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {selectedFileId && (
              <button
                style={btnPrimary}
                onClick={() =>
                  downloadExportFile(
                    selectedFileId,
                    selectedFile?.original_name
                  )
                }
              >
                Export
              </button>
            )}
          </div>
        </div>

        <div
          style={{ display: "grid", gridTemplateColumns: "0.5fr 1fr", gap: 12 }}
        >
          <div style={cardStyle}>
            <div style={cardTitle}>อัปโหลดไฟล์</div>
            <form
              onSubmit={handleUpload}
              style={{ display: "flex", alignItems: "center", gap: 8 }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.xlsm"
                onChange={handleFileChange}
                style={{ flex: 1 }} // ✅ input กินพื้นที่ที่เหลือ
              />

              <button type="submit" disabled={uploading} style={btn}>
                {uploading ? "กำลังอัปโหลด..." : "อัปโหลด"}
              </button>
            </form>

            {error && (
              <div style={{ marginTop: 8, color: "crimson" }}>{error}</div>
            )}
          </div>

          <div style={cardStyle}>
            <div style={cardTitle}>เลือกไฟล์</div>

            {error && (
              <div style={{ marginTop: 8, color: "crimson" }}>
                {renderCell(error)}
              </div>
            )}

            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                style={{
                  ...selectStyle,
                  flex: 1, // ✅ กินพื้นที่ที่เหลือ
                  minWidth: 260, // ✅ กันเล็กเกิน (ปรับได้)
                }}
              >
                <option value="">-- เลือกไฟล์ --</option>
                {files.map((f) => (
                  <option key={f.id} value={String(f.id)}>
                    #{f.id} - {f.original_name} ({f.status})
                  </option>
                ))}
              </select>

              <button
                style={btn}
                onClick={fetchFiles}
                disabled={filesLoading}
                type="button"
              >
                {filesLoading ? "กำลังรีเฟรช..." : "รีเฟรช"}
              </button>

              <button
                style={btnDanger}
                onClick={deleteSelectedFile}
                disabled={!selectedFileId || filesDeleting}
                type="button"
              >
                {filesDeleting ? "กำลังลบ..." : "ลบไฟล์"}
              </button>
            </div>

            {selectedFile && (
              <div style={{ marginTop: 8, fontSize: 12, color: "#666" }}>
                <div>Selected: {selectedFile.original_name}</div>
                <div>
                  Created:{" "}
                  {selectedFile.created_at
                    ? new Date(selectedFile.created_at).toLocaleString()
                    : "-"}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ===== SHEET TABS ===== */}
        <div style={{ ...panelStyle, marginTop: 16 }}>
          {!canShowQueue ? (
            <div style={{ color: "#666", padding: "8px 10px" }}>
              กรุณาเลือกไฟล์ก่อน แล้วคิวจะแสดงที่นี่
            </div>
          ) : (
            <>
              <div style={panelHeaderStyle}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    type="button"
                    style={triBtn}
                    onClick={() => setQueueCollapsed((v) => !v)}
                    title={queueCollapsed ? "แสดงคิว" : "ซ่อนคิว"}
                  >
                    <span
                      style={{
                        ...triIcon,
                        transform: queueCollapsed
                          ? "rotate(-90deg)"
                          : "rotate(0deg)",
                      }}
                    >
                      ▾
                    </span>
                    {queueCollapsed ? "แสดงคิว" : "ซ่อนคิว"}
                  </button>

                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>
                      Lead Group Review Queue
                    </div>
                    <div style={{ color: "#666", fontSize: 12 }}>
                      แสดง {queueLimit} รายการ / หน้า (หน้า {queuePage})
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <label style={{ fontSize: 12, color: "#666" }}>
                    Status:&nbsp;
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      style={selectSmall}
                      disabled={queueCollapsed}
                    >
                      <option value="">ทั้งหมด</option>
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ fontSize: 12, color: "#666" }}>
                    Limit:&nbsp;
                    <select
                      value={queueLimit}
                      onChange={(e) => {
                        const v = Number(e.target.value) || 10;
                        setQueuePage(1);
                        setQueueLimit(v);
                      }}
                      style={selectSmall}
                      disabled={queueCollapsed}
                    >
                      {[10, 20, 50, 100].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    style={btn}
                    type="button"
                    disabled={loading || queueCollapsed}
                    onClick={() => fetchQueue(queuePage, queueLimit)}
                  >
                    รีเฟรช
                  </button>
                </div>
              </div>

              {error && <p style={{ color: "crimson" }}>{renderCell(error)}</p>}

              {loading && <p style={{ color: "#666" }}>กำลังโหลด...</p>}
              {rows.length === 0 && !loading && (
                <p style={{ color: "#666" }}>ยังไม่มีข้อมูล</p>
              )}

              {!queueCollapsed && rows.length > 0 && (
                <>
                  <div
                    style={{
                      overflowX: "auto",
                      overflowY: "auto",
                      maxHeight: 520,
                      border: "1px solid #eee",
                      borderRadius: 12,
                    }}
                  >
                    <table style={excelTable}>
                      {/* ✅ คุมความกว้างคอลัมน์ */}
                      <colgroup>
                        <col style={{ width: 90 }} />
                        <col style={{ width: 140 }} />
                        <col style={{ width: 220 }} />
                        <col style={{ width: 520 }} /> {/* Reason */}
                        <col style={{ width: 240 }} />
                        <col style={{ width: 120 }} />
                        <col style={{ width: 220 }} />
                      </colgroup>

                      <thead>
                        <tr>
                          <th style={excelTh}>Queue ID</th>
                          <th style={excelTh}>Account Code</th>
                          <th style={excelTh}>Account Name</th>
                          <th style={excelTh}>Reason</th>
                          <th style={excelTh}>Suggested Group</th>

                          <th style={excelTh}>Status</th>
                          <th style={excelTh}>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {(statusFilter === ""
                          ? sortByStatusOrder(rows)
                          : rows
                        ).map((row) => {
                          const isEditing = editingId === row.queue_id;
                          // const expanded = !!expandedReasons[row.queue_id];

                          return (
                            <tr key={row.queue_id}>
                              <td style={excelTd}>{row.queue_id}</td>
                              <td style={excelTd}>{row.account_code}</td>
                              <td style={excelTd}>{row.account_name}</td>

                              {/* ✅ Reason: ย่อ/ขยาย */}
                              <td style={excelTd}>{row.reason}</td>

                              <td style={excelTd}>
                                {isEditing ? (
                                  <select
                                    value={String(
                                      editForm.suggested_group_id || ""
                                    )}
                                    onChange={handleGroupSelect}
                                    style={selectStyle}
                                  >
                                    <option value="">-- เลือก Group --</option>
                                    {groups.map((g) => (
                                      <option key={g.id} value={String(g.id)}>
                                        {g.group_code} - {g.group_name}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <>
                                    <div style={{ fontWeight: 600 }}>
                                      {row.suggested_group_code}
                                    </div>
                                    <small style={{ color: "#666" }}>
                                      {row.suggested_group_name}
                                    </small>
                                  </>
                                )}
                              </td>

                              <td style={excelTd}>
                                <span style={statusPill(row.status)}>
                                  {row.status}
                                </span>
                              </td>

                              <td style={excelTd}>
                                {isEditing ? (
                                  <div style={{ display: "flex", gap: 8 }}>
                                    <button
                                      style={btnPrimary}
                                      onClick={() => saveEdit(row.queue_id)}
                                    >
                                      บันทึก
                                    </button>
                                    <button style={btn} onClick={cancelEdit}>
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    style={btn}
                                    onClick={() => startEdit(row)}
                                  >
                                    แก้ไข
                                  </button>
                                )}

                                <div
                                  style={{
                                    marginTop: 8,
                                    display: "flex",
                                    gap: 8,
                                  }}
                                >
                                  <button
                                    style={btnPrimary}
                                    onClick={() =>
                                      updateStatus(
                                        row.queue_id,
                                        "approved",
                                        userId
                                      )
                                    }
                                  >
                                    Approve
                                  </button>
                                  <button
                                    style={btnDanger}
                                    onClick={() =>
                                      updateStatus(
                                        row.queue_id,
                                        "rejected",
                                        userId
                                      )
                                    }
                                  >
                                    Reject
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Queue pagination */}
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      marginTop: 8,
                      alignItems: "center",
                    }}
                  >
                    <button
                      style={btn}
                      disabled={queuePage === 1 || loading}
                      onClick={() => setQueuePage((p) => Math.max(1, p - 1))}
                      type="button"
                    >
                      ◀ ก่อนหน้า
                    </button>

                    <span style={{ color: "#666", fontSize: 12 }}>
                      หน้า {queuePage}
                    </span>

                    <button
                      style={btn}
                      disabled={!queueHasMore || loading}
                      onClick={() => setQueuePage((p) => p + 1)}
                      type="button"
                    >
                      ถัดไป ▶
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* ===== SHEETS ===== */}
        <div style={{ marginTop: 12 }}>
          {!canShowSheets ? (
            <div style={{ color: "#666", padding: "8px 10px" }}>
              กรุณาเลือกไฟล์ก่อน แล้วค่อยเลือกชีทเพื่อแสดงตาราง
            </div>
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div style={{ fontWeight: 700 }}>Sheets</div>

                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >

                  <button
                    type="button"
                    style={{ ...btn, borderColor: "#007bff", color: "#007bff" }}
                    disabled={!activeSheetId || rowsLoading || sheetRows.length === 0}
                    onClick={handleLogData}
                  >
                    🔍 Console Log Data
                  </button>
                  <button
                    type="button"
                    style={btnPrimary}
                    disabled={!activeSheetId || sendingSheet}
                    onClick={sendActiveSheetToProcess}
                  >
                    {sendingSheet ? "กำลังส่ง..." : "ส่งชีทนี้ไปประมวลผล"}
                  </button>

                  <button
                    type="button"
                    style={{ ...btnPrimary, background: "#27ae60", borderColor: "#27ae60" }}
                    disabled={!selectedFileId || loading}
                    onClick={handlePrintFinancialPDF} // เรียกฟังก์ชันใหม่
                  >
                    📄 Print Official Balance Sheet
                  </button>

                  <button
                    type="button"
                    style={btn}
                    disabled={!selectedFileId || sheetsLoading}
                    onClick={() => fetchSheets(selectedFileId)}
                  >
                    {sheetsLoading ? "โหลดชีท..." : "รีเฟรชชีท"}
                  </button>

                  <button
                    type="button"
                    style={btnPrimary}
                    disabled={!activeSheetId || dirtyCount === 0 || rowsLoading}
                    onClick={saveAllDirty}
                    title="บันทึกทุก cell ที่แก้ค้างไว้"
                  >
                    Save All ({dirtyCount})
                  </button>

                  <button
                    type="button"
                    style={btn}
                    disabled={dirtyCount === 0}
                    onClick={discardAllDirty}
                    title="ยกเลิกทุกการแก้ที่ยังไม่บันทึก"
                  >
                    Discard ({dirtyCount})
                  </button>
                </div>
              </div>

              {sheetsError && (
                <div style={{ color: "crimson", marginTop: 6 }}>
                  {sheetsError}
                </div>
              )}

              {/* tabs */}
              <div style={tabsBarStyle}>
                {sheets.length === 0 && !sheetsLoading && (
                  <div style={{ color: "#666", padding: "8px 10px" }}>
                    ยังไม่มีชีท (หรือ parse ยังไม่เสร็จ)
                  </div>
                )}

                {sheets.map((sh) => {
                  const active = Number(activeSheetId) === Number(sh.id);
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => setActiveSheetId(sh.id)}
                      style={{ ...tabStyle, ...(active ? tabActiveStyle : {}) }}
                      title={`rows: ${sh.row_count ?? "-"} cols: ${sh.col_count ?? "-"
                        }`}
                    >
                      {sh.sheet_name || `Sheet ${Number(sh.sheet_index) + 1}`}
                    </button>
                  );
                })}
              </div>

              {/* active sheet content */}
              <div style={{ ...cardStyle, marginTop: 10 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div
                    style={{ display: "flex", gap: 8, alignItems: "center" }}
                  >
                    <button
                      type="button"
                      style={btn}
                      onClick={() => setShowSheetEditor((v) => !v)}
                    >
                      {showSheetEditor
                        ? "ซ่อนแก้ชีท/คอลัมน์ ▲"
                        : "แก้ชีท/คอลัมน์ ▼"}
                    </button>

                    {/* ✅ ปุ่มซ่อน/แสดงตาราง (เหมือน Queue) */}
                    <button
                      type="button"
                      style={triBtn}
                      onClick={() => setSheetCollapsed((v) => !v)}
                      title={sheetCollapsed ? "แสดงตาราง" : "ซ่อนตาราง"}
                    >
                      <span
                        style={{
                          ...triIcon,
                          transform: sheetCollapsed
                            ? "rotate(-90deg)"
                            : "rotate(0deg)",
                        }}
                      >
                        ▾
                      </span>
                      {sheetCollapsed ? "แสดงตาราง" : "ซ่อนตาราง"}
                    </button>
                  </div>

                  <div>
                    <div style={cardTitle}>
                      {activeSheet?.sheet_name || "เลือกชีท"}
                    </div>
                    {activeSheet && (
                      <div style={{ fontSize: 12, color: "#666" }}>
                        sheetId: {activeSheet.id} | rows:{" "}
                        {activeSheet.row_count ?? "-"} | cols:{" "}
                        {activeSheet.col_count ?? "-"}
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <label style={{ fontSize: 12, color: "#666" }}>
                      Limit:&nbsp;
                      <select
                        value={rowsLimit}
                        onChange={(e) =>
                          setRowsLimit(Number(e.target.value) || 10)
                        }
                        style={selectSmall}
                      >
                        {[10, 20, 50, 100].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      style={btn}
                      disabled={!activeSheetId || columnsLoading}
                      onClick={() => fetchColumns(activeSheetId)}
                    >
                      {columnsLoading ? "โหลดคอลัมน์..." : "รีเฟรชคอลัมน์"}
                    </button>

                    <button
                      type="button"
                      style={btn}
                      disabled={!activeSheetId || rowsLoading}
                      onClick={() =>
                        fetchSheetRows(activeSheetId, page, rowsLimit)
                      }
                    >
                      {rowsLoading ? "โหลดแถว..." : "รีเฟรชแถว"}
                    </button>
                  </div>
                </div>

                {columnsError && (
                  <div style={{ color: "crimson", marginTop: 8 }}>
                    {columnsError}
                  </div>
                )}
                {rowsError && (
                  <div style={{ color: "crimson", marginTop: 8 }}>
                    {rowsError}
                  </div>
                )}

                {/* ===== NEW: Sheet & Column Editor ===== */}
                {showSheetEditor && (
                  <div
                    style={{
                      marginTop: 10,
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 12,
                    }}
                  >
                    {/* Rename Sheet */}
                    <div style={cardStyle}>
                      <div style={{ ...cardTitle, marginBottom: 6 }}>
                        แก้ชื่อชีท
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <input
                          value={sheetNameDraft}
                          onChange={(e) => setSheetNameDraft(e.target.value)}
                          placeholder="ชื่อชีทใหม่"
                          style={{
                            ...cellInputStyle,
                            height: 40, // ✅ สูงเท่าปุ่ม
                            minWidth: 220,
                            flex: 1, // ✅ ให้ input กินพื้นที่ที่เหลือ
                          }}
                        />

                        <button
                          type="button"
                          style={sheetBtnPrimary}
                          disabled={!activeSheetId || renamingSheet}
                          onClick={renameSheet}
                        >
                          💾{" "}
                          {renamingSheet ? "กำลังบันทึก..." : "บันทึกชื่อชีท"}
                        </button>

                        <button
                          type="button"
                          style={sheetBtnPrimary}
                          disabled={!selectedFileId || creatingSheet}
                          onClick={createSheet}
                        >
                          ➕ {creatingSheet ? "กำลังเพิ่มชีท..." : "เพิ่มชีท"}
                        </button>

                        <button
                          type="button"
                          style={sheetBtnDanger}
                          disabled={
                            !activeSheetId || deletingSheet || deletingAllSheets
                          }
                          onClick={() => deleteActiveSheet({ all: false })}
                        >
                          🗑️ {deletingSheet ? "กำลังลบ..." : "ลบชีทนี้"}
                        </button>

                        <button
                          type="button"
                          style={sheetBtnDanger}
                          disabled={
                            !selectedFileId ||
                            sheets.length === 0 ||
                            deletingAllSheets ||
                            deletingSheet
                          }
                          onClick={() => deleteActiveSheet({ all: true })}
                        >
                          🧨{" "}
                          {deletingAllSheets
                            ? "กำลังลบทั้งหมด..."
                            : "ลบชีททั้งหมด"}
                        </button>
                      </div>

                      <div
                        style={{ fontSize: 12, color: "#666", marginTop: 6 }}
                      >
                        ใช้ API: PUT /api/sheets/:sheetId
                      </div>
                    </div>

                    {/* Columns Editor */}
                    <div style={cardStyle}>
                      <div style={{ ...cardTitle, marginBottom: 6 }}>
                        แก้คอลัมน์
                      </div>

                      {/* Add column */}
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <input
                          value={newColName}
                          onChange={(e) => setNewColName(e.target.value)}
                          placeholder="ชื่อคอลัมน์ใหม่"
                          style={{ ...cellInputStyle, minWidth: 160 }}
                        />
                        {/* <input
        value={newColType}
        onChange={(e) => setNewColType(e.target.value)}
        placeholder="data_type (optional)"
        style={{ ...cellInputStyle, minWidth: 140 }}
      /> */}
                        <button
                          type="button"
                          style={btnPrimary}
                          disabled={!activeSheetId || addingCol}
                          onClick={addColumn}
                        >
                          {addingCol ? "กำลังเพิ่ม..." : "เพิ่มคอลัมน์"}
                        </button>
                      </div>

                      <hr
                        style={{
                          border: "none",
                          borderTop: "1px solid #eee",
                          margin: "10px 0",
                        }}
                      />

                      {/* Rename column */}
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <select
                          value={renameColId}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRenameColId(v);
                            const c = columns.find(
                              (x) => String(x.id) === String(v)
                            );
                            setRenameColNewName(c?.column_name || "");
                            setRenameColType(c?.data_type || "");
                          }}
                          style={{ ...selectSmall, minWidth: 200 }}
                        >
                          <option value="">
                            -- เลือกคอลัมน์ที่จะเปลี่ยนชื่อ --
                          </option>
                          {columns
                            .slice()
                            .sort(
                              (a, b) =>
                                (a.column_index ?? 0) - (b.column_index ?? 0)
                            )
                            .map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                [{c.column_index}] {c.column_name}
                              </option>
                            ))}
                        </select>

                        <input
                          value={renameColNewName}
                          onChange={(e) => setRenameColNewName(e.target.value)}
                          placeholder="ชื่อใหม่"
                          style={{ ...cellInputStyle, minWidth: 160 }}
                        />

                        {/* <input
        value={renameColType}
        onChange={(e) => setRenameColType(e.target.value)}
        placeholder="data_type (optional)"
        style={{ ...cellInputStyle, minWidth: 140 }}
      /> */}

                        <button
                          type="button"
                          style={btnPrimary}
                          disabled={
                            !activeSheetId || !renameColId || renamingCol
                          }
                          onClick={renameColumn}
                          title="จะ migrate key ใน row_data ให้ด้วย (rename_in_rows=true)"
                        >
                          {renamingCol
                            ? "กำลังบันทึก..."
                            : "เปลี่ยนชื่อคอลัมน์"}
                        </button>
                      </div>

                      <hr
                        style={{
                          border: "none",
                          borderTop: "1px solid #eee",
                          margin: "10px 0",
                        }}
                      />

                      {/* Delete column */}
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <select
                          value={deleteColId}
                          onChange={(e) => setDeleteColId(e.target.value)}
                          style={{ ...selectSmall, minWidth: 240 }}
                        >
                          <option value="">-- เลือกคอลัมน์ที่จะลบ --</option>
                          {columns
                            .slice()
                            .sort(
                              (a, b) =>
                                (a.column_index ?? 0) - (b.column_index ?? 0)
                            )
                            .map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                [{c.column_index}] {c.column_name}
                              </option>
                            ))}
                        </select>

                        <button
                          type="button"
                          style={btnDanger}
                          disabled={
                            !activeSheetId || !deleteColId || deletingCol
                          }
                          onClick={deleteColumn}
                        >
                          {deletingCol ? "กำลังลบ..." : "ลบคอลัมน์"}
                        </button>
                      </div>

                      <div
                        style={{ fontSize: 12, color: "#666", marginTop: 6 }}
                      >
                        ใช้ API: POST /columns, PATCH /columns/:colId, DELETE
                        /columns/:colId
                      </div>
                    </div>
                  </div>
                )}

                {/* ✅ SHEET TABLE (ซ่อน/แสดงได้) */}
                {sheetCollapsed ? (
                  <div style={{ color: "#666", padding: "10px 6px" }}>
                    ตารางถูกซ่อนอยู่ (กด “แสดงตาราง” เพื่อเปิด)
                  </div>
                ) : (
                  <>
                    <div style={{ marginTop: 10, overflowX: "auto" }}>
                      {columnsLoading || rowsLoading ? (
                        <div style={{ padding: 10, color: "#666" }}>
                          กำลังโหลดข้อมูล...
                        </div>
                      ) : tableHeaders.length === 0 ? (
                        <div style={{ padding: 10, color: "#666" }}>
                          ไม่มีคอลัมน์
                        </div>
                      ) : (
                        <table style={excelTable}>
                          <thead>
                            <tr>
                              {tableHeaders.map((h) => (
                                <th key={`hdr-${h}`} style={excelHeaderTh}>
                                  <div style={excelHeaderCell}>
                                    <span>{h}</span>
                                    <span style={excelFilterIcon}>▾</span>
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>

                          <tbody>
                            {sheetRows.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={tableHeaders.length}
                                  style={excelTd}
                                >
                                  ไม่มีข้อมูล
                                </td>
                              </tr>
                            ) : (
                              sheetRows.map((r) => {
                                const obj = getRowObj(r);

                                return (
                                  <tr key={r.row_index}>
                                    {tableHeaders.map((h) => {
                                      const isEditing =
                                        editingCell?.row_index ===
                                        r.row_index &&
                                        editingCell?.col_name === h;

                                      const cellKey = getCellKey(
                                        r.row_index,
                                        h
                                      );
                                      const isDirty = Boolean(
                                        dirtyCells[cellKey]
                                      );

                                      const displayValue = getCellDisplayValue(
                                        r.row_index,
                                        h,
                                        obj?.[h]
                                      );

                                      const tdStyle = {
                                        ...excelTd,
                                        ...(isEditing ? excelTdEditing : {}),
                                        ...(isDirty ? excelTdDirty : {}),
                                      };

                                      return (
                                        <td
                                          key={`${r.row_index}-${h}`}
                                          style={tdStyle}
                                          onClick={() => {
                                            if (!isEditing) {
                                              startEditCell(
                                                r.row_index,
                                                h,
                                                obj?.[h]
                                              );
                                            }
                                          }}
                                          title="คลิ๊กเพื่อแก้"
                                        >
                                          {isEditing ? (
                                            <input
                                              autoFocus
                                              value={cellDraft}
                                              onChange={(e) =>
                                                setCellDraft(e.target.value)
                                              }
                                              style={cellInputStyle}
                                              onClick={(e) =>
                                                e.stopPropagation()
                                              }
                                              onBlur={() =>
                                                commitCellDraft({
                                                  sheetId:
                                                    Number(activeSheetId),
                                                  row_index: r.row_index,
                                                  col_name: h,
                                                })
                                              }
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                  commitCellDraft({
                                                    sheetId:
                                                      Number(activeSheetId),
                                                    row_index: r.row_index,
                                                    col_name: h,
                                                  });
                                                }
                                                if (e.key === "Escape")
                                                  cancelEditCell();
                                              }}
                                            />
                                          ) : (
                                            displayValue
                                          )}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      )}
                    </div>

                    {/* ✅ pagination (ซ่อนพร้อมตาราง) */}
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        marginTop: 8,
                        alignItems: "center",
                      }}
                    >
                      <button
                        style={btn}
                        disabled={page === 1 || rowsLoading || !activeSheetId}
                        onClick={() => {
                          const next = Math.max(1, page - 1);
                          setPage(next);
                          fetchSheetRows(activeSheetId, next, rowsLimit);
                        }}
                        type="button"
                      >
                        ◀ ก่อนหน้า
                      </button>

                      <span style={{ color: "#666", fontSize: 12 }}>
                        หน้า {page} (limit {rowsLimit})
                      </span>

                      <button
                        style={btn}
                        disabled={!rowsHasMore || rowsLoading || !activeSheetId}
                        onClick={() => {
                          const next = page + 1;
                          setPage(next);
                          fetchSheetRows(activeSheetId, next, rowsLimit);
                        }}
                        type="button"
                      >
                        ถัดไป ▶
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ===== STYLES =====

const btn = {
  border: "1px solid #ddd",
  background: "#fff",
  padding: "7px 10px",
  borderRadius: 10,
  cursor: "pointer",
};

const btnPrimary = {
  ...btn,
  border: "1px solid #111",
  background: "#111",
  color: "#fff",
};

const btnDanger = {
  ...btn,
  border: "1px solid #b42318",
  background: "#b42318",
  color: "#fff",
};

// ✅ ปุ่ม action ใน Sheet Editor ให้เท่ากันทั้งหมด
const sheetActionBtnBase = {
  height: 40,
  padding: "0 14px",
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 450,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  lineHeight: "40px",
  whiteSpace: "nowrap",
  minWidth: 120, // ✅ ทำให้ปุ่มกว้างใกล้เคียงกัน
  cursor: "pointer",
};

const sheetBtn = {
  ...btn,
  ...sheetActionBtnBase,
};

const sheetBtnPrimary = {
  ...btnPrimary,
  ...sheetActionBtnBase,
};

const sheetBtnDanger = {
  ...btnDanger,
  ...sheetActionBtnBase,
};

const triBtn = {
  border: "1px solid #ddd",
  background: "#fff",
  borderRadius: 10,
  padding: "6px 10px",
  cursor: "pointer",
  fontSize: 13,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
};

const triIcon = {
  display: "inline-block",
  transition: "transform 160ms ease",
  fontSize: 14,
  lineHeight: "14px",
};

const loadingOverlay = {
  position: "fixed",
  inset: 0,
  background: "rgba(250,250,250,0.72)",
  backdropFilter: "blur(6px)",
  WebkitBackdropFilter: "blur(6px)",
  zIndex: 9999,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
};

const loadingCard = {
  width: "min(420px, 92vw)",
  borderRadius: 18,
  background: "#fff",
  border: "1px solid rgba(0,0,0,0.08)",
  boxShadow: "0 12px 40px rgba(0,0,0,0.10)",
  padding: "18px 18px 16px",
  animation: "popIn 160ms ease-out",
  textAlign: "center",
};

const loadingIconWrap = {
  position: "relative",
  width: 72,
  height: 72,
  margin: "4px auto 10px",
  display: "grid",
  placeItems: "center",
};

const loadingSpinner = {
  width: 56,
  height: 56,
  borderRadius: "50%",
  border: "4px solid rgba(0,0,0,0.10)",
  borderTopColor: "rgba(0,0,0,0.85)",
  animation: "spin 0.9s linear infinite",
};

const loadingSparkle = {
  position: "absolute",
  right: 2,
  top: 2,
  fontSize: 18,
  animation: "floaty 1.2s ease-in-out infinite",
};

const loadingTitle = {
  fontWeight: 800,
  fontSize: 16,
  color: "#111",
  marginTop: 4,
};

const loadingSub = {
  fontSize: 13,
  color: "#666",
  marginTop: 6,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
};

const loadingHint = {
  fontSize: 12,
  color: "#888",
  marginTop: 8,
};

const dotBounceWrap = {
  display: "inline-flex",
  gap: 4,
  marginLeft: 2,
};

const dotBounce = {
  display: "inline-block",
  animation: "bounceDot 650ms ease-in-out infinite",
};

const panelStyle = {
  border: "1px solid #e6e6e6",
  background: "#fff",
  borderRadius: 12,
  padding: 14,
  boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
};

const panelHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "center",
  marginBottom: 10,
};

const cardStyle = {
  border: "1px solid #eee",
  borderRadius: 12,
  padding: 12,
  background: "#fff",
};

const cardTitle = {
  fontWeight: 700,
  marginBottom: 8,
};

const tabsBarStyle = {
  display: "flex",
  gap: 6,
  padding: 6,
  border: "1px solid #eee",
  borderRadius: 12,
  background: "#fff",
  overflowX: "auto",
  marginTop: 8,
};

const tabStyle = {
  border: "1px solid #ddd",
  background: "#f8f8f8",
  borderRadius: 10,
  padding: "6px 10px",
  cursor: "pointer",
  whiteSpace: "nowrap",
  fontSize: 13,
};

const tabActiveStyle = {
  background: "#fff",
  borderColor: "#999",
  fontWeight: 700,
};

const excelTable = {
  width: "100%",
  tableLayout: "auto", // ❗ เปลี่ยนจาก fixed → auto
  borderCollapse: "collapse",
  fontSize: 13,
};

const excelTh = {
  position: "sticky",
  top: 0,
  background: "#f3f3f3",
  border: "1px solid #e1e1e1",
  padding: "8px 10px",
  textAlign: "left",
};

const excelTd = {
  border: "1px solid #eaeaea",
  padding: "8px 10px",
  verticalAlign: "top",
  wordBreak: "break-word",
  cursor: "text",
};

const excelTdEditing = {
  outline: "2px solid rgba(11,95,255,0.35)",
  outlineOffset: "-2px",
};

const excelTdDirty = {
  background: "rgba(255, 229, 100, 0.20)",
};

const cellInputStyle = {
  width: "100%",
  minWidth: 120,
  height: 40, // ✅ ใส่ตรงนี้ได้เลยแทนใส่เฉพาะจุด
  border: "1px solid #ddd",
  borderRadius: 12,
  padding: "0 12px",
  fontSize: 13,
  outline: "none",
  background: "#fff",
};

const selectStyle = {
  width: "100%",
  border: "1px solid #ddd",
  borderRadius: 10,
  padding: "8px 10px",
  background: "#fff",
};

const selectSmall = {
  border: "1px solid #ddd",
  borderRadius: 10,
  padding: "6px 8px",
  background: "#fff",
};

const successIconWrap = {
  position: "relative",
  width: 72,
  height: 72,
  margin: "4px auto 10px",
  display: "grid",
  placeItems: "center",
};

const successCircle = {
  width: 56,
  height: 56,
  borderRadius: "50%",
  border: "3px solid rgba(0,0,0,0.10)",
  display: "grid",
  placeItems: "center",
  background: "rgba(0,0,0,0.02)",
  animation: "popIn 160ms ease-out",
};

const successCheck = {
  fontSize: 28,
  fontWeight: 900,
  lineHeight: "28px",
  animation: "checkPop 420ms cubic-bezier(.2,1.4,.3,1) forwards",
  transform: "scale(0.6)",
  opacity: 0,
};

const successSparkle = {
  position: "absolute",
  right: 2,
  top: 2,
  fontSize: 18,
  animation: "floaty 1.2s ease-in-out infinite",
};

const CuteSuccessOverlay = ({
  text = "สำเร็จแล้ว ✅",
  minimized = false,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // ✅ โหมดขวาบน (ไม่บล็อคคลิกหน้าอื่น)
  if (minimized) {
    return (
      <div
        style={{
          position: "fixed",
          top: 12,
          right: 12,
          zIndex: 9999,
          pointerEvents: "none", // ✅ ให้คลิกทะลุพื้นที่ว่าง
        }}
      >
        <div
          style={{
            pointerEvents: "auto", // ✅ แต่ “ปุ่มปิด” กดได้
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 12px",
            borderRadius: 14,
            background: "rgba(255,255,255,0.92)",
            border: "1px solid rgba(0,0,0,0.10)",
            boxShadow: "0 10px 28px rgba(0,0,0,0.12)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
          }}
        >
          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: 999,
              border: "2px solid rgba(0,0,0,0.10)",
              display: "grid",
              placeItems: "center",
              fontWeight: 900,
            }}
          >
            ✓
          </div>

          <div style={{ fontSize: 13, fontWeight: 700, color: "#111" }}>
            {text}
          </div>

          <button
            type="button"
            onClick={() => onClose?.()}
            style={{
              marginLeft: 6,
              border: "1px solid #ddd",
              background: "#fff",
              borderRadius: 10,
              padding: "6px 10px",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            ปิด
          </button>
        </div>
      </div>
    );
  }

  // ✅ โหมดใหญ่เดิม (กดปิดเองได้)
  return (
    <div style={loadingOverlay} onClick={() => onClose?.()}>
      <div style={loadingCard} onClick={(e) => e.stopPropagation()}>
        <div style={successIconWrap}>
          <div style={successCircle}>
            <div style={successCheck}>✓</div>
          </div>
          <div style={successSparkle}>✨</div>
        </div>

        <div style={loadingTitle}>{text}</div>

        <div style={loadingSub}>
          เรียบร้อยแล้ว
          <span style={dotBounceWrap}>
            <span style={{ ...dotBounce, animationDelay: "0ms" }}>•</span>
            <span style={{ ...dotBounce, animationDelay: "150ms" }}>•</span>
            <span style={{ ...dotBounce, animationDelay: "300ms" }}>•</span>
          </span>
        </div>

        <div
          style={{ marginTop: 12, display: "flex", justifyContent: "center" }}
        >
          <button style={btnPrimary} type="button" onClick={() => onClose?.()}>
            ปิด
          </button>
        </div>

        <style>
          {`
            @keyframes checkPop {
              0% { transform: scale(0.6); opacity: 0; }
              60% { transform: scale(1.12); opacity: 1; }
              100% { transform: scale(1); opacity: 1; }
            }
          `}
        </style>
      </div>
    </div>
  );
};

const statusPill = (status) => {
  const base = {
    display: "inline-block",
    padding: "3px 8px",
    borderRadius: 999,
    fontSize: 12,
    border: "1px solid #ddd",
    background: "#fff",
  };
  if (status === "approved") return { ...base, borderColor: "#1a7f37" };
  if (status === "rejected") return { ...base, borderColor: "#b42318" };
  if (status === "edited") return { ...base, borderColor: "#0b5fff" };
  if (status === "pending") return { ...base, borderColor: "#999" };
  return base;
};

const excelHeaderTh = {
  position: "sticky",
  top: 0,
  zIndex: 2,
  background: "#eaeaea",
  color: "#000",
  border: "1px solid #ddd",
  padding: "6px 10px",
  textAlign: "left",
  whiteSpace: "nowrap",
};

const excelHeaderCell = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
};

const excelFilterIcon = {
  display: "inline-flex",
  width: 18,
  height: 18,
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid rgba(0,0,0,0.25)",
  borderRadius: 4,
  background: "#fff",
  fontSize: 12,
  lineHeight: "12px",
};

const CuteLoadingOverlay = ({
  text = "กำลังทำงาน...",
  minimized = false,
  onMinimize,
}) => {
  // ✅ โหมดมุมขวาบน (คลิกทะลุ)
  if (minimized) {
    return (
      <div
        style={{
          position: "fixed",
          top: 12,
          right: 12,
          zIndex: 9999,
          pointerEvents: "none", // ✅ สำคัญ: คลิกทะลุได้
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 18px",
            borderRadius: 14,
            background: "rgba(255,255,255,0.92)",
            border: "1px solid rgba(0,0,0,0.10)",
            boxShadow: "0 10px 28px rgba(0,0,0,0.12)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              border: "3px solid rgba(0,0,0,0.12)",
              borderTopColor: "rgba(0,0,0,0.85)",
              animation: "spin 0.9s linear infinite",
            }}
          />
          <div style={{ fontSize: 13, fontWeight: 700, color: "#111" }}>
            {text}
          </div>

          <style>
            {`
              @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}
          </style>
        </div>
      </div>
    );
  }

  // ✅ โหมด overlay เต็มจอ (คลิก “พื้นที่ว่าง” แล้วย่อ)
  return (
    <div
      style={loadingOverlay}
      onClick={() => onMinimize?.()} // ✅ คลิกพื้นหลังเพื่อย่อ
    >
      <div
        style={loadingCard}
        onClick={(e) => e.stopPropagation()} // ✅ คลิกในกล่องไม่ย่อ
      >
        <div style={loadingIconWrap}>
          <div style={loadingSpinner} />
          <div style={loadingSparkle}>✨</div>
        </div>

        <div style={loadingTitle}>{text}</div>

        <div style={loadingSub}>
          คลิกพื้นที่ว่างเพื่อย่อ
          <span style={dotBounceWrap}>
            <span style={{ ...dotBounce, animationDelay: "0ms" }}>•</span>
            <span style={{ ...dotBounce, animationDelay: "150ms" }}>•</span>
            <span style={{ ...dotBounce, animationDelay: "300ms" }}>•</span>
          </span>
        </div>

        <div style={loadingHint}>ระบบกำลังทำงานอยู่ (ย่อได้)</div>

        <style>
          {`
            @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            @keyframes floaty { 0%,100% { transform: translateY(0px); opacity: 0.9; } 50% { transform: translateY(-6px); opacity: 1; } }
            @keyframes bounceDot { 0%,100% { transform: translateY(0px); opacity: 0.6; } 50% { transform: translateY(-6px); opacity: 1; } }
            @keyframes popIn { from { transform: scale(0.98); opacity: 0; } to { transform: scale(1); opacity: 1; } }
          `}
        </style>
      </div>
    </div>
  );
};

export default LeadGroupReviewPage;