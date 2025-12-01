import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import RegistrationPaper from "./RegistrationPaper";
import html2pdf from "html2pdf.js";
import { Button, Spinner, Alert } from "react-bootstrap";

export default function RegistrationPaperPage() {
    const { id } = useParams();
    const [data, setData] = useState({});
    const [loading, setLoading] = useState(true);
    const pdfRef = useRef();
    const [copyType, setCopyType] = useState("ต้นฉบับ");


    const token = localStorage.getItem("token");
    const apiBase = process.env.REACT_APP_API_URL;

    useEffect(() => {
        axios
            .get(`${apiBase}/api/regis/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            })
            .then((res) => {
                console.log("API RAW:", res.data);             // ดูดิบ ๆ
                console.log("REGIS:", res.data.data.regis);    // ดูข้อมูล regis
                console.log("ITEMS:", res.data.data.items);    // ดูข้อมูล items

                const regis = res.data.data.regis;
                const items = res.data.data.items;

                // Map API data ให้ตรงกับรูปแบบ PDF
                const mappedData = {
                    orderNo: regis.regis_order_id,
                    customerName: regis.customer_name,
                    companyName: regis.sme_company_name,
                    purpose: regis.project_name || "",
                    workCount: items.length,
                    invoiceStatus: regis.invoice_status === "invoice_issued" ? "ออกใบแจ้งหนี้แล้ว" : "ยังไม่ออกใบแจ้งหนี้",
                    preparedBy: regis.prepared_by || "",
                    createdAt: regis.created_at,
                    dueDate: regis.date_finish,
                    note: regis.note || "",

                    // Table items
                    items: items.map((i) => ({
                        desc: i.product_label,
                        qty: i.quantity,
                        price: i.amount,
                    })),

                    // Summary (สามารถคำนวณเอง)
                    total: items.reduce((sum, i) => sum + i.amount, 0),
                    wht: items.reduce((sum, i) => sum + (i.amount * 0.03), 0), // ตัวอย่าง 3% WHT
                    net: items.reduce((sum, i) => sum + i.amount, 0) - items.reduce((sum, i) => sum + (i.amount * 0.03), 0)
                };

                setData(mappedData);
            })
            .catch((err) => {
                console.warn("ใช้ Mock Data เนื่องจาก API ไม่มี", err);

                setData({
                    orderNo: "REG-2402-001",
                    customerName: "บริษัท ทดสอบ จำกัด",
                    companyName: "ACME Co., Ltd.",
                    purpose: "ทดลองแสดงเอกสาร PDF",
                    workCount: 3,
                    invoiceStatus: "ยังไม่ออกใบแจ้งหนี้",
                    preparedBy: "นายทดสอบ",
                    createdAt: new Date(),
                    dueDate: new Date(),
                    note: "ข้อมูลนี้เป็น mock เพื่อทดสอบหน้า PDF",

                    items: [
                        { desc: "งานบริการที่ปรึกษาด้านบัญชี", qty: 1, price: 45000 },
                        { desc: "งานเอกสารเพิ่มเติม", qty: 1, price: 2000 }
                    ],

                    total: 47000,
                    wht: 1400,
                    net: 45600
                });
            })
            .finally(() => setLoading(false));
    }, [id, apiBase, token]);


    const downloadPDF = () => {
        const element = pdfRef.current;

        html2pdf()
            .from(element)
            .set({
                filename: `registration-${id}.pdf`,
                html2canvas: { scale: 2 },
                jsPDF: { unit: "mm", format: "a4" },
            })
            .save();
    };

    if (loading)
        return (
            <div className="text-center p-4">
                <Spinner animation="border" /> กำลังโหลด...
            </div>
        );

    if (!data)
        return <Alert variant="danger">ไม่พบข้อมูลการลงทะเบียน</Alert>;

    return (
        <>
            <div className="no-print d-flex gap-2 mb-3">
                <Button onClick={() => window.print()} variant="primary">
                    พิมพ์
                </Button>

                <Button onClick={downloadPDF} variant="success">
                    ดาวน์โหลด PDF
                </Button>

                <Button
                    variant="warning"
                    onClick={() => alert("ยังไม่เปิดใช้ฟังก์ชันส่งอีเมล (demo)")}
                >
                    ส่งอีเมล
                </Button>
                <button
                    className={`btn ${copyType === "ต้นฉบับ" ? "btn-primary" : "btn-outline-primary"}`}
                    onClick={() => setCopyType("ต้นฉบับ")}
                >
                    ต้นฉบับ
                </button>

                <button
                    className={`btn ${copyType === "สำเนา" ? "btn-primary" : "btn-outline-primary"}`}
                    onClick={() => setCopyType("สำเนา")}
                >
                    สำเนา
                </button>

            </div>

            <div ref={pdfRef}>
                <RegistrationPaper data={data} copyType={copyType} />
            </div>
        </>
    );
}
