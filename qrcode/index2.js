// CRC16-CCITT (X25) 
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
// Utilities
function ensureEndsWith6304(emv) {
    return emv
        .replace(/6304[0-9A-F]{4}$/i, "6304")
        .replace(/6304$/i, "6304");
}
function formatAmount(value, decimals = 2) {
    const n = Number(String(value).replace(/,/g, ""));
    if (!Number.isFinite(n)) throw new Error("amount ไม่ถูกต้อง");
    return n.toFixed(decimals);
}
function upsertTag54(emvEndsWith6304, amountStr) {
    const ll = String(amountStr.length).padStart(2, "0");
    const tag54 = `54${ll}${amountStr}`;

    let emv = emvEndsWith6304;


    if (/54\d{2}[0-9]+(?:\.[0-9]+)?/.test(emv)) {
        return emv.replace(/54\d{2}[0-9]+(?:\.[0-9]+)?/, tag54);
    }


    if (/58\d{2}[A-Z]{2}/.test(emv)) {
        return emv.replace(/58\d{2}[A-Z]{2}/, (m) => tag54 + m);
    }


    return emv.replace(/6304/i, tag54 + "6304");
}


function removeTag54(emvEndsWith6304) {
    let emv = emvEndsWith6304.replace(/54\d{2}[0-9]+(?:\.[0-9]+)?/, "");
    return emv;
}

function buildEmvPayload(baseEmv, {
    amount = null,
    decimals = 2,
    removeIfNull = false,
} = {}) {
    let emv = ensureEndsWith6304(baseEmv);

    if (amount === null || amount === undefined) {
        if (removeIfNull) emv = removeTag54(emv);
    } else {
        const amt = formatAmount(amount, decimals);
        emv = upsertTag54(emv, amt);
    }

    const crc = crc16ccitt(emv);
    return emv + crc;
}


let NEST = `00020101021130810016A00000067701011201150107536000315010214KB0000021819390320KPS004KB00000218193931690016A00000067701011301030040214KB0000021819390420KPS004KB00000218193953037645802TH63043BAC`;
let OA = `00020101021130810016A00000067701011201150107536000315010214KB0000021786350320KPS004KB00000217863531690016A00000067701011301030040214KB0000021786350420KPS004KB00000217863553037645802TH63046EE4`;
let EA = `00020101021130810016A00000067701011201150107536000315010214KB0000021818290320KPS004KB00000218182931690016A00000067701011301030040214KB0000021818290420KPS004KB00000218182953037645802TH6304B339`

const qrcodeTerminal = require('qrcode-terminal');

const samplePayload = buildEmvPayload(NEST, { amount: 500 });
qrcodeTerminal.generate(samplePayload, { small: true });
console.log("Scan this QR code with your banking app.");
