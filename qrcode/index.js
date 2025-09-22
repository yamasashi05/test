// ==============================
// CRC16-CCITT (X25) ตามโค้ดเดิม
// ==============================
function crc16ccitt(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
        crc ^= (str.charCodeAt(i) << 8);
        for (let j = 0; j < 8; j++) {
            crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
            crc &= 0xFFFF;
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
}

// ==============================
// Utilities
// ==============================

// ลบ CRC เก่าออก ให้สตริงจบด้วย "6304"
function ensureEndsWith6304(emv) {
    return emv
        .replace(/6304[0-9A-F]{4}$/i, "6304") // เคสมี CRC เก่า → ตัดทิ้ง
        .replace(/6304$/i, "6304");           // เคสเดิมก็ให้คง "6304"
}

// สร้างสตริงจำนวนเงินให้ถูกฟอร์แมต, รองรับหลายหลัก
function formatAmount(value, decimals = 2) {
    // รับได้ทั้ง number|string (เช่น "1,234.5"), เอา comma ออก และบังคับทศนิยม
    const n = Number(String(value).replace(/,/g, ""));
    if (!Number.isFinite(n)) throw new Error("amount ไม่ถูกต้อง");
    return n.toFixed(decimals); // เช่น 200 → "200.00", 12345.6 → "12345.60"
}

// แทรก/แทนที่ Tag54 (Amount) ให้ถูกตำแหน่ง และคำนวณ LL อัตโนมัติ
function upsertTag54(emvEndsWith6304, amountStr) {
    const ll = String(amountStr.length).padStart(2, "0"); // ความยาวเป็น 2 หลัก
    const tag54 = `54${ll}${amountStr}`;

    let emv = emvEndsWith6304;

    // ถ้ามี 54 เดิม → แทนที่
    if (/54\d{2}[0-9]+(?:\.[0-9]+)?/.test(emv)) {
        return emv.replace(/54\d{2}[0-9]+(?:\.[0-9]+)?/, tag54);
    }

    // ถ้าไม่มี 54 → แทรกก่อน 58 (Country Code)
    if (/58\d{2}[A-Z]{2}/.test(emv)) {
        return emv.replace(/58\d{2}[A-Z]{2}/, (m) => tag54 + m);
    }

    // เคส rare: ไม่มี Tag58 → แทรกก่อน 6304
    return emv.replace(/6304/i, tag54 + "6304");
}

// ถ้าอยากลบ amount ออก (ทำให้เป็น payload แบบไม่ล็อคยอด)
function removeTag54(emvEndsWith6304) {
    // ลบ 54 + LL + value
    let emv = emvEndsWith6304.replace(/54\d{2}[0-9]+(?:\.[0-9]+)?/, "");
    // กันเคสหลุดโครงสร้าง (โดยเฉพาะถ้าลบแล้วมีช่องไฟ) — ที่นี่ไม่มีช่องไฟอยู่แล้ว
    return emv;
}

// สร้าง payload สุดท้าย (รวม CRC) จากฐาน + options
function buildEmvPayload(baseEmv, {
    amount = null,        // number|string|null — ถ้า null จะไม่ใส่/จะลบตาม removeIfNull
    decimals = 2,         // จำนวนทศนิยม (ส่วนมาก 2)
    removeIfNull = false, // ถ้า amount == null และ removeIfNull=true → ลบ Tag54
} = {}) {
    // 1) ให้จบด้วย 6304
    let emv = ensureEndsWith6304(baseEmv);

    // 2) จัดการ Tag54 ตาม amount
    if (amount === null || amount === undefined) {
        if (removeIfNull) emv = removeTag54(emv);
    } else {
        const amt = formatAmount(amount, decimals);
        emv = upsertTag54(emv, amt);
    }

    // 3) คำนวณ CRC ใหม่
    const crc = crc16ccitt(emv);
    return emv + crc;
}

// ==============================
// ตัวอย่างการใช้งาน (Full Options)
// ==============================

// ตัวอย่าง amount
let amount = 200;

// ตัวอย่าง base payload หลายแบบ
// - account1: มี Tag54 (5407...) แล้ว, ไม่มี CRC (ลงท้าย 6304)
// let account1 = `00020101021130810016A00000067701011201150107536000315010214KB0000021786350320KPS004KB00000217863531690016A00000067701011301030040214KB0000021786350420KPS004KB00000217863553037645407${Number(amount).toFixed(2)}5802TH6304`;

// - account2: ไม่มี Tag54, แต่ "มี CRC เก่า 3BAC" → ฟังก์ชันจะตัดทิ้งเอง
let NEST = `00020101021130810016A00000067701011201150107536000315010214KB0000021819390320KPS004KB00000218193931690016A00000067701011301030040214KB0000021819390420KPS004KB00000218193953037645802TH63043BAC`;
let OA = `00020101021130810016A00000067701011201150107536000315010214KB0000021786350320KPS004KB00000217863531690016A00000067701011301030040214KB0000021786350420KPS004KB00000217863553037645802TH63046EE4`;
let EA = `00020101021130810016A00000067701011201150107536000315010214KB0000021818290320KPS004KB00000218182931690016A00000067701011301030040214KB0000021818290420KPS004KB00000218182953037645802TH6304B339`
// รวมหลายบัญชีให้วิ่งสร้างพร้อมกัน
const bases = [
    { label: "account1 (มี 54 อยู่แล้ว ไม่มี CRC)", emv: NEST },
    { label: "account2 (ไม่มี 54, มี CRC เก่า)", emv: OA },
    { label: "account3 (5406 เดิม, ไม่มี CRC)", emv: EA },
];

// สร้าง payload ด้วย amount หลายรูปแบบ เพื่อโชว์ว่า “รองรับหลายหลัก”
const testAmounts = [
    0,            // "0.00"
    5,            // "5.00"
    12.3,         // "12.30"
    200,          // "200.00"
    "1,234.56",   // มี comma ก็รับได้ → "1234.56"
    9876543.21,   // หลักยาว → LL จะปรับอัตโนมัติ
];

console.log("=== Build payloads (amount หลายหลัก) ===");
for (const tAmt of testAmounts) {
    console.log("\n>>> amount =", tAmt);
    for (const b of bases) {
        const payload = buildEmvPayload(b.emv, { amount: tAmt, decimals: 2 });
        console.log(`- ${b.label}:`);
        console.log(payload);
    }
}

// ===== วาด QR ในคอนโซลสำหรับ payload ใด payload หนึ่ง =====
const qrcodeTerminal = require('qrcode-terminal');

const samplePayload = buildEmvPayload(EA, { amount: 500 }); // ลองกับ account2
// console.log("\n=== QR (account2, amount=4500) ===");
qrcodeTerminal.generate(samplePayload, { small: true });
console.log("Scan this QR code with your banking app.");
