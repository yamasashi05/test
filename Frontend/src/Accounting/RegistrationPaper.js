import React from "react";
import "./RegistrationPaper.css"; // สร้างไฟล์นี้ไว้ใส่สไตล์เหมือน A4
import logo from "./favicon.jpg";

export default function RegistrationPaper({ data = {} }) {
    const fmtDate = (d) =>
        d ? new Date(d).toLocaleDateString("th-TH") : "-";

    return (
        <div className="a4-paper" style={{ padding: "40px", fontFamily: "sans-serif" }}>
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div>
                    <img src={logo} alt="logo" style={{ height: 80 }} />
                </div>
                <div style={{ textAlign: "right" }}>
                    <h2>Registration Document</h2>
                    <div>เลขที่เอกสาร: <b>{data.orderNo || "-"}</b></div>
                    <div>วันที่ออกเอกสาร: <b>{fmtDate(data.createdAt)}</b></div>
                </div>
            </div>

            <hr style={{ margin: "20px 0" }} />

            {/* Body */}
            <h3>รายละเอียดการลงทะเบียน</h3>

            <div style={{ marginTop: 10 }}>
                <b>ลูกค้า:</b> {data.customerName || "-"}
            </div>
            <div>
                <b>บริษัท:</b> {data.companyName || "-"}
            </div>
            <div>
                <b>งานที่ทำ:</b> {data.purpose || "-"}
            </div>
            <div>
                <b>จำนวนงาน:</b> {data.workCount || "-"}
            </div>
            <div>
                <b>สถานะใบแจ้งหนี้:</b> {data.invoiceStatus || "-"}
            </div>
            <div>
                <b>ผู้เตรียมข้อมูล:</b> {data.preparedBy || "-"}
            </div>

            <div style={{ marginTop: 20 }}>
                <b>นัดหมาย / วันที่ต้องส่งของ:</b> {fmtDate(data.dueDate)}
            </div>

            <div style={{ marginTop: 20 }}>
                <b>หมายเหตุ:</b> <br />
                {data.note || "-"}
            </div>

            {/* Signature */}
            <div style={{ marginTop: 80, display: "flex", justifyContent: "space-between" }}>
                <div style={{ width: "40%", textAlign: "center" }}>
                    <div style={{ borderTop: "1px solid #000", paddingTop: 8 }}>
                        ผู้บันทึกข้อมูล
                    </div>
                </div>
                <div style={{ width: "40%", textAlign: "center" }}>
                    <div style={{ borderTop: "1px solid #000", paddingTop: 8 }}>
                        ผู้อนุมัติ
                    </div>
                </div>
            </div>
        </div>
    );
}
