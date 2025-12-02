import React, { useEffect, useRef, useState } from "react";
import { useParams, useLocation } from "react-router-dom";
import axios from "axios";
import RegistrationPaper from "./RegistrationPaper";
import html2pdf from "html2pdf.js";
import { Button, Spinner, Alert } from "react-bootstrap";

export default function RegistrationPaperPage() {
    const { id } = useParams();
    const location = useLocation();
    const passed = location.state?.regisData;   // 👍 รับข้อมูลจากหน้า Registration
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [copyType, setCopyType] = useState("ต้นฉบับ");
    const pdfRef = useRef();

    const token = localStorage.getItem("token");
    const apiBase = process.env.REACT_APP_API_URL;

    useEffect(() => {
        // ✔ ถ้ามีข้อมูลจาก state → ไม่ต้องโหลด API
        if (passed) {
            console.log("ใช้ข้อมูลจาก state:", passed);
            setData(passed);
            setLoading(false);
            return;
        }

        // ✔ ถ้า refresh หน้า → ค่อยโหลด API
        axios
            .get(`${apiBase}/api/regis/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            })
            .then((res) => {
                const regis = res.data.data.regis;
                const items = res.data.data.items;

                const mappedData = {
                    id: regis.id,
                    orderNo: regis.regis_order_id,
                    customerName: regis.customer_name,
                    companyName: regis.sme_company_name,
                    purpose: regis.project_name || "",
                    address: regis.address,
                    district: regis.district,
                    zipcode: regis.zipcode,
                    customer_tax_id: regis.customer_tax_id,
                    preparedBy: regis.prepared_by,
                    createdAt: regis.created_at,
                    dueDate: regis.date_finish,

                    items: items.map((i) => ({
                        desc: i.product_label,
                        qty: i.quantity,
                        price: i.amount,
                        vatText: i.item_vat_percent,
                        whtText: i.item_wht_value,
                        dcText: i.item_discount,
                        lineTotal: i.quantity * i.amount,
                    })),

                    total: items.reduce((sum, i) => sum + i.amount * i.quantity, 0),
                };

                // VAT, WHT คำนวณเพิ่ม
                mappedData.vat = mappedData.total * 0.07;
                mappedData.wht = 0;
                mappedData.net = mappedData.total + mappedData.vat;

                setData(mappedData);
            })
            .finally(() => setLoading(false));
    }, [passed, id]);

    const downloadPDF = () => {
        html2pdf()
            .from(pdfRef.current)
            .set({
                filename: `registration-${id}.pdf`,
                html2canvas: { scale: 2 },
                jsPDF: { unit: "mm", format: "a4" },
            })
            .save();
    };


    if (loading) return <Spinner animation="border" className="m-3" />;

    if (!data) return <Alert variant="danger">ไม่พบข้อมูล</Alert>;

    return (
        <>
            <div className="no-print d-flex gap-2 mb-3">
                <Button onClick={() => window.print()} variant="primary">พิมพ์</Button>
                <Button onClick={downloadPDF} variant="success">ดาวน์โหลด PDF</Button>

                <button
                    className={`btn ${copyType === "ต้นฉบับ" ? "btn-primary" : "btn-outline-primary"}`}
                    onClick={() => setCopyType("ต้นฉบับ")}>
                    ต้นฉบับ
                </button>

                <button
                    className={`btn ${copyType === "สำเนา" ? "btn-primary" : "btn-outline-primary"}`}
                    onClick={() => setCopyType("สำเนา")}>
                    สำเนา
                </button>
            </div>

            <div ref={pdfRef}>
                <RegistrationPaper data={data} copyType={copyType} />
            </div>
        </>
    );
}