import React from "react";
import logo from "./favicon.jpg";
import "./QuotationPaper.css";
import "./InvoicePaper.css";
import thaiBahtText from "thai-baht-text";
import PromptPayQR from './PromptpayQR';

export default function InvoicePaper({ quotation = {}, items = [], company = {}, copyType = {}, signatureImage = '' }) {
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

    // Derive VAT-exempt and WHT from items (fallback when not provided on quotation)
    const calcBaseAmount = (item) => {
        const qty = Number(item.quantity) || 0;
        const price = Number(item.unit_price) || 0;
        const discount = Number(item.item_discount) || 0;
        return (qty * price) - discount;
    };

    const derivedVatExemptAmount = (Array.isArray(items) ? items : []).reduce((sum, item) => {
        const vatPct = Number(item.item_vat_percent) || 0;
        const base = calcBaseAmount(item);
        return vatPct > 0 ? sum : sum + base;
    }, 0);

    const derivedWhtAmount = (Array.isArray(items) ? items : []).reduce((sum, item) => {
        const base = calcBaseAmount(item);
        const mode = item.item_wht_mode;
        const val = Number(item.item_wht_value) || 0;
        if (!val) return sum;
        if (mode === 'percent') return sum + (base * val / 100);
        if (mode === 'amount') return sum + val;
        return sum;
    }, 0);

    const derivedVatableAmount = (Array.isArray(items) ? items : []).reduce((sum, item) => {
        const vatPct = Number(item.item_vat_percent) || 0;
        const base = calcBaseAmount(item);
        return vatPct > 0 ? sum + base : sum;
    }, 0);

    const vatExemptAmount = (Number(quotation.vat_exempt_amount) || Number(quotation.vat_exempt) || derivedVatExemptAmount || 0);
    const whtAmount = (Number(quotation.wht_amount) || Number(quotation.wht) || derivedWhtAmount || 0);
    const vatableAmount = (Number(quotation.vatable_amount) || derivedVatableAmount || 0);

    // Split items into chunks of 8
    const chunkSize = 8;
    const pages = [];
    for (let i = 0; i < items.length; i += chunkSize) {
        pages.push(items.slice(i, i + chunkSize));
    }

    return (
        <>
            {pages.map((pageItems, pageIndex) => {
                const pageNumberStyle = {
                    position: "absolute",
                    right: 24,
                    bottom: 16,
                    fontSize: 12,
                    opacity: 0.85,
                    pointerEvents: "none",
                };
                const fillerRowTarget = Math.max(chunkSize, 8);
                const emptyRowCount = Math.max(0, fillerRowTarget - pageItems.length);
                const nonDescBeforePage = (items || [])
                    .slice(0, pageIndex * chunkSize)
                    .reduce((count, it) => count + (isDescriptionRow(it) ? 0 : 1), 0);
                let lineCounter = nonDescBeforePage;
                return (
                    <div
                        key={pageIndex}
                        className="idoc-a4-paper"
                        style={{ position: "relative" }}
                    >
                        {/* Header */}
                        <div className="idoc-row idoc-header">
                            <div className="idoc-row-logo-company">
                                <img src={logo} alt="Logo" className="idoc-logo-big" />
                                <div className="idoc-company" style={{ maxWidth: 300, zIndex: 2 }}>
                                    {company.name_en}
                                </div>
                            </div>
                            <div className="idoc-col-right">
                                <div className="idoc-type-row">
                                    <span className="idoc-type-th">ใบแจ้งหนี้</span>
                                    <span className="idoc-type-en">Invoice</span>
                                    <span className="qdoc-copy">
                                        | {copyType === 'sao-nao' ? 'สำเนา' : 'ต้นฉบับ'}
                                    </span>
                                </div>
                                <div className="idoc-no">Invoice No: <b>{quotation.invoice_ref || "-"}</b></div>
                                <div>
                                    <b>วันที่ / Date :</b> {fmtDate(quotation.invoice_date)}
                                    <div><b>กำหนดชำระ / Due Date :</b> {fmtDate(quotation.due_date)}</div>
                                    <div>Quotation No: <b>{quotation.quotation_no || "-"}</b></div>
                                </div>
                            </div>
                        </div>

                        {/* Company Info */}
                        <div className="qdoc-row-company" >
                            <div>
                                <div className="qdoc-company-th">{company.company_name}</div>
                                <div className="qdoc-address">{company.address}</div>
                                <div className="qdoc-tax">
                                    เลขที่ผู้เสียภาษี {company.tax_id} {company.branch && "| " + company.branch}
                                </div>
                                <div className="qdoc-contact">
                                    📞 {company.tel} ✉️ {company.email} 🌐 {company.website}
                                </div>
                            </div>
                        </div>

                        {/* Customer Meta */}
                        <div className="qdoc-row qdoc-meta">
                            <div>
                                <div>
                                    <b>ชื่อลูกค้า: {quotation.customer_name}</b>
                                    <div className="qdoc-meta-en">Customer Name</div>
                                </div>
                                <div>
                                    <b>เลขที่ผู้เสียภาษี:</b> {quotation.customer_tax_id}
                                    {quotation.customer_branch && <span> ({quotation.customer_branch})</span>}
                                    <div className="qdoc-meta-en">Tax ID</div>
                                </div>
                                <div><b>ที่อยู่:</b> {quotation.customer_address}</div>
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

                        {/* Only show summary, payment, signature on last page */}
                        {pageIndex === pages.length - 1 && (
                            <>
                                <div className="idoc-summary-section">
                                    <div className="idoc-row idoc-summary">
                                        <div className="qdoc-bahttext-block-outside">
                                            <b>จำนวนเงิน:</b>
                                            <span className="idoc-bahttext">
                                                {bahtTxt(((+quotation.subtotal || 0) - (+quotation.discount || 0)) + (+quotation.vat || 0))}
                                            </span>
                                        </div>
                                        <div className="idoc-summary-block idoc-summary-block-right">

                                            <div className="idoc-summary-row"><span>มูลค่ายกเว้นภาษี</span><span>{fmt(vatExemptAmount)}</span></div>
                                            <div className="idoc-summary-row"><span>มูลค่าสินค้าที่ต้องเสียภาษี</span><span>{fmt(vatableAmount)}</span></div>

                                            {(+quotation.discount || 0) > 0 && (
                                                <div className="idoc-summary-row"><span>ส่วนลด</span><span>{fmt(quotation.discount)}</span></div>
                                            )}
                                            {(+quotation.vat || 0) > 0 && (
                                                <div className="idoc-summary-row"><span>ภาษีมูลค่าเพิ่ม</span><span>{fmt(quotation.vat)}</span></div>
                                            )}
                                            <div className="idoc-summary-row"><span>รวมเป็นเงินทั้งสิ้น</span><span>{fmt((+quotation.vat || 0) + (+vatExemptAmount || 0) + (+vatableAmount || 0))}</span></div>

                                            {/* <div className="idoc-summary-row"><span>มูลค่ารวมภาษี</span><span>{fmt((+quotation.subtotal || 0) - (+quotation.discount || 0) + (+quotation.vat || 0))}</span></div> */}

                                            {/* <div className="idoc-summary-row"><span>&nbsp;</span><span>&nbsp;</span></div> */}
                                            <div className="idoc-summary-row"><span>หัก ณ ที่จ่าย</span><span>{fmt(whtAmount)}</span></div>
                                            {/* <div className="idoc-summary-row"><span>จำนวนเงินรวมทั้งสิ้น</span><span>{fmt(((+quotation.subtotal || 0) - (+quotation.discount || 0)) + (+quotation.vat || 0))}</span></div> */}
                                            <div className="idoc-summary-row idoc-net"><span>ยอดชำระ</span><span>{fmt(quotation.total)} บาท</span></div>
                                        </div>
                                    </div>

                                    {(quotation.notes || company.bank) && (
                                        <div className="idoc-row-remark idoc-remark idoc-remark-inline">
                                            {quotation.notes && (
                                                <div className="idoc-remark-notes">
                                                    <b>หมายเหตุ/เงื่อนไขการชำระเงิน:</b>
                                                    <div className="idoc-remark-text">{quotation.notes}</div>
                                                </div>
                                            )}
                                            {company.bank && (
                                                <div className="idoc-payment">
                                                    <div className="idoc-bank-info">
                                                        <div><b>ชื่อบัญชี:</b> {company.account_name}</div>
                                                        <div><b>ธนาคาร:</b> {company.bank}</div>
                                                        <div><b>เลขที่บัญชี:</b> {company.account_id}</div>
                                                    </div>
                                                    {company.qr_code && quotation.total > 0 && (
                                                        <div className="idoc-bank-qr">
                                                            <PromptPayQR baseEmv={company.qr_code} amount={quotation.total > 0 ? quotation.total : null} size={100} />
                                                            <div className="idoc-qr-caption">สแกนเพื่อชำระเงิน</div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                                {console.log("Invoice QR debug:", {
                                    bank: company.bank,
                                    qr_code: company.qr_code,
                                    total: quotation.total
                                })}

                                <div className="qdoc-row qdoc-signature">
                                    <div className="qdoc-sign">
                                        <div className="qdoc-signline" />
                                        <div>ผู้รับวางบิล / Receiver Signature</div>
                                        <div>วันที่ _____________________</div>
                                    </div>
                                    <div className="qdoc-sign">

                                        <div className="qdoc-signline" />
                                        <div>ผู้มีอำนาจลงนาม / Authorized Signature</div>
                                        <div>วันที่ _____________________</div>
                                    </div>
                                </div>
                            </>
                        )}
                        {/* Page number */}
                        <div style={pageNumberStyle}>หน้า {pageIndex + 1}/{pages.length}</div>
                    </div>
                )
            })}
        </>
    );
}
