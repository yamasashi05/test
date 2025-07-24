import React from "react";
import "./CreditNotePaper.css";
import logo from "./favicon.jpg";
import thaiBahtText from "thai-baht-text";

export default function CreditNotePaper({
    creditNote = {},      // credit_notes table: credit_note_no, credit_note_date, amount, vat_amount, note
    quotation = {},       // quotations table: invoice_ref, customer_name, customer_address, customer_tax_id, etc.
    items = [],           // credit_note_items table: description, quantity, unit_price, remark
    company = {},         // company info
    copyType = ""         // 'ต้นฉบับ' หรือ 'สำเนา'
}) {
    const fmt = n => (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
    const bahtTxt = v => { try { return thaiBahtText(Number(v)); } catch { return ""; } };
    const fmtDate = d => d ? new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" }) : "-";
    const fillEmpty = (minRows = 8) => Array.from({ length: Math.max(0, minRows - items.length) });

    // For multi-language header
    const headerLabel = {
        th: "ใบลดหนี้/ใบกำกับภาษี",
        // en: "Credit Note"
    };


    // Amount su
    const net = Number(creditNote.amount) + Number(creditNote.vat_amount);
    console.log("Net: ", net.toFixed(2));

    return (
        <div className="cndoc-a4-paper">
            {/* Header */}
            <div className="cndoc-row cndoc-header">
                <div className="cndoc-row-logo-company">
                    <img src={logo} alt="Logo" className="cndoc-logo-big" />
                    <div className="cndoc-company">{company.company_name}</div>
                </div>
                <div className="cndoc-col-right">
                    <div className="cndoc-type-row">
                        <span className="cndoc-type-th">{headerLabel.th}</span>
                        <span className="cndoc-type-en">{headerLabel.en}</span>
                        <span className="qdoc-copy">
                            | {copyType === 'sao-nao' ? 'สำเนา' : 'ต้นฉบับ'}
                        </span>
                    </div>
                    <div className="cndoc-no">
                        เลขที่ใบลดหนี้: <b>{creditNote.credit_note_no || "-"}</b>
                    </div>
                    <div>
                        <b>วันที่ / Date :</b> {fmtDate(creditNote.credit_note_date)}
                        <div>
                            อ้างอิง Invoice: <b>{quotation.invoice_ref || "-"}</b>
                        </div>
                    </div>
                </div>
            </div>
            <div className="cndoc-row-company">
                <div>
                    <div className="cndoc-company-th">{company.company_name}</div>
                    <div className="cndoc-address">{company.address}</div>
                    <div className="cndoc-tax">
                        เลขที่ผู้เสียภาษี {company.tax_id} {company.branch && "| " + company.branch}
                    </div>
                    <div className="cndoc-contact">
                        {company.tel && <>📞 {company.tel} </>}
                        {company.email && <>✉️ {company.email} </>}
                        {company.website && <>🌐 {company.website}</>}
                    </div>
                </div>
            </div>

            {/* Customer & Meta */}
            <div className="cndoc-row cndoc-meta">
                <div>
                    <div>
                        <b>ชื่อลูกค้า: {quotation.customer_name || "-"}</b>
                        <div className="cndoc-meta-en">Customer Name</div>
                    </div>
                    <div>
                        <b>เลขที่ผู้เสียภาษี:</b> {quotation.customer_tax_id || "-"}
                        {quotation.customer_branch && <span> ({quotation.customer_branch})</span>}
                        <div className="cndoc-meta-en">Tax ID</div>
                    </div>
                    <div>
                        <b>ที่อยู่:</b> {quotation.customer_address || "-"}
                    </div>
                </div>
                <div className="cndoc-meta2">
                    <div>
                        <b>ชื่อพนักงาน:</b> {quotation.created_by_username || "-"}
                        <div className="cndoc-meta-en">Staff</div>
                    </div>
                    <div>
                        <b>ชื่อโปรเจ็ค:</b> {quotation.project_name || "-"}
                        <div className="cndoc-meta-en">Project</div>
                    </div>
                </div>
            </div>

            <table className="cndoc-table">
                <thead>
                    <tr>
                        <th style={{ width: 43 }}>ลำดับ<br /><span className="cndoc-th-en">NO</span></th>
                        <th style={{ width: "48%" }}>รายการ<br /><span className="cndoc-th-en">Description</span></th>
                        <th style={{ width: 70 }}>จำนวน<br /><span className="cndoc-th-en">Qty</span></th>
                        <th style={{ width: 94 }}>ราคา/หน่วย<br /><span className="cndoc-th-en">Unit Price</span></th>
                        <th style={{ width: 110 }}>จำนวนเงิน<br /><span className="cndoc-th-en">Amount</span></th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((item, i) => (
                        <tr key={i}>
                            <td>{i + 1}</td>
                            <td className="cndoc-td-desc">
                                <div className="cndoc-bold">{item.description}</div>
                                {item.remark && <div className="cndoc-details">: {item.remark}</div>}
                            </td>
                            <td className="cndoc-text-right">
                                {Number(item.quantity).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                            <td className="cndoc-text-right">
                                {Number(item.unit_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                            <td className="cndoc-text-right">
                                {fmt(Number(item.quantity) * Number(item.unit_price))}
                            </td>
                        </tr>
                    ))}
                    {fillEmpty(8).map((_, i) =>
                        <tr key={`empty-${i}`}>
                            <td className="text-center align-middle">&nbsp;</td>
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                        </tr>
                    )}
                </tbody>
            </table>

            {/* Summary + Baht Text */}
            <div className="cndoc-row cndoc-summary">
                <div className="cndoc-summary-block cndoc-summary-block-right">
                    <div className="cndoc-summary-row">
                        <span>รวมเป็นเงิน</span>
                        <span>{fmt(creditNote.amount || 0)}</span>
                    </div>
                    <div className="cndoc-summary-row">
                        <span>มูลค่าสินค้าหรือบริการตามใบกำกับเดิม</span>
                        <span>{fmt(quotation.subtotal || 0)}</span>
                    </div>
                    <div className="cndoc-summary-row">
                        <span>มูลค่าสินค้าหรือบริการที่ถูกต้อง</span>
                        <span>{fmt(quotation.subtotal - creditNote.amount)}</span>
                    </div>
                    <div className="cndoc-summary-row">
                        <span>ผลต่าง</span>
                        <span>{fmt(creditNote.amount)}</span>
                    </div>
                    <div className="cndoc-summary-row">
                        <span>จำนวนภาษีมูลค่าเพิ่ม {quotation.vat_percent ? quotation.vat_percent : 7}%</span>
                        <span>{fmt(creditNote.vat_amount || 0)}</span>
                    </div>
                    <div className="cndoc-summary-row cndoc-net">
                        <span>จำนวนเงินรวมทั้งสิ้น</span>
                        <span>{fmt(net ||0)} </span>
                    </div>
                    <div className="cndoc-bahttext-block">
                        <b>จำนวนเงิน:</b> <span className="cndoc-bahttext">{bahtTxt(net)}</span>
                    </div>
                </div>
            </div>

            {/* หมายเหตุ */}
            {creditNote.reason && (
                <div className="cndoc-row-remark cndoc-remark">
                    <b>หมายเหตุ:</b> {creditNote.reason}
                </div>
            )}

            {/* ลายเซ็น */}
            <div className="cndoc-row cndoc-signature">
                <div className="cndoc-sign">
                    <div className="cndoc-signline" />
                    <div>ผู้ตรวจสอบ / Approver</div>
                    <div>วันที่ _____________________</div>
                </div>
                <div className="cndoc-sign">
                    <div className="cndoc-signline" />
                    <div>ผู้มีอำนาจลงนาม / Authorized Signature</div>
                    <div>วันที่ _____________________</div>
                </div>
            </div>
        </div>
    );
}
