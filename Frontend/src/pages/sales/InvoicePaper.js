import React from "react";
// import "./InvoicePaper.css";
import logo from "./favicon.jpg";
import thaiBahtText from "thai-baht-text";
import PromptPayQR from './PromptpayQR';
export default function InvoicePaper({ quotation = {}, items = [], company = {}, copyType = {} }) {
    const fmt = n => (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
    const bahtTxt = v => { try { return thaiBahtText(Number(v)); } catch { return ""; } };
    const fmtDate = d => d ? new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" }) : "-";

    console.log("company:", company)
    const fillEmpty = (minRows = 10) => Array.from({ length: Math.max(0, minRows - items.length) });

    return (
        <div className="idoc-a4-paper">
            {/* Header */}
            <div className="idoc-row idoc-header">
                <div className="idoc-row-logo-company">
                    <img src={logo} alt="Logo" className="idoc-logo-big" />
                    <div className="idoc-company">{company.name_en}</div>
                </div>

                <div className="idoc-col-right">
                    <div className="idoc-type-row">
                        <span className="idoc-type-th">ใบแจ้งหนี้</span>
                        <span className="idoc-type-en">Invoice</span>
                        <span className="qdoc-copy">
                            | {copyType === 'sao-nao' ? 'สำเนา' : 'ต้นฉบับ'}
                        </span>                    </div>
                    <div className="idoc-no">Invoice No: <b>{quotation.invoice_ref || "-"}</b></div>
                    <div>
                        <b>วันที่ / Date :</b> {fmtDate(quotation.invoice_date)}
                        <div>

                            <b>กำหนดชำระ / Due Date :</b> {fmtDate(quotation.due_date)}
                        </div>
                        <div>อ้างอิง QT: <b>{quotation.quotation_no || "-"}</b></div>

                        {/* <div className="idoc-meta-en">Date</div> */}
                    </div>
                </div>

            </div>
            <div className="idoc-row-company">
                <div>
                    <div className="idoc-company-th">{company.company_name}</div>
                    <div className="idoc-address">{company.address}</div>
                    <div className="idoc-tax">
                        เลขที่ผู้เสียภาษี {company.tax_id} {company.branch && "| " + company.branch}
                    </div>
                    <div className="idoc-contact">
                        {/* <ul className="idoc-contact-list"> */}
                        📞 {company.tel}
                        ✉️ {company.email}
                        🌐 {company.website}
                        {/* </ul> */}
                    </div>
                </div>

            </div>



            {/* Customer & Meta */}
            <div className="idoc-row idoc-meta">
                <div>
                    <div>
                        <b>ชื่อลูกค้า: {quotation.customer_name}</b>
                        <div className="idoc-meta-en">Customer Name</div>
                    </div>
                    <div>
                        <b>เลขที่ผู้เสียภาษี:</b> {quotation.customer_tax_id}
                        {quotation.customer_branch && (
                            <span> ({quotation.customer_branch})</span>
                        )}
                        <div className="idoc-meta-en">Tax ID</div>
                    </div>
                    <div>
                        <b>ที่อยู่:</b> {quotation.customer_address}
                        {/* <div className="idoc-meta-en">Address</div> */}
                    </div>

                    {/* <div>
            <b>โทรศัพท์:</b> {quotation.customer_phone || "-"}
            <div className="idoc-meta-en">Phone</div>
          </div> */}
                </div>

                <div className="idoc-meta2">

                    <div>
                        <b>ชื่อพนักงาน:</b> {quotation.created_by_username || "-"}
                        <div className="idoc-meta-en">Staff</div>
                    </div>
                    <div>
                        <b>ชื่อโปรเจ็ค:</b> {quotation.project_name || "-"}
                        <div className="idoc-meta-en">Project</div>
                    </div>
                </div>
            </div>


                        <table className="idoc-table">
                            <thead>
                                <tr>
                                    <th style={{ width: 43 }}>เลขที่<span className="idoc-th-en">NO</span></th>
                                    <th style={{ width: "44%" }}>รายการ<span className="idoc-th-en">Description</span></th>
                                    <th style={{ width: 70 }}>จำนวน<span className="idoc-th-en">Quantity</span></th>
                                    <th style={{ width: 94 }}>ราคา/หน่วย<span className="idoc-th-en">Unit Price</span></th>
                                    <th style={{ width: 80 }}>ส่วนลด<span className="idoc-th-en">Discount</span></th>
                                    <th style={{ width: 110 }}>จำนวนเงิน (THB)<span className="idoc-th-en">Amount</span></th>
                                </tr>
                            </thead>

                            <tbody>
                                {items.map((item, i) => (
                                    <React.Fragment key={i}>
                                        <tr>
                                            <td>{i + 1}</td>
                                            <td className="idoc-td-desc">
                                                <div className="idoc-bold">{item.description}</div>
                                                {item.remark && (
                                                    <div className="idoc-details">: {item.remark}</div>
                                                )}
                                            </td>
                                            <td className="idoc-text-right">
                                                {Number(item.quantity).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="idoc-text-right">
                                                {Number(item.unit_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="idoc-text-right">
                                                {item.discount
                                                    ? Number(item.discount).toLocaleString(undefined, { minimumFractionDigits: 2 })
                                                    : "-"}
                                            </td>
                                            <td className="idoc-text-right">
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

                        {/* Summary + Baht Text (Custom as requested) */}
                        <div className="idoc-row idoc-summary">
                            <div className="idoc-summary-block idoc-summary-block-right">
                                {/* รวมเป็นเงิน Subtotal */}
                                <div className="idoc-summary-row">
                                    <span>รวมเป็นเงิน</span>
                                    <span>{fmt(quotation.subtotal)} </span>
                                </div>
                                {/* ส่วนลด Discount */}
                                <div className="idoc-summary-row">
                                    <span>ส่วนลด</span>
                                    <span>-{fmt(quotation.discount || 0)} </span>
                                </div>
                                {/* ยอดรวมหลังหักส่วนลด After Discount */}
                                <div className="idoc-summary-row">
                                    <span>ยอดรวมหลังหักส่วนลด</span>
                                    <span>{fmt((+quotation.subtotal || 0) - (+quotation.discount || 0))} </span>
                                </div>
                                {/* จำนวนภาษีมูลค่าเพิ่ม Value Added Tax */}
                                <div className="idoc-summary-row">
                                    <span>จำนวนภาษีมูลค่าเพิ่ม</span>
                                    <span>+{fmt(quotation.vat || 0)} </span>
                                </div>
                                {/* จำนวนเงินรวมทั้งสิ้น */}
                                <div className="idoc-summary-row">
                                    <span>จำนวนเงินรวมทั้งสิ้น</span>
                                    <span>{fmt(((+quotation.subtotal || 0) - (+quotation.discount || 0)) + (+quotation.vat || 0))} </span>
                                </div>
                                {/* หัก ณ ที่จ่าย 1% */}
                                <div className="idoc-summary-row">
                                    <span>หัก ณ ที่จ่าย</span>
                                    <span>-{fmt(quotation.withholding_amount || 0)} </span>
                                </div>
                                {/* ยอดชำระ */}
                                <div className="idoc-summary-row idoc-net">
                                    <span>ยอดชำระ</span>
                                    <span>{fmt(quotation.total)} บาท</span>
                                </div>
                                {/* จำนวนเงิน (Amount) */}
                                <div className="idoc-bahttext-block">
                                    <b>จำนวนเงิน:</b> <span className="idoc-bahttext">{bahtTxt(quotation.total)}</span>
                                </div>
                            </div>
                        </div>
                        {/* Remark */}
            {/* Remark + Payment Info */}
            {(quotation.notes || company.bank) && (
                <div className="idoc-row-remark idoc-remark">
                    {/* Label เฉพาะเมื่อมีหมายเหตุ */}
                    {quotation.notes && <b>หมายเหตุ/เงื่อนไขการชำระเงิน:</b>}
                    <div style={{ marginTop: quotation.notes ? 3 : 0 }}>
                        {/* หมายเหตุ (ถ้ามี) */}
                        {quotation.notes && (
                            <div style={{ marginBottom: company.bank ? 6 : 0 }}>
                                {quotation.notes}
                            </div>
                        )}
                        {/* Section สำหรับแสดงข้อมูลโอนเงินและ QR code */}
                        {company.bank && (
                            <div className="idoc-payment">
                                <div className="idoc-bank-info">
                                    <div><b>ชื่อบัญชี:</b> {company.account_name}</div>
                                    <div><b>ธนาคาร:</b> {company.bank}</div>
                                    <div><b>เลขที่บัญชี:</b> {company.account_id}</div>
                                </div>

                                {company.qr_code && quotation.total > 0 && (
                                    <div className="idoc-bank-qr">
                                        <PromptPayQR
                                            account={company.qr_code}
                                            amount={quotation.total}
                                            size={100}
                                        />
                                        <div className="idoc-qr-caption">สแกนเพื่อชำระเงิน</div>
                                    </div>
                                )}


                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Signature */}
            <div className="idoc-row idoc-signature">
                <div className="idoc-sign">
                    <div className="idoc-signline" />
                    <div>ผู้รับวางบิล / Receiver Signature</div>
                    <div>วันที่ _____________________</div>
                </div>
                <div className="idoc-sign">
                    <div className="idoc-signline" />
                    <div>ผู้มีอำนาจลงนาม / Authorized Signature</div>
                    <div>วันที่ _____________________</div>
                </div>
            </div>
            {/* Footer */}
            {/* <div className="idoc-footer">
        {company.name} • โทร. {company.tel} • {company.address}
      </div> */}
        </div>
    );
}
