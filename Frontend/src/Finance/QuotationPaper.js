import React from "react";
import "./QuotationPaper.css";
//import "./InvoicePaper.css";
import logo from "./favicon.jpg";
import thaiBahtText from "thai-baht-text";

export default function QuotationPaper({ quotation = {}, items = [], company = {}, copyType = {}, signatureImage = '' }) {
  const fmt = n => (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
  const bahtTxt = v => { try { return thaiBahtText(Number(v)); } catch { return ""; } };
  const fmtDate = d => d ? new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" }) : "-";

  const isDescriptionRow = (item = {}) => {
    const normalizeText = (val) =>
      typeof val === 'string' ? val.trim().toLowerCase() : '';

    const flag = item?.is_description_only;
    const normalizedFlag = normalizeText(flag);
    if (
      flag === true ||
      flag === 1 ||
      normalizedFlag === '1' ||
      normalizedFlag === 'true'
    ) {
      return true;
    }

    const typeFields = [
      normalizeText(item?.item_type),
      normalizeText(item?.type),
      normalizeText(item?.line_type),
      normalizeText(item?.lineType),
    ];
    if (typeFields.some((t) => ['description', 'description-only', 'description_only', 'desc'].includes(t))) {
      return true;
    }

    const hasProductCode = Boolean(item?.product_code);
    const qty = Number(item?.quantity) || 0;
    const price = Number(item?.unit_price) || 0;
    const amount = qty * price;
    const hasVat = Number(item?.item_vat_percent) > 0;
    const hasWht = Number(item?.item_wht_value) > 0;
    const hasDiscount = Number(item?.item_discount) > 0;

    // Treat rows with only description text and no monetary impact as description-only
    if (!hasProductCode && amount === 0 && !hasVat && !hasWht && !hasDiscount) {
      return true;
    }

    return false;
  };

  // Paginate items into chunks of 8 per page (like invoice)
  const chunkSize = 8;
  const pages = [];
  for (let i = 0; i < (items?.length || 0); i += chunkSize) {
    pages.push(items.slice(i, i + chunkSize));
  }
  if (pages.length === 0) pages.push([]);


  return (
    <>
      {pages.map((pageItems, pageIndex) => {
        const pageNumberStyle = {
          position: "absolute",
          right: 24,
          bottom: 5,
          fontSize: 12,
          opacity: 0.85,
          zIndex: 1,
          pointerEvents: "none",
        };
        const emptyRowCount = Math.max(0, chunkSize - pageItems.length);
        const nonDescBeforePage = (items || [])
          .slice(0, pageIndex * chunkSize)
          .reduce((count, it) => count + (isDescriptionRow(it) ? 0 : 1), 0);
        let lineCounter = nonDescBeforePage;
        return (
          <div key={pageIndex} className="idoc-a4-paper" style={{ position: "relative" }}>
            {/* Header */}
            <div className="qdoc-row qdoc-header">
              <div className="qdoc-row-logo-company">
                <img src={logo} alt="Logo" className="qdoc-logo-big" />
                <div className="qdoc-company" style={{
                  maxWidth: 300
                }}>{company.name_en}</div>
              </div>

              <div className="qdoc-col-right">
                <div className="qdoc-type-row">
                  <span className="qdoc-type-th">ใบเสนอราคา</span>
                  <span className="qdoc-type-en">Quotation</span>
                  <span className="qdoc-copy">
                    | {copyType === 'sao-nao' ? 'สำเนา' : 'ต้นฉบับ'}
                  </span>
                </div>
                <div className="qdoc-no">QT: <b>{quotation.quotation_no || "-"}</b></div>
                <div>
                  <b>วันที่ / Date:</b> {fmtDate(quotation.quotation_date)}
                </div>
                <div>
                  <b>ใช้ได้ถึง / Valid Until:</b> {fmtDate(quotation.expire_date)}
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
                  <th style={{ width: 43 }}>เลขที่<br /><span className="qdoc-th-en">NO</span></th>
                  <th style={{ width: "30%" }}>รายการ<br /><span className="qdoc-th-en">Description</span></th>
                  <th style={{ width: 70 }}>จำนวน<br /><span className="qdoc-th-en">Quantity</span></th>
                  <th style={{ width: 94 }}>ราคา/หน่วย<br /><span className="qdoc-th-en">Unit Price</span></th>
                  <th style={{ width: 60 }}>ส่วนลด<br /><span className="qdoc-th-en">Discount</span></th>
                  <th style={{ width: 60 }}>หัก ณ ที่จ่าย<br /><span className="qdoc-th-en">WHT</span></th>
                  <th style={{ width: 60 }}>VAT<br /><span className="qdoc-th-en">VAT</span></th>
                  <th style={{ width: 110 }}>จำนวนเงิน (THB)<br /><span className="qdoc-th-en">Amount</span></th>
                </tr>
              </thead>

              <tbody>
                {pageItems.map((item, i) => {
                  const isDescriptionOnly = isDescriptionRow(item);
                  const lineNumber = isDescriptionOnly ? '' : (++lineCounter);

                  if (isDescriptionOnly) {
                    return (
                      <tr key={i}>
                        {/* ไม่ต้องมีเลข / qty / ราคา / vat / amount */}
                        <td></td>
                        <td className="qdoc-td-desc">
                          <div className="qdoc-bold">{item.description}</div>
                          {item.remark && (
                            <div className="qdoc-details">: {item.remark}</div>
                          )}
                        </td>
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                        <td></td>
                      </tr>
                    );
                  }
                  const qty = Number(item.quantity) || 0;
                  const price = Number(item.unit_price) || 0;
                  const discount = Number(item.item_discount) || 0;
                  const amt = qty * price;

                  // WHT Logic
                  let whtText = "-";
                  if (item.item_wht_mode === "percent" && Number(item.item_wht_value) > 0) {
                    const whtVal = amt * Number(item.item_wht_value) / 100;
                    whtText = `${Number(item.item_wht_value)}%`;
                  } else if (item.item_wht_mode === "amount" && Number(item.item_wht_value) > 0) {
                    whtText = Number(item.item_wht_value).toLocaleString(undefined, { minimumFractionDigits: 2 });
                  }

                  // VAT Logic
                  let vatText = "-";
                  if (Number(item.item_vat_percent) > 0) {
                    const vatVal = amt * Number(item.item_vat_percent) / 100;
                    vatText = `${Number(item.item_vat_percent)}%`;
                  }

                  return (
                    <tr key={i}>
                      <td>{lineNumber}</td>
                      <td className="qdoc-td-desc">
                        <div className="qdoc-bold">{item.description}</div>
                        {item.remark && (
                          <div className="qdoc-details">: {item.remark}</div>
                        )}
                      </td>
                      <td className="qdoc-text-right text-center">
                        {Math.floor(qty).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>
                      <td className="qdoc-text-right">
                        {price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="qdoc-text-right">
                        {discount
                          ? discount.toLocaleString(undefined, { minimumFractionDigits: 2 })
                          : "-"}
                      </td>
                      <td className="qdoc-text-right">{whtText}</td>
                      <td className="qdoc-text-right">{vatText}</td>
                      <td className="qdoc-text-right">
                        {amt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
                {Array.from({ length: emptyRowCount }).map((_, fillerIndex) => (
                  <tr key={`empty-${pageIndex}-${fillerIndex}`}>
                    <td>&nbsp;</td>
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



            {/* Summary + Baht Text (Custom as requested) - only on last page */}
            {pageIndex === pages.length - 1 && (
              <div className="idoc-row idoc-summary">
                <div className="qdoc-bahttext-block-outside">
                  <b>จำนวนเงิน:</b>
                  <span className="idoc-bahttext">
                    {bahtTxt(((+quotation.subtotal || 0) - (+quotation.discount || 0)) + (+quotation.vat || 0))}
                  </span>
                </div>
                {/* BahtText ฝั่งซ้าย อยู่นอกกล่อง summary */}
                {/* กล่อง summary ฝั่งขวา */}
                <div className="idoc-summary-block idoc-summary-block-right">
                  {/* รวมเป็นเงิน Subtotal */}
                  <div className="idoc-summary-row">
                    <span>รวมเป็นเงิน</span>
                    <span>{fmt(quotation.subtotal)}</span>
                  </div>
                  {/* ส่วนลด Discount */}
                  {(+quotation.discount || 0) > 0 && (
                    <div className="idoc-summary-row">
                      <span>ส่วนลด</span>
                      <span>{fmt(quotation.discount)}</span>
                    </div>
                  )}

                  {/* ยอดรวมหลังหักส่วนลด */}
                  {(+quotation.discount || 0) > 0 && (
                    <div className="idoc-summary-row">
                      <span>ยอดรวมหลังหักส่วนลด</span>
                      <span>{fmt((+quotation.subtotal || 0) - (+quotation.discount || 0))}</span>
                    </div>
                  )}
                  {/* จำนวนภาษีมูลค่าเพิ่ม */}
                  {(+quotation.vat || 0) > 0 && (
                    <div className="idoc-summary-row">
                      <span>จำนวนภาษีมูลค่าเพิ่ม7%</span>
                      <span>{fmt(quotation.vat)}</span>
                    </div>
                  )}
                  {/* จำนวนเงินรวมทั้งสิ้น */}
                  <div className="idoc-summary-row">
                    <span>จำนวนเงินรวมทั้งสิ้น</span>
                    <span>{fmt(((+quotation.subtotal || 0) - (+quotation.discount || 0)) + (+quotation.vat || 0))}</span>
                  </div>
                  {/* หัก ณ ที่จ่าย */}
                  {(+quotation.withholding_amount || 0) > 0 && (
                    <div className="idoc-summary-row">
                      <span>หัก ณ ที่จ่าย</span>
                      <span>{fmt(quotation.withholding_amount)}</span>
                    </div>
                  )}
                  {/* ยอดชำระ */}
                  <div className="idoc-summary-row idoc-net">
                    <span>ยอดชำระ</span>
                    <span>{fmt(quotation.total)} บาท</span>
                  </div>
                </div>
              </div>
            )}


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

            {/* Signature - only on last page */}
            {pageIndex === pages.length - 1 && (
              <div className="qdoc-row qdoc-signature" style={{ marginTop: 70 }}>
                <div className="qdoc-sign">
                  <div className="qdoc-signline" />
                  <div>ผู้อนุมติสั่งซื้อ / Customer Signature</div>
                  <div>วันที่ _____________________</div>
                </div>
                <div className="qdoc-sign">

                  <div className="qdoc-signline" />
                  <div>ผู้มีอำนาจลงนาม / Authorized Signature</div>
                  <div>วันที่ _____________________</div>
                </div>
              </div>
            )}
            {/* Footer */}
            {/* <div className="qdoc-footer">
        {company.name} • โทร. {company.tel} • {company.address}
      </div> */}
            {/* Page number */}
            <div style={pageNumberStyle}>หน้า {pageIndex + 1}/{pages.length}</div>
          </div>
        )
      })}
    </>
  );
}

