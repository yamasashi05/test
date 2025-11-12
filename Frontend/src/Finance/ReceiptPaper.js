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
  signatureImage = '',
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

  // 1) กรองรายการตามประเภทใบเสร็จ (RE = VAT 0, TAX = VAT > 0, อื่นๆ = ทั้งหมด)
  const filteredItems =
    receipt.receipt_type === "TAX"
      ? items.filter((it) => Number(it.item_vat_percent) > 0)
      : receipt.receipt_type === "RE"
      ? items.filter((it) => Number(it.item_vat_percent) === 0)
      : items;

  // 2) ป้ายชื่อเอกสาร
  const getReceiptTypeLabel = (type = "RE") => {
    switch (type) {
      case "TAX":
        return { th: "ใบเสร็จรับเงิน/ใบกำกับภาษี", en: "" };
      case "RI":
        return { th: "ใบสำคัญรับเงิน", en: "ReceiptInvoice" };
      case "RE":
      default:
        return { th: "ใบเสร็จรับเงิน", en: "Receipt" };
    }
  };
  const { th: typeTh, en: typeEn } = getReceiptTypeLabel(receipt.receipt_type);

  // 3) สรุปยอดรวมจากรายการที่ถูกกรอง
  const calcSummary = (list) => {
    let subtotal = 0,
      discount = 0,
      vat = 0,
      vat_percent = 0,
      total_wht = 0;
    list.forEach((it) => {
      const qty = Number(it.quantity) || 0;
      const price = Number(it.unit_price) || 0;
      const disc = Number(it.discount) || 0;
      const amt = qty * price - disc;

      subtotal += qty * price;
      discount += disc;

      // WHT per row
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
        vat_percent = itemVatPercent;
        vat += (amt * itemVatPercent) / 100;
      }
    });
    const total = subtotal - discount + vat - total_wht;
    return { subtotal, discount, vat, vat_percent, wht: total_wht, total };
  };
  const summaryAll = calcSummary(filteredItems);

  // 4) คำนวณจำนวนบรรทัดพื้นฐาน + ปรับตาม remark/desc
  const baseMaxRows = 10;
  const remarkCount = filteredItems.filter((it) => !!it.remark).length;
  const longDescCount = filteredItems.filter((it) => {
    if (!it.description) return false;
    const lines = it.description.split("\n").length;
    return lines > 2 || it.description.length > 40;
  }).length;
  const longDescPenalty = Math.floor(longDescCount / 4);
  const rowsPerPage = Math.max(5, baseMaxRows - remarkCount - longDescPenalty);

  // 4.1) ปรับ "ความจุ" ต่อหน้าแบบยืดหยุ่น:
  // - ถ้ามีหลายหน้า: หน้าแรก +bonus, หน้าสุดท้าย -bonus เพื่อเผื่อพื้นที่สรุป/ลายเซ็น
  const FIRST_PAGE_BONUS = 3; // ใส่ได้เพิ่มอีกเล็กน้อย
  const LAST_PAGE_PENALTY = 3; // ใส่ได้น้อยลงเล็กน้อย
  const minCap = 3;

  // ฟังก์ชันแบ่งหน้าแบบใช้ capacity ของแต่ละหน้า
  const paginateWithCaps = (itemsList) => {
    if (itemsList.length === 0) return { pages: [[]], caps: [rowsPerPage] };

    // เริ่มด้วยสมมติว่าทุกหน้ามี cap = rowsPerPage แล้วทยอยกระจาย
    const pages = [];
    const caps = [];

    // ขั้นแรก ลองตัดแบบธรรมดาเพื่อรู้จำนวนหน้าคร่าว ๆ
    const roughPages = [];
    for (let i = 0; i < itemsList.length; i += rowsPerPage) {
      roughPages.push(itemsList.slice(i, i + rowsPerPage));
    }
    let totalPages = roughPages.length;

    if (totalPages === 1) {
      // หน้าเดียว ใช้ cap ปกติ
      pages.push(itemsList.slice());
      caps.push(rowsPerPage);
      return { pages, caps };
    }

    // มีมากกว่า 1 หน้า → กระจายความจุ: หน้าแรกเพิ่ม, หน้าสุดท้ายลด
    const firstCap = rowsPerPage + FIRST_PAGE_BONUS;
    const lastCap = Math.max(minCap, rowsPerPage - LAST_PAGE_PENALTY);
    const midCap = rowsPerPage;

    // สร้าง caps array ตามจำนวนหน้าโดยประมาณ
    for (let p = 0; p < totalPages; p++) {
      if (p === 0) caps.push(firstCap);
      else if (p === totalPages - 1) caps.push(lastCap);
      else caps.push(midCap);
    }

    // ตัดใหม่ตาม caps ที่ตั้ง
    let idx = 0;
    for (let p = 0; p < caps.length; p++) {
      const cap = caps[p];
      const slice = itemsList.slice(idx, idx + cap);
      pages.push(slice);
      idx += slice.length;
    }

    // ถ้าของเหลือยังไม่หมด (เผื่อกรณีรายการเยอะเกิน caps รวม) ให้สร้างหน้าเพิ่มด้วย midCap
    while (idx < itemsList.length) {
      const slice = itemsList.slice(idx, idx + midCap);
      pages.push(slice);
      caps.push(midCap);
      idx += slice.length;
    }

    return { pages, caps };
  };

  const { pages, caps } = paginateWithCaps(filteredItems);

  // 5) เรนเดอร์ 1 หน้า (ใช้ซ้ำทุกหน้า)
  const renderPage = (pageItems, pageIndex, totalPages, pageCap) => {
    const isLast = pageIndex === totalPages - 1;
    const emptyRowCount = Math.max(0, pageCap - pageItems.length);

    // ตำแหน่งเลขหน้า: มุมล่างขวาเสมอ (ยกขึ้นนิดเมื่อมี “…ต่อหน้าถัดไป”)
    const pageNumberStyle = {
      position: "absolute",
      right: 24,
      bottom: -10, // safely above page cut line
      fontSize: 12,
      opacity: 0.85,
      zIndex: 1,
      pointerEvents: "none",
    };

    return (
      <div
        key={pageIndex}
        className="rdoc-a4-paper"
        style={{
          position: "relative",
          pageBreakAfter: isLast ? "auto" : "always",
          breakAfter: isLast ? "auto" : "page",
        }}
      >
        {/* Header */}
        <div className="rdoc-row rdoc-header">
          <div className="rdoc-row-logo-company">
            <img src={logo} alt="Logo" className="rdoc-logo-big" />
            <div className="rdoc-company" style={{ maxWidth: 230, zIndex: 2 }}>
              {company.name_en}
            </div>
          </div>
          <div className="rdoc-col-right">
            <div className="rdoc-type-row">
              <span className="rdoc-type-th" style={{ fontSize: "1.7rem" }}>
                {typeTh}
              </span>
              <span className="rdoc-type-en">{typeEn}</span>
              <span className="rdoc-copy">
                {" "}
                | {copyType === "sao-nao" ? "สำเนา" : "ต้นฉบับ"}
              </span>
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

        <div className="rdoc-row-company" style={{ marginTop: -20 }}>
          <div>
            <div className="rdoc-company-th">{company.company_name}</div>
            <div className="rdoc-address">{company.address}</div>
            <div className="rdoc-tax">
              เลขที่ผู้เสียภาษี {company.tax_id}{" "}
              {company.branch && "| " + company.branch}
            </div>
            <div className="rdoc-contact">
              📞 {company.tel} ✉️ {company.email} 🌐 {company.website}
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
              <th style={{ width: 50}}>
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
            {pageItems.map((item, i) => {
              const qty = Number(item.quantity) || 0;
              const price = Number(item.unit_price) || 0;
              const discount = Number(item.discount) || 0;
              const amt = qty * price - discount;

              // WHT text
              let whtText = "-";
              if (
                item.item_wht_mode === "percent" &&
                Number(item.item_wht_value) > 0
              ) {
                whtText = `${Number(item.item_wht_value)}% `;
              } else if (
                item.item_wht_mode === "amount" &&
                Number(item.item_wht_value) > 0
              ) {
                whtText = Number(item.item_wht_value).toLocaleString(
                  undefined,
                  {
                    minimumFractionDigits: 2,
                  }
                );
              }

              // VAT text
              let vatText = "-";
              if (Number(item.item_vat_percent) > 0) {
                vatText = `${Number(item.item_vat_percent)}% `;
              }

              return (
                <tr key={i}>
                  <td>
                    {i +
                      1 +
                      (pageIndex === 0
                        ? 0
                        : caps.slice(0, pageIndex).reduce((a, b) => a + b, 0))}
                  </td>
                  <td className="rdoc-td-desc">
                    <div className="rdoc-bold">{item.description}</div>
                    {item.remark && (
                      <div className="rdoc-details">: {item.remark}</div>
                    )}
                  </td>
                  <td className="rdoc-text-right" style={{ textAlign: "center" }}>
                    {qty.toLocaleString(undefined, {
                      minimumFractionDigits: 0,
                    })}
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
                    {amt.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              );
            })}
            {Array.from({ length: emptyRowCount }).map((_, i) => (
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
            ))}
          </tbody>
        </table>

        {/* ส่วนล่าง */}
        {isLast ? (
          <>
            {/* Baht text + Summary */}
            <div className="rdoc-row rdoc-summary">
              <div className="rdoc-bahttext-block-outside">
                <b>จำนวนเงิน:</b>
                <span className="rdoc-bahttext">
                  {bahtTxt(
                    (+summaryAll.subtotal || 0) -
                      (+summaryAll.discount || 0) +
                      (+summaryAll.vat || 0) -
                      (+summaryAll.wht || 0)
                  )}
                </span>
              </div>
              <div className="rdoc-summary-block rdoc-summary-block-right">
                <div className="rdoc-summary-row">
                  <span>รวมเป็นเงิน</span>
                  <span>{fmt(summaryAll.subtotal)}</span>
                </div>
                {summaryAll.discount > 0 && (
                  <>
                    <div className="rdoc-summary-row">
                      <span>ส่วนลด</span>
                      <span>-{fmt(summaryAll.discount)}</span>
                    </div>
                    <div className="rdoc-summary-row">
                      <span>ยอดรวมหลังหักส่วนลด</span>
                      <span>
                        {fmt(summaryAll.subtotal - summaryAll.discount)}
                      </span>
                    </div>
                  </>
                )}
                {summaryAll.vat > 0 && (
                  <div className="rdoc-summary-row">
                    <span>จำนวนภาษีมูลค่าเพิ่ม</span>
                    <span>{fmt(summaryAll.vat)}</span>
                  </div>
                )}
                <div className="rdoc-summary-row">
                  <span>จำนวนเงินรวมทั้งสิ้น</span>
                  <span>
                    {fmt(
                      summaryAll.subtotal - summaryAll.discount + summaryAll.vat
                    )}
                  </span>
                </div>
                {summaryAll.wht > 0 && (
                  <div className="rdoc-summary-row">
                    <span>หัก ณ ที่จ่าย</span>
                    <span>{fmt(summaryAll.wht)}</span>
                  </div>
                )}
                <div className="rdoc-summary-row rdoc-net">
                  <span>ยอดชำระ</span>
                  <span>{fmt(summaryAll.total)} บาท</span>
                </div>
              </div>
            </div>

            {/* การชำระเงิน */}
            <div
              className="rdoc-row-remark rdoc-remark"
              style={{ marginTop: 10, minHeight: 60 }}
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

            {/* ลายเซ็น */}
            <div className="rdoc-row rdoc-signature">
              <div className="rdoc-sign">
                <div className="rdoc-signline" />
                <div>ผู้รับเงิน / Bill Receiver Signature</div>
                <div>วันที่ _____________________</div>
              </div>
              <div className="rdoc-sign">
                {signatureImage && (
                  <img
                    src={signatureImage}
                    alt="authorized signature"
                    style={{ maxWidth: '80%', maxHeight: 80, objectFit: 'contain', marginBottom: 8 }}
                  />
                )}
                <div className="rdoc-signline" />
                <div>ผู้มีอำนาจลงนาม / Authorized Signature</div>
                <div>วันที่ _____________________</div>
              </div>
            </div>
          </>
        ) : (
          <div
            style={{
              position: "absolute",
              bottom: -25,
              right: 30,
              fontSize: 12,
              opacity: 0.75,
            }}
          >
            …ต่อหน้าถัดไป
          </div>
        )}

        {/* ⬇️ เลขหน้า (มุมล่างขวา) */}
        <div style={pageNumberStyle}>
          หน้า {pageIndex + 1}/{totalPages}
        </div>
      </div>
    );
  };

  return (
    <>{pages.map((p, idx) => renderPage(p, idx, pages.length, caps[idx]))}</>
  );
}
