import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import QuotationPaper from './QuotationPaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup, Modal } from 'react-bootstrap';
import html2pdf from 'html2pdf.js';
import "./QuotationPaper.css";
// Reuse shared A4/page-break styles used by invoices
import "./InvoicePaper.css";
import useSignatureImage from './useSignatureImage';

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

const normalizeItems = (items = []) =>
    Array.isArray(items)
        ? items.map((item) => ({
            ...item,
            is_description_only: isDescriptionRow(item),
        }))
        : [];

export default function QuotationPaperPage() {
    const { id } = useParams();
    const [quotation, setQuotation] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const printRef = useRef();
    const token = localStorage.getItem('token');
    const [copyType, setCopyType] = useState('original'); // 'original' หรือ 'sao-nao'
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [emailData, setEmailData] = useState({
        to: '',
        cc: '',
        bcc: '',
        subject: '',
        message: '',
    });
    const [attachedFiles, setAttachedFiles] = useState([]);
    const [sending, setSending] = useState(false);
    const [modalLoading, setModalLoading] = useState(false);
    const signatureImage = useSignatureImage();

    // 1. โหลด Quotation ก่อน
    useEffect(() => {
        setLoading(true);
        setError('');
        axios
            .get(`${process.env.REACT_APP_API_URL}/api/quotations/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            .then((res) => {
                const q = { ...res.data, items: normalizeItems(res.data.items) };
                setQuotation(q);

                // Initialize emailData and fetch customer email
                const initialEmailData = {
                    to: '',
                    cc: '',
                    bcc: '',
                    subject: `Quotation ${q.quotation_no || ''}`.trim(),
                    message: '',
                };
                setEmailData(initialEmailData);

                if (q.customer_id) {
                    axios
                        .get(`${process.env.REACT_APP_API_URL}/api/customers/id/${q.customer_id}`, {
                            headers: { Authorization: `Bearer ${token}` }
                        })
                        .then((customerRes) => {
                            let customerEmail = '';
                            if (customerRes.data.primary_email) {
                                customerEmail = customerRes.data.primary_email;
                            } else if (Array.isArray(customerRes.data.emails)) {
                                const primary = customerRes.data.emails.find(e => e.is_primary === 1 && e.is_active === 1);
                                const firstActive = customerRes.data.emails.find(e => e.is_active === 1);
                                customerEmail = (primary && primary.email) || (firstActive && firstActive.email) || '';
                            } else if (customerRes.data.email) {
                                customerEmail = customerRes.data.email;
                            }
                            setEmailData((prev) => ({
                                ...prev,
                                to: customerEmail,
                            }));
                        })
                        .catch((err) => {
                            console.error('Customer fetch error:', err.response?.data || err.message);
                        });
                }

                setLoading(false);

                // Fetch company data if company_id exists
                if (q.company_id) {
                    axios
                        .get(`${process.env.REACT_APP_API_URL}/api/sme_company/${q.company_id}`, {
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

    const handleShowEmailModal = async () => {
        if (!quotation?.quotation_no) {
            alert('ไม่สามารถส่งอีเมลได้ เนื่องจากใบเสนอราคายังไม่ถูกสร้าง');
            return;
        }
        setModalLoading(true);
        try {
            const response = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/quotations/${id}/email-preview`,
                {
                    quotation: {
                        quotation_no: quotation.quotation_no,
                        customer_name: quotation.customer_name || quotation.contact_name || '',
                        total: quotation.total,
                        due_date: quotation.due_date,
                    },
                    company: company || {},
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setEmailData((prev) => ({
                ...prev,
                message: response.data.body || '',
            }));
            setShowEmailModal(true);
        } catch (err) {
            console.error('Email preview error:', err.response?.data || err.message);
            setEmailData((prev) => ({ ...prev, message: '' }));
        }
        setModalLoading(false);
    };

    const handleCloseEmailModal = () => {
        setShowEmailModal(false);
        setAttachedFiles([]);
    };

    const handleSendEmail = async () => {
        const { to, subject, message } = emailData;
        if (!to) {
            alert('Please enter recipient email');
            return;
        }
        setSending(true);
        const formData = new FormData();
        formData.append('to', to);
        formData.append('cc', emailData.cc);
        formData.append('bcc', emailData.bcc);
        formData.append('subject', subject);
        formData.append('body', message);

        if (printRef.current) {
            try {
                const pdfBlob = await html2pdf()
                    .from(printRef.current)
                    .set({
                        margin: [0, 0, 0, 0],
                        filename: `${subject || 'quotation'}.pdf`,
                        html2canvas: { scale: 2 },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                    })
                    .output('blob');
                const pdfFile = new File([pdfBlob], `${subject || 'quotation'}.pdf`, { type: 'application/pdf' });
                formData.append('attachments', pdfFile);
            } catch (err) {
                console.error('PDF generation error:', err);
                alert('เกิดข้อผิดพลาดในการสร้าง PDF');
                setSending(false);
                return;
            }
        }

        attachedFiles.forEach((file) => {
            formData.append('attachments', file);
        });

        try {
            await axios.post(
                `${process.env.REACT_APP_API_URL}/api/quotations/${id}/send-email`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'multipart/form-data',
                    },
                }
            );
            alert('Email sent successfully');
            setShowEmailModal(false);
        } catch (err) {
            console.error('Email error:', err.response?.data || err.message);
            alert(
                err.response?.status === 404
                    ? 'ไม่พบใบเสนอราคาหรือบริการส่งอีเมลไม่พร้อมใช้งาน'
                    : err.response?.status === 401
                    ? 'ไม่ได้รับอนุญาต กรุณา login ใหม่'
                    : `เกิดข้อผิดพลาดในการส่งอีเมล: ${err.response?.data?.message || err.message}`
            );
        } finally {
            setSending(false);
        }
    };

    const handleFileChange = (e) => {
        setAttachedFiles([...e.target.files]);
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
            {modalLoading && (
                <Alert variant="info" className="text-center" style={{ fontWeight: 'bold' }}>
                    <Spinner animation="border" size="sm" /> Loading send email...
                </Alert>
            )}
            <div className="d-flex justify-content-end mb-3 gap-2 no-print" style={{ background: '#f8f9fa' }}>
                <ButtonGroup>
                    <Button variant="success" onClick={handleDownloadPDF}>
                        <i className="bi bi-file-earmark-arrow-down"></i> ดาวน์โหลด PDF
                    </Button>
                    <Button variant="primary" onClick={handlePrint}>
                        <i className="bi bi-printer"></i> พิมพ์
                    </Button>
                    <Button variant="warning" onClick={handleShowEmailModal} disabled={!quotation?.quotation_no}>
                        <i className="bi bi-envelope"></i> ส่งอีเมล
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

                <Modal show={showEmailModal} onHide={handleCloseEmailModal}>
                    <Modal.Header closeButton>
                        <Modal.Title>ส่งใบเสนอราคา</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        {sending && (
                            <Alert variant="info" className="mb-3">
                                <Spinner animation="border" size="sm" /> กำลังส่งอีเมล...
                            </Alert>
                        )}
        <div>
            <label>ถึง:</label>
            <input
                type="email"
                name="to"
                value={emailData.to}
                onChange={(e) =>
                    setEmailData((prev) => ({ ...prev, to: e.target.value }))
                }
                className="form-control mb-2"
                placeholder="ระบุอีเมลผู้รับ"
            />
        </div>
        <div>
            <label>สำเนา (Cc):</label>
            <input
                type="email"
                name="cc"
                value={emailData.cc}
                onChange={(e) =>
                    setEmailData((prev) => ({ ...prev, cc: e.target.value }))
                }
                className="form-control mb-2"
                placeholder="ใส่อีเมล Cc (คั่นด้วย , หากหลายคน)"
            />
        </div>
        <div>
            <label>ซ่อนสำเนา (Bcc):</label>
            <input
                type="email"
                name="bcc"
                value={emailData.bcc}
                onChange={(e) =>
                    setEmailData((prev) => ({ ...prev, bcc: e.target.value }))
                }
                className="form-control mb-2"
                placeholder="ใส่อีเมล Bcc (คั่นด้วย , หากหลายคน)"
            />
        </div>
        <div>
            <label>หัวข้อ:</label>
            <input
                type="text"
                name="subject"
                                value={emailData.subject}
                                onChange={(e) =>
                                    setEmailData((prev) => ({ ...prev, subject: e.target.value }))
                                }
                                className="form-control mb-2"
                                placeholder="ระบุหัวข้อ"
                            />
                        </div>
                        <div>
                            <label>ไฟล์แนบ:</label>
                            <div className="mb-2">
                                {quotation?.quotation_no && (
                                    <span style={{ color: '#007bff' }}>{`${emailData.subject}.pdf`}</span>
                                )}
                            </div>
                            <div>
                                <span>แนบไฟล์เพิ่มเติม</span>
                                <input
                                    type="file"
                                    multiple
                                    onChange={handleFileChange}
                                    className="form-control mb-2"
                                />
                            </div>
                            {attachedFiles.length > 0 && (
                                <ul>
                                    {Array.from(attachedFiles).map((file, index) => (
                                        <li key={index}>{file.name}</li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <div>
                            <label>ข้อความ:</label>
                            <textarea
                                name="message"
                                value={emailData.message}
                                onChange={(e) =>
                                    setEmailData((prev) => ({ ...prev, message: e.target.value }))
                                }
                                className="form-control mb-2"
                                placeholder="ระบุข้อความ"
                                rows="5"
                            />
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={handleCloseEmailModal}>
                            ยกเลิก
                        </Button>
                        <Button variant="primary" onClick={handleSendEmail}>
                            ส่ง
                        </Button>
                    </Modal.Footer>
                </Modal>

            </div>
        </>
    );
}
