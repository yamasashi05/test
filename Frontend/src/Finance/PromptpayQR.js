import React, { useEffect, useState } from "react";
import PromptPayQR from "promptpay-qr"; // default import
import QRCode from "qrcode";

// ──────────────── React Component ────────────────

export default function PromptPayQRComponent({ baseEmv, amount, size}) {
  const [qr, setQR] = useState("");

  useEffect(() => {
    if (!baseEmv) {
      setQR("");
      return;
    }

    try {
      const payload = buildEmvPayload(baseEmv, { amount });
      console.log("Final QR Payload:", payload);
      QRCode.toDataURL(payload, { width: size }, (err, url) => {
        if (err) {
          console.error("QR generation failed:", err);
          setQR("");
        } else {
          setQR(url);
        }
    });
    } catch (e) {
      console.error("QR build failed:", e.message);
      setQR("");
    }
  }, [baseEmv, amount, size]);

  if (!qr) return null;

  return <img src={qr} width={size} alt="PromptPay QR" />;
}


// ──────────────── Utilities ────────────────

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

// ensure payload ends with "6304"
function ensureEndsWith6304(emv) {
  if (typeof emv !== "string") {
    throw new Error("Invalid EMV: must be string, got " + typeof emv);
  }
  return emv
    .replace(/6304[0-9A-F]{4}$/i, "6304")
    .replace(/6304$/i, "6304");
}

// format amount correctly
function formatAmount(value, decimals = 2) {
  const n = Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(n)) throw new Error("Invalid amount");
  return n.toFixed(decimals);
}

// insert or update Tag 54 (amount)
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

// remove Tag 54 if amount not needed
function removeTag54(emvEndsWith6304) {
  return emvEndsWith6304.replace(/54\d{2}[0-9]+(?:\.[0-9]+)?/, "");
}

// Build final EMV payload with CRC
function buildEmvPayload(baseEmv, {
  amount = null,
  decimals = 2,
  removeIfNull = false,
} = {}) {
  console.log("baseEmv", baseEmv);
  let emv = ensureEndsWith6304(baseEmv);
  console.log("after ensureEndsWith6304", emv);

  if (amount === null || amount === undefined) {
    if (removeIfNull) emv = removeTag54(emv);
    console.log("after removeTag54", emv);
  } else {
    const amt = formatAmount(amount, decimals);
    emv = upsertTag54(emv, amt);
    console.log("after upsertTag54", emv);
  }

  const crc = crc16ccitt(emv);
  return emv + crc;
}