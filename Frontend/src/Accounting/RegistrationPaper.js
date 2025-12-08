import React, { useState, useEffect } from "react";
import "./RegistrationPaper.css";
import logo from "./favicon.jpg";
import axios from "axios";
import { useParams } from "react-router-dom";

const ITEMS_PER_PAGE = 8;

function ThaiBahtText(num) {
  num = Number(num);
  if (isNaN(num)) return "";

  const txtNumArr = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const txtDigitArr = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน", "ล้าน"];

  let baht = Math.floor(num);
  let satang = Math.round((num - baht) * 100);

  function readNumber(n) {
    let result = "";
    let digit = 0;

    while (n > 0) {
      const d = n % 10;

      if (d !== 0) {
        let txt = txtNumArr[d];

        if (digit === 1) {
          if (d === 1) txt = "สิบ";
          else if (d === 2) txt = "ยี่สิบ";
          else txt = txtNumArr[d] + "สิบ";
        } else if (digit === 0 && d === 1 && n > 10) {
          txt = "เอ็ด";
        }

        result = txt + txtDigitArr[digit] + result;
      }

      digit++;
      n = Math.floor(n / 10);
    }
    return result || "ศูนย์";
  }

  let result = readNumber(baht) + "บาท";

  if (satang === 0) result += "ถ้วน";
  else result += readNumber(satang) + "สตางค์";

  return result;
}

export default function RegistrationPaper({ copyType = "สำเนา", propId = null }) {
  const { id: paramId } = useParams();
  const id = propId || paramId;
  const [regis, setRegis] = useState({});
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem("token");
  const apiBase = process.env.REACT_APP_API_URL;

  function fmt(dateString) {
    if (!dateString) return "-";

    const months = [
      "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
      "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
    ];

    const d = new Date(dateString);
    if (isNaN(d)) return "-";

    const day = d.getDate();
    const month = months[d.getMonth()];
    const year = d.getFullYear() + 543;

    return `${day} ${month} ${year}`;
  }

  useEffect(() => {
    if (!id) return;
    axios
      .get(`${apiBase}/api/regis/${id}/form`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        const data = res.data.data || {};
        const order = data.order || data.regis || data;
        const items = data.items || data.regis_items || [];

        // ============ MAP ITEMS ============
        const mappedItems = items.map((i) => {
          const price = Number(i.amount || 0);
          const qty = Number(i.quantity || 0);
          const lineTotal = qty * price;
          const vatPercent = Number(i.item_vat_percent || 0);
          const productCode = i.product_code || "";
          const discountAmount = Number(i.item_discount || 0);

          let wht = 0;
          if (i.item_wht_mode === "percent") {
            wht = lineTotal * (Number(i.item_wht_value || 0) / 100);
          } else if (i.item_wht_mode === "amount") {
            wht = Number(i.item_wht_value || 0);
          }

          let vat = lineTotal * (vatPercent / 100);

          return {
            desc: i.product_label,
            remark: i.remark,
            description: i.description,
            qty,
            price,
            productCode,
            vatPercent,
            vatText: i.item_vat_percent,
            whtText: i.item_wht_value,
            dcText: i.item_discount,
            discountAmount,
            lineTotal,
            wht,
            vat,
            isDescriptionOnly: i.is_description_only, // ADD this field
          };
        });

        // ============ TOTAL SUMMARY ============
        const total = mappedItems.reduce((sum, i) => sum + i.lineTotal, 0);
        const totalWht = mappedItems.reduce((sum, i) => sum + i.wht, 0);
        const totalVat = mappedItems.reduce((sum, i) => sum + i.vat, 0);
        const totalDiscount = mappedItems.reduce(
          (sum, i) => sum + (i.discountAmount || 0),
          0
        );

        const taxExemptTotal = mappedItems.reduce((sum, i) => {
          const code = (i.productCode || "").toUpperCase();
          const isExempt = i.vatPercent === 0 || code.startsWith("G3");
          return isExempt ? sum + i.lineTotal : sum;
        }, 0);

        const taxableTotal = mappedItems.reduce((sum, i) => {
          const code = (i.productCode || "").toUpperCase();
          const vat = i.vatPercent;
          const isExempt = vat === 0 || code.startsWith("G3");
          const isVat7 = vat === 7;
          return !isExempt && isVat7 ? sum + i.lineTotal : sum;
        }, 0);

        const net = total + totalVat - totalWht - totalDiscount;

        // ============ FINAL STRUCT ============
        const mapped = {
          orderNo: order.regis_order_id,
          smeaddress: order.sme_company_address,
          smecompanyname: order.sme_company_name,
          smecompanynameen: order.sme_company_name_en,
          sme_tax_id: order.sme_company_tax_id,
          sme_tel: order.sme_company_tel,
          sme_email: order.sme_company_email,
          sme_website: order.sme_company_website,
          address: order.address,
          preparedBy: order.prepared_by,
          customerName: order.customer_name,
          customer_tax_id: order.customer_tax_id,
          district: order.district,
          companyName: order.sme_company_name,
          zipcode: order.zipcode,
          purpose: order.project_name || "",
          preparedBy: order.prepared_by || "",
          createdAt: order.created_at,
          dueDate: order.date_finish,

          items: mappedItems,
          total,
          taxExemptTotal,
          taxableTotal,
          wht: totalWht,
          vat: totalVat,
          net,
        };

        // ============ DEBUG *** CONSOLE OUTPUT *** ============
        console.group("📌 REGIS DATA LOADED");
        console.log("🧾 HEADER SUMMARY:", {
          order_id: order.regis_order_id,
          customer: order.customer_name,
          project: order.project_name,
          due: order.date_finish,
        });

        console.log("📦 RAW ITEMS FROM SERVER:", items);

        console.table(
          mappedItems.map((x, idx) => ({
            "#": idx + 1,
            desc: x.desc,
            qty: x.qty,
            price: x.price,
            discount: x.discountAmount,
            vat: x.vat,
            wht: x.wht,
            lineTotal: x.lineTotal,
            isDescriptionOnly: x.isDescriptionOnly ? "Yes" : "No", // Check for description-only
          }))
        );

        console.log("📊 SUMMARY:", {
          total,
          totalVat,
          totalWht,
          totalDiscount,
          taxableTotal,
          taxExemptTotal,
          net,
        });

        console.log("⬇️ MAPPED (ใช้จริงในระบบ):", mapped);
        console.groupEnd();
        // ========================================

        setRegis(mapped);
      })
      .catch((err) => {
        console.warn("ใช้ Mock Data เพราะโหลด API ไม่ได้:", err);
      })
      .finally(() => setLoading(false));
  }, [id, apiBase, token]);

  if (loading) {
    return <div className="rdoc-loading">กำลังโหลด...</div>;
  }

  const allItems = regis.items || [];
  const pages = (() => {
    if (allItems.length === 0) return [[]];
    const chunks = [];
    for (let i = 0; i < allItems.length; i += ITEMS_PER_PAGE) {
      chunks.push(allItems.slice(i, i + ITEMS_PER_PAGE));
    }
    return chunks;
  })();
  const totalPages = pages.length;

  const renderTableRows = (pageItems, pageIdx) => {
  let lineCounter = pageIdx * ITEMS_PER_PAGE; // เริ่มนับจากหมายเลขแถวแรกในแต่ละหน้า

  const rows = [...pageItems];
  while (rows.length < ITEMS_PER_PAGE) {
    rows.push({ __empty: true });
  }

  return rows.map((item, idx) => {
    if (item.__empty) {
      return (
        <tr key={`empty-${pageIdx}-${idx}`}>
          <td className="rdoc-td-center">&nbsp;</td>
          <td className="rdoc-td-desc">&nbsp;</td>
          <td className="rdoc-td-center">&nbsp;</td>
          <td className="rdoc-td-right">&nbsp;</td>
          <td className="qdoc-text-right">&nbsp;</td>
          <td className="qdoc-text-right">&nbsp;</td>
          <td className="qdoc-text-right">&nbsp;</td>
          <td className="rdoc-td-right">&nbsp;</td>
        </tr>
      );
    }

    // ถ้าเป็นแถวที่เป็นคำอธิบาย (is_description_only = 1) จะไม่แสดงหมายเลขแถว
    if (item.isDescriptionOnly) {
      return (
        <tr key={`${pageIdx}-${idx}`}>
          <td className="rdoc-td-center">&nbsp;</td>
          <td className="rdoc-td-desc">
            <div className="rdoc-bold">{item.description}</div>
            {item.remark && <div className="rdoc-details">: {item.remark}</div>}
          </td>
          <td className="rdoc-td-center">&nbsp;</td>
          <td className="rdoc-td-right">&nbsp;</td>
          <td className="qdoc-text-right">&nbsp;</td>
          <td className="qdoc-text-right">&nbsp;</td>
          <td className="qdoc-text-right">&nbsp;</td>
          <td className="rdoc-td-right">&nbsp;</td>
        </tr>
      );
    }

    // สำหรับแถวปกติจะคำนวณเลขที่แถว (NO)
    lineCounter++;

    return (
      <tr key={`${pageIdx}-${idx}`}>
        <td className="rdoc-td-center">{lineCounter}</td> {/* แสดงหมายเลขแถวที่นับจาก lineCounter */}
        <td className="rdoc-td-desc">
          <div className="rdoc-bold">{item.desc}</div>
          {item.remark && <div className="rdoc-details">: {item.remark}</div>}
        </td>
        <td className="rdoc-td-center">{item.qty}</td>
        <td className="rdoc-td-right">{item.price?.toLocaleString()}</td>
        <td className="qdoc-text-right">
          {Number(item.dcText) === 0 ? "-" : item.dcText}
        </td>
        <td className="qdoc-text-right">
          {Number(item.whtText) === 0 ? "-" : item.whtText}
        </td>
        <td className="qdoc-text-right">
          {Number(item.vatText) === 0 ? "-" : item.vatText}
        </td>
        <td className="rdoc-td-right">{item.lineTotal?.toLocaleString()}</td>
      </tr>
    );
  });
};

  return (
    <>
      {pages.map((pageItems, pageIdx) => {
        const isLast = pageIdx === totalPages - 1;
        return (
          <div
            className="rdoc-a4-paper"
            key={pageIdx}
            style={{ pageBreakAfter: isLast ? "auto" : "always" }}
          >
            {/* ================= HEADER ================= */}
            <div className="rdoc-header">
              {/* LEFT SIDE */}
              <div className="rdoc-left-block">
                <div className="rdoc-header-top">
                  <img className="rdoc-logo" src={logo} alt="logo" />
                  <div className="rdoc-company-en">{regis.smecompanynameen}</div>
                </div>

                <div className="rdoc-header-bottom-left">
                  <div className="rdoc-company-th">{regis.smecompanyname}</div>
                  <div className="rdoc-address">
                    {regis.smeaddress}
                  </div>
                  <div className="rdoc-tax">
                    เลขผู้เสียภาษี {regis.sme_tax_id} | สำนักงานใหญ่
                  </div>
                  <div className="rdoc-contact">
                    โทร {regis.sme_tel} &nbsp;&nbsp; อีเมล {regis.sme_email} &nbsp;&nbsp; เว็บไซต์
                    {regis.sme_website}
                  </div>
                </div>
              </div>

              {/* RIGHT SIDE */}
              <div className="rdoc-right">
                <div className="rdoc-right-title">
                  งานทะเบียน
                  <span className="rdoc-right-title-gray">Registration</span>
                  <span style={{
                    color: "#6b7280",
                    fontWeight: "400",
                    fontSize: "14px",
                    margin: "0px 4px 0px 4px",
                  }}>|</span>
                  <span className="" style={{
                    color: "#6b7280",
                    fontWeight: "600",
                    fontSize: "12px",
                  }}>{copyType}</span>
                </div>

                <div className="rdoc-right-info">
                  <div>
                    <b>เลขที่เอกสาร:</b> {regis.orderNo || "-"}
                  </div>
                  <div>
                    <b>วันที่ออกเอกสาร:</b> {fmt(regis.createdAt)}
                  </div>
                  <div >
                    <b>วันที่ดำเนินการ:</b> {fmt(regis.dueDate)}
                  </div>
                </div>
              </div>
            </div>

            <div className="rdoc-divider"></div>

            {/* ================= DETAIL SECTION ================= */}
            <div className="rdoc-section-title">รายละเอียดการลงทะเบียน</div>

            <div className="rdoc-meta">
              {/* LEFT */}
              <div className="rdoc-meta-col">
                <div className="rdoc-info-block">
                  <b>ชื่อลูกค้า:</b> {regis.customerName}
                  <div className="rdoc-meta-en">Customer Name</div>
                </div>

                <div className="rdoc-info-block">
                  <b>เลขผู้เสียภาษี</b> {regis.customer_tax_id}
                  <div className="rdoc-meta-en">Tax ID</div>
                </div>

                <div className="rdoc-info-block">
                  <b>ที่อยู่ลูกค้า:</b> {regis.address} แขวง {regis.district} เขต/อำเภอ {regis.zipcode}
                  <div className="rdoc-meta-en">Customer Address</div>
                </div>

              </div>

              {/* RIGHT */}
              <div className="rdoc-meta-col">
                <div className="rdoc-info-block">
                  <b>ผู้เตรียมข้อมูล:</b> {regis.preparedBy}
                  <div className="rdoc-meta-en">Prepared By</div>
                </div>

                <div className="rdoc-info-block">
                  <b>ชื่อโปรเจ็ก:</b> {regis.purpose}
                  <div className="rdoc-meta-en">Purpose</div>
                </div>
              </div>
            </div>

            {/* ================= TABLE ================= */}
            <table className="rdoc-table">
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
                {renderTableRows(pageItems, pageIdx)}
              </tbody>
            </table>

            {isLast && (
              <>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginTop: "16px",
                    gap: "20px",
                  }}
                >
                  {/* LEFT : จำนวนเงินทั้งสิ้นที่เป็นตัวหนังสือ */}
                  <div
                    style={{
                      marginTop: "px",
                      border: "1px solid #e5e7eb",
                      padding: "12px 16px",
                      borderRadius: "8px",
                      fontSize: "14px",
                      color: "#374151",
                      background: "#f9fafb",
                      width: "fit-content",
                      minWidth: "300px",
                      flex: "1",
                    }}
                  >
                    <b>จำนวนเงินทั้งสิ้น:</b> {ThaiBahtText(regis.net)}
                  </div>

                  {/* RIGHT : SUMMARY BOX */}
                  <div className="rdoc-summary"
                    style={{

                      flex: "1",
                      display: "flex",
                      justifyContent: "flex-end"
                    }}>
                    <div className="rdoc-summary-box">
                      <div className="rdoc-summary-row">
                        <span>รวมเงิน</span>
                        <span>{(regis.total ?? 0).toLocaleString()}</span>
                      </div>

                      <div className="rdoc-summary-row">
                        <span>มูลค่าก่อนภาษีมูลค่าเพิ่ม</span>
                        <span>{(regis.taxExemptTotal ?? 0).toLocaleString()}</span>
                      </div>

                      <div className="rdoc-summary-row">
                        <span>มูลค่าก่อนภาษีมูลค่าเพิ่มที่ต้องเสียภาษี</span>
                        <span>{(regis.taxableTotal ?? 0).toLocaleString()}</span>
                      </div>

                      <div className="rdoc-summary-row">
                        <span>VAT</span>
                        <span>{(regis.vat ?? 0).toLocaleString()}</span>
                      </div>

                      <div className="rdoc-summary-row">
                        <span>WHT</span>
                        <span>{(regis.wht ?? 0).toLocaleString()}</span>
                      </div>

                      <div className="rdoc-summary-row rdoc-summary-net">
                        <span>ยอดสุทธิ</span>
                        <span>{(regis.net ?? 0).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ================= SIGNATURE ================= */}
                <div className="rdoc-signature">
                  {/* LEFT: Customer Signature */}
                  <div className="rdoc-sign-block">
                    <div className="rdoc-sign-line"></div>
                    <div className="rdoc-sign-label">
                      ผู้จัดทำข้อมูล / Customer Signature
                    </div>
                    <div className="rdoc-sign-date">
                      วันที่ ______________________
                    </div>
                  </div>

                  {/* RIGHT: Authorized Signature */}
                  <div className="rdoc-sign-block">
                    <div className="rdoc-sign-line"></div>
                    <div className="rdoc-sign-label">
                      ผู้อนุมัติ / Authorized Signature
                    </div>
                    <div className="rdoc-sign-date">
                      วันที่ ______________________
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ================= FOOTER ================= */}
            <div className="rdoc-footer">
              หน้า {pageIdx + 1} / {totalPages}
            </div>
          </div>
        );
      })}
    </>
  );
}  
