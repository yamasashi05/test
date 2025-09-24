import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import QuotationPaper from './QuotationPaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup } from 'react-bootstrap';
import html2pdf from 'html2pdf.js';
import "./QuotationPaper.css";
// Reuse shared A4/page-break styles used by invoices
import "./InvoicePaper.css";

export default function QuotationPaperPage() {
    const { id } = useParams();
    const [quotation, setQuotation] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const printRef = useRef();
    const token = localStorage.getItem('token');
    const [copyType, setCopyType] = useState('original'); // 'original' หรือ 'sao-nao'

    // 1. โหลด Quotation ก่อน
    useEffect(() => {
        setLoading(true);
        setError('');
        axios
            .get(`${process.env.REACT_APP_API_URL}/api/quotations/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            .then((res) => {
                const q = { ...res.data, items: res.data.items || [] };
                setQuotation(q);
                setLoading(false);

                // 2. ถ้ามี company_id ให้โหลด company ต่อ
                if (q.company_id) {
                    axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${q.company_id}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    })
                        .then(res2 => setCompany(res2.data))
                        .catch(() => setCompany(null));
                }
            })
            .catch((err) => {
                if (err.response && err.response.status === 404) {
                    setError('ไม่พบข้อมูลใบเสนอราคา');
                } else if (err.response && err.response.status === 401) {
                    setError('ไม่ได้รับอนุญาต กรุณา login ใหม่');
                } else {
                    setError('เกิดข้อผิดพลาดในการโหลดข้อมูล');
                }
                setLoading(false);
            });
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
                filename: `${quotation?.quotation_no || 'quotation'}.pdf`,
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
                <Spinner animation="border" /> <span className="ms-2">กำลังโหลดใบเสนอราคา...</span>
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
                <QuotationPaper
                    quotation={quotation || {}}
                    items={quotation?.items || []}
                    company={company || {}}
                    mode="print"
                    copyType={copyType}
                />

            </div>
        </>
    );
}
