import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import ReceiptPaper from './ReceiptPaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup } from 'react-bootstrap';
import html2pdf from 'html2pdf.js';
import "./ReceiptPaper.css";

export default function ReceiptPrintPage() {
    const { id } = useParams(); // <-- id ของ receipt (เช่น 21)
    const [receipt, setReceipt] = useState(null);
    const [quotation, setQuotation] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const printRef = useRef();
    const token = localStorage.getItem('token');
    const [copyType, setCopyType] = useState('original'); // 'original' หรือ 'sao-nao'

    useEffect(() => {
        setLoading(true);
        setError('');
        // 1. โหลด receipt ก่อน
        axios
            .get(`${process.env.REACT_APP_API_URL}/api/receipts/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            .then((res) => {
                setReceipt(res.data);
                // 2. โหลดใบเสนอราคาจาก receipt.invoice_id
                return axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${res.data.invoice_id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            })
            .then(res2 => {
                setQuotation(res2.data);
                // 3. โหลด company ถ้ามี
                if (res2.data.company_id) {
                    return axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${res2.data.company_id}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    }).then(res3 => setCompany(res3.data))
                }
            })
            .catch((err) => {
                setError('ไม่พบข้อมูลใบเสร็จหรือใบเสนอราคา');
            })
            .finally(() => setLoading(false));
    }, [id, token]);

    const handlePrint = () => {
        window.print();
    };

    const handleDownloadPDF = () => {
        const node = printRef.current;
        if (!node) return;
        html2pdf()
            .from(node)
            .set({
                margin: [0, 0, 0, 0],
                filename: `${receipt?.receipt_ref || 'receipt'}.pdf`,
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: '#ffffff',
                    letterRendering: true,
                },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                pagebreak: { mode: ['css', 'legacy'] },
            })
            .save();
    };

    if (loading) {
        return (
            <div className="p-5 text-center">
                <Spinner animation="border" /> <span className="ms-2">กำลังโหลดใบเสร็จ...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-5 text-center">
                <Alert variant="danger">{error}</Alert>
            </div>
        );
    }

    return (
        <>
            <div className="d-flex justify-content-end mb-3 gap-2 no-print" style={{ background: '#f8f9fa' }}>
                <ButtonGroup>
                    <Button variant="success" onClick={handleDownloadPDF}>
                        <i className="bi bi-file-earmark-arrow-down"></i> ดาวน์โหลด PDF
                    </Button>
                    <Button variant="primary" onClick={handlePrint}>
                        <i className="bi bi-printer"></i> พิมพ์
                    </Button>
                </ButtonGroup>
            </div>
            <div className="d-flex justify-content-end mb-2 no-print">
                <ButtonGroup>
                    <Button
                        variant={copyType === 'original' ? "primary" : "outline-primary"}
                        onClick={() => setCopyType('original')}
                    >
                        ต้นฉบับ
                    </Button>
                    <Button
                        variant={copyType === 'sao-nao' ? "secondary" : "outline-secondary"}
                        onClick={() => setCopyType('sao-nao')}
                    >
                        สำเนา
                    </Button>
                </ButtonGroup>
            </div>

            <div ref={printRef} className="quotation-a4-paper">
                <ReceiptPaper
                    receipt={receipt || {}}
                    quotation={quotation || {}}
                    items={quotation?.items || []}
                    company={company || {}}
                    copyType={copyType}
                    mode="print"
                />
            </div>
        </>
    );
}
