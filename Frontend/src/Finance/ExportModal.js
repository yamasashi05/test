import React, { useMemo, useState } from "react";
import { Modal, Button, Form } from "react-bootstrap";
import axios from "axios";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";

function ExportModal({
    show,
    onClose,
    quotationIds,
    reportTitle = "รายงาน",
    isAllCompanies = false,
    reportMeta = {
        issuer: "",
        companyName: "",
        taxId: "",
        branch: "",
        address: "",
        issuedDate: "",
        dateRange: "",
        type: "แสดงรายละเอียด",
    },
    docType = "quotation",
}) {
    const baseFields = [
        { name: "id", label: "ID", checked: true },
        { name: "company_id", label: "Company ID", checked: true },
        { name: "quotation_id", label: "Quotation ID", checked: true },
        { name: "company_name", label: "บริษัท", checked: true },
        { name: "team_id", label: "Team ID", checked: true },
        { name: "quotation_no", label: "เลขที่ใบเสนอราคา", checked: true },
        { name: "quotation_date", label: "วันที่", checked: true },
        { name: "status", label: "สถานะ", checked: true },
        { name: "invoice_ref", label: "ใบแจ้งหนี้/ส่งของ", checked: true },
        { name: "receipt_refs", label: "เลขที่ใบเสร็จรับเงิน", checked: true },
        { name: "customer_name", label: "ชื่อลูกค้า", checked: true },
        { name: "customer_tax_id", label: "เลขประจำตัวผู้เสียภาษี", checked: true },
        { name: "customer_address", label: "ที่อยู่ลูกค้า", checked: true },
        { name: "contact_name", label: "ผู้ติดต่อ", checked: true },
        { name: "contact_phone", label: "เบอร์โทร", checked: true },
        { name: "project_name", label: "ชื่อโปรเจกต์", checked: true },
        { name: "sales_channel", label: "ช่องทางขาย", checked: true },
        { name: "sales_person", label: "ผู้เสนอขาย", checked: true },
        { name: "subtotal", label: "ยอดก่อนส่วนลด", checked: true },
        { name: "discount", label: "ส่วนลด", checked: true },
        { name: "vat7", label: "VAT 7%", checked: true },
        { name: "vat", label: "ภาษี", checked: true },
        { name: "total", label: "ยอดรวม", checked: true },
        { name: "withholding_percent", label: "หัก ณ ที่จ่าย (%)", checked: true },
        { name: "withholding_amount", label: "หัก ณ ที่จ่าย (บาท)", checked: true },
        { name: "grand_total", label: "ต้องชำระ", checked: true },
        { name: "notes", label: "หมายเหตุ", checked: true },
        { name: "created_by", label: "ผู้สร้าง", checked: true },
        { name: "created_at", label: "สร้างเมื่อ", checked: true },
        { name: "updated_at", label: "อัปเดตเมื่อ", checked: true },
    ];

    const moveAfter = (arr, keyToMove, afterKey) => {
        const from = arr.findIndex((x) => x.name === keyToMove);
        const to = arr.findIndex((x) => x.name === afterKey);
        if (from < 0 || to < 0) return arr;
        const [item] = arr.splice(from, 1);
        const insertAt = from < to ? to : to + 1;
        arr.splice(insertAt, 0, item);
        return arr;
    };

    const initialFields = useMemo(() => {
        // กรณีไม่ใช่ invoice (quotation / receipt)
        if (docType !== "invoice") {
            const clone = [...baseFields].map((f) => ({ ...f }));

            // VAT7 ให้อยู่หลัง VAT
            moveAfter(clone, "vat7", "vat");

            // total → WHT% → WHT amount → grand_total
            moveAfter(clone, "withholding_percent", "total");
            moveAfter(clone, "withholding_amount", "withholding_percent");
            moveAfter(clone, "grand_total", "withholding_amount");

            // ⭐ ถ้าเป็น Quotation: เพิ่มคอลัมน์ชื่อสินค้า/บริการ + ตัด grand_total + หัก ณ ที่จ่าย ออก
            if (docType === "quotation") {
                // แทรก item_description หลัง project_name
                const projectIdx = clone.findIndex((f) => f.name === "project_name");
                if (projectIdx >= 0) {
                    clone.splice(projectIdx + 1, 0, {
                        name: "item_description",
                        label: "ชื่อสินค้า/บริการ",
                        checked: true,
                    });
                }

                // ไม่ให้มีคอลัมน์ "ต้องชำระ" + หัก ณ ที่จ่าย (%) + หัก ณ ที่จ่าย (บาท)
                return clone.filter(
                    (f) =>
                        ![
                            "grand_total",
                            "withholding_percent",
                            "withholding_amount",
                        ].includes(f.name)
                );
            }

            return clone;
        }

        // ✅ invoice mode
        const clone = [...baseFields].map((f) => ({ ...f }));

        // เปลี่ยน label invoice_ref
        const idxInvoiceRef = clone.findIndex((f) => f.name === "invoice_ref");
        if (idxInvoiceRef >= 0) {
            clone[idxInvoiceRef] = {
                ...clone[idxInvoiceRef],
                label: "เลขที่ใบแจ้งหนี้",
            };
        }

        // เพิ่ม item_description หลัง project_name (ของ Invoice)
        const projectIdx = clone.findIndex((f) => f.name === "project_name");
        if (projectIdx >= 0) {
            clone.splice(projectIdx + 1, 0, {
                name: "item_description",
                label: "ชื่อสินค้า/บริการ",
                checked: true,
            });
        }

        // VAT7 หลัง VAT
        moveAfter(clone, "vat7", "vat");

        // total → WHT% → WHT amount → grand_total
        moveAfter(clone, "withholding_percent", "total");
        moveAfter(clone, "withholding_amount", "withholding_percent");
        moveAfter(clone, "grand_total", "withholding_amount");

        return clone;
    }, [docType]);

    const [fields, setFields] = useState(initialFields);

    const toggleCheck = (index) => {
        const newFields = [...fields];
        newFields[index].checked = !newFields[index].checked;
        setFields(newFields);
    };

    // -----------------------------
    // Styling / Formats
    // -----------------------------
    const PEAK = {
        font: { name: "Calibri", size: 11 },
        headerFill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFD3D3D3" } },
        headerFont: { name: "Calibri", size: 12, bold: true },
        borderMedium: {
            top: { style: "medium" },
            left: { style: "medium" },
            bottom: { style: "medium" },
            right: { style: "medium" },
        },
        headerAlignment: { vertical: "middle", horizontal: "center", wrapText: true },
        textLeft: { vertical: "top", horizontal: "left", wrapText: true },
        textCenter: { vertical: "top", horizontal: "center", wrapText: true },
        textRight: { vertical: "top", horizontal: "right", wrapText: true },
        accountingFmt: '_(* #,##0.00_);_(* (#,##0.00);_(* "-"??_);_(@_)',
        percentFmt: "0.00%",
        dateFmt: "dd/mm/yyyy",
        dateTimeFmt: "dd/mm/yyyy hh:mm:ss",
    };

    const safeParseDate = (v) => {
        if (!v) return null;
        if (v instanceof Date) return v;
        const d = new Date(v);
        if (!Number.isNaN(d.getTime())) return d;
        return null;
    };

    const setDefaultSheetFont = (ws) => {
        ws.eachRow((row) => {
            row.eachCell((cell) => {
                if (!cell.font) cell.font = PEAK.font;
            });
        });
    };

    const autoWidthColumns = (ws, min = 12, max = 50, padding = 3, startRow = 1) => {
        ws.columns.forEach((col) => {
            let longest = 0;
            col.eachCell({ includeEmpty: true }, (cell) => {
                if (cell.row < startRow) return;

                const val = cell.value;
                const text =
                    val == null
                        ? ""
                        : typeof val === "object" && val.richText
                            ? val.richText.map((t) => t.text).join("")
                            : typeof val === "object" && val.text
                                ? val.text
                                : String(val);

                longest = Math.max(longest, text.length);
            });
            col.width = Math.min(max, Math.max(min, longest + padding));
        });
    };

    const applyPeakHeaderRow = (ws, headerRowNumber = 1) => {
        const headerRow = ws.getRow(headerRowNumber);
        headerRow.height = 35;

        headerRow.eachCell({ includeEmpty: true }, (cell) => {
            cell.font = { ...PEAK.headerFont, size: 10 };
            cell.fill = PEAK.headerFill;
            cell.alignment = { ...PEAK.headerAlignment, wrapText: true };
            cell.border = PEAK.borderMedium;
        });
    };

    const applyPeakTableBorders = (ws, headerRowNumber = 1) => {
        const lastRow = ws.rowCount;
        const lastCol = ws.columnCount;

        for (let r = headerRowNumber + 1; r <= lastRow; r++) {
            const row = ws.getRow(r);
            row.eachCell({ includeEmpty: true }, (cell) => {
                cell.border = {
                    left: { style: "thin" },
                    right: { style: "thin" },
                };
            });
            row.getCell(1).border = { ...(row.getCell(1).border || {}), left: { style: "medium" } };
            row.getCell(lastCol).border = { ...(row.getCell(lastCol).border || {}), right: { style: "medium" } };
        }

        if (lastRow >= headerRowNumber + 1) {
            const bottomRow = ws.getRow(lastRow);
            bottomRow.eachCell({ includeEmpty: true }, (cell) => {
                cell.border = {
                    ...(cell.border || {}),
                    bottom: { style: "medium" },
                    left: cell.col === 1 ? { style: "medium" } : cell.border.left || { style: "thin" },
                    right: cell.col === lastCol ? { style: "medium" } : cell.border.right || { style: "thin" },
                };
            });
        }
    };

    const addGroupSeparators = (ws, headerRowNumber = 1, groupColIndex) => {
        if (!groupColIndex) return;
        const lastRow = ws.rowCount;
        for (let r = headerRowNumber + 1; r <= lastRow; r++) {
            const cur = ws.getRow(r).getCell(groupColIndex).value ?? "";
            const next = r < lastRow ? ws.getRow(r + 1).getCell(groupColIndex).value ?? "" : null;
            if (cur !== next) {
                const row = ws.getRow(r);
                row.eachCell({ includeEmpty: true }, (cell) => {
                    cell.border = { ...(cell.border || {}), bottom: { style: "medium" } };
                });
            }
        }
    };

    const applyFreezeAndFilter = (ws, headerRowNumber = 1) => {
        ws.views = [{ state: "frozen", ySplit: headerRowNumber, showGridLines: false }];

        const lastCol = ws.columnCount;
        if (lastCol >= 1) {
            ws.autoFilter = {
                from: { row: headerRowNumber, column: 1 },
                to: { row: headerRowNumber, column: lastCol },
            };
        }
    };

    const applyFormatsByKey = (ws, keyToColIndex, options = {}) => {
        const {
            moneyKeys = [],
            percentKeys = [],
            dateKeys = [],
            dateTimeKeys = [],
            centerKeys = [],
            rightKeys = [],
            leftKeys = [],
            startRow = 2,
        } = options;

        const lastRow = ws.rowCount;

        for (let r = startRow; r <= lastRow; r++) {
            const row = ws.getRow(r);

            row.eachCell({ includeEmpty: true }, (cell) => {
                cell.font = PEAK.font;
                cell.alignment = { ...PEAK.textLeft };
            });

            moneyKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                const cell = row.getCell(c);

                if (cell.value === null || cell.value === "") return;

                if (typeof cell.value !== "number") {
                    const n = Number(String(cell.value).replace(/,/g, ""));
                    if (!Number.isNaN(n)) cell.value = n;
                }
                cell.numFmt = PEAK.accountingFmt;
                cell.alignment = { ...PEAK.textRight };
            });

            percentKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                const cell = row.getCell(c);

                if (cell.value === null || cell.value === "") return;

                if (typeof cell.value === "number") {
                    if (cell.value > 1) cell.value = cell.value / 100;
                } else {
                    const n = Number(String(cell.value).replace(/%/g, "").replace(/,/g, ""));
                    if (!Number.isNaN(n)) cell.value = n > 1 ? n / 100 : n;
                }
                cell.numFmt = PEAK.percentFmt;
                cell.alignment = { ...PEAK.textRight };
            });

            dateKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                const cell = row.getCell(c);
                const d = safeParseDate(cell.value);
                if (d) {
                    cell.value = d;
                    cell.numFmt = PEAK.dateFmt;
                }
                cell.alignment = { ...PEAK.textCenter };
            });

            dateTimeKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                const cell = row.getCell(c);
                const d = safeParseDate(cell.value);
                if (d) {
                    cell.value = d;
                    cell.numFmt = PEAK.dateTimeFmt;
                }
                cell.alignment = { ...PEAK.textCenter };
            });

            centerKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                row.getCell(c).alignment = { ...PEAK.textCenter };
            });

            rightKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                row.getCell(c).alignment = { ...PEAK.textRight };
            });

            leftKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                row.getCell(c).alignment = { ...PEAK.textLeft };
            });
        }
    };

    const groupBy = (arr, key) => {
        return Object.values(
            arr.reduce((acc, curr) => {
                acc[curr[key]] = acc[curr[key]] || [];
                acc[curr[key]].push(curr);
                return acc;
            }, {})
        );
    };

    const colNumToLetter = (n) => {
        let s = "";
        while (n > 0) {
            const m = (n - 1) % 26;
            s = String.fromCharCode(65 + m) + s;
            n = Math.floor((n - 1) / 26);
        }
        return s || "A";
    };

    // -----------------------------
    // Status label
    // -----------------------------
    const deriveStatusLabel = (row) => {
        if (docType === "invoice") {
            const rawInvoice = (row.invoice_status || row.status || "").toLowerCase();
            const hasReceipt = Boolean(row.receipt_refs || row.receipt_ref);
            if (rawInvoice === "cancelled") return "ยกเลิก";
            if (rawInvoice === "paid" || hasReceipt) return "ชำระแล้ว";
            return "ค้างชำระ";
        }

        if (docType === "receipt") {
            const rawReceipt = (row.status || row.quotation_status || "").toLowerCase();
            if (rawReceipt === "cancelled") return "ยกเลิก";
            if (rawReceipt === "draft") return "ร่าง";
            if (rawReceipt === "approved" || rawReceipt === "paid") return "อนุมัติ";
            return rawReceipt || "";
        }

        const raw = (row.quotation_status || row.status || "").toLowerCase();
        if (raw === "cancelled") return "ยกเลิก";
        if (raw === "draft") return "ร่าง";
        if (raw === "approved" || raw === "issued" || raw === "pending") return "อนุมัติ";
        return raw || "";
    };

    // -----------------------------
    // Meta block
    // -----------------------------
    const addReportMetaBlock = (ws, meta, titleRowNumber = 1) => {
        const lastCol = ws.columnCount || 1;
        const lastColLetter = colNumToLetter(lastCol);

        const rows = [
            ["ผู้ออกรายงาน :", meta.issuer || "-"],
            ["ชื่อผู้ประกอบการ :", meta.companyName || "-"],
            ["เลขประจำตัวผู้เสียภาษี :", meta.taxId || "-"],
            ["สาขา :", meta.branch || "-"],
            ["ที่อยู่ :", meta.address || "-"],
            ["วันที่ออกรายงาน :", meta.issuedDate || "-"],
            ["ช่วงวันที่ :", meta.dateRange || "-"],
            ["ประเภท :", meta.type || "แสดงรายละเอียด"],
        ];

        let insertAt = titleRowNumber + 1;

        rows.forEach(([label, value]) => {
            ws.insertRow(insertAt, []);
            const r = ws.getRow(insertAt);
            r.height = 18;

            const c1 = r.getCell(1);
            const c2 = r.getCell(2);

            c1.value = label;
            c1.font = { name: "Calibri", size: 12, bold: true, color: { argb: "FF000000" } };
            c1.alignment = { vertical: "top", horizontal: "left", wrapText: true };

            c2.value = value;
            c2.font = { name: "Calibri", size: 12, bold: true, color: { argb: "FF000000" } };
            c2.alignment = { vertical: "top", horizontal: "left", wrapText: true };

            if (lastCol >= 2) ws.mergeCells(`B${insertAt}:${lastColLetter}${insertAt}`);
            insertAt += 1;
        });

        ws.insertRow(insertAt, []);
        ws.getRow(insertAt).height = 10;

        const headerRowNumber = titleRowNumber + 1 + rows.length + 1;
        return headerRowNumber;
    };

    const buildMetaFromData = (data, fallbackMeta) => {
        const first = Array.isArray(data) && data.length > 0 ? data[0] : {};
        const thNowDate = new Date().toLocaleDateString("th-TH");

        const meta = {
            issuer: fallbackMeta?.issuer || first.created_by_username || first.sales_person || first.created_by || "-",
            companyName: fallbackMeta?.companyName || first.company_name || first.customer_name || "-",
            taxId: fallbackMeta?.taxId || first.company_tax_id || first.customer_tax_id || "-",
            branch: fallbackMeta?.branch || first.company_branch || first.branch || "-",
            address: fallbackMeta?.address || first.company_address || first.customer_address || "-",
            issuedDate: fallbackMeta?.issuedDate || thNowDate,
            dateRange: fallbackMeta?.dateRange || "-",
            type: fallbackMeta?.type || "แสดงรายละเอียด",
        };

        if (isAllCompanies) {
            meta.companyName = "-";
            meta.taxId = "-";
            meta.branch = "-";
            meta.address = "-";
        }

        return meta;
    };

    // -----------------------------
    // invoice helpers
    // -----------------------------
    const getInvoiceKey = (item) => {
        const key =
            item.invoice_ref ??
            item.invoice_no ??
            item.invoice_id ??
            item.invoiceId ??
            item.quotation_id ??
            item.quotationId ??
            item.quotation_no ??
            item.id ??
            "unknown";
        return String(key).trim() || "unknown";
    };

    const getItemDisplayName = (item) => String(item.description || item.product_code || "").trim();

    const extractG10Code = (text) => {
        const s = String(text || "").toUpperCase();
        const m = s.match(/G10\d{1,}/);
        return m ? m[0] : null;
    };

    const parseWhtCandidates = (item) => {
        const itemWhtAmount =
            item.item_wht_amount != null && item.item_wht_amount !== ""
                ? Number(item.item_wht_amount)
                : null;
        const invoiceWhtAmount =
            item.withholding_amount != null && item.withholding_amount !== ""
                ? Number(item.withholding_amount)
                : null;
        const invoiceWhtPercent =
            Number(item.withholding_percent ?? item.wht_percent ?? item.wht_value ?? 0) || 0;

        return {
            itemWhtAmount: Number.isFinite(itemWhtAmount) ? itemWhtAmount : null,
            invoiceWhtAmount: Number.isFinite(invoiceWhtAmount) ? invoiceWhtAmount : null,
            invoiceWhtPercent,
        };
    };

    // -----------------------------
    // handleExport
    // -----------------------------
    const handleExport = async () => {
        const selected = fields.filter((f) => f.checked);

        // รายชื่อ field ที่เลือก
        let selectedFieldNames = selected.map((f) => f.name);

        // 🔴 ถ้าเป็น Quotation ให้ตัด grand_total + withholding ออกจากการ export เสมอ
        if (docType === "quotation") {
            selectedFieldNames = selectedFieldNames.filter(
                (name) =>
                    ![
                        "grand_total",
                        "withholding_percent",
                        "withholding_amount",
                    ].includes(name)
            );
        }

        if (selectedFieldNames.length === 0 || quotationIds.length === 0) return;

        try {
            const token = localStorage.getItem("token");
            const res = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/quotations/export-details`,
                { ids: quotationIds },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            // ใช้ let เพราะจะ filter ต่อ
            let data = res.data || [];

            // ✅ กรณี Quotation: เอาเฉพาะ record ที่มี "quotation_no" จริง ๆ เท่านั้น
            if (docType === "quotation") {
                data = data.filter((item) => {
                    const qNo = item.quotation_no;
                    if (qNo === null || qNo === undefined) return false;
                    if (typeof qNo === "string") return qNo.trim() !== "";
                    return String(qNo).trim() !== "";
                });
            }

            // ถ้าไม่มีข้อมูลหลัง filter ก็ปิด modal ไปเลย
            if (!data.length) {
                onClose();
                return;
            }

            const meta = buildMetaFromData(data, reportMeta);

            const workbook = new ExcelJS.Workbook();

            const quoteSheet = workbook.addWorksheet("Quotations", {
                properties: { defaultRowHeight: 18 },
                pageSetup: { fitToPage: true, fitToWidth: 1 },
            });

            // ใช้เฉพาะ fields ที่ยังอยู่หลัง filter (ไม่มี grand_total / withholding ในกรณี quotation)
            quoteSheet.columns = selected
                .filter((f) => selectedFieldNames.includes(f.name))
                .map((f) => ({
                    header: f.label,
                    key: f.name,
                }));

            // Title row
            quoteSheet.insertRow(1, {});
            const titleRow = quoteSheet.getRow(1);
            titleRow.height = 25;
            const firstCell = titleRow.getCell(1);
            firstCell.value = reportTitle;
            firstCell.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FF000000" } };
            firstCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E0E0" } };
            firstCell.alignment = { vertical: "middle", horizontal: "left", wrapText: false };
            quoteSheet.mergeCells(`A1:${colNumToLetter(quoteSheet.columnCount)}1`);

            const quoteHeaderRowNumber = addReportMetaBlock(quoteSheet, meta, 1);

            // -----------------------------
            // เติมข้อมูล: invoice + quotation ใช้ logic เดียวกัน (line item)
            // -----------------------------
            if (docType === "invoice" || docType === "quotation") {
                const enriched = data.map((item) => {
                    const qty = Number(item.quantity) || 0;
                    const unitPrice = Number(item.unit_price) || 0;

                    const lineSubtotal = qty * unitPrice;
                    const lineDiscount = Number(item.item_discount) || 0;

                    const vatPercentRaw = Number(item.item_vat_percent ?? item.item_vat_value ?? 0);
                    const vatAmount =
                        item.item_vat_amount != null
                            ? Number(item.item_vat_amount)
                            : lineSubtotal * (vatPercentRaw / 100);

                    const lineTotal = lineSubtotal - lineDiscount + vatAmount;

                    const { itemWhtAmount, invoiceWhtAmount, invoiceWhtPercent } =
                        parseWhtCandidates(item);

                    const itemName = getItemDisplayName(item);

                    const g10 = extractG10Code(itemName);
                    const whtApplicable = Boolean(g10);
                    const whtBase = whtApplicable ? Math.max(0, lineSubtotal - lineDiscount) : 0;

                    return {
                        item,
                        invoiceKey: getInvoiceKey(item),
                        itemName,
                        vatPercentRaw,
                        vatAmount,
                        lineSubtotal,
                        lineDiscount,
                        lineTotal,
                        itemWhtAmount,
                        invoiceWhtAmount,
                        invoiceWhtPercent,
                        whtApplicable,
                        whtBase,
                    };
                });

                const invoiceAgg = {};
                enriched.forEach((e) => {
                    const k = e.invoiceKey;
                    if (!invoiceAgg[k]) {
                        invoiceAgg[k] = {
                            total: 0,
                            hasApplicable: false,
                            whtBaseSum: 0,
                            itemWhtSum: 0,
                            invoiceWhtCandidate: null,
                            invoiceWhtPercent: 0,
                            whtAmount: 0,
                            whtPercent: 0,
                            grandTotal: 0,
                        };
                    }

                    invoiceAgg[k].total += Number(e.lineTotal || 0);

                    if (
                        invoiceAgg[k].invoiceWhtCandidate == null &&
                        e.invoiceWhtAmount != null &&
                        e.invoiceWhtAmount > 0
                    ) {
                        invoiceAgg[k].invoiceWhtCandidate = e.invoiceWhtAmount;
                    }
                    if (
                        (invoiceAgg[k].invoiceWhtPercent || 0) <= 0 &&
                        (e.invoiceWhtPercent || 0) > 0
                    ) {
                        invoiceAgg[k].invoiceWhtPercent = e.invoiceWhtPercent;
                    }

                    if (e.whtApplicable) {
                        invoiceAgg[k].hasApplicable = true;
                        invoiceAgg[k].whtBaseSum += Number(e.whtBase || 0);

                        if (e.itemWhtAmount != null && e.itemWhtAmount > 0) {
                            invoiceAgg[k].itemWhtSum += e.itemWhtAmount;
                        }
                    }
                });

                Object.keys(invoiceAgg).forEach((k) => {
                    const a = invoiceAgg[k];

                    if (!a.hasApplicable) {
                        a.whtAmount = 0;
                        a.whtPercent = 0;
                        a.grandTotal = a.total;
                        return;
                    }

                    let whtAmount = 0;
                    let whtPercent = 0;

                    if (a.itemWhtSum > 0) {
                        whtAmount = a.itemWhtSum;
                        whtPercent = 0;
                    } else if (a.invoiceWhtCandidate != null && a.invoiceWhtCandidate > 0) {
                        whtAmount = a.invoiceWhtCandidate;
                        whtPercent = a.invoiceWhtPercent || 0;
                    } else if ((a.invoiceWhtPercent || 0) > 0) {
                        whtPercent = a.invoiceWhtPercent || 0;
                        whtAmount = (a.whtBaseSum || 0) * (whtPercent / 100);
                    } else {
                        whtPercent = 0;
                        whtAmount = 0;
                    }

                    a.whtAmount = whtAmount;
                    a.whtPercent = whtPercent;
                    a.grandTotal = a.total - whtAmount;
                });

                const grandTotalShown = new Set();

                enriched.forEach((e) => {
                    const k = e.invoiceKey;
                    const showWhtOnThisRow = e.whtApplicable === true;

                    const row = {};
                    selectedFieldNames.forEach((f) => {
                        if (f === "item_description") {
                            row[f] = e.itemName;
                        } else if (f === "subtotal") {
                            row[f] = e.lineSubtotal;
                        } else if (f === "discount") {
                            row[f] = e.lineDiscount;
                        } else if (f === "vat") {
                            row[f] = e.vatAmount;
                        } else if (f === "vat7") {
                            row[f] = Number(e.item.item_vat_percent) === 7 ? 7 : 0;
                        } else if (f === "total") {
                            row[f] = e.lineTotal;
                        } else if (f === "grand_total") {
                            row[f] = grandTotalShown.has(k) ? "" : invoiceAgg[k]?.grandTotal ?? 0;
                        } else if (f === "withholding_percent") {
                            row[f] = showWhtOnThisRow
                                ? Number(e.item.withholding_percent) || 0
                                : 0;
                        } else if (f === "withholding_amount") {
                            row[f] = showWhtOnThisRow
                                ? Number(e.item.withholding_amount) || 0
                                : 0;
                        } else {
                            row[f] = e.item[f] ?? "";
                        }
                    });

                    if (selectedFieldNames.includes("status")) {
                        row.status = deriveStatusLabel(e.item);
                    }

                    quoteSheet.addRow(row);
                    grandTotalShown.add(k);
                });
            } else {
                // receipt / อื่น ๆ (ถ้ามี) ใช้แบบ group header
                const grouped = groupBy(data, "quotation_id");

                grouped.forEach((group) => {
                    const q = group[0] || {};

                    const vatAmount = Number(q.vat_amount ?? q.vat ?? 0) || 0;
                    const vatPercent = Number(q.vat_percent ?? q.vat_rate ?? q.vatPercent ?? 0) || 0;

                    const row = {};
                    selectedFieldNames.forEach((f) => {
                        if (f === "vat") {
                            row[f] = vatAmount;
                        } else if (f === "vat7") {
                            row[f] = vatAmount > 0 && vatPercent === 7 ? 7 : null;
                        } else {
                            row[f] = q[f] ?? "";
                        }
                    });

                    if (selectedFieldNames.includes("status")) {
                        row.status = deriveStatusLabel(q);
                    }

                    quoteSheet.addRow(row);
                });
            }

            // -----------------------------
            // Apply formats
            // -----------------------------
            const quoteKeyToColIndex = {};
            quoteSheet.columns.forEach((col, idx) => {
                quoteKeyToColIndex[col.key] = idx + 1;
            });

            applyPeakHeaderRow(quoteSheet, quoteHeaderRowNumber);
            applyFreezeAndFilter(quoteSheet, quoteHeaderRowNumber);

            applyFormatsByKey(quoteSheet, quoteKeyToColIndex, {
                moneyKeys: ["subtotal", "discount", "vat", "total", "grand_total", "withholding_amount"],
                percentKeys: ["withholding_percent", "vat7"],
                dateKeys: ["quotation_date"],
                dateTimeKeys: ["created_at", "updated_at"],
                centerKeys: ["status", "invoice_ref", "receipt_refs", "customer_tax_id", "contact_phone"],
                leftKeys: ["customer_address", "notes", "customer_name", "project_name", "company_name", "item_description"],
                startRow: quoteHeaderRowNumber + 1,
            });

            applyPeakTableBorders(quoteSheet, quoteHeaderRowNumber);

            const groupColIndex =
                quoteKeyToColIndex.invoice_ref ||
                quoteKeyToColIndex.quotation_no ||
                quoteKeyToColIndex.quotation_id ||
                quoteKeyToColIndex.id;

            if (groupColIndex) {
                addGroupSeparators(quoteSheet, quoteHeaderRowNumber, groupColIndex);
            }

            setDefaultSheetFont(quoteSheet);
            autoWidthColumns(quoteSheet, 10, 90, 2, quoteHeaderRowNumber);

            // -----------------------------
            // Items sheet
            // -----------------------------
            const itemSheet = workbook.addWorksheet("Items", {
                properties: { defaultRowHeight: 18 },
                pageSetup: { fitToPage: true, fitToWidth: 1 },
            });

            itemSheet.columns = [
                { header: "ID", key: "item_id" },
                { header: "Quotation ID", key: "quotation_id" },
                { header: "เลขที่ใบเสนอราคา", key: "quotation_no" },
                { header: "รหัสสินค้า", key: "product_code" },
                { header: "รายละเอียด", key: "description" },
                { header: "จำนวน", key: "quantity" },
                { header: "ราคาต่อหน่วย", key: "unit_price" },
                { header: "รวม", key: "item_total" },
                { header: "หมายเหตุ", key: "remark" },
            ];

            itemSheet.insertRow(1, {});
            const itemTitleRow = itemSheet.getRow(1);
            itemTitleRow.height = 25;
            const itemFirstCell = itemTitleRow.getCell(1);
            itemFirstCell.value = reportTitle + " - รายละเอียดสินค้า";
            itemFirstCell.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FF000000" } };
            itemFirstCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E0E0" } };
            itemFirstCell.alignment = { vertical: "middle", horizontal: "left", wrapText: false };
            itemSheet.mergeCells(`A1:${colNumToLetter(itemSheet.columnCount)}1`);

            const itemHeaderRowNumber = addReportMetaBlock(itemSheet, meta, 1);

            // ใช้ data ที่ filter แล้วเหมือนกัน (เฉพาะที่มีเลขใบเสนอราคา)
            data.forEach((d) => {
                if (d.product_code || d.description) {
                    itemSheet.addRow({
                        item_id: d.item_id,
                        quotation_id: d.quotation_id ?? d.id,
                        quotation_no: d.quotation_no,
                        product_code: d.product_code,
                        description: d.description,
                        quantity: d.quantity,
                        unit_price: d.unit_price,
                        item_total: (Number(d.quantity) || 0) * (Number(d.unit_price) || 0),
                        remark: d.remark || "",
                    });
                }
            });

            const itemKeyToColIndex = {};
            itemSheet.columns.forEach((col, idx) => {
                itemKeyToColIndex[col.key] = idx + 1;
            });

            applyPeakHeaderRow(itemSheet, itemHeaderRowNumber);
            applyFreezeAndFilter(itemSheet, itemHeaderRowNumber);

            applyFormatsByKey(itemSheet, itemKeyToColIndex, {
                moneyKeys: ["unit_price", "item_total"],
                centerKeys: ["product_code", "quotation_no"],
                rightKeys: ["quantity"],
                leftKeys: ["description", "remark"],
                startRow: itemHeaderRowNumber + 1,
            });

            applyPeakTableBorders(itemSheet, itemHeaderRowNumber);
            setDefaultSheetFont(itemSheet);
            autoWidthColumns(itemSheet, 10, 90, 2, itemHeaderRowNumber);

            const buffer = await workbook.xlsx.writeBuffer();
            saveAs(new Blob([buffer]), "quotation_export.xlsx");
            onClose();
        } catch (err) {
            console.error("❌ Export error:", err);
        }
    };

    return (
        <Modal show={show} onHide={onClose}>
            <Modal.Header closeButton>
                <Modal.Title>📤 Export เอกสารที่เลือก</Modal.Title>
            </Modal.Header>

            <Modal.Body>
                <p>✅ เลือกฟิลด์ที่ต้องการนำออก:</p>
                {fields.map((field, i) => (
                    <Form.Check
                        key={field.name}
                        type="checkbox"
                        label={field.label}
                        checked={field.checked}
                        onChange={() => toggleCheck(i)}
                    />
                ))}
            </Modal.Body>

            <Modal.Footer>
                <Button variant="secondary" onClick={onClose}>
                    ยกเลิก
                </Button>
                <Button variant="primary" onClick={handleExport}>
                    📥 ดาวน์โหลด Excel
                </Button>
            </Modal.Footer>
        </Modal>
    );
}

export default ExportModal;
