import React, { useState, useEffect } from "react";
import "./RegistrationPaper.css";
import logo from "./favicon.jpg";
import axios from "axios";
import { useParams } from "react-router-dom";

export default function RegistrationPaper({ copyType = "ต้นฉบับ" }) {
  const { id } = useParams();
  const [regis, setRegis] = useState({});
  const [loading, setLoading] = useState(true);


  const token = localStorage.getItem("token");
  const apiBase = process.env.REACT_APP_API_URL;

  const fmt = (d) => (d ? new Date(d).toLocaleDateString("th-TH") : "-");

  const pageNumber = 1;
  const totalPages = 1;

  useEffect(() => {
    axios
      .get(`${apiBase}/api/regis/${id}/form`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        console.log("API RAW:", res.data);

        // ดึง order กับ items ออกมาจาก res.data.data
        const data = res.data.data || res.data || {};

        // ถ้า backend ส่งแบบ: { order: {...}, items: [...] }
        const order = data.order || data.regis || data;
        const items = data.items || data.regis_items || [];
        console.log("ORDER:", order);
        console.log("ITEMS:", items);

        // แปลงข้อมูลให้เป็นรูปแบบที่หน้า PDF ใช้
        const mapped = {
          orderNo: order.regis_order_id,
          address: order.address,
          customerName: order.customer_name,
          customer_tax_id: order.customer_tax_id,
          district: order.district,
          companyName: order.sme_company_name,
          zipcode: order.zipcode,
          purpose: order.project_name || "",
          invoiceStatus:
            order.invoice_status === "invoice_issued"
              ? "ออกใบแจ้งหนี้แล้ว"
              : "ยังไม่ออกใบแจ้งหนี้",
          preparedBy: order.prepared_by || "",
          createdAt: order.created_at,
          dueDate: order.date_finish,
       

          // รายการในตาราง
          items: items.map((i) => {
            const price = Number(i.amount || 0);
            const qty = Number(i.quantity || 0);
            const lineTotal = qty * price; // ยอดรวมต่อแถว

            return {
              desc: i.product_label,
              qty,
              price,
              vatText: i.item_vat_percent,
              whtText: i.item_wht_value,
              dcText: i.item_discount,
              lineTotal,
            };
          }),
        };

        // รวมยอดจากทุกไอเท็ม (ใช้ lineTotal)
        const total = mapped.items.reduce((sum, i) => sum + i.lineTotal, 0);
        const wht = total * 0.03; // สมมติหัก ณ ที่จ่าย 3%
        const net = total - wht;

        mapped.total = total;
        mapped.wht = wht;
        mapped.net = net;

        setRegis(mapped);
      })
      .catch((err) => {
        console.warn("ใช้ Mock Data เนื่องจาก API มีปัญหา", err);

        
      })
      .finally(() => setLoading(false));
  }, [id, apiBase, token]);

  if (loading) {
    return <div className="rdoc-loading">กำลังโหลด...</div>;
  }

  return (
    <div className="rdoc-a4-paper">
      {/* ================= HEADER ================= */}
      <div className="rdoc-header">
        {/* LEFT SIDE */}
        <div className="rdoc-left-block">
          <div className="rdoc-header-top">
            <img className="rdoc-logo" src={logo} alt="logo" />
            {/* <div className="rdoc-company-en">{regis.companyName}</div> */}
          </div>

          <div className="rdoc-header-bottom-left">
            <div className="rdoc-company-th">{regis.companyName}</div>
            <div className="rdoc-address">
              {regis.address} เขต {regis.district} กรุงเทพฯ {regis.zipcode}
            </div>
            <div className="rdoc-tax">
              เลขผู้เสียภาษี {regis.customer_tax_id} | สำนักงานใหญ่
            </div>
            {/* <div className="rdoc-contact">
              📞 022-769968 &nbsp;&nbsp; ✉️ oattoffice@gmail.com &nbsp;&nbsp; 🌐
              ttthailaw.com
            </div> */}
          </div>
        </div>

        {/* RIGHT SIDE */}
        <div className="rdoc-right">
          <div className="rdoc-right-title">
            งานทะเบียน <span className="rdoc-right-title-gray">Registration</span> 
            <span style={{
              color: "#6b7280",        // text-gray-500
              fontWeight: "400",
              fontSize: "14px",
              margin: "0px 4px 0px 4px",
            }}>|</span>
            <span className="" style={{
              color: "#6b7280",        // text-gray-500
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
            <b>ลูกค้า:</b> {regis.customerName}
            <div className="rdoc-meta-en">Customer Name</div>
          </div>

          <div className="rdoc-info-block">
            <b>บริษัท:</b> {regis.companyName}
            <div className="rdoc-meta-en">Company</div>
          </div>

          <div className="rdoc-info-block">
            <b>งานที่ทำ:</b> {regis.purpose}
            <div className="rdoc-meta-en">Purpose</div>
          </div>
        </div>

        {/* RIGHT */}
        <div className="rdoc-meta-col">
          <div className="rdoc-info-block">
            <b>ผู้เตรียมข้อมูล:</b> {regis.preparedBy}
            <div className="rdoc-meta-en">Prepared By</div>
          </div>

          <div className="rdoc-info-block">
            <b>วันที่นัดหมาย:</b> {fmt(regis.dueDate)}
            <div className="rdoc-meta-en">Appointment Date</div>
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
          {(regis.items || []).map((item, idx) => (
            <tr key={idx}>
              <td className="rdoc-td-center">{idx + 1}</td>
              <td className="rdoc-td-desc">{item.desc}</td>
              <td className="rdoc-td-center">{item.qty}</td>
              <td className="rdoc-td-right">
                {item.price?.toLocaleString()}
              </td>
             <td className="qdoc-text-right">
  {Number(item.dcText) === 0 ? "-" : item.dcText}
</td>
             <td className="qdoc-text-right">
  {Number(item.whtText) === 0 ? "-" : item.whtText}
</td>

<td className="qdoc-text-right">
  {Number(item.vatText) === 0 ? "-" : item.vatText}
</td>
<td className="rdoc-td-right">
                {item.lineTotal?.toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* ================= SUMMARY ================= */}
      <div className="rdoc-summary">
        <div className="rdoc-summary-box">
          <div className="rdoc-summary-row">
            <span>รวมเป็นเงิน</span>
            {/* ใช้ total ที่รวมทุกแถวแล้ว */}
            <span>{regis.total?.toLocaleString() || "0"}</span>
          </div>
          <div className="rdoc-summary-row">
            <span>ค่าหัก ณ ที่จ่าย</span>
            <span>{regis.wht?.toLocaleString() || "0"}</span>
          </div>
          <div className="rdoc-summary-row rdoc-summary-net">
            <span>ยอดชำระ</span>
            <span>{regis.net?.toLocaleString() || "0"}</span>
          </div>
        </div>
      </div>

      {/* ================= SIGNATURE ================= */}
      <div className="rdoc-signature">
        <div className="rdoc-sign">
          <div className="rdoc-sign-line"></div>
          ผู้บันทึกข้อมูล
        </div>
        <div className="rdoc-sign">
          <div className="rdoc-sign-line"></div>
          ผู้อนุมัติ
        </div>
      </div>

      {/* ================= FOOTER ================= */}
      <div className="rdoc-footer">
        หน้า {pageNumber} / {totalPages}
      </div>
    </div>
  );
}
