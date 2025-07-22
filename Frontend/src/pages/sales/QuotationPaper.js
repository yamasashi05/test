import React from "react";
// import "./QuotationPaper.css";
import logo from "./favicon.jpg";
import thaiBahtText from "thai-baht-text";

export default function QuotationPaper({ quotation = {}, items = [], company = {} }) {
  const fmt = n => (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
  const bahtTxt = v => { try { return thaiBahtText(Number(v)); } catch { return ""; } };
  const fmtDate = d => d ? new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" }) : "-";

  console.log("company:", company)
  const fillEmpty = (minRows = 10) => Array.from({ length: Math.max(0, minRows - items.length) });

  return (
    <div className="qdoc-a4-paper">
      {/* Header */}
      <div className="qdoc-row qdoc-header">
        <div className="qdoc-row-logo-company">
          <img src={logo} alt="Logo" className="qdoc-logo-big" />
          <div className="qdoc-company">{company.name_en}</div>
        </div>

        <div className="qdoc-col-right">
          <div className="qdoc-type-row">
            <span className="qdoc-type-th">ใบเสนอราคา</span>
            <span className="qdoc-type-en">Quotation</span>
            <span className="qdoc-copy">| ต้นฉบับ</span>
          </div>
          <div className="qdoc-no">QT: <b>{quotation.quotation_no || "-"}</b></div>
          <div>
            <b>วันที่ / Date:</b> {fmtDate(quotation.quotation_date)}
            {/* <div className="qdoc-meta-en">Date</div> */}
          </div>
        </div>

      </div>
      <div className="qdoc-row-company">
        <div>
          <div className="qdoc-company-th">{company.company_name}</div>
          <div className="qdoc-address">{company.address}</div>
          <div className="qdoc-tax">
            เลขที่ผู้เสียภาษี {company.tax_id} {company.branch && "| " + company.branch}
          </div>
          <div className="qdoc-contact">
            {/* <ul className="qdoc-contact-list"> */}
            📞 {company.tel}
            ✉️ {company.email}
            🌐 {company.website}
            {/* </ul> */}
          </div>
        </div>

      </div>



      {/* Customer & Meta */}
      <div className="qdoc-row qdoc-meta">
        <div>
          <div>
            <b>ชื่อลูกค้า: {quotation.customer_name}</b>
            <div className="qdoc-meta-en">Customer Name</div>
          </div>
          <div>
            <b>เลขที่ผู้เสียภาษี:</b> {quotation.customer_tax_id}
            {quotation.customer_branch && (
              <span> ({quotation.customer_branch})</span>
            )}
            <div className="qdoc-meta-en">Tax ID</div>
          </div>
          <div>
            <b>ที่อยู่:</b> {quotation.customer_address}
            {/* <div className="qdoc-meta-en">Address</div> */}
          </div>

          {/* <div>
            <b>โทรศัพท์:</b> {quotation.customer_phone || "-"}
            <div className="qdoc-meta-en">Phone</div>
          </div> */}
        </div>

        <div className="qdoc-meta2">

          <div>
            <b>ชื่อพนักงาน:</b> {quotation.created_by_username || "-"}
            <div className="qdoc-meta-en">Staff</div>
          </div>
          <div>
            <b>ชื่อโปรเจ็ค:</b> {quotation.project_name || "-"}
            <div className="qdoc-meta-en">Project</div>
          </div>
        </div>
      </div>

      {/* Table */}
      <table className="qdoc-table">
        <thead>
          <tr>
            <th style={{ width: 43 }}>เลขที่<span className="qdoc-th-en">NO</span></th>
            <th style={{ width: "44%" }}>รายการ<span className="qdoc-th-en">Description</span></th>
            <th style={{ width: 70 }}>จำนวน<span className="qdoc-th-en">Quantity</span></th>
            <th style={{ width: 94 }}>ราคา/หน่วย<span className="qdoc-th-en">Unit Price</span></th>
            <th style={{ width: 80 }}>ส่วนลด<span className="qdoc-th-en">Discount</span></th>
            <th style={{ width: 110 }}>จำนวนเงิน (THB)<span className="qdoc-th-en">Amount</span></th>
          </tr>
        </thead>

        <tbody>
          {items.map((item, i) => (
            <React.Fragment key={i}>
              <tr>
                <td>{i + 1}</td>
                <td className="qdoc-td-desc">
                  <div className="qdoc-bold">{item.description}</div>
                  {item.remark && (
                    <div className="qdoc-details">: {item.remark}</div>
                  )}
                </td>
                <td className="qdoc-text-right">
                  {Number(item.quantity).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
                <td className="qdoc-text-right">
                  {Number(item.unit_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
                <td className="qdoc-text-right">
                  {item.discount
                    ? Number(item.discount).toLocaleString(undefined, { minimumFractionDigits: 2 })
                    : "-"}
                </td>
                <td className="qdoc-text-right">
                  {Number(
                    (item.quantity * item.unit_price) - (item.discount || 0)
                  ).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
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



      {/* Summary + Baht Text (Modern, Right-Aligned, One Block) */}
      <div className="qdoc-row qdoc-summary">
        <div className="qdoc-summary-block qdoc-summary-block-right">
          {/* มูลค่ารวม: ถ้า subtotal มีค่า ให้โชว์เสมอ */}
          {!!quotation.subtotal && (
            <div className="qdoc-summary-row">
              <span>มูลค่ารวม</span>
              <span>{fmt(quotation.subtotal)} บาท</span>
            </div>
          )}

          {/* ส่วนลด */}
          {!!quotation.discount && parseFloat(quotation.discount) !== 0 && (
            <div className="qdoc-summary-row">
              <span>ส่วนลด</span>
              <span>-{fmt(quotation.discount)} บาท</span>
            </div>
          )}

          {/* VAT */}
          {!!quotation.vat && parseFloat(quotation.vat) !== 0 && (
            <div className="qdoc-summary-row">
              <span>VAT {quotation.vat_percent || 7}%</span>
              <span>+{fmt(quotation.vat)} บาท</span>
            </div>
          )}

          {/* หัก ณ ที่จ่าย */}
          {!!quotation.withholding_amount && parseFloat(quotation.withholding_amount) !== 0 && (
            <div className="qdoc-summary-row">
              <span>หัก ณ ที่จ่าย</span>
              <span>-{fmt(quotation.withholding_amount)} บาท</span>
            </div>
          )}

          {/* ยอดสุทธิ (always show) */}
          <div className="qdoc-summary-row qdoc-net">
            <span>ยอดสุทธิ</span>
            <span>{fmt(quotation.total)} บาท</span>
          </div>

          {/* จำนวนเงิน (always show) */}
          <div className="qdoc-bahttext-block">
            <b>จำนวนเงิน:</b> <span className="qdoc-bahttext">{bahtTxt(quotation.total)}</span>
          </div>
        </div>

      </div>


      {/* Remark */}
      {/* Remark + Payment Info */}
      {/* {(quotation.notes || company.bank) && ( */}
        {/* <div className="qdoc-row-remark qdoc-remark"> */}
          {/* Label เฉพาะเมื่อมีหมายเหตุ */}
          {/* {quotation.notes && <b>หมายเหตุ/เงื่อนไขการชำระเงิน:</b>} */}
          {/* <div style={{ marginTop: quotation.notes ? 3 : 0 }}> */}
            {/* หมายเหตุ (ถ้ามี) */}
            {/* {quotation.notes && ( */}
              {/* <div style={{ marginBottom: company.bank ? 6 : 0 }}> */}
                {/* {quotation.notes} */}
              {/* </div> */}
            {/* )} */}
            {/* Section สำหรับแสดงข้อมูลโอนเงินและ QR code */}
            {/* {company.bank && ( */}
              {/* <div className="qdoc-payment">
                <div className="qdoc-bank-info">
                  <div><b>ชื่อบัญชี:</b> {company.account_name}</div>
                  <div><b>ธนาคาร:</b> {company.bank}</div>
                  <div><b>เลขที่บัญชี:</b> {company.account_id}</div>
                </div> */}
                {/* {company.qr_code && ( */}
                  {/* <div className="qdoc-bank-qr"> */}
                    {/* <img src={company.qr_code} alt="QR Code" className="qdoc-qr-img" /> */}
                    {/* <div className="qdoc-qr-caption">สแกนเพื่อชำระเงิน</div> */}
                  {/* </div> */}
                {/* )} */}

              {/* </div> */}
            {/* )} */}
          {/* </div> */}
        {/* </div> */}
      {/* )} */}

      {/* Signature */}
      <div className="qdoc-row qdoc-signature">
        <div className="qdoc-sign">
          <div className="qdoc-signline" />
          <div>ผู้อนุมติสั่งซื้อ / Custumer Signature</div>
          <div>วันที่ _____________________</div>
        </div>
        <div className="qdoc-sign">
          <div className="qdoc-signline" />
          <div>ผู้มีอำนาจลงนาม / Authorized Signature</div>
          <div>วันที่ _____________________</div>
        </div>
      </div>
      {/* Footer */}
      {/* <div className="qdoc-footer">
        {company.name} • โทร. {company.tel} • {company.address}
      </div> */}
    </div>
  );
}
