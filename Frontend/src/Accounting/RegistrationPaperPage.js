import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import RegistrationPaper from "./RegistrationPaper";
import html2pdf from "html2pdf.js";
import { Button, Spinner, Alert } from "react-bootstrap";

export default function RegistrationPaperPage() {
    const { id } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const pdfRef = useRef();

    const token = localStorage.getItem("token");
    const apiBase = process.env.REACT_APP_API_URL;

    useEffect(() => {
        axios
            .get(`${apiBase}/api/registration/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            })
            .then((res) => {
                setData(res.data);
            })
            .catch(() => {
                setData(null);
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
            </div>

            <div ref={pdfRef}>
                <RegistrationPaper data={data} />
            </div>
        </>
    );
}
