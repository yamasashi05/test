import React from "react";
import "./ReceiptPaper.css";
import logo from "./favicon.jpg";
import thaiBahtText from "thai-baht-text";

export default function ReceiptPaper({
  receipt = {},
  quotation = {},
  items = [],
  company = {},
  copyType = {},
}) {
  const fmt = (n) =>
    (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
  const bahtTxt = (v) => {
    try {
      return thaiBahtText(Number(v));
    } catch {
      return "";
    }
  };
  const fmtDate = (d) =>
    d
      ? new Date(d).toLocaleDateString("th-TH", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "-";

  // ประกาศ filteredItems ก่อน fillEmpty
  const filteredItems =
    receipt.receipt_type === "TAX"
      ? items.filter((it) => Number(it.item_vat_percent) > 0)
      : receipt.receipt_type === "RE"
      ? items.filter((it) => Number(it.item_vat_percent) === 0)
      : items;

  // fillEmpty ต้องอยู่หลัง filteredItems
  const fillEmpty = (minRows = 10) =>
    Array.from({ length: Math.max(0, minRows - filteredItems.length) });

  const getReceiptTypeLabel = (type = "RE") => {
    switch (type) {
      case "TAX":
        return {
          th: "ใบเสร็จรับเงิน/ใบกำกับภาษี",
          // en: "Receipt/TaxInvoice"
        };
      case "RI":
        return {
          th: "ใบสำคัญรับเงิน",
          en: "ReceiptInvoice",
        };
      case "RE":
      default:
        return {
          th: "ใบเสร็จรับเงิน",
          en: "Receipt",
        };
    }
  };
  const { th: typeTh, en: typeEn } = getReceiptTypeLabel(receipt.receipt_type);
  // สรุปยอดรวมจาก filteredItems
  const calcSummary = (items) => {
    let subtotal = 0;
    let discount = 0;
    let vat = 0;
    let vat_percent = 0;
    let total_wht = 0;

    items.forEach((it) => {
      const qty = Number(it.quantity) || 0;
      const price = Number(it.unit_price) || 0;
      const disc = Number(it.discount) || 0;
      const amt = qty * price - disc;
      subtotal += qty * price;
      discount += disc;

      // WHT Per Row
      let item_wht = 0;
      if (it.item_wht_mode === "percent") {
        item_wht = amt * (Number(it.item_wht_value) / 100);
      } else if (it.item_wht_mode === "amount") {
        item_wht = Number(it.item_wht_value) || 0;
      }
      total_wht += item_wht;

      // VAT
      const itemVatPercent = Number(it.item_vat_percent) || 0;
      if (itemVatPercent > 0) {
        vat_percent = itemVatPercent; // สมมติทั้งก้อนใช้ % เดียว
        vat += (amt * itemVatPercent) / 100;
      }
    });

    const total = subtotal - discount + vat - total_wht;

    return { subtotal, discount, vat, vat_percent, wht: total_wht, total };
  };

  const summary = calcSummary(filteredItems);

  // จำกัดรายการสูงสุด 10 รายการ
  const baseMaxRows = 10;
  const remarkCount = filteredItems.filter((item) => !!item.remark).length;
  // ทุกๆ 4 รายการที่มีคำอธิบายยาวเกิน 2 บรรทัด จะลดจำนวนรายการสูงสุดลง 1
  const longDescCount = filteredItems.filter((item) => {
    if (!item.description) return false;
    const lines = item.description.split("\n").length;
    return lines > 2 || item.description.length > 40;
  }).length;
  const longDescPenalty = Math.floor(longDescCount / 4);
  const maxRows = Math.max(0, baseMaxRows - remarkCount - longDescPenalty);
  const limitedItems = filteredItems.slice(0, maxRows);

  return (
    <div className="rdoc-a4-paper" style={{ position: "relative" }}>
      {/* Header */}
      <div className="rdoc-row rdoc-header">
        <div className="rdoc-row-logo-company">
          <img src={logo} alt="Logo" className="rdoc-logo-big" />
          <div
            className="rdoc-company"
            style={{
              maxWidth: 300,
              zIndex: 2,
            }}
          >
            {company.name_en}
          </div>
        </div>
        <div className="rdoc-col-right">
          <div className="rdoc-type-row">
            <span className="rdoc-type-th" style={{ fontSize: "1.75rem" }}>
              {typeTh}
            </span>
            <span className="rdoc-type-en">{typeEn}</span>
            <span className="qdoc-copy">
              | {copyType === "sao-nao" ? "สำเนา" : "ต้นฉบับ"}
            </span>{" "}
          </div>
          <div className="rdoc-no">
            Receipt No. <b>{receipt.receipt_ref || "-"}</b>
          </div>
          <div>
            <b>วันที่ / Date :</b> {fmtDate(receipt.receipt_date)}
            <div>
              <b>วันที่รับเงิน / Payment Date :</b>{" "}
              {fmtDate(receipt.payment_date)}
            </div>
            <div>
              อ้างอิง Invoice: <b>{quotation.invoice_ref || "-"}</b>
            </div>
          </div>
        </div>
      </div>
      <div className="rdoc-row-company" style={{ marginTop: -10 }}>
        <div>
          <div className="rdoc-company-th">{company.company_name}</div>
          <div className="rdoc-address">{company.address}</div>
          <div className="rdoc-tax">
            เลขที่ผู้เสียภาษี {company.tax_id}{" "}
            {company.branch && "| " + company.branch}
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
            {quotation.customer_branch && (
              <span> ({quotation.customer_branch})</span>
            )}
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
            <th style={{ width: 43 }}>
              เลขที่
              <br />
              <span className="rdoc-th-en">NO</span>
            </th>
            <th style={{ width: "30%" }}>
              รายการ
              <br />
              <span className="rdoc-th-en">Description</span>
            </th>
            <th style={{ width: 70 }}>
              จำนวน
              <br />
              <span className="rdoc-th-en">Quantity</span>
            </th>
            <th style={{ width: 94 }}>
              ราคา/หน่วย
              <br />
              <span className="rdoc-th-en">Unit Price</span>
            </th>
            <th style={{ width: 60 }}>
              ส่วนลด
              <br />
              <span className="rdoc-th-en">Discount</span>
            </th>
            <th style={{ width: 60 }}>
              หัก ณ ที่จ่าย
              <br />
              <span className="rdoc-th-en">WHT</span>
            </th>
            <th style={{ width: 60 }}>
              VAT
              <br />
              <span className="rdoc-th-en">VAT</span>
            </th>
            <th style={{ width: 110 }}>
              จำนวนเงิน (THB)
              <br />
              <span className="rdoc-th-en">Amount</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {limitedItems.map((item, i) => {
            const qty = Number(item.quantity) || 0;
            const price = Number(item.unit_price) || 0;
            const discount = Number(item.discount) || 0;
            const amt = qty * price - discount;

            // WHT Logic
            let whtText = "-";
            if (
              item.item_wht_mode === "percent" &&
              Number(item.item_wht_value) > 0
            ) {
              const whtVal = (amt * Number(item.item_wht_value)) / 100;
              whtText = `${Number(item.item_wht_value)}% `;
            } else if (
              item.item_wht_mode === "amount" &&
              Number(item.item_wht_value) > 0
            ) {
              whtText = Number(item.item_wht_value).toLocaleString(undefined, {
                minimumFractionDigits: 2,
              });
            }

            // VAT Logic
            let vatText = "-";
            if (Number(item.item_vat_percent) > 0) {
              const vatVal = (amt * Number(item.item_vat_percent)) / 100;
              vatText = `${Number(item.item_vat_percent)}% `;
            }

            return (
              <tr key={i}>
                <td>{i + 1}</td>
                <td className="rdoc-td-desc">
                  <div className="rdoc-bold">{item.description}</div>
                  {item.remark && (
                    <div className="rdoc-details">: {item.remark}</div>
                  )}
                </td>
                <td className="rdoc-text-right">
                  {qty.toLocaleString(undefined, { minimumFractionDigits: 0 })}
                </td>
                <td className="rdoc-text-right">
                  {price.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                  })}
                </td>
                <td className="rdoc-text-right">
                  {discount
                    ? discount.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })
                    : "-"}
                </td>
                <td className="rdoc-text-right">{whtText}</td>
                <td className="rdoc-text-right">{vatText}</td>
                <td className="rdoc-text-right">
                  {amt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
              </tr>
            );
          })}
          {Array.from({ length: Math.max(0, maxRows - limitedItems.length) }).map(
            (_, i) => (
              <tr key={`empty-${i}`}>
                <td className="text-center align-middle">&nbsp;</td>
                <td></td>
                <td></td>
                <td></td>
                <td></td>
                <td></td>
                <td></td>
                <td></td>
              </tr>
            )
          )}
        </tbody>
      </table>

      {/* Summary + Baht Text (Custom as requested) */}
      <div className="rdoc-row rdoc-summary">
        <div className="rdoc-bahttext-block-outside">
          <b>จำนวนเงิน:</b>
          <span className="rdoc-bahttext">
            {bahtTxt(
              (+summary.subtotal || 0) -
                (+summary.discount || 0) +
                (+summary.vat || 0) -
                (+summary.wht || 0)
            )}
          </span>
        </div>
        {/* BahtText ฝั่งซ้าย อยู่นอกกล่อง summary */}
        {/* กล่อง summary ฝั่งขวา */}
        <div className="rdoc-summary-block rdoc-summary-block-right">
          <div className="rdoc-summary-row">
            <span>รวมเป็นเงิน</span>
            <span>{fmt(summary.subtotal)}</span>
          </div>
          {summary.discount > 0 && (
            <div className="rdoc-summary-row">
              <span>ส่วนลด</span>
              <span>-{fmt(summary.discount)}</span>
            </div>
          )}
          {summary.discount > 0 && (
            <div className="rdoc-summary-row">
              <span>ยอดรวมหลังหักส่วนลด</span>
              <span>{fmt(summary.subtotal - summary.discount)}</span>
            </div>
          )}
          {summary.vat > 0 && (
            <div className="rdoc-summary-row">
              <span>จำนวนภาษีมูลค่าเพิ่ม</span>
              <span>{fmt(summary.vat)}</span>
            </div>
          )}
          <div className="rdoc-summary-row">
            <span>จำนวนเงินรวมทั้งสิ้น</span>
            <span>
              {fmt(summary.subtotal - summary.discount + summary.vat)}
            </span>
          </div>
          {/* เพิ่มส่วน หัก ณ ที่จ่าย (wht) ตาม logic ของคุณ */}
          {summary.wht > 0 && (
            <div className="rdoc-summary-row">
              <span>หัก ณ ที่จ่าย</span>
              <span>{fmt(summary.wht)}</span>
            </div>
          )}

          {/* ยอดชำระ (Net Amount) */}
          <div className="rdoc-summary-row rdoc-net">
            <span>ยอดชำระ</span>
            <span>{fmt(summary.total)} บาท</span>
          </div>
        </div>
      </div>

      {/* การชำระเงิน (Conditions of Payments) */}
      <div
        className="rdoc-row-remark rdoc-remark"
        style={{ position: "absolute", bottom: 130, left: 45, width: "100%", zIndex: 10 }}
      >
        <b>การชำระเงิน (Conditions of Payments):</b>
        <div
          className="rdoc-payment-methods"
          style={{ marginTop: 6, marginBottom: 6 }}
        >
          <label style={{ marginRight: 16 }}>
            <input
              type="checkbox"
              checked={receipt.payment_method === "เงินสด"}
              readOnly
            />{" "}
            เงินสด
          </label>
          <label style={{ marginRight: 16 }}>
            <input
              type="checkbox"
              checked={receipt.payment_method === "โอน"}
              readOnly
            />{" "}
            โอนเงิน
          </label>
          <label style={{ marginRight: 16 }}>
            <input
              type="checkbox"
              checked={receipt.payment_method === "เช็คธนาคาร"}
              readOnly
            />{" "}
            เช็คธนาคาร
          </label>
          <label style={{ marginRight: 16 }}>
            <input
              type="checkbox"
              checked={receipt.payment_method === "อื่นๆ"}
              readOnly
            />{" "}
            อื่นๆ
          </label>
        </div>
        <div className="rdoc-payment-detail">
          <b>Payment Detail:</b>
          <div>{receipt.receipt_note || "-"}</div>
          <div>ยอดรับชำระ {receipt.amount || "-"}</div>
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
