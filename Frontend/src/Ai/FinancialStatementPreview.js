import React from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "./FinancialPreview.css";

export const REPORT_TEXT = {
    // สำหรับท้ายงบ (กรรมการ/หมายเหตุ)
    SIGNATURE_NAME: "(นายชื่อจอง กรมสรรพากร)",
    FOOTER_NOTE_1:
        "ข้อมูลในงบการเงินนี้ได้จัดทำขึ้นอย่างถูกต้องครบถ้วนตามความเป็นจริง และตามหลักมาตรฐานการบัญชี",
    FOOTER_NOTE_2: "หมายเหตุประกอบงบการเงินเป็นส่วนหนึ่งของงบการเงินนี้",

    // สำหรับ Note 1 - ข้อมูลทั่วไป
    NOTE_1_TITLE: "1. ข้อมูลทั่วไป",
    NOTE_1_REG_NUMBER: "เลขทะเบียนนิติบุคคล :",
    NOTE_1_REG_DATE: "จดทะเบียนจัดตั้งบริษัทเมื่อวันที่ :",
    NOTE_1_ADDRESS: "ที่ตั้งสำนักงานใหญ่ :",
    NOTE_1_NATURE: "ลักษณะการดำเนินธุรกิจและกิจกรรมหลัก :",
};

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

// Round to 2 decimals (consistent with server-side)
const round = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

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

// ==============================
// Statement of Changes in Equity (SoCE) helpers
// ==============================

// พยายามรองรับชื่อ field หลายแบบ เผื่อ backend ส่งมาไม่เหมือนกัน
const pickSoCE = (data) =>
    data?.equity_changes ||
    data?.shareholders_equity_changes ||
    data?.statement_of_changes_in_equity ||
    data?.statement_of_changes_equity ||
    data?.soce ||
    null;

// หา "กำไร(ขาดทุน)สุทธิ" เอาไปใช้เป็นแถวใน SoCE (ถ้าไม่มีส่งมา)
const findNetProfitLoss = (data) => {
    // 1) ถ้ามีส่งมาโดยตรง
    const direct = data?.profit_loss?.net_profit_loss || data?.net_profit_loss;
    if (direct && (direct.curr != null || direct.prev != null)) return direct;

    // 2) ถ้าไม่มี ให้คำนวณจาก income - expenses (แบบเดียวกับหน้า P/L)
    const incomeCurr = Number(data?.income?.total?.curr || 0);
    const incomePrev = Number(data?.income?.total?.prev || 0);
    const expCurr = Number(data?.expenses?.total?.curr || 0);
    const expPrev = Number(data?.expenses?.total?.prev || 0);

    return {
        curr: round(incomeCurr - expCurr),
        prev: round(incomePrev - expPrev),
    };
};

// สร้าง rows โครงแบบตามรูป:
// - ยอดคงเหลือ ณ วันที่ 1 ม.ค. (ปีก่อน)
// - กำไร(ขาดทุน)สุทธิ (ปีก่อน)
// - ยอดคงเหลือ ณ วันที่ 31 ธ.ค. (ปีก่อน)
// - ยอดคงเหลือ ณ วันที่ 1 ม.ค. (ปีปัจจุบัน)
// - กำไร(ขาดทุน)สุทธิ (ปีปัจจุบัน)
// - ยอดคงเหลือ ณ วันที่ 31 ธ.ค. (ปีปัจจุบัน)
const buildSoCERows = (data, yearBE) => {
    const soce = pickSoCE(data);

    // ถ้า backend ส่ง rows มาแล้ว ให้ใช้เลย (แนะนำให้ส่งตามนี้)
    // shape: rows: [{ label, paid_up, retained, total, bold, double }]
    if (soce?.rows?.length) {
        return soce.rows.map((r) => ({
            label: r.label || "",
            paid_up: Number(r.paid_up ?? 0) || 0,
            retained: Number(r.retained ?? 0) || 0,
            total:
                Number(
                    r.total ?? (Number(r.paid_up ?? 0) + Number(r.retained ?? 0))
                ) || 0,
            bold: !!r.bold,
            double: !!r.double,
        }));
    }

    // ถ้าไม่ส่ง rows มา จะพยายามประกอบจาก fields ที่พบบ่อย
    // ✅ FIX: fallback ดึง paidUp จาก equity.items (code ขึ้นต้น O1.x) ถ้าไม่มี issued_capital
    const equityItems = data?.equity?.items || [];
    const equityPaidUpItem = equityItems.find(i =>
        /ทุน.*ออก|ทุน.*ชำระ|paid.?up|issued/i.test(String(i.label || i.name || ""))
    );
    const equityRetainedItem = equityItems.find(i =>
        /กำไร.*สะสม|retained|ขาดทุน.*สะสม/i.test(String(i.label || i.name || ""))
    );

    const paidUp =
        Number(
            soce?.paid_up ??
            soce?.issued_paid_up ??
            data?.equity?.issued_capital?.total?.curr ??
            data?.equity?.issued_capital?.curr ??
            equityPaidUpItem?.curr ??
            equityPaidUpItem?.amount_current ??
            0
        ) || 0;

    const retainedCurr =
        Number(
            soce?.retained_curr ??
            soce?.retained_earnings?.curr ??
            soce?.retained?.curr ??
            equityRetainedItem?.curr ??
            equityRetainedItem?.amount_current ??
            0
        ) || 0;

    const retainedPrev =
        Number(
            soce?.retained_prev ??
            soce?.retained_earnings?.prev ??
            soce?.retained?.prev ??
            equityRetainedItem?.prev ??
            equityRetainedItem?.amount_previous ??
            0
        ) || 0;

    const net = findNetProfitLoss(data);
    const netCurr = Number(net?.curr || 0);
    const netPrev = Number(net?.prev || 0);

    // ถ้าไม่มี “ยอดต้นปี” ให้ประมาณจาก “ปลายปี - กำไรสุทธิ”
    const openPrevRetained =
        soce?.opening_prev_retained != null
            ? Number(soce.opening_prev_retained)
            : round(retainedPrev - netPrev);

    const closePrevRetained =
        soce?.closing_prev_retained != null
            ? Number(soce.closing_prev_retained)
            : retainedPrev;

    const openCurrRetained =
        soce?.opening_curr_retained != null
            ? Number(soce.opening_curr_retained)
            : closePrevRetained;

    const closeCurrRetained =
        soce?.closing_curr_retained != null
            ? Number(soce.closing_curr_retained)
            : retainedCurr;

    const prevYearBE = yearBE - 1;

    const rows = [
        {
            label: `ยอดคงเหลือ ณ วันที่ 1 มกราคม ${prevYearBE}`,
            paid_up: paidUp,
            retained: openPrevRetained,
        },
        {
            label: "กำไร (ขาดทุน)สุทธิ",
            paid_up: 0,
            retained: netPrev,
        },
        {
            label: `ยอดคงเหลือ ณ วันที่ 31 ธันวาคม ${prevYearBE}`,
            paid_up: paidUp,
            retained: closePrevRetained,
            bold: true,
        },
        {
            label: `ยอดคงเหลือ ณ วันที่ 1 มกราคม ${yearBE}`,
            paid_up: paidUp,
            retained: openCurrRetained,
            bold: true,
        },
        {
            label: "กำไร (ขาดทุน)สุทธิ",
            paid_up: 0,
            retained: netCurr,
        },
        {
            label: `ยอดคงเหลือ ณ วันที่ 31 ธันวาคม ${yearBE}`,
            paid_up: paidUp,
            retained: closeCurrRetained,
            bold: true,
            double: true,
        },
    ].map((r) => ({
        ...r,
        total: round(Number(r.paid_up || 0) + Number(r.retained || 0)),
    }));

    return rows;
};

// Normalize various backend shapes into the canonical shape this preview expects
const toNumberSafe = (v) => {
    if (v === undefined || v === null || v === "") return 0;
    if (typeof v === "number") return v;
    if (typeof v === "string") {
        const n = Number(String(v).replace(/,/g, ""));
        return isNaN(n) ? 0 : n;
    }
    return Number(v) || 0;
};

const getItemsFrom = (node) => {
    if (!node) return [];
    return (
        node.items || node.rows || node.lines || node.entries || node.details || []
    );
};

const pickFirst = (...args) => {
    for (const a of args) if (a !== undefined && a !== null) return a;
    return undefined;
};

const normalizeItem = (it) => {
    if (!it) return { name: "", note: "", amount_current: 0, amount_previous: 0 };

    const getKeyValueByRegex = (obj, regex) => {
        if (!obj || typeof obj !== "object") return undefined;
        for (const k of Object.keys(obj)) {
            if (regex.test(k)) return obj[k];
        }
        return undefined;
    };

    const name = pickFirst(
        it.name,
        it.label,
        it.account,
        it.title,
        getKeyValueByRegex(it, /account[_ ]?name|name|label|title/i),
        ""
    );

    const note = pickFirst(
        it.note,
        it.remark,
        it.memo,
        getKeyValueByRegex(it, /note|remark|memo|หมายเหตุ/i),
        ""
    );

    const amount_current = pickFirst(
        it.amount_current,
        it.curr,
        it.current,
        it.value,
        it.amount,
        it.balance,
        getKeyValueByRegex(it, /amount[_ ]?current|current|curr|value|balance/i),
        0
    );

    const findPrevField = (obj) => {
        if (!obj || typeof obj !== "object") return undefined;
        const keys = Object.keys(obj);
        // prefer keys mentioning 'final' together with py/prev
        for (const k of keys) {
            const lk = k.toLowerCase();
            if (
                lk.includes("final") &&
                (lk.includes("py") ||
                    lk.includes("previous") ||
                    lk.includes("prev") ||
                    lk.includes("yp"))
            )
                return obj[k];
        }
        // prefer PY-like keys
        for (const k of keys) {
            const lk = k.toLowerCase();
            if (
                lk === "py" ||
                lk.startsWith("py") ||
                lk.includes("py") ||
                lk.includes("yp")
            )
                return obj[k];
        }
        // fallback to common prev keys
        for (const k of keys) {
            const lk = k.toLowerCase();
            if (
                lk.includes("prev") ||
                lk.includes("previous") ||
                lk.includes("amount_prev") ||
                lk.includes("amount_prior")
            )
                return obj[k];
        }
        // try any key that looks numeric and is not current
        for (const k of keys) {
            const lk = k.toLowerCase();
            if (/^y|^py|^yp|^p/i.test(k) && typeof obj[k] === "number") return obj[k];
        }
        return undefined;
    };

    const amount_previous_raw = pickFirst(
        it.amount_previous,
        it.prev,
        it.previous,
        it.amount_prev,
        it.amount_prior,
        findPrevField(it),
        0
    );

    return {
        ...it,
        name,
        note,
        amount_current: toNumberSafe(amount_current),
        amount_previous: toNumberSafe(amount_previous_raw),
    };
};

const normalizeSection = (rawSection) => {
    const sec = rawSection || {};
    const title = pickFirst(sec.title, sec.name, "");
    const items = getItemsFrom(sec).map(normalizeItem);
    const total_curr = toNumberSafe(
        pickFirst(
            sec.total?.curr,
            sec.total_curr,
            sec.total_current,
            sec.curr,
            sec.current,
            sec.total,
            items.reduce((s, i) => s + (i.amount_current || 0), 0)
        )
    );
    const total_prev = toNumberSafe(
        pickFirst(
            sec.total?.prev,
            sec.total_prev,
            sec.total_previous,
            sec.prev,
            sec.previous,
            items.reduce((s, i) => s + (i.amount_previous || 0), 0)
        )
    );

    return {
        title,
        items,
        total_curr,
        total_prev,
        curr: total_curr,
        prev: total_prev,
        total: { curr: total_curr, prev: total_prev },
        raw: sec,
    };
};

const normalizeData = (raw = {}) => {
    if (!raw) return {};
    const meta = raw.meta || raw.metadata || raw._meta || {};

    const assetsRaw = pickFirst(
        raw.assets,
        raw.balance_sheet?.assets,
        raw.statement_of_financial_position?.assets,
        raw.balanceSheet?.assets,
        raw.assets_section,
        {}
    );
    const liabilitiesRaw = pickFirst(
        raw.liabilities,
        raw.balance_sheet?.liabilities,
        raw.balanceSheet?.liabilities,
        raw.liab_section,
        {}
    );
    const equityRaw = pickFirst(
        raw.equity,
        raw.shareholders_equity,
        raw.equity_section,
        {}
    );
    const incomeRaw = pickFirst(
        raw.income,
        raw.profit_and_loss?.income,
        raw.profit_loss?.income,
        raw.pl?.income,
        raw.revenue,
        {}
    );
    const expensesRaw = pickFirst(
        raw.expenses,
        raw.profit_and_loss?.expenses,
        raw.profit_loss?.expenses,
        raw.pl?.expenses,
        raw.costs,
        {}
    );

    // Assets often come with current / non_current nested sections
    let assets = {};
    if (assetsRaw?.current || assetsRaw?.non_current) {
        assets.current = normalizeSection(assetsRaw.current || {});
        assets.non_current = normalizeSection(
            assetsRaw.non_current || assetsRaw.fixed_assets || {}
        );
        assets.grand_total = normalizeSection(
            assetsRaw.grand_total || assetsRaw.total || {}
        );
    } else if (assetsRaw && (assetsRaw.items || assetsRaw.rows)) {
        const flat = normalizeSection(assetsRaw);
        assets.current = {
            title: flat.title || "สินทรัพย์",
            items: flat.items,
            total: { curr: flat.total_curr, prev: flat.total_prev },
            total_curr: flat.total_curr,
            total_prev: flat.total_prev,
        };
        assets.non_current = {
            title: "",
            items: [],
            total: { curr: 0, prev: 0 },
            total_curr: 0,
            total_prev: 0,
        };
        assets.grand_total = {
            title: assetsRaw.total?.title || "รวมสินทรัพย์",
            curr: flat.total_curr,
            prev: flat.total_prev,
        };
    } else {
        assets = normalizeSection(assetsRaw);
    }

    // Liabilities and Equity often structured similarly
    let liabilities = {};
    if (liabilitiesRaw?.current || liabilitiesRaw?.non_current) {
        liabilities.current = normalizeSection(liabilitiesRaw.current || {});
        liabilities.non_current = normalizeSection(
            liabilitiesRaw.non_current || {}
        );
        liabilities.grand_total = normalizeSection(
            liabilitiesRaw.grand_total || liabilitiesRaw.total || {}
        );
    } else {
        liabilities = normalizeSection(liabilitiesRaw);
    }

    let equity = {};
    if (equityRaw?.issued_capital || equityRaw?.items || equityRaw?.total) {
        equity = normalizeSection(equityRaw);
    } else {
        equity = normalizeSection(equityRaw);
    }

    const income = normalizeSection(incomeRaw);
    const expenses = normalizeSection(expensesRaw);

    // try to capture issued capital if present
    const issued =
        raw.equity?.issued_capital ||
        raw.issued_capital ||
        equityRaw.issued_capital ||
        {};
    const issued_items = getItemsFrom(issued).map(normalizeItem);
    equity.issued_capital = { items: issued_items };

    const total_liabilities_equity_raw = pickFirst(
        raw.total_liabilities_equity,
        raw.total_liab_equity,
        raw.total,
        raw.total_assets_liabilities_equity,
        {}
    );
    const total_liabilities_equity = {
        curr: toNumberSafe(
            pickFirst(
                total_liabilities_equity_raw.curr,
                total_liabilities_equity_raw.total_curr,
                total_liabilities_equity_raw.total_current,
                total_liabilities_equity_raw.amount,
                total_liabilities_equity_raw.value
            )
        ),
        prev: toNumberSafe(
            pickFirst(
                total_liabilities_equity_raw.prev,
                total_liabilities_equity_raw.total_prev,
                total_liabilities_equity_raw.total_previous
            )
        ),
        title: pickFirst(
            total_liabilities_equity_raw.title,
            "รวมหนี้สินและส่วนของผู้ถือหุ้น"
        ),
    };

    const soce = pickFirst(
        raw.equity_changes,
        raw.shareholders_equity_changes,
        raw.statement_of_changes_in_equity,
        raw.soce,
        raw.equity_changes_rows,
        null
    );

    // Special-case: many API responses include a flat display.rows array (type/label/amount_current)
    // Parse that into structured sections when present.
    const parseDisplayRows = (rows = []) => {
        const sections = {
            assets: {
                current: { items: [] },
                non_current: { items: [] },
                grand_total: { curr: 0, prev: 0 },
            },
            liabilities: {
                current: { items: [] },
                non_current: { items: [] },
                grand_total: { curr: 0, prev: 0 },
            },
            equity: {
                items: [],
                total: { curr: 0, prev: 0 },
                issued_capital: { items: [] },
            },
            income: { items: [], total: { curr: 0, prev: 0 } },
            expenses: { items: [], total: { curr: 0, prev: 0 } },
        };

        let currentBucket = null;
        const matches = (text, re) => (text || "").toString().match(re);

        rows.forEach((r) => {
            const type = (r.type || "").toString();
            const label = pickFirst(
                r.label_th,
                r.label,
                r.label_en,
                r.name,
                ""
            ).toString();
            const amount_current = toNumberSafe(
                pickFirst(r.amount_current, r.curr, r.current, r.amount, r.value)
            );
            const amount_prev = toNumberSafe(
                pickFirst(r.amount_previous, r.prev, r.previous, r.amount_prev)
            );

            // header rows denote section changes
            if (
                /header/i.test(type) ||
                /header_sub/i.test(type) ||
                /header_sub/.test(type)
            ) {
                // determine which section based on keywords
                if (
                    matches(
                        label,
                        /สินทรัพย์|Assets|Current Assets|Non-Current Assets|สินทรัพย์หมุนเวียน|สินทรัพย์ไม่หมุนเวียน/i
                    )
                ) {
                    // default to current assets unless label mentions not-current
                    if (matches(label, /ไม่หมุนเวียน|Non-Current/i))
                        currentBucket = "assets.non_current";
                    else currentBucket = "assets.current";
                } else if (
                    matches(
                        label,
                        /หนี้สิน|Liabilities|Current Liabilities|Non-Current Liabilities|หนี้สินหมุนเวียน|หนี้สินไม่หมุนเวียน/i
                    )
                ) {
                    if (matches(label, /ไม่หมุนเวียน|Non-Current/i))
                        currentBucket = "liabilities.non_current";
                    else currentBucket = "liabilities.current";
                } else if (
                    matches(label, /ส่วนของผู้ถือหุ้น|Shareholders|Equity|หุ้น|ทุน/i)
                ) {
                    currentBucket = "equity";
                } else if (matches(label, /รายได้|Revenue|Income/i)) {
                    currentBucket = "income";
                } else if (matches(label, /ค่าใช้จ่าย|Expenses|Cost|ค่าใช้จ่ายในการ/i)) {
                    currentBucket = "expenses";
                }
                return;
            }

            // check code for bucket detection (higher priority than currentBucket)
            const code = (r.code || "").toString().toUpperCase();
            let bucketOverride = null;
            if (code.startsWith("A1")) bucketOverride = "assets.current";
            else if (code.startsWith("A2")) bucketOverride = "assets.non_current";
            else if (code.startsWith("L1")) bucketOverride = "liabilities.current";
            else if (code.startsWith("L2")) bucketOverride = "liabilities.non_current";
            else if (code.startsWith("O")) bucketOverride = "equity";
            else if (code.startsWith("R")) bucketOverride = "income";
            else if (code.startsWith("E")) bucketOverride = "expenses";

            const targetBucket = bucketOverride || currentBucket;
            if (!targetBucket) return;

            // group_row / row -> actual items
            if (/row|group_row|data|item/i.test(type) || label) {
                // If this row contains nested items (children), and its label indicates issued capital,
                // prefer showing a single parent item whose previous value comes from child's PY (Final) when available.
                if (Array.isArray(r.items) && r.items.length && /ทุน/i.test(label)) {
                    // User requested: show item 1's values (index 1) instead of the aggregated parent.
                    const preferredChild =
                        r.items[1] ??
                        r.items.find((c) => c && (c.PY !== undefined || c.YP1 !== undefined)) ??
                        r.items[0];
                    const child = preferredChild;

                    const extractFromChild = (ch, candidatesRegexList) => {
                        if (!ch || typeof ch !== "object") return undefined;
                        // try direct known keys first
                        for (const k of Object.keys(ch)) {
                            const lk = k.toLowerCase();
                            if (candidatesRegexList.some((re) => re.test(lk))) return ch[k];
                        }
                        // try number-like keys
                        for (const k of Object.keys(ch)) {
                            if (typeof ch[k] === "number") return ch[k];
                        }
                        return undefined;
                    };

                    const currCandidates = [
                        /amount_current|amountcurr|amountcurrent|amount|curr|current|py|yp|value/,
                    ];
                    const prevCandidates = [
                        /amount_previous|amount_prev|prev|previous|py|py1|yp1|final|yp/,
                    ];

                    const childCurrRaw = extractFromChild(child, currCandidates);
                    const childPrevRaw = extractFromChild(child, prevCandidates);

                    const item = normalizeItem({
                        name: pickFirst(
                            child.name,
                            child.label,
                            child["Account name"],
                            child["Account Name"],
                            label
                        ),
                        amount_current: childCurrRaw ?? amount_current,
                        amount_previous: childPrevRaw ?? amount_prev,
                        note: child.note || child.remark || r.note || r.remark,
                    });

                    if (targetBucket === "assets.current")
                        sections.assets.current.items.push(item);
                    else if (targetBucket === "assets.non_current")
                        sections.assets.non_current.items.push(item);
                    else if (targetBucket === "liabilities.current")
                        sections.liabilities.current.items.push(item);
                    else if (targetBucket === "liabilities.non_current")
                        sections.liabilities.non_current.items.push(item);
                    else if (targetBucket === "equity") sections.equity.items.push(item);
                    else if (targetBucket === "income") sections.income.items.push(item);
                    else if (targetBucket === "expenses")
                        sections.expenses.items.push(item);
                } else {
                    const item = normalizeItem({
                        name: label,
                        amount_current,
                        amount_previous: amount_prev,
                        note: r.note || r.remark,
                    });

                    if (targetBucket === "assets.current")
                        sections.assets.current.items.push(item);
                    else if (targetBucket === "assets.non_current")
                        sections.assets.non_current.items.push(item);
                    else if (targetBucket === "liabilities.current")
                        sections.liabilities.current.items.push(item);
                    else if (targetBucket === "liabilities.non_current")
                        sections.liabilities.non_current.items.push(item);
                    else if (targetBucket === "equity") sections.equity.items.push(item);
                    else if (targetBucket === "income") sections.income.items.push(item);
                    else if (targetBucket === "expenses")
                        sections.expenses.items.push(item);
                }
            }
        });

        // compute totals
        const sumItems = (arr) => arr.reduce((s, it) => s + (it.amount_current || 0), 0);
        const sumPrev = (arr) => arr.reduce((s, it) => s + (it.amount_previous || 0), 0);

        sections.assets.current.total_curr = sumItems(sections.assets.current.items);
        sections.assets.current.total_prev = sumPrev(sections.assets.current.items);
        sections.assets.non_current.total_curr = sumItems(
            sections.assets.non_current.items
        );
        sections.assets.non_current.total_prev = sumPrev(
            sections.assets.non_current.items
        );
        sections.assets.grand_total.curr =
            sections.assets.current.total_curr + sections.assets.non_current.total_curr;
        sections.assets.grand_total.prev =
            sections.assets.current.total_prev + sections.assets.non_current.total_prev;

        sections.liabilities.current.total_curr = sumItems(
            sections.liabilities.current.items
        );
        sections.liabilities.current.total_prev = sumPrev(
            sections.liabilities.current.items
        );
        sections.liabilities.non_current.total_curr = sumItems(
            sections.liabilities.non_current.items
        );
        sections.liabilities.non_current.total_prev = sumPrev(
            sections.liabilities.non_current.items
        );
        sections.liabilities.grand_total.curr =
            sections.liabilities.current.total_curr +
            sections.liabilities.non_current.total_curr;
        sections.liabilities.grand_total.prev =
            sections.liabilities.current.total_prev +
            sections.liabilities.non_current.total_prev;

        sections.equity.total.curr = sumItems(sections.equity.items);
        sections.equity.total.prev = sumPrev(sections.equity.items);

        sections.income.total.curr = sumItems(sections.income.items);
        sections.income.total.prev = sumPrev(sections.income.items);

        sections.expenses.total.curr = sumItems(sections.expenses.items);
        sections.expenses.total.prev = sumPrev(sections.expenses.items);

        return sections;
    };

    // If API returned display.rows (flattened), parse it and incorporate
    if (
        raw.display &&
        Array.isArray(raw.display.rows) &&
        raw.display.rows.length
    ) {
        const parsed = parseDisplayRows(raw.display.rows);
        // only override if we didn't already have content
        if (parsed) {
            // map parsed structure into normalized shape
            assets = assets || {};
            assets.current =
                assets.current && assets.current.items && assets.current.items.length
                    ? assets.current
                    : normalizeSection({ items: parsed.assets.current.items });
            assets.non_current =
                assets.non_current &&
                    assets.non_current.items &&
                    assets.non_current.items.length
                    ? assets.non_current
                    : normalizeSection({ items: parsed.assets.non_current.items });
            assets.grand_total =
                assets.grand_total && (assets.grand_total.curr || assets.grand_total.prev)
                    ? assets.grand_total
                    : {
                        title: "รวมสินทรัพย์",
                        curr: parsed.assets.grand_total.curr,
                        prev: parsed.assets.grand_total.prev,
                    };

            liabilities = liabilities || {};
            liabilities.current =
                liabilities.current &&
                    liabilities.current.items &&
                    liabilities.current.items.length
                    ? liabilities.current
                    : normalizeSection({ items: parsed.liabilities.current.items });
            liabilities.non_current =
                liabilities.non_current &&
                    liabilities.non_current.items &&
                    liabilities.non_current.items.length
                    ? liabilities.non_current
                    : normalizeSection({ items: parsed.liabilities.non_current.items });
            liabilities.grand_total =
                liabilities.grand_total &&
                    (liabilities.grand_total.curr || liabilities.grand_total.prev)
                    ? liabilities.grand_total
                    : {
                        title: "รวมหนี้สิน",
                        curr: parsed.liabilities.grand_total.curr,
                        prev: parsed.liabilities.grand_total.prev,
                    };

            equity = equity || {};
            equity.items =
                equity.items && equity.items.length
                    ? equity.items
                    : parsed.equity.items.map(normalizeItem);
            equity.total =
                equity.total && (equity.total.curr || equity.total.prev)
                    ? equity.total
                    : { curr: parsed.equity.total.curr, prev: parsed.equity.total.prev };

            income.items =
                income.items && income.items.length
                    ? income.items
                    : parsed.income.items.map(normalizeItem);
            income.total =
                income.total && (income.total.curr || income.total.prev)
                    ? income.total
                    : { curr: parsed.income.total.curr, prev: parsed.income.total.prev };

            expenses.items =
                expenses.items && expenses.items.length
                    ? expenses.items
                    : parsed.expenses.items.map(normalizeItem);
            expenses.total =
                expenses.total && (expenses.total.curr || expenses.total.prev)
                    ? expenses.total
                    : { curr: parsed.expenses.total.curr, prev: parsed.expenses.total.prev };

            total_liabilities_equity.curr =
                total_liabilities_equity.curr || parsed.liabilities.grand_total.curr;
            total_liabilities_equity.prev =
                total_liabilities_equity.prev || parsed.liabilities.grand_total.prev;
        }
    }

    return {
        meta,
        assets,
        liabilities,
        equity,
        income,
        expenses,
        total_liabilities_equity,
        soce,
        // keep raw for any other lookups
        _raw: raw,
    };
};

// If the normalized sections are empty, try to guess arrays of items from the raw payload
const guessSectionsFromRaw = (normalized) => {
    const raw = normalized._raw || {};
    const isItemLike = (obj) => {
        if (!obj || typeof obj !== "object") return false;
        const keys = Object.keys(obj);
        // common fields: name/label and curr/prev/amount/value
        return (
            keys.some((k) => /name|label|account|title/i.test(k)) &&
            keys.some((k) => /curr|prev|amount|value|balance/i.test(k))
        );
    };

    const scanForArrays = (node) => {
        if (!node || typeof node !== "object") return null;
        for (const k of Object.keys(node)) {
            const v = node[k];
            if (Array.isArray(v) && v.length && isItemLike(v[0])) return v;
        }
        return null;
    };

    // try assets.current
    if (
        (!normalized.assets?.current?.items ||
            normalized.assets.current.items.length === 0) &&
        raw
    ) {
        const candidates = [
            raw.assets,
            raw.balance_sheet,
            raw.balanceSheet,
            raw.statement_of_financial_position,
            raw,
        ];
        for (const c of candidates) {
            const arr = scanForArrays(c);
            if (arr) {
                normalized.assets = normalized.assets || {};
                normalized.assets.current = normalized.assets.current || {
                    items: [],
                    title: "สินทรัพย์หมุนเวียน",
                    total_curr: 0,
                    total_prev: 0,
                };
                normalized.assets.current.items = arr.map(normalizeItem);
                normalized.assets.current.total_curr = normalized.assets.current.items.reduce(
                    (s, it) => s + (it.amount_current || 0),
                    0
                );
                normalized.assets.current.total_prev = normalized.assets.current.items.reduce(
                    (s, it) => s + (it.amount_previous || 0),
                    0
                );
                break;
            }
        }
    }

    // liabilities
    if (
        (!normalized.liabilities?.current?.items ||
            normalized.liabilities.current.items.length === 0) &&
        raw
    ) {
        const arr = scanForArrays(raw.liabilities || raw);
        if (arr) {
            normalized.liabilities = normalized.liabilities || {};
            normalized.liabilities.current = normalizeSection({ items: arr });
        }
    }

    // income/expenses
    if (
        (!normalized.income?.items || normalized.income.items.length === 0) &&
        raw
    ) {
        const arr = scanForArrays(raw.income || raw.revenue || raw);
        if (arr) normalized.income = normalizeSection({ items: arr });
    }

    if (
        (!normalized.expenses?.items || normalized.expenses.items.length === 0) &&
        raw
    ) {
        const arr = scanForArrays(raw.expenses || raw.costs || raw);
        if (arr) normalized.expenses = normalizeSection({ items: arr });
    }

    return normalized;
};

// =========================================================
// PDF: เฉพาะงบการเงิน (ไม่มีหน้าปก/ไม่มีรายงานผู้สอบบัญชี)
// =========================================================
export const generateBalanceSheetPDF = async (
    data,
    companyName = "บริษัท ตัวอย่าง จำกัด",
    options = { mode: "download" } // mode: "download" | "preview"
) => {
    const doc = new jsPDF();
    let activeFont = "helvetica";

    // normalize input shape (backend may change field names)
    data = normalizeData(data);

    // โหลดฟอนต์ไทย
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

    // Prepare Date
    let yearBE;
    let dateObj;

    if (data.meta?.year && !isNaN(parseInt(data.meta.year))) {
        yearBE = parseInt(data.meta.year);
        // If it's a 4-digit year <= 2100, assume it's AD and convert to BE
        if (yearBE <= 2100) yearBE += 543;
        dateObj = new Date(yearBE - 543, 11, 31); // Default to end of year
    } else {
        dateObj = new Date(data.meta?.report_date || new Date());
        yearBE = dateObj.getFullYear() + 543;
    }

    const dayNum = dateObj.getDate();
    const monthThai = dateObj.toLocaleDateString("th-TH", { month: "long" });
    const yearStr = String(yearBE);
    const prevYearStr = String(yearBE - 1);
    const reportDateText = `ณ วันที่ ${dayNum} ${monthThai} ${yearBE}`;
    const forYearText = `สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม ${yearBE}`;
    const startYTable = 55;

    // =========================================================
    // NEW: Cover Page Helper
    // =========================================================
    const drawCoverPage = () => {
        const company = data.meta?.company || {};
        const companyNameFull = pickFirst(
            company.company_name,
            company.name,
            data.meta?.company_name,
            companyName,
            "บริษัท ตัวอย่าง จำกัด"
        );

        // Draw Lines
        doc.setLineWidth(1.5);
        doc.line(35, 60, 35, 170); // Thick vertical line
        doc.setLineWidth(0.2);
        doc.line(35, 60, 180, 60); // Thin horizontal line

        doc.setFont("THSarabun", "bold");
        doc.setFontSize(22);
        const marginX = 40;
        let currentY = 85;

        doc.text(companyNameFull, marginX, currentY);
        currentY += 12;

        doc.text("รายงานของผู้สอบบัญชีรับอนุญาต และงบการเงิน", marginX, currentY);
        currentY += 12;

        doc.setFont("THSarabun", "normal");
        doc.text(forYearText, marginX, currentY);
    };

    // =========================================================
    // NEW: Note 1 (About Statements) Helper
    // =========================================================
    const drawNote1 = () => {
        const company = data.meta?.company || {};
        const companyNameFull = company.company_name || companyName;

        doc.setFont("THSarabun", "bold");
        doc.setFontSize(18);
        doc.text(companyNameFull, 20, 22);

        doc.setFontSize(16);
        doc.text("หมายเหตุประกอบงบการเงิน", 105, 40, { align: "center" });
        doc.setFont("THSarabun", "normal");
        doc.text(forYearText, 105, 48, { align: "center" });

        let currentY = 70;
        doc.setFont("THSarabun", "bold");
        doc.text(REPORT_TEXT.NOTE_1_TITLE, 20, currentY);
        currentY += 10;

        doc.setFont("THSarabun", "normal");

        // Registration Number
        doc.text(REPORT_TEXT.NOTE_1_REG_NUMBER, 30, currentY);
        doc.text(company.tax_id || company.registration_number || "-", 80, currentY);
        currentY += 8;

        // Registration Date
        doc.text(REPORT_TEXT.NOTE_1_REG_DATE, 30, currentY);
        const regDateText = company.registration_date ? getThaiDate(company.registration_date) : "-";
        doc.text(regDateText, 95, currentY);
        currentY += 8;

        // Address
        doc.text(REPORT_TEXT.NOTE_1_ADDRESS, 30, currentY);
        const address = company.address_th || company.address || "-";
        const addressLines = doc.splitTextToSize(address, 110);
        doc.text(addressLines, 75, currentY);
        currentY += addressLines.length * 6 + 2;

        // Business Nature
        doc.text(REPORT_TEXT.NOTE_1_NATURE, 30, currentY);
        const nature = company.business_type || company.nature || "-";
        const natureLines = doc.splitTextToSize(nature, 100);
        doc.text(natureLines, 100, currentY);
    };

    // =========================================================
    // Header helpers (สำคัญ: วาดซ้ำทุกหน้าเมื่อ autoTable ตัดหน้า)
    // =========================================================
    const drawBalanceSheetHeader = (baseTitle, firstPageNo) => {
        const currentPageNo = doc.internal.getCurrentPageInfo().pageNumber;
        const isContinued = currentPageNo > firstPageNo;
        const title = isContinued ? `${baseTitle} (ต่อ)` : baseTitle;

        doc.setFont("THSarabun", "bold");
        doc.setFontSize(18);
        doc.text(companyName, 20, 22);
        doc.setFontSize(16);
        doc.text(title, 20, 30);

        doc.setFont("THSarabun", "normal");
        doc.setFontSize(14);
        doc.text(reportDateText, 20, 38);

        // คอลัมน์ (เหมือนเดิม)
        const _tableLeft = 20;
        const _col0W = 95;
        const _col1W = 30; // note column
        const _col2W = 25; // current
        const _col3W = 25; // previous

        const _year1X_base = _tableLeft + _col0W + _col1W + _col2W / 2;
        const _year2X_base = _tableLeft + _col0W + _col1W + _col2W + _col3W / 2;

        // shift header right by 2% of page width (moved left 1%)
        const _shift = doc.internal.pageSize.getWidth() * 0.02;
        const _year1X = _year1X_base + _shift;
        const _year2X = _year2X_base + _shift;
        const _unitX = (_year1X + _year2X) / 2;

        doc.setFontSize(12);
        doc.setFont("THSarabun", "bold");
        doc.text("หน่วย : บาท", _unitX, startYTable - 2, { align: "center" });

        const unitRuleShift = doc.internal.pageSize.getHeight() * 0.005;
        const unitRuleY = startYTable - unitRuleShift;
        doc.setLineWidth(0.5);
        doc.line(_year1X - 12, unitRuleY, _year2X + 12, unitRuleY);

        const yearY = startYTable + 2;
        doc.text(yearStr, _year1X, yearY, { align: "center" });
        doc.text(prevYearStr, _year2X, yearY, { align: "center" });

        const underlineHalf = 12;
        doc.line(
            _year1X - underlineHalf,
            yearY + 2,
            _year1X + underlineHalf,
            yearY + 2
        );
        doc.line(
            _year2X - underlineHalf,
            yearY + 2,
            _year2X + underlineHalf,
            yearY + 2
        );

        // หมายเหตุ + ขีดเส้นใต้ (shift left by 5% of page width)
        try {
            const _noteText = "หมายเหตุ";
            const prevSize = doc.getFontSize();
            doc.setFont("THSarabun", "bold");
            doc.setFontSize(12);
            const noteW = doc.getTextWidth(_noteText);
            const noteShift = doc.internal.pageSize.getWidth() * 0.04; // 4% of page width (moved left 1%)
            const noteXBase = 140;
            const noteX = noteXBase - noteShift;
            const noteY = startYTable;
            const noteYLine = startYTable + 2;

            doc.text(_noteText, noteX, noteY, { align: "center" });
            // shorten underline: 0.8 unit padding left and right
            doc.line(
                noteX - noteW / 2 - 0.8,
                noteYLine,
                noteX + noteW / 2 + 0.8,
                noteYLine
            );
            doc.setFontSize(prevSize);
        } catch (e) {
            console.debug("Could not draw underline for หมายเหตุ", e);
        }
    };

    const drawPLHeader = (baseTitle, firstPageNo) => {
        const currentPageNo = doc.internal.getCurrentPageInfo().pageNumber;
        const isContinued = currentPageNo > firstPageNo;
        const title = isContinued ? `${baseTitle} (ต่อ)` : baseTitle;

        doc.setFont("THSarabun", "bold");
        doc.setFontSize(18);
        doc.text(companyName, 20, 22);
        doc.setFontSize(16);
        doc.text(title, 20, 30);

        doc.setFont("THSarabun", "normal");
        doc.setFontSize(14);
        doc.text(reportDateText, 20, 38);

        // match BalanceSheet header layout: compute columns and centered year/unit
        const _tableLeft = 20;
        const _col0W = 95;
        const _col1W = 30; // note column
        const _col2W = 25; // current
        const _col3W = 25; // previous

        const _year1X_base = _tableLeft + _col0W + _col1W + _col2W / 2;
        const _year2X_base = _tableLeft + _col0W + _col1W + _col2W + _col3W / 2;

        // shift header right by same percentage as other pages
        const _shift = doc.internal.pageSize.getWidth() * 0.02;
        const _year1X = _year1X_base + _shift;
        const _year2X = _year2X_base + _shift;
        const _unitX = (_year1X + _year2X) / 2;

        doc.setFontSize(12);
        doc.setFont("THSarabun", "bold");
        doc.text("หน่วย : บาท", _unitX, startYTable - 2, { align: "center" });

        const unitRuleShift = doc.internal.pageSize.getHeight() * 0.005;
        const unitRuleY = startYTable - unitRuleShift;
        doc.setLineWidth(0.5);
        doc.line(_year1X - 12, unitRuleY, _year2X + 12, unitRuleY);

        const yearY = startYTable + 2;
        doc.text(yearStr, _year1X, yearY, { align: "center" });
        doc.text(prevYearStr, _year2X, yearY, { align: "center" });

        const underlineHalf = 12;
        doc.line(
            _year1X - underlineHalf,
            yearY + 2,
            _year1X + underlineHalf,
            yearY + 2
        );
        doc.line(
            _year2X - underlineHalf,
            yearY + 2,
            _year2X + underlineHalf,
            yearY + 2
        );

        // หมายเหตุ + ขีดเส้นใต้ (shift left by 4% of page width)
        try {
            const _noteText = "หมายเหตุ";
            const prevSize = doc.getFontSize();
            doc.setFont("THSarabun", "bold");
            doc.setFontSize(12);
            const noteW = doc.getTextWidth(_noteText);
            const noteShift = doc.internal.pageSize.getWidth() * 0.04; // 4% of page width
            const noteXBase = 140;
            const noteX = noteXBase - noteShift;
            const noteY = startYTable;
            const noteYLine = startYTable + 2;

            doc.text(_noteText, noteX, noteY, { align: "center" });
            doc.line(
                noteX - noteW / 2 - 0.8,
                noteYLine,
                noteX + noteW / 2 + 0.8,
                noteYLine
            );
            doc.setFontSize(prevSize);
        } catch (e) {
            console.debug("Could not draw underline for หมายเหตุ", e);
        }
    };

    // ✅ เพิ่ม: SoCE Header (วาดซ้ำได้เวลาตัดหน้า)
    const drawSoCEHeader = (baseTitle, firstPageNo) => {
        const currentPageNo = doc.internal.getCurrentPageInfo().pageNumber;
        const isContinued = currentPageNo > firstPageNo;
        const title = isContinued ? `${baseTitle} (ต่อ)` : baseTitle;

        doc.setFont("THSarabun", "bold");
        doc.setFontSize(18);
        doc.text(companyName, 20, 22);
        doc.setFontSize(16);
        doc.text(title, 20, 30);

        doc.setFont("THSarabun", "normal");
        doc.setFontSize(14);
        const yearEndText =
            data?.meta?.year_end_text ||
            `สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม ${yearStr}`;
        doc.text(yearEndText, 20, 38);

        doc.setFont("THSarabun", "bold");
        doc.setFontSize(12);
        doc.text("หน่วย:บาท", 195, 48, { align: "right" });

        // เส้นใต้บริเวณหัวตารางด้านขวา (คล้ายรูป)
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.5);
        doc.line(110, 50, 195, 50);
    };

    // =========================================================
    // ORCHESTRATION: Create Pages
    // =========================================================

    // Page 1: Cover
    drawCoverPage();

    // Page 2: Note 1 (About Statements)
    doc.addPage();
    drawNote1();

    // Page 3: Balance Sheet (Assets)
    doc.addPage();
    // =========================================================
    // PAGE 1: ASSETS (หัวซ้ำอัตโนมัติเมื่อ table ยาว)
    // =========================================================
    const BS_TITLE = safeText(
        data?.meta?.balance_sheet_title,
        "งบแสดงฐานะการเงิน"
    );
    const firstPageNoAssets = doc.internal.getCurrentPageInfo().pageNumber;
    drawBalanceSheetHeader(BS_TITLE, firstPageNoAssets);

    const assetsTableBody = [];
    const addSection = (text) =>
        assetsTableBody.push([
            { content: text, styles: { fontStyle: "bold", fontSize: 12 } },
            "",
            "",
            "",
        ]);
    const addSubSection = (text) =>
        assetsTableBody.push([
            {
                content: text,
                styles: { fontStyle: "bold", fontSize: 11, cellPadding: { left: 5 } },
            },
            "",
            "",
            "",
        ]);
    const addItem = (item) =>
        assetsTableBody.push([
            { content: item.name || "", styles: { cellPadding: { left: 10 } } },
            item.note ?? "",
            { content: fmt(item.amount_current), styles: { halign: "right" } },
            {
                content: fmt(
                    item.amount_prev ?? item.amount_previous ?? item.prev ?? null
                ),
                styles: { halign: "right" },
            },
        ]);
    const addTotal = (text, curr, prev) =>
        assetsTableBody.push([
            {
                content: text,
                styles: { fontStyle: "bold", cellPadding: { left: 5 } },
            },
            "",
            {
                content: fmt(curr),
                styles: { halign: "right", fontStyle: "bold" },
            },
            {
                content: fmt(prev),
                styles: { halign: "right", fontStyle: "bold" },
            },
        ]);
    const addEmpty = () =>
        assetsTableBody.push([
            { content: "", colSpan: 4, styles: { minCellHeight: 3 } },
        ]);

    addSection(safeText(data.assets?.title, "สินทรัพย์"));

    const currTitle = safeText(data.assets?.current?.title, "สินทรัพย์หมุนเวียน");
    addSubSection(currTitle);
    data.assets?.current?.items?.forEach((item) => addItem(item));
    addTotal(
        "รวม" + currTitle,
        data.assets?.current?.total_curr,
        data.assets?.current?.total_prev
    );
    addEmpty();

    const nonCurrTitle = safeText(
        data.assets?.non_current?.title,
        "สินทรัพย์ไม่หมุนเวียน"
    );
    addSubSection(nonCurrTitle);
    data.assets?.non_current?.items?.forEach((item) => addItem(item));
    addTotal(
        "รวม" + nonCurrTitle,
        data.assets?.non_current?.total_curr,
        data.assets?.non_current?.total_prev
    );
    addEmpty();

    const grandTotalAssetsTitle = safeText(
        data.assets?.grand_total?.title,
        "รวมสินทรัพย์"
    );
    addTotal(
        grandTotalAssetsTitle,
        data.assets?.grand_total?.curr,
        data.assets?.grand_total?.prev
    );

    autoTable(doc, {
        startY: startYTable + 6,
        body: assetsTableBody,
        styles: {
            font: activeFont,
            fontSize: 11,
            cellPadding: 1.5,
            textColor: [0, 0, 0],
            lineWidth: 0,
        },
        columnStyles: {
            0: { cellWidth: 95 },
            1: { cellWidth: 30, halign: "center" },
            2: { cellWidth: 25, halign: "right" },
            3: { cellWidth: 25, halign: "right" },
        },
        theme: "plain",
        margin: { left: 20, right: 15 },
        // ✅ วาดหัวซ้ำทุกหน้าที่ถูกตัด
        didDrawPage: () => drawBalanceSheetHeader(BS_TITLE, firstPageNoAssets),
        didDrawCell: function (dataCell) {
            if (dataCell.column.index === 2 || dataCell.column.index === 3) {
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

    // footer หน้า assets
    let assetsFooterY = doc.lastAutoTable?.finalY + 15 || 200;
    if (assetsFooterY > 250) {
        doc.addPage();
        assetsFooterY = 40;
    }
    doc.setFont("THSarabun", "normal");
    doc.setFontSize(11);
    doc.text(REPORT_TEXT.FOOTER_NOTE_1, 20, assetsFooterY);

    assetsFooterY += 15;
    doc.setFont("THSarabun", "bold");
    doc.text("ขอรับรองว่าถูกต้อง", 105, assetsFooterY, { align: "center" });

    assetsFooterY += 20;
    doc.setFont("THSarabun", "normal");
    const dir1a = data.meta?.director1_name || "(........................................)";
    doc.text(dir1a, 60, assetsFooterY, { align: "center" });
    const dir2a = data.meta?.director2_name || "(........................................)";
    doc.text(dir2a, 150, assetsFooterY, { align: "center" });

    assetsFooterY += 8;
    doc.text("กรรมการ", 105, assetsFooterY, { align: "center" });

    assetsFooterY += 12;
    doc.setFontSize(10);
    doc.text(REPORT_TEXT.FOOTER_NOTE_2, 20, assetsFooterY);

    // =========================================================
    // PAGE 2: LIABILITIES & EQUITY (หัวซ้ำอัตโนมัติเมื่อ table ยาว)
    // =========================================================
    doc.addPage();
    const firstPageNoLiab = doc.internal.getCurrentPageInfo().pageNumber;
    drawBalanceSheetHeader(BS_TITLE, firstPageNoLiab);

    const liabTableBody = [];
    const addSecL = (t) =>
        liabTableBody.push([
            { content: t, styles: { fontStyle: "bold", fontSize: 12 } },
            "",
            "",
            "",
        ]);
    const addSubL = (t) =>
        liabTableBody.push([
            {
                content: t,
                styles: { fontStyle: "bold", fontSize: 11, cellPadding: { left: 5 } },
            },
            "",
            "",
            "",
        ]);
    const addItemL = (i) =>
        liabTableBody.push([
            { content: i.name || "", styles: { cellPadding: { left: 10 } } },
            i.note ?? "",
            { content: fmt(i.amount_current), styles: { halign: "right" } },
            {
                content: fmt(
                    i.amount_prev ?? i.amount_previous ?? i.prev ?? null
                ),
                styles: { halign: "right" },
            },
        ]);
    const addTotalL = (t, curr, prev) =>
        liabTableBody.push([
            {
                content: t,
                styles: { fontStyle: "bold", cellPadding: { left: 5 } },
            },
            "",
            {
                content: fmt(curr),
                styles: { halign: "right", fontStyle: "bold" },
            },
            {
                content: fmt(prev),
                styles: { halign: "right", fontStyle: "bold" },
            },
        ]);
    const addEmptyL = () =>
        liabTableBody.push([
            { content: "", colSpan: 4, styles: { minCellHeight: 3 } },
        ]);

    addSecL("หนี้สินและส่วนของผู้ถือหุ้น");

    const liabCurrTitle = safeText(
        data.liabilities?.current?.title,
        "หนี้สินหมุนเวียน"
    );
    addSubL(liabCurrTitle);
    data.liabilities?.current?.items?.forEach((item) => addItemL(item));
    addTotalL(
        "รวม" + liabCurrTitle,
        data.liabilities?.current?.total_curr,
        data.liabilities?.current?.total_prev
    );
    addEmptyL();

    const liabNonCurrTitle = safeText(
        data.liabilities?.non_current?.title,
        "หนี้สินไม่หมุนเวียน"
    );
    addSubL(liabNonCurrTitle);
    data.liabilities?.non_current?.items?.forEach((item) => addItemL(item));
    addTotalL(
        "รวม" + liabNonCurrTitle,
        data.liabilities?.non_current?.total_curr,
        data.liabilities?.non_current?.total_prev
    );

    addTotalL(
        safeText(data.liabilities?.grand_total?.title, "รวมหนี้สิน"),
        data.liabilities?.grand_total?.curr,
        data.liabilities?.grand_total?.prev
    );
    addEmptyL();

    const equityTitle = safeText(data.equity?.title, "ส่วนของผู้ถือหุ้น");
    addSubL(equityTitle);
    data.equity?.items?.forEach((item) => addItemL(item));
    addTotalL(
        safeText(data.equity?.total?.title, "รวมส่วนของผู้ถือหุ้น"),
        data.equity?.total?.curr,
        data.equity?.total?.prev
    );
    addEmptyL();

    const grandTotalLiabEquityTitle = safeText(
        data.total_liabilities_equity?.title,
        "รวมหนี้สินและส่วนของผู้ถือหุ้น"
    );
    addTotalL(
        grandTotalLiabEquityTitle,
        data.total_liabilities_equity?.curr,
        data.total_liabilities_equity?.prev
    );

    autoTable(doc, {
        startY: startYTable + 6,
        body: liabTableBody,
        styles: {
            font: activeFont,
            fontSize: 11,
            cellPadding: 1.5,
            textColor: [0, 0, 0],
            lineWidth: 0,
        },
        columnStyles: {
            0: { cellWidth: 95 },
            1: { cellWidth: 30, halign: "center" },
            2: { cellWidth: 25, halign: "right" },
            3: { cellWidth: 25, halign: "right" },
        },
        theme: "plain",
        margin: { left: 20, right: 15 },
        didDrawPage: () => drawBalanceSheetHeader(BS_TITLE, firstPageNoLiab),
        didDrawCell: function (dataCell) {
            if (dataCell.column.index === 2 || dataCell.column.index === 3) {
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

    finalY += 15;
    doc.setFont("THSarabun", "bold");
    doc.text("ขอรับรองว่าถูกต้อง", 105, finalY, { align: "center" });

    finalY += 20;
    doc.setFont("THSarabun", "normal");
    const dir1L = data.meta?.director1_name ||"(........................................)";
    doc.text(dir1L, 60, finalY, { align: "center" });
    const dir2L = data.meta?.director2_name ||"(........................................)";
    doc.text(dir2L, 150, finalY, { align: "center" });

    finalY += 8;
    doc.text("กรรมการ", 105, finalY, { align: "center" });

    finalY += 12;
    doc.setFontSize(10);
    doc.text(REPORT_TEXT.FOOTER_NOTE_2, 20, finalY);

    // =========================================================
    // PAGE 3: PROFIT & LOSS (หัวซ้ำอัตโนมัติเมื่อ table ยาว)
    // =========================================================
    doc.addPage();
    const PL_TITLE = safeText(data?.meta?.profit_loss_title, "งบกำไรขาดทุน");
    const firstPageNoPL = doc.internal.getCurrentPageInfo().pageNumber;
    drawPLHeader(PL_TITLE, firstPageNoPL);

    const plTableBody = [];
    const addPlSection = (t) =>
        plTableBody.push([
            {
                content: t,
                styles: { fontStyle: "bold", fontSize: 12, textColor: [0, 0, 0] },
            },
            "",
            "",
        ]);
    const addPlItem = (i) =>
        plTableBody.push([
            {
                content: i?.name || "",
                styles: { cellPadding: { left: 10 }, textColor: [0, 0, 0] },
            },
            {
                content: fmt(i?.amount_current ?? i?.curr ?? i?.amount ?? 0),
                styles: { halign: "right", textColor: [0, 0, 0] },
            },
            {
                content: fmt(
                    i?.amount_previous ??
                    i?.amount_prev ??
                    i?.prev ??
                    i?.amount_prior ??
                    0
                ),
                styles: { halign: "right", textColor: [0, 0, 0] },
            },
        ]);
    const addPlTotal = (t, curr, prev) =>
        plTableBody.push([
            {
                content: t,
                styles: {
                    fontStyle: "bold",
                    cellPadding: { left: 5 },
                    textColor: [0, 0, 0],
                },
            },
            {
                content: fmt(curr),
                styles: { halign: "right", fontStyle: "bold", textColor: [0, 0, 0] },
            },
            {
                content: fmt(prev),
                styles: { halign: "right", fontStyle: "bold", textColor: [0, 0, 0] },
            },
        ]);
    const addPlEmpty = () =>
        plTableBody.push([
            { content: "", colSpan: 3, styles: { minCellHeight: 3 } },
        ]);

    // รายได้
    addPlSection("รายได้");
    (data.income?.items ?? []).forEach((it) => addPlItem(it));
    addPlTotal("รวมรายได้", data.income?.total?.curr, data.income?.total?.prev);
    addPlEmpty();

    // ค่าใช้จ่าย
    addPlSection("ค่าใช้จ่าย");
    (data.expenses?.items ?? []).forEach((it) => addPlItem(it));
    addPlTotal(
        "รวมค่าใช้จ่าย",
        data.expenses?.total?.curr,
        data.expenses?.total?.prev
    );
    addPlEmpty();

    const incomeCurr = Number(data.income?.total?.curr || 0);
    const incomePrev = Number(data.income?.total?.prev || 0);
    const expCurr = Number(data.expenses?.total?.curr || 0);
    const expPrev = Number(data.expenses?.total?.prev || 0);

    const profitBeforeFinTaxCurr = round(incomeCurr - expCurr);
    const profitBeforeFinTaxPrev = round(incomePrev - expPrev);

    addPlTotal(
        "กำไรก่อนต้นทุนทางการเงินและค่าใช้จ่ายภาษีเงินได้",
        profitBeforeFinTaxCurr,
        profitBeforeFinTaxPrev
    );

    const findItem = (arr = [], keys = []) => {
        if (!arr || !arr.length) return null;
        return arr.find((x) => keys.some((k) => (x.name || "").includes(k)));
    };

    const finItem = findItem(data.expenses?.items, [
        "ต้นทุนทางการเงิน",
        "ดอกเบี้ย",
    ]);
    const finCurr = Number(
        finItem?.amount_current ?? finItem?.curr ?? finItem?.amount ?? 0
    );
    const finPrev = Number(
        finItem?.amount_previous ?? finItem?.amount_prev ?? finItem?.prev ?? 0
    );

    if (finCurr || finPrev) {
        addPlItem({
            name: "ต้นทุนทางการเงิน",
            amount_current: finCurr,
            amount_previous: finPrev,
        });
        const profitBeforeTaxCurr = round(profitBeforeFinTaxCurr - finCurr);
        const profitBeforeTaxPrev = round(profitBeforeFinTaxPrev - finPrev);

        addPlTotal(
            "กำไรก่อนค่าใช้จ่ายภาษีเงินได้",
            profitBeforeTaxCurr,
            profitBeforeTaxPrev
        );

        const taxItem = findItem(data.expenses?.items, ["ภาษี"]);
        const taxCurr = Number(
            taxItem?.amount_current ?? taxItem?.curr ?? taxItem?.amount ?? 0
        );
        const taxPrev = Number(
            taxItem?.amount_previous ?? taxItem?.amount_prev ?? taxItem?.prev ?? 0
        );

        if (taxCurr || taxPrev) {
            addPlItem({
                name: "ภาษีเงินได้",
                amount_current: taxCurr,
                amount_previous: taxPrev,
            });
            const netCurr = round(profitBeforeTaxCurr - taxCurr);
            const netPrev = round(profitBeforeTaxPrev - taxPrev);
            addPlTotal("กำไร(ขาดทุน)สุทธิ", netCurr, netPrev);
        } else {
            addPlTotal(
                "กำไร(ขาดทุน)สุทธิ",
                profitBeforeTaxCurr,
                profitBeforeTaxPrev
            );
        }
    } else {
        addPlTotal(
            "กำไร(ขาดทุน)สุทธิ",
            profitBeforeFinTaxCurr,
            profitBeforeFinTaxPrev
        );
    }

    autoTable(doc, {
        startY: startYTable + 6,
        body: plTableBody,
        styles: {
            font: activeFont,
            fontSize: 11,
            cellPadding: 1.5,
            textColor: [0, 0, 0],
            lineWidth: 0,
        },
        // Align numeric columns with Balance Sheet: label column = 95+30 = 125
        columnStyles: {
            0: { cellWidth: 125 },
            1: { cellWidth: 25, halign: "right" },
            2: { cellWidth: 25, halign: "right" },
        },
        theme: "plain",
        margin: { left: 20, right: 15 },
        didDrawPage: () => drawPLHeader(PL_TITLE, firstPageNoPL),
        didDrawCell: function (dataCell) {
            if (dataCell.column.index === 1 || dataCell.column.index === 2) {
                const cellBottom = dataCell.cell.y + dataCell.cell.height;
                const lineEnd = dataCell.cell.x + dataCell.cell.width - 2;
                const lineStart = lineEnd - 18;
                const text = dataCell.row.raw[0].content;

                doc.setDrawColor(0, 0, 0);
                doc.setLineWidth(0.5);

                if (
                    String(text).startsWith("รวม") ||
                    String(text).includes("กำไร(ขาดทุน)")
                ) {
                    doc.line(lineStart, cellBottom, lineEnd, cellBottom);
                }
                if (String(text).includes("กำไรก่อนค่าใช้จ่ายภาษีเงินได้")) {
                    doc.line(lineStart, cellBottom - 1, lineEnd, cellBottom - 1);
                    doc.line(lineStart, cellBottom + 1, lineEnd, cellBottom + 1);
                }
            }
        },
    });

    // footer หน้า PL
    let plFooterY = doc.lastAutoTable?.finalY + 20 || 200;
    doc.setFont("THSarabun", "normal");
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    const approvalMeetingNo2 = data.meta?.approval_meeting_no || "1/2568";
    const approvalDate2 = data.meta?.approval_date || "30 เมษายน 2568";

    doc.text(
        `งบการเงินนี้ได้รับอนุมัติจากที่ประชุมสามัญผู้ถือหุ้น ครั้งที่ ${approvalMeetingNo2} เมื่อวันที่ ${approvalDate2}`,
        105,
        plFooterY,
        { align: "center" }
    );

    plFooterY += 20;
    doc.setFont("THSarabun", "bold");
    doc.text("ขอรับรองว่าถูกต้อง", 105, plFooterY, { align: "center" });

    plFooterY += 25;
    doc.setFont("THSarabun", "normal");
    const director1b = data.meta?.director1_name || "(........................................)";
    doc.text(director1b, 60, plFooterY, { align: "center" });
    const director2b = data.meta?.director2_name || "(........................................)";
    doc.text(director2b, 150, plFooterY, { align: "center" });

    plFooterY += 8;
    doc.text("กรรมการ", 105, plFooterY, { align: "center" });

    plFooterY += 15;
    doc.text(REPORT_TEXT.FOOTER_NOTE_2, 20, plFooterY);
    doc.setTextColor(0, 0, 0);

    // =========================================================
    // PAGE 4: STATEMENT OF CHANGES IN SHAREHOLDERS' EQUITY
    // =========================================================
    doc.addPage();
    const SOCE_TITLE = safeText(
        data?.meta?.soce_title,
        "งบการเปลี่ยนแปลงส่วนของผู้ถือหุ้น"
    );
    const firstPageNoSoCE = doc.internal.getCurrentPageInfo().pageNumber;
    drawSoCEHeader(SOCE_TITLE, firstPageNoSoCE);

    const soceRows = buildSoCERows(
        data,
        Number(yearStr) || new Date().getFullYear() + 543
    );
    const head = [
        [
            "",
            "ทุนเรือนหุ้นที่ออก\nและเรียกชำระแล้ว",
            "กำไร (ขาดทุน)\nสะสม",
            "รวม",
        ],
    ];

    const body = soceRows.map((r) => [
        {
            content: r.label,
            styles: { fontStyle: r.bold ? "bold" : "normal" },
        },
        {
            content: r.paid_up ? fmt(r.paid_up) : "-",
            styles: {
                halign: "right",
                fontStyle: r.bold ? "bold" : "normal",
            },
        },
        {
            content: r.retained ? fmt(r.retained) : "-",
            styles: {
                halign: "right",
                fontStyle: r.bold ? "bold" : "normal",
            },
        },
        {
            content: r.total ? fmt(r.total) : "-",
            styles: {
                halign: "right",
                fontStyle: r.bold ? "bold" : "normal",
            },
        },
    ]);

    autoTable(doc, {
        startY: 58,
        head,
        body,
        styles: {
            font: activeFont,
            fontSize: 11,
            cellPadding: 2,
            textColor: [0, 0, 0],
            lineWidth: 0,
        },
        headStyles: { fontStyle: "bold", halign: "center" },
        columnStyles: {
            0: { cellWidth: 75 },
            1: { cellWidth: 40, halign: "right" },
            2: { cellWidth: 40, halign: "right" },
            3: { cellWidth: 35, halign: "right" },
        },
        theme: "plain",
        margin: { left: 20, right: 15 },
        // ✅ สำคัญ: วาดหัวซ้ำทุกหน้าที่ถูกตัด (รวม title/company/unit/เส้น)
        didDrawPage: () => drawSoCEHeader(SOCE_TITLE, firstPageNoSoCE),
        // ✅ สำคัญ: ทำเส้นใต้เฉพาะ body (กัน head ทำให้ rowIndex เพี้ยน)
        didDrawCell: (cell) => {
            if (cell.section !== "body") return;
            const rowIndex = cell.row.index;
            const colIndex = cell.column.index;

            // ทำเส้นใต้แถวสำคัญ + เส้นคู่แถวสุดท้าย (คล้ายรูป)
            if (colIndex >= 1) {
                const isBoldRow = !!soceRows[rowIndex]?.bold;
                const isDouble = !!soceRows[rowIndex]?.double;

                if (isDouble) {
                    const y = cell.cell.y + cell.cell.height;
                    const x1 = cell.cell.x + 2;
                    const x2 = cell.cell.x + cell.cell.width - 2;
                    doc.setDrawColor(0, 0, 0);
                    doc.setLineWidth(0.5);
                    doc.line(x1, y - 1, x2, y - 1);
                    doc.line(x1, y + 1, x2, y + 1);
                } else if (isBoldRow) {
                    const y = cell.cell.y + cell.cell.height;
                    const x1 = cell.cell.x + 2;
                    const x2 = cell.cell.x + cell.cell.width - 2;
                    doc.setDrawColor(0, 0, 0);
                    doc.setLineWidth(0.5);
                    doc.line(x1, y, x2, y);
                }
            }
        },
    });

    // =========================================================
    // PAGE 5+: หมายเหตุประกอบงบการเงิน (Financial Notes)
    // =========================================================
    const financialNotes = data.financial_notes || [];

    if (financialNotes.length > 0) {
        // ── helper: parse JSON string → array ────────────────
        const safeParse = (v, fallback = []) => {
            if (!v) return fallback;
            if (Array.isArray(v) || typeof v === "object") return v;
            try { return JSON.parse(v); } catch { return fallback; }
        };

        // ── helper: format number ─────────────────────────────
        const fmtNote = (n) => {
            if (n === null || n === undefined || n === "") return "";
            const num = Number(n);
            if (!Number.isFinite(num)) return String(n);
            return num.toLocaleString("th-TH", { minimumFractionDigits: 2 });
        };

        // ── helper: draw note page header ─────────────────────
        const drawNoteHeader = (noteNum) => {
            doc.setFont(activeFont, "bold");
            doc.setFontSize(13);
            doc.text(companyName, 105, 20, { align: "center" });
            doc.setFont(activeFont, "normal");
            doc.setFontSize(12);
            doc.text("หมายเหตุประกอบงบการเงิน", 105, 27, { align: "center" });
            doc.text(`สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม ${yearStr}`, 105, 33, { align: "center" });
            doc.setFont(activeFont, "normal");
            doc.setFontSize(10);
            doc.text("ขอรับรองว่าถูกต้อง", 105, 39, { align: "center" });
            const dir1 = data.meta?.director1_name || "";
            const dir2 = data.meta?.director2_name || "";
            doc.text(dir1, 55, 39, { align: "center" });
            doc.text(dir2, 155, 39, { align: "center" });
            doc.setDrawColor(0);
            doc.setLineWidth(0.3);
            doc.line(15, 42, 195, 42);
            return 50; // startY after header
        };

        for (const note of financialNotes) {
            doc.addPage();
            let y = drawNoteHeader(note.note_number);

            const noteType     = note.note_type     || "STANDARD_TABLE";
            const noteTitle    = note.note_title     || "";
            const descTop      = note.description_top    || null;
            const descBottom   = note.description_bottom || null;
            const tableHeaders = safeParse(note.table_headers, []);
            const tableRows    = safeParse(note.table_rows,    []);
            const noteCode     = note.mapped_group_code || "";

            // ── Note number + title ──────────────────────────
            doc.setFont(activeFont, "bold");
            doc.setFontSize(12);
            const titleLine = `${note.note_number ? note.note_number + ". " : ""}${noteTitle}`;
            doc.text(titleLine, 20, y);
            y += 7;

            // ── description_top ──────────────────────────────
            if (descTop) {
                doc.setFont(activeFont, "normal");
                doc.setFontSize(11);
                const lines = doc.splitTextToSize(descTop, 170);
                lines.forEach((line) => {
                    doc.text(line, 20, y);
                    y += 5.5;
                });
                y += 2;
            }

            // ── TEXT_ONLY → no table ─────────────────────────
            if (noteType === "TEXT_ONLY" || tableRows.length === 0) {
                if (descBottom) {
                    doc.setFont(activeFont, "normal");
                    doc.setFontSize(11);
                    const lines2 = doc.splitTextToSize(descBottom, 170);
                    lines2.forEach((line) => {
                        doc.text(line, 20, y);
                        y += 5.5;
                    });
                }
                continue;
            }

            // ── STANDARD_TABLE / COMPLEX_TABLE → autoTable ───
            const colCount = tableHeaders.length || 3;

            // Build header row
            const headCells = tableHeaders.length > 0
                ? [tableHeaders.map((h) => ({
                    content: h,
                    styles: { halign: h === tableHeaders[0] ? "left" : "right", fontStyle: "bold" }
                  }))]
                : [["รายการ", yearStr, prevYearStr].slice(0, colCount).map((h, i) => ({
                    content: h,
                    styles: { halign: i === 0 ? "left" : "right", fontStyle: "bold" }
                  }))];

            // Build body rows
            const bodyRows = tableRows.map((row) => {
                if (Array.isArray(row)) {
                    // old-style plain array ["label", val1, val2]
                    return row.map((cell, i) => ({
                        content: i === 0 ? String(cell || "") : fmtNote(cell),
                        styles: {
                            halign: i === 0 ? "left" : "right",
                            fontStyle: "normal",
                        }
                    }));
                }
                // object style { label, values:[], is_total_row }
                const isTotal  = !!row.is_total_row;
                const isHeader = row.values === null || (Array.isArray(row.values) && row.values.every(v => v === null));
                const label    = row.label || "";
                const vals     = Array.isArray(row.values) ? row.values : [];

                const cells = [
                    {
                        content: label,
                        styles: {
                            halign: "left",
                            fontStyle: isTotal || isHeader ? "bold" : "normal",
                        }
                    },
                    ...vals.map((v) => ({
                        content: v === null || v === undefined ? "" : fmtNote(v),
                        styles: {
                            halign: "right",
                            fontStyle: isTotal ? "bold" : "normal",
                        }
                    }))
                ];
                return cells;
            });

            // Column widths
            const firstColW = 90;
            const remainW   = (175 - firstColW) / Math.max(colCount - 1, 1);
            const colWidths = [firstColW, ...Array(Math.max(colCount - 1, 1)).fill(remainW)];

            autoTable(doc, {
                startY: y,
                head: headCells,
                body: bodyRows,
                margin: { left: 15, right: 15 },
                columnStyles: Object.fromEntries(colWidths.map((w, i) => [i, { cellWidth: w }])),
                styles: {
                    font: activeFont,
                    fontSize: 10,
                    cellPadding: { top: 1.5, bottom: 1.5, left: 2, right: 2 },
                    lineColor: [200, 200, 200],
                    lineWidth: 0,
                    textColor: [0, 0, 0],
                },
                headStyles: {
                    fillColor: [255, 255, 255],
                    textColor: [0, 0, 0],
                    lineWidth: { bottom: 0.4 },
                    lineColor: [0, 0, 0],
                    fontStyle: "bold",
                },
                didParseCell: (hookData) => {
                    const raw = tableRows[hookData.row.index];
                    const isTotal = Array.isArray(raw) ? false : !!raw?.is_total_row;
                    if (isTotal && hookData.column.index > 0) {
                        hookData.cell.styles.lineWidth = { top: 0.4 };
                        hookData.cell.styles.lineColor = [0, 0, 0];
                    }
                },
            });

            y = doc.lastAutoTable?.finalY + 5 || y + 10;

            // ── description_bottom ───────────────────────────
            if (descBottom) {
                doc.setFont(activeFont, "normal");
                doc.setFontSize(10);
                const lines3 = doc.splitTextToSize(descBottom, 170);
                lines3.forEach((line) => {
                    doc.text(line, 20, y);
                    y += 5;
                });
            }
        }
    }

    // =========================================================
    // Save / Preview
    // =========================================================
    const filename = `Financial_Report_${data.meta?.batch_id || "final"}.pdf`;

    if (options?.mode === "preview") {
        return doc.output("blob");
    }

    doc.save(filename);
    return null;
};

// =========================================================
// React Component (PREVIEW หน้าเว็บ) - เฉพาะงบการเงิน
// =========================================================
const FinancialStatementPreview = ({ data, onClose, onConfirm }) => {
    if (!data) return null;

    // normalize input shape so preview supports multiple backend formats
    data = normalizeData(data);

    const companyName = pickFirst(
        data?.meta?.company?.company_name,
        data?.meta?.company?.name,
        data?.meta?.company_name,
        "บริษัท ตัวอย่าง จำกัด"
    );
    const reportDate = getThaiDate(data?.meta?.report_date);

    let yearBE;
    if (data.meta?.year && !isNaN(parseInt(data.meta.year))) {
        yearBE = parseInt(data.meta.year);
        if (yearBE <= 2100) yearBE += 543;
    } else {
        yearBE = new Date(data.meta?.report_date || new Date()).getFullYear() + 543;
    }

    const yearStr = String(yearBE);
    const prevYearStr = String(yearBE - 1);
    const forYearText = `สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม ${yearBE}`;

    // เปิด PDF ในแท็บใหม่ (มีปุ่ม Print/Download แบบ viewer ปกติ)
    const handleOpenPdfInNewTab = async () => {
        try {
            const blob = await generateBalanceSheetPDF(data, companyName, {
                mode: "preview",
            });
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

    const CoverPage = () => {
        const company = data.meta?.company || {};
        const companyNameFull = company.company_name || companyName;

        return (
            <div className="fin-preview-paper fin-preview-cover-page">
                <div className="fin-preview-cover-decoration">
                    <div className="fin-preview-cover-line-v"></div>
                    <div className="fin-preview-cover-line-h"></div>
                </div>
                <div className="fin-preview-cover-content">
                    <h1 className="fin-preview-cover-company">{companyNameFull}</h1>
                    <h2 className="fin-preview-cover-title">รายงานของผู้สอบบัญชีรับอนุญาต และงบการเงิน</h2>
                    <p className="fin-preview-cover-period">{forYearText}</p>
                </div>
            </div>
        );
    };

    const Note1Page = () => {
        const company = data.meta?.company || {};
        const companyNameFull = pickFirst(
            company.company_name,
            company.name,
            data?.meta?.company_name,
            companyName,
            "บริษัท ตัวอย่าง จำกัด"
        );
        const address = company.address_th || company.address || "-";
        const nature = company.business_type || company.nature || "-";
        const regDateText = company.registration_date ? getThaiDate(company.registration_date) : "-";

        return (
            <div className="fin-preview-paper">
                <div className="fin-preview-header">
                    <h2 className="fin-preview-company-name-small">{companyNameFull}</h2>
                    <h3 className="fin-preview-sheet-title" style={{ marginTop: '30px' }}>หมายเหตุประกอบงบการเงิน</h3>
                    <p className="fin-preview-date">สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม {yearStr}</p>
                </div>
                <div style={{ marginTop: '40px', padding: '0 40px' }}>
                    <h4 style={{ fontWeight: 'bold', fontSize: '18px' }}>{REPORT_TEXT.NOTE_1_TITLE}</h4>
                    <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'flex' }}>
                            <span style={{ width: '200px', fontWeight: 'bold' }}>{REPORT_TEXT.NOTE_1_REG_NUMBER}</span>
                            <span>{company.tax_id || company.registration_number || "-"}</span>
                        </div>
                        <div style={{ display: 'flex' }}>
                            <span style={{ width: '200px', fontWeight: 'bold' }}>{REPORT_TEXT.NOTE_1_REG_DATE}</span>
                            <span>{regDateText}</span>
                        </div>
                        <div style={{ display: 'flex' }}>
                            <span style={{ width: '200px', fontWeight: 'bold' }}>{REPORT_TEXT.NOTE_1_ADDRESS}</span>
                            <span style={{ flex: 1 }}>{address}</span>
                        </div>
                        <div style={{ display: 'flex' }}>
                            <span style={{ width: '200px', fontWeight: 'bold' }}>{REPORT_TEXT.NOTE_1_NATURE}</span>
                            <span style={{ flex: 1 }}>{nature}</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const BalanceSheetPage = ({ title, children, footer = false }) => (
        <div className="fin-preview-paper">
            <div className="fin-preview-header">
                <h2 className="fin-preview-company-name-small">{companyName}</h2>
                <h3 className="fin-preview-sheet-title">{title}</h3>
                <p className="fin-preview-date">{reportDate}</p>
            </div>
            <div className="fin-preview-unit-label">หน่วย : บาท</div>
            <table className="fin-preview-table">
                <thead>
                    <tr>
                        <th style={{ textAlign: "left", width: "50%" }}></th>
                        <th
                            style={{
                                textAlign: "center",
                                width: "15%",
                                textDecoration: "underline",
                            }}
                        >
                            หมายเหตุ
                        </th>
                        <th
                            style={{
                                textAlign: "center",
                                width: "17.5%",
                                borderBottom: "1px solid #000",
                            }}
                        >
                            {yearStr}
                        </th>
                        <th
                            style={{
                                textAlign: "center",
                                width: "17.5%",
                                borderBottom: "1px solid #000",
                            }}
                        >
                            {prevYearStr}
                        </th>
                    </tr>
                </thead>
                <tbody>{children}</tbody>
            </table>
            {footer && (
                <div className="fin-preview-sheet-footer">
                    <p style={{ marginTop: '10px' }}>{REPORT_TEXT.FOOTER_NOTE_1}</p>

                    <div style={{ textAlign: 'center', marginTop: '30px' }}>
                        <p style={{ fontWeight: 'bold' }}>ขอรับรองว่าถูกต้อง</p>
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '80px', marginTop: '25px' }}>
                            <p>( {data.meta?.director1_name || "........................................"} )</p>
                            <p>( {data.meta?.director2_name || "........................................"} )</p>
                        </div>
                        <p style={{ fontWeight: 'bold' }}>กรรมการ</p>
                    </div>

                    <p style={{ marginTop: '20px', fontSize: '12px' }}>{REPORT_TEXT.FOOTER_NOTE_2}</p>
                </div>
            )}
        </div>
    );

    const getPrev = (i) =>
        i?.amount_previous ?? i?.amount_prev ?? i?.prev ?? i?.amount_prior ?? null;

    const RenderItem = ({ item }) => (
        <tr>
            <td className="fin-preview-indent-2">{item.name}</td>
            <td>{item.note ?? ""}</td>
            <td className="fin-preview-amount">{fmt(item.amount_current)}</td>
            <td className="fin-preview-amount">{fmt(getPrev(item))}</td>
        </tr>
    );

    const RenderItemComparative = ({ item }) => (
        <tr>
            <td className="fin-preview-indent-2">{item.name}</td>
            <td>{item.note ?? ""}</td>
            <td className="fin-preview-amount">{fmt(item.amount_current)}</td>
            <td className="fin-preview-amount">{fmt(getPrev(item))}</td>
        </tr>
    );

    // Comparative Balance Sheet Page Component
    const ComparativeBalanceSheetPage = () => (
        <div className="fin-preview-paper">
            <div className="fin-preview-header">
                <h2 className="fin-preview-company-name-small">{companyName}</h2>
                <h3 className="fin-preview-sheet-title">งบฐานะการเงิน</h3>
                <p className="fin-preview-date">{reportDate}</p>
            </div>
            <div className="fin-preview-unit-label">หน่วย : บาท</div>
            <table className="fin-preview-table">
                <thead>
                    <tr>
                        <th style={{ textAlign: "left", width: "50%" }}></th>
                        <th
                            style={{
                                textAlign: "center",
                                width: "15%",
                                textDecoration: "underline",
                            }}
                        >
                            หมายเหตุ
                        </th>
                        <th
                            style={{
                                textAlign: "center",
                                width: "17.5%",
                                borderBottom: "1px solid #000",
                            }}
                        >
                            {yearStr}
                        </th>
                        <th
                            style={{
                                textAlign: "center",
                                width: "17.5%",
                                borderBottom: "1px solid #000",
                            }}
                        >
                            {prevYearStr}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr className="fin-preview-section-header">
                        <td colSpan="4" className="fin-preview-text-bold">
                            หนี้สินและส่วนของผู้ถือหุ้น (ต่อ)
                        </td>
                    </tr>
                    <tr className="fin-preview-spacer">
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="4" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.liabilities?.current?.title || "หนี้สินหมุนเวียน"}
                        </td>
                    </tr>
                    {data.liabilities?.current?.items?.map((item, idx) => (
                        <RenderItemComparative key={`lcur-${idx}`} item={item} />
                    ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            {"รวม" + (data.liabilities?.current?.title || "หนี้สินหมุนเวียน")}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.current?.total_curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.current?.total_prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-spacer">
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="4" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.liabilities?.non_current?.title || "หนี้สินไม่หมุนเวียน"}
                        </td>
                    </tr>
                    {data.liabilities?.non_current?.items?.map((item, idx) => (
                        <RenderItemComparative key={`lnon-${idx}`} item={item} />
                    ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            {"รวม" +
                                (data.liabilities?.non_current?.title || "หนี้สินไม่หมุนเวียน")}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.non_current?.total_curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.non_current?.total_prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-spacer-lg">
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="4" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.equity?.title || "ส่วนของผู้ถือหุ้น"}
                        </td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td
                            colSpan="4"
                            className="fin-preview-indent-1 fin-preview-text-bold"
                            style={{ textDecoration: "underline" }}
                        >
                            ทุนที่ออกและเรียกชำระแล้ว
                        </td>
                    </tr>
                    {data.equity?.issued_capital?.items?.map((item, idx) => (
                        <RenderItemComparative key={`iss-${idx}`} item={item} />
                    ))}
                    {data.equity?.items
                        ?.filter(
                            (item) =>
                                item.name?.includes("กำไร") || item.name?.includes("ขาดทุน")
                        )
                        .map((item, idx) => (
                            <RenderItemComparative key={`ret-${idx}`} item={item} />
                        ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.equity?.total?.title || "รวมส่วนของผู้ถือหุ้น"}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.equity?.total?.curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.equity?.total?.prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-spacer-lg">
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>
                    <tr className="fin-preview-row-grand-total">
                        <td className="fin-preview-text-bold">
                            {data.total_liabilities_equity?.title ||
                                "รวมหนี้สินและส่วนของผู้ถือหุ้น"}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                            {fmt(data.total_liabilities_equity?.curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                            {fmt(data.total_liabilities_equity?.prev)}
                        </td>
                    </tr>
                </tbody>
            </table>
            <div
                className="fin-preview-sheet-footer"
                style={{ textAlign: "center", marginTop: "30px" }}
            >
                <p>
                    งบการเงินนี้ได้รับอนุมัติจากที่ประชุมสามัญผู้ถือหุ้น ครั้งที่{" "}
                    {data.meta?.approval_meeting_no || "1/2568"} เมื่อวันที่{" "}
                    {data.meta?.approval_date || "30 เมษายน 2568"}
                </p>
                <p style={{ marginTop: "30px", fontWeight: "bold" }}>
                    ขอรับรองว่าถูกต้อง
                </p>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "center",
                        gap: "100px",
                        marginTop: "30px",
                    }}
                >
                    <p>( {data.meta?.director1_name || "........................................"} )</p>
                    <p>( {data.meta?.director2_name || "........................................"} )</p>
                </div>
                <p style={{ fontWeight: "bold" }}>กรรมการ</p>
                <p style={{ marginTop: "20px", textAlign: "left" }}>
                    {REPORT_TEXT.FOOTER_NOTE_2}
                </p>
            </div>
        </div>
    );

    const ProfitLossPage = () => {
        const profitBeforeFinTaxCurr =
            Number(data.income?.total?.curr || 0) -
            Number(data.expenses?.total?.curr || 0);
        const profitBeforeFinTaxPrev =
            Number(data.income?.total?.prev || 0) -
            Number(data.expenses?.total?.prev || 0);

        return (
            <div className="fin-preview-paper">
                <div className="fin-preview-header">
                    <h2 className="fin-preview-company-name-small">{companyName}</h2>
                    <h3 className="fin-preview-sheet-title">งบกำไรขาดทุน</h3>
                    <p className="fin-preview-date">{reportDate}</p>
                </div>
                <div className="fin-preview-unit-label">หน่วย : บาท</div>
                <table className="fin-preview-table">
                    <thead>
                        <tr>
                            <th style={{ textAlign: "left", width: "50%" }}></th>
                            <th
                                style={{
                                    textAlign: "center",
                                    width: "15%",
                                    textDecoration: "underline",
                                }}
                            >
                                หมายเหตุ
                            </th>
                            <th
                                style={{
                                    textAlign: "center",
                                    width: "17.5%",
                                    borderBottom: "1px solid #000",
                                }}
                            >
                                {yearStr}
                            </th>
                            <th
                                style={{
                                    textAlign: "center",
                                    width: "17.5%",
                                    borderBottom: "1px solid #000",
                                }}
                            >
                                {prevYearStr}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr className="fin-preview-section-header">
                            <td colSpan="4" className="fin-preview-text-bold">
                                รายได้
                            </td>
                        </tr>
                        {(data.income?.items ?? []).map((item, idx) => (
                            <RenderItemComparative key={`inc-${idx}`} item={item} />
                        ))}
                        <tr className="fin-preview-row-total">
                            <td className="fin-preview-indent-1 fin-preview-text-bold">
                                รวมรายได้
                            </td>
                            <td></td>
                            <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                                {fmt(data.income?.total?.curr)}
                            </td>
                            <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                                {fmt(data.income?.total?.prev)}
                            </td>
                        </tr>
                        <tr className="fin-preview-spacer-lg">
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr className="fin-preview-section-header">
                            <td colSpan="4" className="fin-preview-text-bold">
                                ค่าใช้จ่าย
                            </td>
                        </tr>
                        {(data.expenses?.items ?? []).map((item, idx) => (
                            <RenderItemComparative key={`exp-${idx}`} item={item} />
                        ))}
                        <tr className="fin-preview-row-total">
                            <td className="fin-preview-indent-1 fin-preview-text-bold">
                                รวมค่าใช้จ่าย
                            </td>
                            <td></td>
                            <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                                {fmt(data.expenses?.total?.curr)}
                            </td>
                            <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                                {fmt(data.expenses?.total?.prev)}
                            </td>
                        </tr>
                        <tr className="fin-preview-spacer-lg">
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr className="fin-preview-row-total">
                            <td className="fin-preview-indent-1 fin-preview-text-bold">
                                กำไรก่อนต้นทุนทางการเงินและค่าใช้จ่ายภาษีเงินได้
                            </td>
                            <td></td>
                            <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                                {fmt(profitBeforeFinTaxCurr)}
                            </td>
                            <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                                {fmt(profitBeforeFinTaxPrev)}
                            </td>
                        </tr>
                        {(() => {
                            // ✅ FIX: คำนวณกำไรสุทธิ โดยหัก ต้นทุนทางการเงิน + ภาษี (ให้ตรงกับ PDF)
                            const findExpItem = (keys) => (data.expenses?.items ?? []).find(x => keys.some(k => (x.name || "").includes(k)));
                            const finItem = findExpItem(["ต้นทุนทางการเงิน", "ดอกเบี้ย"]);
                            const finCurr = Number(finItem?.amount_current ?? finItem?.curr ?? 0);
                            const finPrev = Number(finItem?.amount_previous ?? finItem?.amount_prev ?? finItem?.prev ?? 0);
                            const taxItem = findExpItem(["ภาษี"]);
                            const taxCurr = Number(taxItem?.amount_current ?? taxItem?.curr ?? 0);
                            const taxPrev = Number(taxItem?.amount_previous ?? taxItem?.amount_prev ?? taxItem?.prev ?? 0);

                            const rows = [];
                            let netCurr = profitBeforeFinTaxCurr;
                            let netPrev = profitBeforeFinTaxPrev;

                            if (finCurr || finPrev) {
                                netCurr -= finCurr;
                                netPrev -= finPrev;
                                rows.push(
                                    <tr key="fin-cost">
                                        <td className="fin-preview-indent-2">ต้นทุนทางการเงิน</td>
                                        <td></td>
                                        <td className="fin-preview-amount">{fmt(finCurr)}</td>
                                        <td className="fin-preview-amount">{fmt(finPrev)}</td>
                                    </tr>,
                                    <tr key="profit-before-tax" className="fin-preview-row-total">
                                        <td className="fin-preview-indent-1 fin-preview-text-bold">กำไรก่อนค่าใช้จ่ายภาษีเงินได้</td>
                                        <td></td>
                                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">{fmt(netCurr)}</td>
                                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">{fmt(netPrev)}</td>
                                    </tr>
                                );
                            }

                            if (taxCurr || taxPrev) {
                                rows.push(
                                    <tr key="tax">
                                        <td className="fin-preview-indent-2">ภาษีเงินได้</td>
                                        <td></td>
                                        <td className="fin-preview-amount">{fmt(taxCurr)}</td>
                                        <td className="fin-preview-amount">{fmt(taxPrev)}</td>
                                    </tr>
                                );
                                netCurr -= taxCurr;
                                netPrev -= taxPrev;
                            }

                            rows.push(
                                <tr key="net-profit" className="fin-preview-row-total">
                                    <td className="fin-preview-indent-1 fin-preview-text-bold">กำไร(ขาดทุน)สุทธิ</td>
                                    <td></td>
                                    <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">{fmt(netCurr)}</td>
                                    <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">{fmt(netPrev)}</td>
                                </tr>
                            );
                            return rows;
                        })()}
                    </tbody>
                </table>
                <div
                    className="fin-preview-sheet-footer"
                    style={{ textAlign: "center", marginTop: "30px" }}
                >
                    <p>
                        งบการเงินนี้ได้รับอนุมัติจากที่ประชุมสามัญผู้ถือหุ้น ครั้งที่{" "}
                        {data.meta?.approval_meeting_no || "1/2568"} เมื่อวันที่{" "}
                        {data.meta?.approval_date || "30 เมษายน 2568"}
                    </p>
                    <p style={{ marginTop: "30px", fontWeight: "bold" }}>
                        ขอรับรองว่าถูกต้อง
                    </p>
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "center",
                            gap: "100px",
                            marginTop: "30px",
                        }}
                    >
                        <p>( {data.meta?.director1_name || "........................................"} )</p>
                        <p>( {data.meta?.director2_name || "นายกฤต เต็มพิริยะกิจ"} )</p>
                    </div>
                    <p style={{ fontWeight: "bold" }}>กรรมการ</p>
                    <p style={{ marginTop: "20px", textAlign: "left" }}>
                        {REPORT_TEXT.FOOTER_NOTE_2}
                    </p>
                </div>
            </div>
        );
    };

    // ✅ เพิ่ม: Preview หน้า “งบการเปลี่ยนแปลงส่วนของผู้ถือหุ้น”
    // ✅ CashFlowPage — Preview งบกระแสเงินสด
    const CashFlowPage = () => {
        const cf = data?.cash_flow_statement;
        if (!cf) return null;

        const fmtV = (n) =>
            n == null ? "" : Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2 });

        const RenderSection = ({ section, title }) => {
            if (!section) return null;
            return (
                <>
                    <tr>
                        <td colSpan={3} className="fin-preview-text-bold fin-preview-indent-1" style={{ paddingTop: 12 }}>
                            {title}
                        </td>
                    </tr>
                    {(section.items || []).map((item, idx) => (
                        <tr key={idx}>
                            <td className="fin-preview-indent-2">{item.label || item.name || ""}</td>
                            <td className="fin-preview-amount">{fmtV(item.amount_current)}</td>
                            <td className="fin-preview-amount">{fmtV(item.amount_previous)}</td>
                        </tr>
                    ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            {"กระแสเงินสดสุทธิ" + title.replace("กระแสเงินสด", "")}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmtV(section.total?.curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmtV(section.total?.prev)}
                        </td>
                    </tr>
                    <tr><td colSpan={3} style={{ height: 10 }}></td></tr>
                </>
            );
        };

        return (
            <div className="fin-preview-paper">
                <div className="fin-preview-header">
                    <p className="fin-preview-company-name-small fin-preview-text-center fin-preview-text-bold">
                        {companyName}
                    </p>
                    <p className="fin-preview-sheet-title fin-preview-text-center fin-preview-text-bold">
                        งบกระแสเงินสด
                    </p>
                    <p className="fin-preview-sheet-title fin-preview-text-center">
                        {"สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม " + yearStr}
                    </p>
                </div>
                <div className="fin-preview-unit-label">หน่วย : บาท</div>
                <table className="fin-preview-table">
                    <thead>
                        <tr>
                            <th style={{ width: "60%", textAlign: "left" }}>รายการ</th>
                            <th style={{ width: "20%", textAlign: "right" }}>{yearStr}</th>
                            <th style={{ width: "20%", textAlign: "right" }}>{prevYearStr}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <RenderSection section={cf.operating} title={cf.operating?.title || "กระแสเงินสดจากกิจกรรมดำเนินงาน"} />
                        <RenderSection section={cf.investing}  title={cf.investing?.title  || "กระแสเงินสดจากกิจกรรมลงทุน"} />
                        <RenderSection section={cf.financing}  title={cf.financing?.title  || "กระแสเงินสดจากกิจกรรมจัดหาเงิน"} />
                        <tr className="fin-preview-row-grand-total">
                            <td className="fin-preview-text-bold">
                                {cf.net_change?.title || "เงินสดและรายการเทียบเท่าเงินสดเพิ่มขึ้น (ลดลง) สุทธิ"}
                            </td>
                            <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                                {fmtV(cf.net_change?.curr)}
                            </td>
                            <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                                {fmtV(cf.net_change?.prev)}
                            </td>
                        </tr>
                    </tbody>
                </table>
                <div style={{ marginTop: 16, fontSize: 13, color: "#666" }}>
                    <em>{"*จัดทำโดยวิธี" + (cf.method === "direct" ? "ทางตรง (Direct Method)" : "ทางอ้อม (Indirect Method)")}</em>
                </div>
            </div>
        );
    };

    const ShareholdersEquityChangesPage = () => {
        // ✅ FIX: ใช้ logic เดียวกับ parent (ดู data.meta.year ก่อน)
        let soceYearBE;
        if (data.meta?.year && !isNaN(parseInt(data.meta.year))) {
            soceYearBE = parseInt(data.meta.year);
            if (soceYearBE <= 2100) soceYearBE += 543;
        } else {
            soceYearBE = data.meta?.report_date
                ? new Date(data.meta.report_date).getFullYear() + 543
                : new Date().getFullYear() + 543;
        }
        const yearBE = soceYearBE;
        const rows = buildSoCERows(data, yearBE);

        return (
            <div className="fin-preview-paper fin-preview-small">
                <div className="fin-preview-header">
                    <h2 className="fin-preview-company-name-small">{companyName}</h2>
                    <h3 className="fin-preview-sheet-title">
                        งบการเปลี่ยนแปลงส่วนของผู้ถือหุ้น
                    </h3>
                    <p className="fin-preview-date">
                        {data?.meta?.year_end_text ||
                            `สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม ${yearBE}`}
                    </p>
                </div>
                <div className="fin-preview-unit-label">หน่วย : บาท</div>
                <table className="fin-preview-table">
                    <thead>
                        <tr>
                            <th style={{ textAlign: "left", width: "40%" }}></th>
                            <th
                                style={{
                                    textAlign: "center",
                                    width: "20%",
                                    borderBottom: "1px solid #000",
                                    whiteSpace: "pre-line",
                                }}
                            >
                                {"ทุนเรือนหุ้นที่ออก\nและเรียกชำระแล้ว"}
                            </th>
                            <th
                                style={{
                                    textAlign: "center",
                                    width: "20%",
                                    borderBottom: "1px solid #000",
                                    whiteSpace: "pre-line",
                                }}
                            >
                                {"กำไร (ขาดทุน)\nสะสม"}
                            </th>
                            <th
                                style={{
                                    textAlign: "center",
                                    width: "20%",
                                    borderBottom: "1px solid #000",
                                }}
                            >
                                รวม
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r, idx) => {
                            const boldStyle = r.bold ? { fontWeight: "bold" } : undefined;
                            // เส้นใต้/เส้นคู่ให้คล้ายรูป: ทำที่คอลัมน์ตัวเลข
                            const lineStyleSingle = r.bold
                                ? { borderBottom: "1px solid #000" }
                                : undefined;
                            const lineStyleDouble = r.double
                                ? { borderBottom: "3px double #000" }
                                : undefined;
                            return (
                                <tr key={`soce-${idx}`}>
                                    <td style={boldStyle}>{r.label}</td>
                                    <td
                                        className="fin-preview-amount"
                                        style={{
                                            ...(boldStyle || {}),
                                            ...(r.double
                                                ? lineStyleDouble
                                                : lineStyleSingle || {}),
                                        }}
                                    >
                                        {r.paid_up ? fmt(r.paid_up) : "-"}
                                    </td>
                                    <td
                                        className="fin-preview-amount"
                                        style={{
                                            ...(boldStyle || {}),
                                            ...(r.double
                                                ? lineStyleDouble
                                                : lineStyleSingle || {}),
                                        }}
                                    >
                                        {r.retained ? fmt(r.retained) : "-"}
                                    </td>
                                    <td
                                        className="fin-preview-amount"
                                        style={{
                                            ...(boldStyle || {}),
                                            ...(r.double
                                                ? lineStyleDouble
                                                : lineStyleSingle || {}),
                                        }}
                                    >
                                        {r.total ? fmt(r.total) : "-"}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {/* Footer for SoCE - signatures like image */}
                <div
                    className="fin-preview-sheet-footer"
                    style={{ textAlign: "center", marginTop: "40px" }}
                >
                    <p style={{ fontWeight: "bold" }}>ขอรับรองว่าถูกต้อง</p>
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "center",
                            gap: "120px",
                            marginTop: "30px",
                        }}
                    >
                        <div style={{ textAlign: "center" }}>
                            <p>( {data.meta?.director1_name || "........................................"} )</p>
                        </div>
                        <div style={{ textAlign: "center" }}>
                            <p>( {data.meta?.director2_name || "........................................"} )</p>
                        </div>
                    </div>
                    <p style={{ fontWeight: "bold", marginTop: "8px" }}>กรรมการ</p>
                    <p style={{ marginTop: "16px", textAlign: "left" }}>
                        {REPORT_TEXT.FOOTER_NOTE_2}
                    </p>
                </div>
            </div>
        );
    };

    return (
        <div className="fin-preview-overlay">
            <div className="fin-preview-top-bar">
                <div className="fin-preview-top-left">
                    <span className="fin-preview-icon">📄</span>
                    <span className="fin-preview-title">
                        Preview: งบการเงิน - {companyName}
                    </span>
                </div>
                <div className="fin-preview-actions">
                    <button
                        className="fin-preview-btn-pdf"
                        onClick={handleOpenPdfInNewTab}
                    >
                        เปิดใน Tab ใหม่ (Print/Download)
                    </button>
                    <button className="fin-preview-btn-close" onClick={onClose}>
                        ปิดหน้านี้
                    </button>
                </div>
            </div>

            <div className="fin-preview-content">
                <CoverPage />
                <Note1Page />

                <BalanceSheetPage title="งบฐานะการเงิน" footer={false}>
                    <tr className="fin-preview-section-header">
                        <td colSpan="4" className="fin-preview-text-bold">
                            สินทรัพย์
                        </td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td
                            colSpan="4"
                            className="fin-preview-indent-1 fin-preview-text-bold"
                        >
                            {data.assets?.current?.title || "สินทรัพย์หมุนเวียน"}
                        </td>
                    </tr>
                    {data.assets?.current?.items?.map((item, idx) => (
                        <RenderItem key={`acur-${idx}`} item={item} />
                    ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            รวมสินทรัพย์หมุนเวียน
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.assets?.current?.total_curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.assets?.current?.total_prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-spacer">
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td
                            colSpan="4"
                            className="fin-preview-indent-1 fin-preview-text-bold"
                        >
                            {data.assets?.non_current?.title || "สินทรัพย์ไม่หมุนเวียน"}
                        </td>
                    </tr>
                    {data.assets?.non_current?.items?.map((item, idx) => (
                        <RenderItem key={`anon-${idx}`} item={item} />
                    ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            รวมสินทรัพย์ไม่หมุนเวียน
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.assets?.non_current?.total_curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.assets?.non_current?.total_prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-spacer-lg">
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>
                    <tr className="fin-preview-row-grand-total">
                        <td className="fin-preview-text-bold">รวมสินทรัพย์</td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                            {fmt(data.assets?.grand_total?.curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                            {fmt(data.assets?.grand_total?.prev)}
                        </td>
                    </tr>
                </BalanceSheetPage>

                {/* หน้า 2: หนี้สินและส่วนของผู้ถือหุ้น */}
                <BalanceSheetPage title="งบแสดงฐานะการเงิน (ต่อ)" footer={true}>
                    <tr className="fin-preview-section-header">
                        <td colSpan="4" className="fin-preview-text-bold">
                            หนี้สินและส่วนของผู้ถือหุ้น
                        </td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="4" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.liabilities?.current?.title}
                        </td>
                    </tr>
                    {data.liabilities?.current?.items?.map((item, idx) => (
                        <RenderItem key={idx} item={item} />
                    ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            รวม{data.liabilities?.current?.title}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.current?.total_curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.current?.total_prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="4" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.liabilities?.non_current?.title}
                        </td>
                    </tr>
                    {data.liabilities?.non_current?.items?.map((item, idx) => (
                        <RenderItem key={idx} item={item} />
                    ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            รวม{data.liabilities?.non_current?.title}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.non_current?.total_curr)}
                        </td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.non_current?.total_prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.liabilities?.grand_total?.title}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.grand_total?.curr)}
                        </td>
                        {/* ✅ FIX: เพิ่ม prev column ให้ครบ 4 คอลัมน์ */}
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.liabilities?.grand_total?.prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-spacer">
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>
                    <tr className="fin-preview-sub-section-header">
                        <td colSpan="4" className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.equity?.title}
                        </td>
                    </tr>
                    {data.equity?.items?.map((item, idx) => (
                        <RenderItem key={idx} item={item} />
                    ))}
                    <tr className="fin-preview-row-total">
                        <td className="fin-preview-indent-1 fin-preview-text-bold">
                            {data.equity?.total?.title}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.equity?.total?.curr)}
                        </td>
                        {/* ✅ FIX: เพิ่ม prev column ให้ครบ 4 คอลัมน์ */}
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-total-line">
                            {fmt(data.equity?.total?.prev)}
                        </td>
                    </tr>
                    <tr className="fin-preview-spacer-lg">
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                    </tr>
                    <tr className="fin-preview-row-grand-total">
                        <td className="fin-preview-text-bold">
                            {data.total_liabilities_equity?.title}
                        </td>
                        <td></td>
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                            {fmt(data.total_liabilities_equity?.curr)}
                        </td>
                        {/* ✅ FIX: เพิ่ม prev column */}
                        <td className="fin-preview-amount fin-preview-text-bold fin-preview-double-line">
                            {fmt(data.total_liabilities_equity?.prev)}
                        </td>
                    </tr>
                </BalanceSheetPage>

                {/* หน้า 3: งบกำไรขาดทุน */}
                {(data?.settings?.include_profit_loss !== 0) && <ProfitLossPage />}

                {/* หน้า 4: งบการเปลี่ยนแปลงส่วนของผู้ถือหุ้น */}
                {(data?.settings?.include_equity_changes !== 0) && <ShareholdersEquityChangesPage />}

                {/* หน้า 5: งบกระแสเงินสด */}
                {(data?.settings?.include_cash_flow !== 0) && data?.cash_flow_statement && <CashFlowPage />}
            </div>
        </div>
    );
};

export default FinancialStatementPreview;