import React, { useEffect, useState } from "react";
import PromptPayQR from "promptpay-qr"; // default import
import QRCode from "qrcode";

export default function PromptPayQRComponent({ account, amount, size = 100 }) {
  const [qr, setQR] = useState("");
  useEffect(() => {
    if (account && amount > 0) {
      const payload = PromptPayQR(account, { amount: parseFloat(amount) });
      // ✅ รองรับ qrcode ทุกรุ่น
      QRCode.toDataURL(payload, { width: size }, (err, url) => {
        if (!err) setQR(url);
      });
    }
  }, [account, amount, size]);
  if (!account || !amount) return null;
  return <img src={qr} width={size} alt="PromptPay QR" />;
}
