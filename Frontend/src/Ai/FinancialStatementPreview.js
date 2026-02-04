import React from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "./FinancialPreview.css";

// =========================================================
// 1. REPORT_TEXT
// =========================================================
export const REPORT_TEXT = {
    AUDITOR_HEADER: "รายงานของผู้สอบบัญชีรับอนุญาต",
    TO_SHAREHOLDERS: (companyName) => `เสนอ ผู้ถือหุ้นของ ${companyName}`,

    OPINION_TITLE: "ความเห็น",
    OPINION_BODY_1: (companyName, dateText) =>
        `ข้าพเจ้าได้ตรวจสอบงบการเงินของ ${companyName} (บริษัท) ซึ่งประกอบด้วยงบแสดงฐานะการเงิน ${dateText} งบกำไรขาดทุนและงบการเปลี่ยนแปลงส่วนของผู้ถือหุ้นสำหรับปีสิ้นสุดวันเดียวกัน และหมายเหตุประกอบงบการเงิน รวมถึงสรุปนโยบายการบัญชีที่สำคัญ`,
    OPINION_BODY_2: (companyName, dateText) =>
        `ข้าพเจ้าเห็นว่า งบการเงินข้างต้นนี้แสดงฐานะการเงินของ ${companyName} ${dateText} และผลการดำเนินงานสำหรับปีสิ้นสุดวันเดียวกันโดยถูกต้องตามที่ควรในสาระสำคัญตามมาตรฐานการรายงานทางการเงินสำหรับกิจการที่ไม่มีส่วนได้เสียสาธารณะ`,

    BASIS_TITLE: "เกณฑ์ในการแสดงความเห็น",
    BASIS_BODY_1:
        "ข้าพเจ้าได้ปฏิบัติงานตรวจสอบตามมาตรฐานการสอบบัญชี ความรับผิดชอบของข้าพเจ้าได้กล่าวไว้ในวรรคความรับผิดชอบของผู้สอบบัญชีต่อการตรวจสอบงบการเงินในรายงานของข้าพเจ้า",
    BASIS_BODY_2:
        "ข้าพเจ้ามีความเป็นอิสระจากบริษัทตามประมวลจรรยาบรรณของผู้ประกอบวิชาชีพบัญชี ข้าพเจ้าเชื่อว่าหลักฐานการสอบบัญชีที่ข้าพเจ้าได้รับเพียงพอและเหมาะสมเพื่อใช้เป็นเกณฑ์ในการแสดงความเห็นของข้าพเจ้า",

    // สำหรับท้ายงบฐานะการเงิน (กรรมการ)
    SIGNATURE_NAME: "(นายชื่อจอง กรมสรรพากร)",
    SIGNATURE_POSITION: "ผู้สอบบัญชีรับอนุญาต",

    FOOTER_NOTE_1:
        "ข้อมูลในงบการเงินนี้ได้จัดทำขึ้นอย่างถูกต้องครบถ้วนตามความเป็นจริง และตามหลักมาตรฐานการบัญชี",
    FOOTER_NOTE_2: "หมายเหตุประกอบงบการเงินเป็นส่วนหนึ่งของงบการเงินนี้",

    // ===== หัวกระดาษบริษัทผู้สอบ/สำนักงาน =====
    FIRM_NAME: "บริษัท ไทย แทคซ แอนด ลอว จำกัด",
    FIRM_ADDRESS_LINE1:
        "677/4 ซอยพิบูลอุปถัมภ แขวงสามเสนนอก เขตหวยขวาง กรุงเทพมหานคร 10310",
    FIRM_ADDRESS_LINE2: "โทร.022769968 Email: oaoffice1984@gmail.com",

    // ===== หัวข้อเพิ่มในรายงานผู้สอบ =====
    MANAGEMENT_RESP_TITLE: "ความรับผิดชอบของผู้บริหารต่องบการเงิน",
    MANAGEMENT_RESP_BODY:
        "ผู้บริหารมีหน้าที่รับผิดชอบในการจัดทำและนำเสนองบการเงินเหล่านี้โดยถูกต้องตามที่ควรตามมาตรฐานการรายงานทางการเงินสำหรับกิจการที่ไม่มีส่วนได้เสียสาธารณะ และรับผิดชอบเกี่ยวกับการควบคุมภายในที่ผู้บริหารพิจารณาว่าจำเป็นเพื่อให้สามารถจัดทำงบการเงินที่ปราศจากการแสดงข้อมูลที่ขัดต่อข้อเท็จจริงอันเป็นสาระสำคัญไม่ว่าจะเกิดจากการทุจริตหรือข้อผิดพลาด ...",

    AUDITOR_RESP_TITLE: "ความรับผิดชอบของผู้สอบบัญชีต่อการตรวจสอบงบการเงิน",
    AUDITOR_RESP_BODY:
        "การตรวจสอบของข้าพเจ้ามีวัตถุประสงค์เพื่อให้ได้ความเชื่อมั่นอย่างสมเหตุสมผลว่างบการเงินโดยรวมปราศจากการแสดงข้อมูลที่ขัดต่อข้อเท็จจริงอันเป็นสาระสำคัญหรือไม่ ...",

    // ===== ลายเซ็นรายงานผู้สอบจริง =====
    SIGNATURE_AUDITOR_NAME: "(นางสาวนพมาศ สหเกียรติมนตรี)",
    SIGNATURE_LICENSE: "เลขทะเบียน 6399",
    SIGNATURE_FIRM_EN: "Thai Tax & Law Company Limited",
    SIGNATURE_CITY: "กรุงเทพมหานคร",
};

// =========================================================
// 2. Helper Functions
// =========================================================
const loadFont = async (path) => {
    try {
        const response = await fetch(path);
        if (!response.ok) throw new Error(`หาไฟล์ไม่เจอ: ${path}`);
        const blob = await response.blob();
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result.split(",")[1]);
            reader.readAsDataURL(blob);
        });
    } catch (e) {
        console.error(e);
        return null;
    }
};

const fmt = (n) =>
    n === undefined || n === null
        ? ""
        : Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2 });

const safeText = (val, defaultText) =>
    typeof val === "string" && val.trim() !== "" ? val : defaultText;

const getThaiDate = (dateString) => {
    if (!dateString) return "ณ วันที่ -";
    const date = new Date(dateString);
    const day = date.getDate();
    const month = date.toLocaleDateString("th-TH", { month: "long" });
    const year = date.getFullYear() + 543;
    return `ณ วันที่ ${day} ${month} ${year}`;
};

// =========================================================
// 3. generateBalanceSheetPDF
// =========================================================
export const generateBalanceSheetPDF = async (
    data,
    companyName = "บริษัท ตัวอย่าง จำกัด",
    options = { mode: "download" } // mode: "download" | "preview"
) => {
    const doc = new jsPDF();
    let activeFont = "helvetica";

    // --- โหลดฟอนต์ ---
    try {
        const [fontNormal, fontBold] = await Promise.all([
            loadFont("/fonts/THSarabun/THSarabunNew.ttf"),
            loadFont("/fonts/THSarabun/THSarabunNew Bold.ttf"),
        ]);

        if (fontNormal) {
            doc.addFileToVFS("THSarabun.ttf", fontNormal);
            doc.addFont("THSarabun.ttf", "THSarabun", "normal");
            activeFont = "THSarabun";
        }
        if (fontBold) {
            doc.addFileToVFS("THSarabun-Bold.ttf", fontBold);
            doc.addFont("THSarabun-Bold.ttf", "THSarabun", "bold");
        }
        doc.setFont("THSarabun", "normal");
    } catch (err) {
        console.error("Font Error:", err);
        alert("เกิดข้อผิดพลาดในการโหลดฟอนต์ (ตรวจสอบโฟลเดอร์ /public/fonts)");
    }

    // --- Prepare Data ---
    const dateObj = new Date(data.meta?.report_date || new Date());
    const dayNum = dateObj.getDate();
    const monthThai = dateObj.toLocaleDateString("th-TH", { month: "long" });
    const yearBE = dateObj.getFullYear() + 543;
    const yearStr = String(yearBE);
    const reportDateText = `ณ วันที่ ${dayNum} ${monthThai} ${yearBE}`;
    const coverDateText = `${dayNum} ${monthThai} ${yearBE}`;

    // ===== Header for auditor report (repeat) =====
    const drawFirmHeader = () => {
        doc.setFont("THSarabun", "normal");
        doc.setFontSize(14);
        doc.text(REPORT_TEXT.FIRM_NAME, 20, 15);
        doc.setFontSize(11);
        doc.text(REPORT_TEXT.FIRM_ADDRESS_LINE1, 20, 21);
        doc.text(REPORT_TEXT.FIRM_ADDRESS_LINE2, 20, 27);

        doc.setLineWidth(0.2);
        doc.line(20, 30, 195, 30);
    };

    // ===== Writer Utils (สำหรับหน้า Auditor Report แบบไม่เพิ่มหน้า) =====
    const LEFT = 20;
    const MAX_W = 170;

    const writeTitle = (text, y, fontSize = 16) => {
        doc.setFont("THSarabun", "bold");
        doc.setFontSize(fontSize);
        doc.text(text, LEFT, y);
        return y + 8;
    };

    // ✅ เขียน paragraph ให้ “พอดีพื้นที่” โดยลด fontSize/lineHeight อัตโนมัติ
    const writeParagraphFit = ({
        text,
        y,
        maxY,
        fontSizeStart = 14,
        minFontSize = 10,
        lineHeightStart = 7,
        minLineHeight = 5.2,
        extraGap = 6,
    }) => {
        if (!text) return { y, usedFontSize: fontSizeStart, usedLineHeight: lineHeightStart };

        // ลองลด fontSize ก่อน ถ้ายังไม่พอค่อยลด lineHeight
        let fontSize = fontSizeStart;
        let lineHeight = lineHeightStart;

        const calcHeight = (fs, lh) => {
            doc.setFont("THSarabun", "normal");
            doc.setFontSize(fs);
            const lines = doc.splitTextToSize(text, MAX_W);
            const height = lines.length * lh + extraGap;
            return { lines, height };
        };

        let best = null;

        while (fontSize >= minFontSize) {
            const { lines, height } = calcHeight(fontSize, lineHeight);
            if (y + height <= maxY) {
                best = { lines, fontSize, lineHeight };
                break;
            }
            fontSize -= 0.5;
        }

        if (!best) {
            // ลด lineHeight ช่วยอีกขั้น
            fontSize = Math.max(minFontSize, fontSizeStart - 2);
            lineHeight = lineHeightStart;

            while (lineHeight >= minLineHeight) {
                const { lines, height } = calcHeight(fontSize, lineHeight);
                if (y + height <= maxY) {
                    best = { lines, fontSize, lineHeight };
                    break;
                }
                lineHeight -= 0.2;
            }
        }

        // ถ้ายังไม่พอจริง ๆ ให้ตัดท้าย (กันทับลายเซ็น)
        if (!best) {
            doc.setFont("THSarabun", "normal");
            doc.setFontSize(minFontSize);
            const lines = doc.splitTextToSize(text, MAX_W);
            const maxLines = Math.floor((maxY - y - extraGap) / minLineHeight);
            const safeLines = lines.slice(0, Math.max(0, maxLines));

            best = { lines: safeLines, fontSize: minFontSize, lineHeight: minLineHeight };
        }

        doc.setFont("THSarabun", "normal");
        doc.setFontSize(best.fontSize);
        for (const line of best.lines) {
            if (y > maxY) break;
            doc.text(line, LEFT, y);
            y += best.lineHeight;
        }
        y += extraGap;

        return { y, usedFontSize: best.fontSize, usedLineHeight: best.lineHeight };
    };

    // ====================== PAGE 1: COVER ======================
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(2.1);
    doc.line(28, 15, 28, 130);
    doc.setLineWidth(0.7);
    doc.line(28, 15, 180, 15);

    doc.setFont("THSarabun", "normal");
    doc.setFontSize(20);
    doc.text(companyName, 35, 50);
    doc.text("รายงานของผู้สอบบัญชีรับอนุญาต และงบการเงิน", 35, 62);
    doc.text(`สำหรับปี สิ้นสุดวันที่ ${coverDateText}`, 35, 74);

    // ====================== PAGE 2: AUDITOR REPORT (FORCE 1 PAGE, NO NEW PAGE) ======================
    doc.addPage();
    drawFirmHeader();

    // ✅ กำหนดโซนเนื้อหา + โซนลายเซ็น (กันล้น)
    const CONTENT_TOP = 42;
    const SIGN_TOP = 240; // เริ่มบล็อคลายเซ็น
    const CONTENT_MAX_Y = SIGN_TOP - 8;

    let y = CONTENT_TOP;

    doc.setFont("THSarabun", "bold");
    doc.setFontSize(18);
    doc.text(REPORT_TEXT.AUDITOR_HEADER, LEFT, y);
    y += 10;

    doc.setFont("THSarabun", "normal");
    doc.setFontSize(14);
    doc.text(REPORT_TEXT.TO_SHAREHOLDERS(companyName), LEFT, y);
    y += 12;

    // --- ความเห็น ---
    y = writeTitle(REPORT_TEXT.OPINION_TITLE, y, 16);
    ({ y } = writeParagraphFit({
        text: REPORT_TEXT.OPINION_BODY_1(companyName, reportDateText),
        y,
        maxY: CONTENT_MAX_Y,
    }));
    ({ y } = writeParagraphFit({
        text: REPORT_TEXT.OPINION_BODY_2(companyName, reportDateText),
        y,
        maxY: CONTENT_MAX_Y,
    }));

    // --- เกณฑ์ ---
    y = writeTitle(REPORT_TEXT.BASIS_TITLE, y, 16);
    ({ y } = writeParagraphFit({ text: REPORT_TEXT.BASIS_BODY_1, y, maxY: CONTENT_MAX_Y }));
    ({ y } = writeParagraphFit({ text: REPORT_TEXT.BASIS_BODY_2, y, maxY: CONTENT_MAX_Y }));

    // --- ความรับผิดชอบผู้บริหาร ---
    y = writeTitle(REPORT_TEXT.MANAGEMENT_RESP_TITLE, y, 16);
    ({ y } = writeParagraphFit({
        text: REPORT_TEXT.MANAGEMENT_RESP_BODY,
        y,
        maxY: CONTENT_MAX_Y,
        fontSizeStart: 16, // ลดเริ่มต้นนิดนึงกันล้น
    }));

    // --- ความรับผิดชอบผู้สอบบัญชี ---
    y = writeTitle(REPORT_TEXT.AUDITOR_RESP_TITLE, y, 16);
    ({ y } = writeParagraphFit({
        text: REPORT_TEXT.AUDITOR_RESP_BODY,
        y,
        maxY: CONTENT_MAX_Y,
        fontSizeStart: 13,
    }));

    // ✅ ลายเซ็น (ยึดล่างหน้า ไม่ให้โดนข้อความทับ)
    doc.setFont("THSarabun", "normal");
    doc.setFontSize(14);
    doc.text(REPORT_TEXT.SIGNATURE_AUDITOR_NAME, 105, SIGN_TOP, { align: "center" });
    doc.text(REPORT_TEXT.SIGNATURE_POSITION, 105, SIGN_TOP + 7, { align: "center" });
    doc.text(REPORT_TEXT.SIGNATURE_LICENSE, 105, SIGN_TOP + 14, { align: "center" });
    doc.text(REPORT_TEXT.SIGNATURE_FIRM_EN, 105, SIGN_TOP + 21, { align: "center" });
    doc.text(REPORT_TEXT.SIGNATURE_CITY, 105, SIGN_TOP + 28, { align: "center" });
    doc.text(`วันที่ ${dayNum} ${monthThai} ${yearBE}`, 105, SIGN_TOP + 35, { align: "center" });

    // ====================== PAGE 3: ASSETS ======================
    doc.addPage();

    doc.setFont("THSarabun", "bold");
    doc.setFontSize(18);
    doc.text(companyName, 20, 22);
    doc.setFontSize(16);
    doc.text("งบแสดงฐานะการเงิน", 20, 30);
    doc.setFont("THSarabun", "normal");
    doc.setFontSize(14);
    doc.text(reportDateText, 20, 38);
    doc.text(`(หน่วย: ${data.meta?.unit || "บาท"})`, 195, 45, { align: "right" });

    const startYTable = 55;
    doc.setFontSize(12);
    doc.setFont("THSarabun", "bold");
    doc.text("หมายเหตุ", 140, startYTable, { align: "center" });
    doc.text(yearStr, 193, startYTable, { align: "right" });
    doc.setLineWidth(0.5);
    doc.line(136, startYTable + 2, 144, startYTable + 2);
    doc.line(187, startYTable + 2, 194, startYTable + 2);

    const assetsTableBody = [];
    const addSection = (text) =>
        assetsTableBody.push([{ content: text, styles: { fontStyle: "bold", fontSize: 12 } }, "", ""]);
    const addSubSection = (text) =>
        assetsTableBody.push([
            { content: text, styles: { fontStyle: "bold", fontSize: 11, cellPadding: { left: 5 } } },
            "",
            "",
        ]);
    const addItem = (item) =>
        assetsTableBody.push([
            { content: item.name || "", styles: { cellPadding: { left: 10 } } },
            item.note ?? "", // ✅ เผื่อฐานข้อมูลมี note
            { content: fmt(item.amount_current), styles: { halign: "right" } },
        ]);
    const addTotal = (text, val) =>
        assetsTableBody.push([
            { content: text, styles: { fontStyle: "bold", cellPadding: { left: 5 } } },
            "",
            { content: fmt(val), styles: { halign: "right", fontStyle: "bold" } },
        ]);
    const addEmpty = () =>
        assetsTableBody.push([{ content: "", colSpan: 3, styles: { minCellHeight: 3 } }]);

    addSection(safeText(data.assets?.title, "สินทรัพย์"));

    const currTitle = safeText(data.assets?.current?.title, "สินทรัพย์หมุนเวียน");
    addSubSection(currTitle);
    data.assets?.current?.items?.forEach((item) => addItem(item));
    addTotal("รวม" + currTitle, data.assets?.current?.total_curr);
    addEmpty();

    const nonCurrTitle = safeText(data.assets?.non_current?.title, "สินทรัพย์ไม่หมุนเวียน");
    addSubSection(nonCurrTitle);
    data.assets?.non_current?.items?.forEach((item) => addItem(item));
    addTotal("รวม" + nonCurrTitle, data.assets?.non_current?.total_curr);
    addEmpty();

    const grandTotalAssetsTitle = safeText(data.assets?.grand_total?.title, "รวมสินทรัพย์");
    addTotal(grandTotalAssetsTitle, data.assets?.grand_total?.curr);

    autoTable(doc, {
        startY: startYTable + 6,
        body: assetsTableBody,
        styles: { font: activeFont, fontSize: 11, cellPadding: 1.5, textColor: [0, 0, 0], lineWidth: 0 },
        columnStyles: {
            0: { cellWidth: 95 },
            1: { cellWidth: 40, halign: "center" },
            2: { cellWidth: 50, halign: "right" },
        },
        theme: "plain",
        margin: { left: 20, right: 15 },
        didDrawCell: function (dataCell) {
            if (dataCell.column.index === 2) {
                const cellBottom = dataCell.cell.y + dataCell.cell.height;
                const lineEnd = dataCell.cell.x + dataCell.cell.width - 2;
                const lineStart = lineEnd - 18;
                const text = dataCell.row.raw[0].content;

                doc.setDrawColor(0, 0, 0);
                doc.setLineWidth(0.5);

                if (text === grandTotalAssetsTitle) {
                    doc.line(lineStart, cellBottom - 1, lineEnd, cellBottom - 1);
                    doc.line(lineStart, cellBottom + 1, lineEnd, cellBottom + 1);
                } else if (String(text).startsWith("รวม")) {
                    doc.line(lineStart, cellBottom, lineEnd, cellBottom);
                }
            }
        },
    });

    let assetsFooterY = doc.lastAutoTable?.finalY + 15 || 200;
    doc.setFont("THSarabun", "normal");
    doc.setFontSize(11);
    doc.text(REPORT_TEXT.FOOTER_NOTE_1, 20, assetsFooterY);
    doc.text(
        "และตามการวินิจฉัยจากที่ปรึกษาบัญชีผู้ถือหุ้นครั้งที่ ________________ เมื่อวันที่ ________________",
        20,
        assetsFooterY + 8
    );
    assetsFooterY += 25;
    doc.text("ลงชื่อ.................................................................กรรมการ", 20, assetsFooterY);
    doc.text(REPORT_TEXT.SIGNATURE_NAME, 50, assetsFooterY + 8);
    doc.text(REPORT_TEXT.FOOTER_NOTE_2, 20, assetsFooterY + 20);

    // ====================== PAGE 4: LIABILITIES & EQUITY ======================
    doc.addPage();

    doc.setFont("THSarabun", "bold");
    doc.setFontSize(18);
    doc.text(companyName, 20, 22);
    doc.setFontSize(16);
    doc.text("งบแสดงฐานะการเงิน (ต่อ)", 20, 30);
    doc.setFont("THSarabun", "normal");
    doc.setFontSize(14);
    doc.text(reportDateText, 20, 38);
    doc.text(`(หน่วย: ${data.meta?.unit || "บาท"})`, 195, 45, { align: "right" });

    doc.setFontSize(12);
    doc.setFont("THSarabun", "bold");
    doc.text("หมายเหตุ", 140, startYTable, { align: "center" });
    doc.text(yearStr, 193, startYTable, { align: "right" });
    doc.line(136, startYTable + 2, 144, startYTable + 2);
    doc.line(187, startYTable + 2, 194, startYTable + 2);

    const liabTableBody = [];
    const addSecL = (t) =>
        liabTableBody.push([{ content: t, styles: { fontStyle: "bold", fontSize: 12 } }, "", ""]);
    const addSubL = (t) =>
        liabTableBody.push([
            { content: t, styles: { fontStyle: "bold", fontSize: 11, cellPadding: { left: 5 } } },
            "",
            "",
        ]);
    const addItemL = (i) =>
        liabTableBody.push([
            { content: i.name || "", styles: { cellPadding: { left: 10 } } },
            i.note ?? "",
            { content: fmt(i.amount_current), styles: { halign: "right" } },
        ]);
    const addTotalL = (t, v) =>
        liabTableBody.push([
            { content: t, styles: { fontStyle: "bold", cellPadding: { left: 5 } } },
            "",
            { content: fmt(v), styles: { halign: "right", fontStyle: "bold" } },
        ]);
    const addEmptyL = () => liabTableBody.push([{ content: "", colSpan: 3, styles: { minCellHeight: 3 } }]);

    addSecL("หนี้สินและส่วนของผู้ถือหุ้น");

    const liabCurrTitle = safeText(data.liabilities?.current?.title, "หนี้สินหมุนเวียน");
    addSubL(liabCurrTitle);
    data.liabilities?.current?.items?.forEach((item) => addItemL(item));
    addTotalL("รวม" + liabCurrTitle, data.liabilities?.current?.total_curr);
    addEmptyL();

    const liabNonCurrTitle = safeText(data.liabilities?.non_current?.title, "หนี้สินไม่หมุนเวียน");
    addSubL(liabNonCurrTitle);
    data.liabilities?.non_current?.items?.forEach((item) => addItemL(item));
    addTotalL("รวม" + liabNonCurrTitle, data.liabilities?.non_current?.total_curr);

    addTotalL(safeText(data.liabilities?.grand_total?.title, "รวมหนี้สิน"), data.liabilities?.grand_total?.curr);
    addEmptyL();

    const equityTitle = safeText(data.equity?.title, "ส่วนของผู้ถือหุ้น");
    addSubL(equityTitle);
    data.equity?.items?.forEach((item) => addItemL(item));
    addTotalL(safeText(data.equity?.total?.title, "รวมส่วนของผู้ถือหุ้น"), data.equity?.total?.curr);
    addEmptyL();

    const grandTotalLiabEquityTitle = safeText(
        data.total_liabilities_equity?.title,
        "รวมหนี้สินและส่วนของผู้ถือหุ้น"
    );
    addTotalL(grandTotalLiabEquityTitle, data.total_liabilities_equity?.curr);

    autoTable(doc, {
        startY: startYTable + 6,
        body: liabTableBody,
        styles: { font: activeFont, fontSize: 11, cellPadding: 1.5, textColor: [0, 0, 0], lineWidth: 0 },
        columnStyles: {
            0: { cellWidth: 95 },
            1: { cellWidth: 40, halign: "center" },
            2: { cellWidth: 50, halign: "right" },
        },
        theme: "plain",
        margin: { left: 20, right: 15 },
        didDrawCell: function (dataCell) {
            if (dataCell.column.index === 2) {
                const cellBottom = dataCell.cell.y + dataCell.cell.height;
                const lineEnd = dataCell.cell.x + dataCell.cell.width - 2;
                const lineStart = lineEnd - 18;
                const text = dataCell.row.raw[0].content;

                doc.setDrawColor(0, 0, 0);
                doc.setLineWidth(0.5);

                if (text === grandTotalLiabEquityTitle) {
                    doc.line(lineStart, cellBottom - 1, lineEnd, cellBottom - 1);
                    doc.line(lineStart, cellBottom + 1, lineEnd, cellBottom + 1);
                } else if (String(text).startsWith("รวม")) {
                    doc.line(lineStart, cellBottom, lineEnd, cellBottom);
                }
            }
        },
    });

    let finalY = doc.lastAutoTable?.finalY + 15 || 200;
    if (finalY > 250) {
        doc.addPage();
        finalY = 40;
    }

    doc.setFont("THSarabun", "normal");
    doc.setFontSize(11);
    doc.text(REPORT_TEXT.FOOTER_NOTE_1, 20, finalY);

    finalY += 20;
    doc.text("ลงชื่อ.................................................................กรรมการ", 20, finalY);
    doc.text(REPORT_TEXT.SIGNATURE_NAME, 50, finalY + 8);
    doc.text(REPORT_TEXT.FOOTER_NOTE_2, 20, finalY + 20);

    // Save / Preview
    const filename = `Financial_Report_${data.meta?.batch_id || "final"}.pdf`;

    if (options?.mode === "preview") {
        return doc.output("blob");
    }

    doc.save(filename);
    return null;
};

// =========================================================
// 4. React Component (PREVIEW หน้าเว็บ)
// =========================================================
const FinancialStatementPreview = ({ data, onClose, onConfirm }) => {
    if (!data) return null;

    const companyName = data?.meta?.company_name || "บริษัท ตัวอย่าง จำกัด";
    const reportDate = getThaiDate(data?.meta?.report_date);

    const coverDateText = data.meta?.report_date
        ? new Date(data.meta.report_date).toLocaleDateString("th-TH", {
            day: "numeric",
            month: "long",
            year: "numeric",
        })
        : "2 กุมภาพันธ์ 2569";

    const yearStr = data.meta?.report_date
        ? new Date(data.meta.report_date).getFullYear() + 543
        : "2569";

    // ✅ เปิด PDF ในแท็บใหม่ (มีปุ่ม Print/Download แบบ viewer ปกติ)
    const handleOpenPdfInNewTab = async () => {
        try {
            const blob = await generateBalanceSheetPDF(data, companyName, { mode: "preview" });
            const url = URL.createObjectURL(blob);

            const win = window.open(url, "_blank", "noopener,noreferrer");
            if (!win) {
                alert("เบราว์เซอร์บล็อกการเปิดแท็บใหม่ (pop-up) กรุณาอนุญาตก่อนนะ");
                URL.revokeObjectURL(url);
                return;
            }

            setTimeout(() => URL.revokeObjectURL(url), 60_000);
        } catch (e) {
            console.error(e);
            alert("เปิดดู PDF ไม่สำเร็จ");
        }
    };

    // --- Components ---
    const CoverPage = () => (
        <div className="fin-preview-paper fin-preview-cover-page">
            <div className="fin-preview-cover-left-line"></div>
            <div className="fin-preview-cover-content">
                <p className="fin-preview-company-name">{companyName}</p>
                <p className="fin-preview-report-title">รายงานของผู้สอบบัญชีรับอนุญาต และงบการเงิน</p>
                <p className="fin-preview-period">สำหรับปี สิ้นสุดวันที่ {coverDateText}</p>
            </div>
        </div>
    );

    const AuditorReportPage = () => (
        <div className="fin-preview-paper fin-preview-auditor-text">
            {/* หัวกระดาษบริษัทผู้สอบ */}
            <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 16 }}>{REPORT_TEXT.FIRM_NAME}</div>
                <div style={{ fontSize: 13 }}>{REPORT_TEXT.FIRM_ADDRESS_LINE1}</div>
                <div style={{ fontSize: 13 }}>{REPORT_TEXT.FIRM_ADDRESS_LINE2}</div>
                <div style={{ borderTop: "1px solid #000", marginTop: 6 }} />
            </div>

            <div className="fin-preview-report-header fin-preview-mb-2">
                <h3 className="fin-preview-font-lg fin-preview-text-bold">{REPORT_TEXT.AUDITOR_HEADER}</h3>
                <p style={{ textIndent: 0 }}>{REPORT_TEXT.TO_SHAREHOLDERS(companyName)}</p>
            </div>

            <h4 className="fin-preview-text-bold">{REPORT_TEXT.OPINION_TITLE}</h4>
            <p>{REPORT_TEXT.OPINION_BODY_1(companyName, reportDate)}</p>
            <p>{REPORT_TEXT.OPINION_BODY_2(companyName, reportDate)}</p>

            <h4 className="fin-preview-text-bold">{REPORT_TEXT.BASIS_TITLE}</h4>
            <p>{REPORT_TEXT.BASIS_BODY_1}</p>
            <p>{REPORT_TEXT.BASIS_BODY_2}</p>

            <h4 className="fin-preview-text-bold">{REPORT_TEXT.MANAGEMENT_RESP_TITLE}</h4>
            <p>{REPORT_TEXT.MANAGEMENT_RESP_BODY}</p>

            <h4 className="fin-preview-text-bold">{REPORT_TEXT.AUDITOR_RESP_TITLE}</h4>
            <p>{REPORT_TEXT.AUDITOR_RESP_BODY}</p>

            <div className="fin-preview-signature-block">
                <p style={{ textIndent: 0 }}>{REPORT_TEXT.SIGNATURE_AUDITOR_NAME}</p>
                <p style={{ textIndent: 0 }}>{REPORT_TEXT.SIGNATURE_POSITION}</p>
                <p style={{ textIndent: 0 }}>{REPORT_TEXT.SIGNATURE_LICENSE}</p>
                <p style={{ textIndent: 0 }}>{REPORT_TEXT.SIGNATURE_FIRM_EN}</p>
                <p style={{ textIndent: 0 }}>{REPORT_TEXT.SIGNATURE_CITY}</p>
                <p style={{ textIndent: 0 }}>วันที่ {coverDateText}</p>
            </div>
        </div>
    );

    const BalanceSheetPage = ({ title, children, footer = false }) => (
        <div className="fin-preview-paper">
            <div className="fin-preview-header">
                <h2 className="fin-preview-company-name-small">{companyName}</h2>
                <h3 className="fin-preview-sheet-title">{title}</h3>
                <p className="fin-preview-date">{reportDate}</p>
            </div>

            <div className="fin-preview-unit-label">(หน่วย: {data.meta?.unit || "บาท"})</div>

            <table className="fin-preview-table">
                <thead>
                    <tr>
                        <th style={{ textAlign: "left", width: "60%" }}>รายการ</th>
                        <th style={{ textAlign: "center", width: "15%" }}>หมายเหตุ</th>
                        <th style={{ textAlign: "right", width: "25%" }}>{yearStr}</th>
                    </tr>
                </thead>
                <tbody>{children}</tbody>
            </table>

            {footer && (
                <div className="fin-preview-sheet-footer">
                    <p>{REPORT_TEXT.FOOTER_NOTE_1}</p>
                    <div className="fin-preview-signature-area">
                        <p>ลงชื่อ.................................................................กรรมการ</p>
                        <p style={{ paddingLeft: "30px" }}>{REPORT_TEXT.SIGNATURE_NAME}</p>
                    </div>
                    <p>{REPORT_TEXT.FOOTER_NOTE_2}</p>
                </div>
            )}
        </div>
    );

    const RenderItem = ({ item }) => (
        <tr>
            <td className="fin-preview-indent-2">{item.name}</td>
            <td>{item.note ?? ""}</td>
            <td className="fin-preview-amount">{fmt(item.amount_current)}</td>
        </tr>
    );

    return (
        <div className="fin-preview-overlay">
            <div className="fin-preview-window">
                <div className="fin-preview-control-bar">
                    <div className="fin-preview-title">🔍 ตัวอย่างเอกสาร (Preview)</div>

                    <div style={{ display: "flex", gap: "10px" }}>
                        <button className="fin-preview-btn-secondary" onClick={onClose}>
                            ปิด
                        </button>

                        <button className="fin-preview-btn-secondary" onClick={handleOpenPdfInNewTab}>
                            เปิดดู PDF (แท็บใหม่)
                        </button>

                        <button className="fin-preview-btn-primary" onClick={() => onConfirm(data)}>
                            ดาวน์โหลด PDF
                        </button>
                    </div>
                </div>

                {/* หน้า 1 */}
                <CoverPage />

                {/* หน้า 2 */}
                <AuditorReportPage />

                {/* หน้า 3 */}
                <BalanceSheetPage title="งบแสดงฐานะการเงิน" footer={true}>
                    <tr className="fin-preview-section-header">
                        <td colSpan="3" className="fin-preview-text-bold">
                            {data.assets?.title || "สินทรัพย์"}
                        </td>
                    </tr>

                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="3" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.assets?.current?.title}
                        </td>
                    </tr>

                    {data.assets?.current?.items?.map((item, idx) => (
                        <RenderItem key={idx} item={item} />
                    ))}

                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">รวม{data.assets?.current?.title}</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.assets?.current?.total_curr)}
                        </td>
                    </tr>

                    <tr className="fin-preview-spacer">
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>

                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="3" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.assets?.non_current?.title}
                        </td>
                    </tr>

                    {data.assets?.non_current?.items?.map((item, idx) => (
                        <RenderItem key={idx} item={item} />
                    ))}

                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">รวม{data.assets?.non_current?.title}</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.assets?.non_current?.total_curr)}
                        </td>
                    </tr>

                    <tr className="fin-preview-spacer-lg">
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>

                    <tr className="fin-preview-row-grand-total">
                        <td className="fin-preview-text-bold">{data.assets?.grand_total?.title || "รวมสินทรัพย์"}</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                            {fmt(data.assets?.grand_total?.curr)}
                        </td>
                    </tr>
                </BalanceSheetPage>

                {/* หน้า 4 */}
                <BalanceSheetPage title="งบแสดงฐานะการเงิน (ต่อ)" footer={true}>
                    <tr className="fin-preview-section-header">
                        <td colSpan="3" className="fin-preview-text-bold">
                            หนี้สินและส่วนของผู้ถือหุ้น
                        </td>
                    </tr>

                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="3" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.liabilities?.current?.title}
                        </td>
                    </tr>

                    {data.liabilities?.current?.items?.map((item, idx) => (
                        <RenderItem key={idx} item={item} />
                    ))}

                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">รวม{data.liabilities?.current?.title}</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.current?.total_curr)}
                        </td>
                    </tr>

                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="3" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.liabilities?.non_current?.title}
                        </td>
                    </tr>

                    {data.liabilities?.non_current?.items?.map((item, idx) => (
                        <RenderItem key={idx} item={item} />
                    ))}

                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">รวม{data.liabilities?.non_current?.title}</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.non_current?.total_curr)}
                        </td>
                    </tr>

                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">{data.liabilities?.grand_total?.title}</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.grand_total?.curr)}
                        </td>
                    </tr>

                    <tr className="fin-preview-spacer">
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>

                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="3" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.equity?.title}
                        </td>
                    </tr>

                    {data.equity?.items?.map((item, idx) => (
                        <RenderItem key={idx} item={item} />
                    ))}

                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">{data.equity?.total?.title}</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.equity?.total?.curr)}
                        </td>
                    </tr>

                    <tr className="fin-preview-spacer-lg">
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>

                    <tr className="fin-preview-row-grand-total">
                        <td className="fin-preview-text-bold">{data.total_liabilities_equity?.title}</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                            {fmt(data.total_liabilities_equity?.curr)}
                        </td>
                    </tr>
                </BalanceSheetPage>
            </div>
        </div>
    );
};

export default FinancialStatementPreview;
