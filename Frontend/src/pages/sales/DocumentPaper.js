import React from "react";
import "./DocumentPaper.css";
import logo from "./favicon.jpg"; // โลโก้ของบริษัท

// แปลงยอดเงินเป็นตัวอักษรภาษาไทย (ต้องลง lib: thai-baht-text)
import thaiBahtText from "thai-baht-text";

// Type: 'quotation' | 'invoice' | 'receipt'
export default function DocumentPaper({
  docType = "quotation", // ใบเสนอราคา
  data = {},             // ข้อมูลเอกสาร
  items = [],            // รายการสินค้า
  showSignature = true   // แสดงช่องลายเซ็น
}) {
  // Map สำหรับ label ต่าง ๆ
  const typeLabels = {
    quotation: { th: "ใบเสนอราคา", en: "Quotation" },
    invoice:   { th: "ใบแจ้งหนี้", en: "Invoice" },
    receipt:   { th: "ใบเสร็จรับเงิน", en: "Receipt" },
  };

  // Helper
  const fmt = n => (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
  const fmtDate = d => d ? new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" }) : "-";
  const thBahtText = v => { try { return thaiBahtText(Number(v)); } catch { return ""; } };

  const type = typeLabels[docType] || typeLabels.quotation;

  // ตัวอย่างข้อมูล mock สำหรับกรณี test
  const company = data.company || {
    name: "บริษัทของคุณ จำกัด",
    en: "Your Company Limited",
    address: "123 ถนนสุขุมวิท กรุงเทพฯ 10110",
    tax_id: "1234567890123",
    tel: "02-xxx-xxxx",
    email: "-",
    website: "-",
  };

  // --- Render ---
  return (
    <div className="doc-a4-paper">
      {/* Header */}
      <div className="doc-header flex">
        <div className="doc-logo">
          <img src={logo} alt="Logo" />
        </div>
        <div className="doc-title-block">
          <h3 className="doc-title">{type.th}</h3>
          <div className="doc-title-en">{type.en}</div>
        </div>
        <div className="doc-docinfo">
          <div>เลขที่: <b>{data.document_no || "-"}</b></div>
          <div>วันที่: {fmtDate(data.date)}</div>
          {docType === "invoice" && (
            <div>ครบกำหนด: {fmtDate(data.due_date)}</div>
          )}
        </div>
      </div>

      {/* Seller/Buyer Info */}
      <div className="doc-info-row flex">
        <div className="doc-party">
          <div className="label-th">ผู้ขาย :</div>
          <div className="label-en">Seller</div>
          <div><b>{company.name}</b></div>
          <div className="sub">{company.en}</div>
          <div>{company.address}</div>
          <div>เลขประจำตัวผู้เสียภาษี: {company.tax_id}</div>
          <div>โทร: {company.tel} | Email: {company.email} | Website: {company.website}</div>
        </div>
        <div className="doc-party">
          <div className="label-th">ลูกค้า :</div>
          <div className="label-en">Customer</div>
          <div><b>{data.customer_name}</b></div>
          <div>{data.customer_address}</div>
          <div>เลขประจำตัวผู้เสียภาษี: {data.customer_tax_id}</div>
          <div>โทร: {data.customer_phone}</div>
          <div>Email: {data.customer_email}</div>
        </div>
      </div>

      {/* Table */}
      <table className="doc-table">
        <thead>
          <tr>
            <th>#</th>
            <th>รายละเอียดสินค้า/บริการ</th>
            <th>จำนวน</th>
            <th>หน่วย</th>
            <th>ราคา/หน่วย</th>
            <th>รวม</th>
          </tr>
        </thead>
        <tbody>
          {(items.length > 0 ? items : [{ description: "ตัวอย่าง", quantity: 1, unit: "-", unit_price: 0 }]).map((item, i) =>
            <tr key={i}>
              <td>{i + 1}</td>
              <td>
                <div className="bold">{item.description}</div>
                {item.details && <div className="sub">{item.details}</div>}
              </td>
              <td>{item.quantity}</td>
              <td>{item.unit}</td>
              <td className="text-right">{fmt(item.unit_price)}</td>
              <td className="text-right">{fmt(item.quantity * item.unit_price)}</td>
            </tr>
          )}
          {/* เติมแถวว่างให้ครบ 8 แถว */}
          {Array.from({ length: Math.max(0, 8 - items.length) }).map((_, i) =>
            <tr key={`empty-${i}`}>
              <td colSpan={6}>&nbsp;</td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Summary */}
      <div className="doc-summary-block flex">
        <div className="doc-remark">
          {data.notes && (
            <>
              <div className="label-th">หมายเหตุ</div>
              <div>{data.notes}</div>
            </>
          )}
        </div>
        <div className="doc-summary">
          <div className="sum-row">
            <span>ยอดรวม</span>
            <span>{fmt(data.subtotal)} บาท</span>
          </div>
          {+data.discount > 0 && (
            <div className="sum-row">
              <span>ส่วนลด</span>
              <span>-{fmt(data.discount)} บาท</span>
            </div>
          )}
          {+data.vat > 0 && (
            <div className="sum-row">
              <span>VAT {data.vat_percent || 7}%</span>
              <span>+{fmt(data.vat)} บาท</span>
            </div>
          )}
          {+data.withholding_amount > 0 && (
            <div className="sum-row">
              <span>หัก ณ ที่จ่าย</span>
              <span>-{fmt(data.withholding_amount)} บาท</span>
            </div>
          )}
          <div className="sum-row bold net">
            <span>ยอดสุทธิ</span>
            <span>{fmt(data.total)} บาท</span>
          </div>
          <div className="baht-text">{thBahtText(data.total)}</div>
        </div>
      </div>

      {/* Signature / Approve */}
      {showSignature && (
        <div className="doc-signature-row flex">
          <div className="sigbox">
            <div className="sigline"></div>
            <div className="siglabel">ผู้มีอำนาจลงนาม/ผู้ออกเอกสาร</div>
            <div className="sigdate">วันที่ {fmtDate(data.date)}</div>
          </div>
          <div className="sigbox">
            <div className="sigline"></div>
            <div className="siglabel">ผู้รับเอกสาร (ลูกค้า)</div>
            <div className="sigdate"></div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="doc-footer">
        {company.name} • โทร. {company.tel} • {company.address}
      </div>
    </div>
  );
}
