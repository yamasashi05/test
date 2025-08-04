import React from "react";
import "./ReceiptPaper.css";
import logo from "./favicon.jpg";
import thaiBahtText from "thai-baht-text";

export default function ReceiptPaper({ receipt = {}, quotation = {}, items = [], company = {}, copyType = {} }) {
  const fmt = n => (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
  const bahtTxt = v => { try { return thaiBahtText(Number(v)); } catch { return ""; } };
  const fmtDate = d => d ? new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" }) : "-";
  const fillEmpty = (minRows = 10) => Array.from({ length: Math.max(0, minRows - items.length) });
  const getReceiptTypeLabel = (type = 'RE') => {
    switch (type) {
      case 'TAX':
        return {
          th: "ใบเสร็จ/ใบกำกับภาษี",
          // en: "Receipt/TaxInvoice"
        };
      case 'RI':
        return {
          th: "ใบเสร็จเงินทดลอง",
          en: "Receipt Invoice"
        };
      case 'RE':
      default:
        return {
          th: "ใบเสร็จ",
          en: "Receipt"
        };
    }
  };
  const { th: typeTh, en: typeEn } = getReceiptTypeLabel(receipt.receipt_type);

  return (
    <div className="rdoc-a4-paper">
      {/* Header */}
      <div className="rdoc-row rdoc-header">
        <div className="rdoc-row-logo-company">
          <img src={logo} alt="Logo" className="rdoc-logo-big" />
          <div className="rdoc-company">{company.name_en}</div>
        </div>
        <div className="rdoc-col-right">
          <div className="rdoc-type-row">
            <span className="rdoc-type-th">{typeTh}</span>
            <span className="rdoc-type-en">{typeEn}</span>
            <span className="qdoc-copy">
              | {copyType === 'sao-nao' ? 'สำเนา' : 'ต้นฉบับ'}
            </span>          </div>
          <div className="rdoc-no">Receipt No. <b>{receipt.receipt_ref || "-"}</b></div>
          <div>
            <b>วันที่ / Date :</b> {fmtDate(receipt.receipt_date)}
            <div>
              <b>วันที่รับเงิน / Payment Date :</b> {fmtDate(receipt.payment_date)}
            </div>
            <div>อ้างอิง Invoice: <b>{quotation.invoice_ref || "-"}</b></div>
          </div>
        </div>
      </div>
      <div className="rdoc-row-company">
        <div>
          <div className="rdoc-company-th">{company.company_name}</div>
          <div className="rdoc-address">{company.address}</div>
          <div className="rdoc-tax">
            เลขที่ผู้เสียภาษี {company.tax_id} {company.branch && "| " + company.branch}
          </div>
          <div className="rdoc-contact">
            📞 {company.tel}
            ✉️ {company.email}
            🌐 {company.website}
          </div>
        </div>
      </div>

      {/* Customer & Meta */}
      <div className="rdoc-row rdoc-meta">
        <div>
          <div>
            <b>ชื่อลูกค้า: {quotation.customer_name}</b>
            <div className="rdoc-meta-en">Customer Name</div>
          </div>
          <div>
            <b>เลขที่ผู้เสียภาษี:</b> {quotation.customer_tax_id}
            {quotation.customer_branch && <span> ({quotation.customer_branch})</span>}
            <div className="rdoc-meta-en">Tax ID</div>
          </div>
          <div>
            <b>ที่อยู่:</b> {quotation.customer_address}
          </div>
        </div>
        <div className="rdoc-meta2">
          <div>
            <b>ชื่อพนักงาน:</b> {quotation.created_by_username || "-"}
            <div className="rdoc-meta-en">Staff</div>
          </div>
          <div>
            <b>ชื่อโปรเจ็ค:</b> {quotation.project_name || "-"}
            <div className="rdoc-meta-en">Project</div>
          </div>
        </div>
      </div>

      {/* Table */}
      <table className="rdoc-table">
        <thead>
          <tr>
            <th style={{ width: 43 }}>เลขที่<span className="rdoc-th-en">NO</span></th>
            <th style={{ width: "44%" }}>รายการ<span className="rdoc-th-en">Description</span></th>
            <th style={{ width: 70 }}>จำนวน<span className="rdoc-th-en">Quantity</span></th>
            <th style={{ width: 94 }}>ราคา/หน่วย<span className="rdoc-th-en">Unit Price</span></th>
            <th style={{ width: 80 }}>ส่วนลด<span className="rdoc-th-en">Discount</span></th>
            <th style={{ width: 110 }}>จำนวนเงิน (THB)<span className="rdoc-th-en">Amount</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <React.Fragment key={i}>
              <tr>
                <td>{i + 1}</td>
                <td className="rdoc-td-desc">
                  <div className="rdoc-bold">{item.description}</div>
                  {item.remark && <div className="rdoc-details">: {item.remark}</div>}
                </td>
                <td className="rdoc-text-right">{Number(item.quantity).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                <td className="rdoc-text-right">{Number(item.unit_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                <td className="rdoc-text-right">{item.discount ? Number(item.discount).toLocaleString(undefined, { minimumFractionDigits: 2 }) : "-"}</td>
                <td className="rdoc-text-right">{Number((item.quantity * item.unit_price) - (item.discount || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
              </tr>
            </React.Fragment>
          ))}
          {fillEmpty(10).map((_, i) =>
            <tr key={`empty-${i}`}>
              <td className="text-center align-middle">&nbsp;</td>
              <td></td>
              <td></td>
              <td></td>
              <td></td>
              <td></td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Summary + Baht Text (Custom as requested) */}
      <div className="rdoc-row rdoc-summary">
        <div className="rdoc-bahttext-block-outside">
          <b>จำนวนเงิน:</b>
          <span className="rdoc-bahttext">
            {bahtTxt(((+quotation.subtotal || 0) - (+quotation.discount || 0)) + (+quotation.vat || 0))}
          </span>
        </div>
        {/* BahtText ฝั่งซ้าย อยู่นอกกล่อง summary */}
        {/* กล่อง summary ฝั่งขวา */}
        <div className="rdoc-summary-block rdoc-summary-block-right">
          {/* รวมเป็นเงิน Subtotal */}
          <div className="rdoc-summary-row">
            <span>รวมเป็นเงิน</span>
            <span>{fmt(quotation.subtotal)}</span>
          </div>
          {/* ส่วนลด Discount */}
          {(+quotation.discount || 0) > 0 && (
            <div className="rdoc-summary-row">
              <span>ส่วนลด</span>
              <span>-{fmt(quotation.discount)}</span>
            </div>
          )}

          {/* ยอดรวมหลังหักส่วนลด */}
          {(+quotation.discount || 0) > 0 && (
            <div className="rdoc-summary-row">
              <span>ยอดรวมหลังหักส่วนลด</span>
              <span>{fmt((+quotation.subtotal || 0) - (+quotation.discount || 0))}</span>
            </div>
          )}
          {/* จำนวนภาษีมูลค่าเพิ่ม */}
          {(+quotation.vat || 0) > 0 && (
            <div className="rdoc-summary-row">
              <span>จำนวนภาษีมูลค่าเพิ่ม</span>
              <span>+{fmt(quotation.vat)}</span>
            </div>
          )}
          {/* จำนวนเงินรวมทั้งสิ้น */}
          <div className="rdoc-summary-row">
            <span>จำนวนเงินรวมทั้งสิ้น</span>
            <span>{fmt(((+quotation.subtotal || 0) - (+quotation.discount || 0)) + (+quotation.vat || 0))}</span>
          </div>
          {/* หัก ณ ที่จ่าย */}
          {(+quotation.withholding_amount || 0) > 0 && (
            <div className="rdoc-summary-row">
              <span>หัก ณ ที่จ่าย</span>
              <span>-{fmt(quotation.withholding_amount)}</span>
            </div>
          )}
          {/* ยอดชำระ */}
          <div className="rdoc-summary-row rdoc-net">
            <span>ยอดชำระ</span>
            <span>{fmt(quotation.total)} บาท</span>
          </div>
        </div>
      </div>

      {/* การชำระเงิน (Conditions of Payments) */}
      <div className="rdoc-row-remark rdoc-remark">
        <b>การชำระเงิน (Conditions of Payments):</b>
        <div className="rdoc-payment-methods" style={{ marginTop: 6, marginBottom: 6 }}>
          <label style={{ marginRight: 16 }}>
            <input type="checkbox" checked={receipt.payment_method === "เงินสด"} readOnly /> เงินสด
          </label>
          <label style={{ marginRight: 16 }}>
            <input type="checkbox" checked={receipt.payment_method === "โอน"} readOnly /> โอนเงิน
          </label>
          <label style={{ marginRight: 16 }}>
            <input type="checkbox" checked={receipt.payment_method === "เช็คธนาคาร"} readOnly /> เช็คธนาคาร
          </label>
          <label style={{ marginRight: 16 }}>
            <input type="checkbox" checked={receipt.payment_method === "อื่นๆ"} readOnly /> อื่นๆ
          </label>
        </div>
        <div className="rdoc-payment-detail">
          <b>Payment Detail:</b>
          <div>{receipt.receipt_note || "-"}</div>
        </div>
      </div>
      <div className="rdoc-row rdoc-signature">
        <div className="rdoc-sign">
          <div className="rdoc-signline" />
          <div>ผู้รับเงิน / Bill Receiver Signature</div>
          <div>วันที่ _____________________</div>
        </div>
        <div className="rdoc-sign">
          <div className="rdoc-signline" />
          <div>ผู้มีอำนาจลงนาม / Authorized Signature</div>
          <div>วันที่ _____________________</div>
        </div>
      </div>
    </div>
  );
}
