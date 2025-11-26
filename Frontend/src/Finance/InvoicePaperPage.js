import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import InvoicePaper from './InvoicePaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup, Modal, Dropdown, Form } from 'react-bootstrap';
import html2pdf from 'html2pdf.js';
import "./InvoicePaper.css";
import useSignatureImage from './useSignatureImage';

const buildInvoiceSubject = (shortName, identifier) => {
    const cleanShort = shortName ? String(shortName).trim() : '';
    const cleanIdentifier = identifier ? String(identifier).trim() : '';

    if (cleanShort) {
        return cleanIdentifier ? `${cleanShort} Invoice - ${cleanIdentifier}` : `${cleanShort} Invoice -`;
    }
    return cleanIdentifier ? `Invoice - ${cleanIdentifier}` : 'Invoice -';
};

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

export default function InvoicePaperPage() {
    const { id } = useParams();
    const [quotation, setQuotation] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const printRef = useRef();
    const token = localStorage.getItem('token');
    const [copyType, setCopyType] = useState('original');
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [emailData, setEmailData] = useState({
        to: '',
        cc: '',
        bcc: '',
        subject: '',
        message: '',
    });
    const [attachedFiles, setAttachedFiles] = useState([]); // New state for attached files
    const [sending, setSending] = useState(false);
    const [previewLoading, setPreviewLoading] = useState(null); // 'email' | 'line'
    const [showLineModal, setShowLineModal] = useState(false);
    const [lineData, setLineData] = useState({ message: '' });
    const signatureImage = useSignatureImage();
    const [sendingLine, setSendingLine] = useState(false);
    const [lineDisabledReason, setLineDisabledReason] = useState(null);
    const [lineTargets, setLineTargets] = useState([]);
    const [lineUsers, setLineUsers] = useState([]);
    const [lineGroups, setLineGroups] = useState([]);
    const [selectedLineUserIds, setSelectedLineUserIds] = useState([]);
    const [selectedLineGroupIds, setSelectedLineGroupIds] = useState([]);
    const subjectEditedRef = useRef(false);

    useEffect(() => {
    setLoading(true);
    setError('');
    axios
        .get(`${process.env.REACT_APP_API_URL}/api/quotations/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
        .then((res) => {
            const q = { ...res.data, items: normalizeItems(res.data.items) };
            console.log('Quotation data:', q); // Log quotation data
            setQuotation(q);
            setLoading(false);

            const invoiceIdentifier = q.invoice_ref || q.quotation_no || '';
            const initialSubject = buildInvoiceSubject(q.customer_short_name, invoiceIdentifier);
            subjectEditedRef.current = false;
            // Initialize emailData with empty to field
            const initialEmailData = {
                to: '',
                cc: '',
                bcc: '',
                subject: initialSubject,
                message: '',
            };
            setEmailData(initialEmailData);

            // Fetch customer email if customer_id exists
            if (q.customer_id) {
                console.log('Fetching customer with ID:', q.customer_id); // Log customer_id
                axios
                    .get(`${process.env.REACT_APP_API_URL}/api/customers/id/${q.customer_id}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    })
                    .then((customerRes) => {
                        console.log('Customer API response:', customerRes.data);

                        // get primary email, fallback to first active, fallback empty
                        let customerEmail = '';

                        // first use API's top-level primary_email if present
                        if (customerRes.data.primary_email) {
                        customerEmail = customerRes.data.primary_email;
                        } 
                        // fallback: check emails[] array if API includes it in the future
                        else if (Array.isArray(customerRes.data.emails)) {
                        const primary = customerRes.data.emails.find(e => e.is_primary === 1 && e.is_active === 1);
                        const firstActive = customerRes.data.emails.find(e => e.is_active === 1);
                        customerEmail = primary?.email || firstActive?.email || '';
                        }

                        const computedSubject = buildInvoiceSubject(customerRes.data.short_name, invoiceIdentifier);

                        setEmailData((prev) => {
                            const updated = { ...prev, to: customerEmail };
                            if (!subjectEditedRef.current) {
                                updated.subject = computedSubject;
                            }
                            console.log('Updated emailData:', updated);
                            return updated;
                        });
                    })

                    .catch((err) => {
                        console.error('Customer fetch error:', err.response?.data || err.message);
                        // Keep to field empty for manual input
                    });
            } else {
                console.log('No customer_id found in quotation');
            }

            // Fetch company data if company_id exists
            if (q.company_id) {
                axios
                    .get(`${process.env.REACT_APP_API_URL}/api/sme_company/${q.company_id}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    })
                    .then((res2) => setCompany(res2.data))
                    .catch((err) => {
                        console.error('Company fetch error:', err);
                        setCompany(null);
                    });
            }
        })
        .catch((err) => {
            console.error('Quotation fetch error:', err.response?.data || err.message);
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
        if (!printRef.current) return;
        const node = printRef.current;
        // Apply tighter layout for html2pdf rendering to avoid blank trailing page
        node.classList.add('pdf-export');
        setTimeout(() => {
            html2pdf()
                .from(node)
                .set({
                    margin: [0, 0, 0, 0],
                    filename: `${quotation?.invoice_ref || 'quotation'}.pdf`,
                    html2canvas: { scale: 2 },
                    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                    pagebreak: { mode: ['css'] }
                })
                .save()
                .finally(() => {
                    node.classList.remove('pdf-export');
                });
        }, 0);
    };

    const generateInvoicePdfFile = async (fileLabel = 'invoice.pdf') => {
        if (!printRef.current) {
            throw new Error('Invoice preview is not ready for PDF generation.');
        }

        const targetName = fileLabel.endsWith('.pdf') ? fileLabel : `${fileLabel}.pdf`;
        // Apply tighter layout while rendering the PDF blob
        const node = printRef.current;
        node.classList.add('pdf-export');
        try {
            const pdfBlob = await html2pdf()
                .from(node)
                .set({
                    margin: [0, 0, 0, 0],
                    filename: targetName,
                    html2canvas: { scale: 2 },
                    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                    pagebreak: { mode: ['css'] }
                })
                .output('blob');

            return new File([pdfBlob], targetName, { type: 'application/pdf' });
        } finally {
            node.classList.remove('pdf-export');
        }
    };

    const handleShowEmailModal = async () => {
        if (!quotation?.invoice_ref) {
            alert('Please create an invoice before sending email');
            return;
        }
        setPreviewLoading('email');
        try {
            const response = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/invoices/${id}/email-preview`,
                {
                    quotation: {
                        invoice_ref: quotation.invoice_ref,
                        quotation_no: quotation.quotation_no,
                        customer_name: quotation.customer_name || quotation.contact_name || '',
                        total: quotation.total,
                        due_date: quotation.due_date,
                    },
                    company: company || {},
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            console.log('Email preview response:', response.data);
            // Optional: Strip HTML tags for plain text (uncomment if needed)
            // const plainText = response.data.body.replace(/<[^>]+>/g, '').replace(/\n/g, ' ').trim();
            setEmailData((prev) => ({
                ...prev,
                message: response.data.body || '', // Use body instead of message
            }));
            setShowEmailModal(true);
        } catch (err) {
            console.error('Email preview error:', {
                status: err.response?.status,
                data: err.response?.data,
                message: err.message,
            });
            setEmailData((prev) => ({ ...prev, message: '' }));
        }
        setPreviewLoading(null);
    };

    const fetchLineRecipientOptions = async (headers) => {
        try {
            const [userResponse, groupResponse] = await Promise.all([
                axios.get(`${process.env.REACT_APP_API_URL}/api/linkuser/line-users`, { headers }),
                axios.get(`${process.env.REACT_APP_API_URL}/api/linegroup/destinations`, { headers }),
            ]);
            const users = Array.isArray(userResponse.data) ? userResponse.data : [];
            setLineUsers(users);

            const rawGroupItems = Array.isArray(groupResponse.data?.items)
                ? groupResponse.data.items
                : Array.isArray(groupResponse.data)
                    ? groupResponse.data
                    : [];
            const groups = rawGroupItems.filter(
                (item) => item && (item.type === 'group' || item.type === 'room')
            );
            setLineGroups(groups);
        } catch (err) {
            console.error(
                'Failed to fetch LINE recipients:',
                err.response?.data || err.message || err
            );
            setLineUsers([]);
            setLineGroups([]);
        }
    };

    const handleShowLineModal = async () => {
        if (!quotation?.invoice_ref) {
            alert('Please create an invoice before sending via LINE');
            return;
        }
        setPreviewLoading('line');
        try {
            const headers = { Authorization: `Bearer ${token}` };
            const response = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/invoices/${id}/line-preview`,
                {},
                { headers }
            );
            setLineDisabledReason(null);
            setLineData({ message: response.data?.message || '' });
            setLineTargets(Array.isArray(response.data?.targets) ? response.data.targets : []);
            // Load available users/groups
            await fetchLineRecipientOptions(headers);

            // Attempt to preselect customer's LINE user ID(s)
            let defaultUserIds = [];
            try {
                if (quotation?.customer_id) {
                    const customerRes = await axios.get(
                        `${process.env.REACT_APP_API_URL}/api/customers/id/${quotation.customer_id}`,
                        { headers }
                    );
                    const customer = customerRes.data || {};
                    const possibleIds = [
                        customer.line_user_id,
                        customer.line_userid,
                        customer.line_user,
                        customer.lineId,
                        customer.line_id,
                        customer.lineUserId,
                        customer.line,
                        customer.line_uid,
                    ].filter(Boolean);
                    // Also check nested shapes
                    if (customer.line_user && typeof customer.line_user === 'object') {
                        if (customer.line_user.user_id) possibleIds.push(customer.line_user.user_id);
                        if (customer.line_user.id) possibleIds.push(customer.line_user.id);
                    }
                    // Normalize and dedupe
                    defaultUserIds = [...new Set(possibleIds.map(String))];
                }
            } catch (e) {
                console.warn('Unable to prefetch customer LINE user id:', e.response?.data || e.message);
            }

            setSelectedLineUserIds(defaultUserIds);
            setSelectedLineGroupIds([]);
            setShowLineModal(true);
        } catch (err) {
            console.error('LINE preview error:', {
                status: err.response?.status,
                data: err.response?.data,
                message: err.message,
            });
            const apiMessage = err.response?.data?.error || 'Unable to generate LINE message preview';
            alert(apiMessage);
            if (err.response?.status === 503) {
                setLineDisabledReason(apiMessage);
            }
            setLineData({ message: '' });
        } finally {
            setPreviewLoading(null);
        }
    };

    const handleCloseLineModal = () => {
        setShowLineModal(false);
        setLineTargets([]);
        setSelectedLineUserIds([]);
        setSelectedLineGroupIds([]);
    };

    const handleLineMessageChange = (e) => {
        setLineData({ message: e.target.value });
    };

    // Recipient selection handled via dropdown checkboxes

    const handleSendLine = async () => {
        const message = (lineData.message || '').trim();
        if (!message) {
            alert('Please enter a message before sending via LINE');
            return;
        }
        setSendingLine(true);
        try {
            const baseLabel = quotation?.invoice_ref || quotation?.quotation_no || 'invoice';
            const pdfFile = await generateInvoicePdfFile(baseLabel);
            const formData = new FormData();
            formData.append('message', message);
            formData.append('invoice_pdf', pdfFile);
            const manualList = [...selectedLineUserIds, ...selectedLineGroupIds].filter(Boolean);
            if (manualList.length > 0) {
              formData.append('manual_line_ids', JSON.stringify([...new Set(manualList)]));
            }
            await axios.post(
                `${process.env.REACT_APP_API_URL}/api/invoices/${id}/send-line`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'multipart/form-data',
                    },
                }
            );
            alert('LINE message sent successfully');
            setLineTargets([]);
            setSelectedLineUserIds([]);
            setSelectedLineGroupIds([]);
            setShowLineModal(false);
        } catch (err) {
            console.error('LINE send error:', err.response?.data || err.message);
            alert(err.response?.data?.error || err.message || 'Failed to send LINE message');
        } finally {
            setSendingLine(false);
        }
    };

    const handleCloseEmailModal = () => {
        setShowEmailModal(false);
        setAttachedFiles([]); // Reset attached files when closing modal
    };

    const handleSendEmail = async () => {
  const { to, subject } = emailData;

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
  // Ensure we send the most up-to-date edited HTML from the editor
  const latestHtml = (messageRef.current?.innerHTML ?? emailData.message ?? '').replace(
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    ''
  );
  formData.append('body', latestHtml);

  // Generate PDF attachment from invoice
  try {
    const pdfFile = await generateInvoicePdfFile(subject || 'invoice');
    formData.append('attachments', pdfFile);
  } catch (err) {
    console.error('PDF generation error:', err);
    alert('Failed to generate PDF');
    setSending(false);
    return;
  }

  // Add any manually attached files
  attachedFiles.forEach((file) => {
    formData.append('attachments', file);
  });

  try {
    await axios.post(
      `${process.env.REACT_APP_API_URL}/api/invoices/${id}/send-email`,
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
        ? 'ไม่พบใบแจ้งหนี้หรือบริการส่งอีเมลไม่พร้อมใช้งาน'
        : err.response?.status === 401
        ? 'ไม่ได้รับอนุญาต กรุณา login ใหม่'
        : `เกิดข้อผิดพลาดในการส่งอีเมล: ${err.response?.data?.message || err.message}`
    );
  } finally {
    setSending(false);
  }
};

const [showToolbar, setShowToolbar] = useState(false);
const messageRef = useRef(null);

// Keep editor content in sync without resetting caret
useEffect(() => {
  const editor = messageRef.current;
  if (!editor) return;
  const stateHtml = emailData.message || '';
  const isFocused = document.activeElement === editor;
  if (!isFocused && editor.innerHTML !== stateHtml) {
    editor.innerHTML = stateHtml;
  }
}, [showEmailModal, emailData.message]);

const applyCommand = (command, value = null) => {
    if (!messageRef.current) return;

    messageRef.current.focus();
    const selection = window.getSelection();

    // Ensure a valid selection or create one
    if (!selection.rangeCount || selection.toString().length === 0) {
        const range = document.createRange();
        const textNode = document.createTextNode('\u00A0');
        messageRef.current.appendChild(textNode);
        range.selectNodeContents(textNode);
        selection.removeAllRanges();
        selection.addRange(range);
    }

    try {
        document.execCommand(command, false, value);

        // Normalize bold tags
        messageRef.current.querySelectorAll('b, strong').forEach((el) => {
            el.style.fontSize = 'inherit';
        });
    } catch (err) {
        console.error(`Error applying command ${command}:`, err);
    }

    // Update emailData
    const sanitizedContent = messageRef.current.innerHTML.replace(
        /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
        ''
    );
    setEmailData((prev) => ({
        ...prev,
        message: sanitizedContent,
    }));
};

const handleInputChange = (e) => {
  const html = (e.currentTarget?.innerHTML ?? messageRef.current?.innerHTML ?? '').replace(
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    ''
  );
  setEmailData((prev) => ({ ...prev, message: html }));
};

const handleFileChange = (e) => {
  setAttachedFiles([...e.target.files]);
};
    if (loading) {
        return (
            <div className="p-5 text-center">
                <Spinner animation="border" /> <span className="ms-2">Loading...</span>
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
            {previewLoading && (
                <Alert variant="info" className="text-center" style={{ fontWeight: 'bold' }}>
                    <Spinner animation="border" size="sm" />{' '}
                    {previewLoading === 'line' ? 'Preparing LINE preview...' : 'Preparing email preview...'}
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
                    <Button
                        variant="info"
                        onClick={handleShowLineModal}
                        disabled={!quotation?.invoice_ref || previewLoading === 'line' || Boolean(lineDisabledReason)}
                        title={lineDisabledReason || undefined}
                    >
                        <i className="bi bi-chat-dots"></i> LINE
                    </Button>
                    <Button variant="warning" onClick={handleShowEmailModal} disabled={!quotation?.invoice_ref || previewLoading === 'email'}>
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
                <InvoicePaper
                    quotation={quotation || {}}
                    items={quotation?.items || []}
                    company={company || {}}
                    mode="print"
                    copyType={copyType}
                    
                />
            </div>

            {/* Email Modal */}
            <Modal show={showEmailModal} onHide={handleCloseEmailModal}>
            <Modal.Header closeButton>
                <Modal.Title>Send</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {sending && (
                <Alert variant="info" className="mb-3">
                    <Spinner animation="border" size="sm" /> Sending email...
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
                onChange={(e) => {
                    subjectEditedRef.current = true;
                    setEmailData((prev) => ({ ...prev, subject: e.target.value }));
                }}
                    className="form-control mb-2"
                    placeholder="Set subject"
                />
                </div>
                <div>
                <label>Attached files:</label>
                <div className="mb-2">
                    {quotation?.quotation_no && (
                    <span style={{ color: '#007bff' }}>{`${emailData.subject}.pdf`}</span>
                    )}
                </div>
                <div>
                    <span>Attach more files</span>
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
            <label>Add message that want to send...</label>
            <div
                contentEditable
                suppressContentEditableWarning={true}
                name="message"
                onInput={handleInputChange}
                className="form-control mb-2"
                style={{
                minHeight: '100px',
                border: '1px solid #ced4da',
                padding: '8px',
                fontSize: '16px',
                fontFamily: 'Arial, sans-serif',
                lineHeight: '1.5',
                whiteSpace: 'pre-line',
                outline: 'none',
                boxSizing: 'border-box',
                }}
                placeholder="Add message here..."
                ref={messageRef}
            ></div>
            <div className="mb-2">
                <button
                onClick={() => {
                    setShowToolbar(!showToolbar);
                    if (messageRef.current) messageRef.current.focus();
                }}
                style={{
                    fontSize: '16px',
                    textDecoration: 'underline',
                    padding: '2px 8px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                }}
                >
                A
                </button>
                {showToolbar && (
                <div
                    className="editor-toolbar"
                    style={{
                    display: 'flex',
                    gap: '5px',
                    padding: '5px',
                    background: '#f8f9fa',
                    border: '1px solid #ced4da',
                    borderRadius: '4px',
                    marginTop: '5px',
                    }}
                >
                    <button
                    onClick={() => applyCommand('bold')}
                    style={{
                        fontWeight: 'bold',
                        padding: '5px 10px',
                        background: '#fff',
                        border: '1px solid #ced4da',
                        borderRadius: '4px',
                    }}
                    >
                    B
                    </button>
                    <button
                    onClick={() => applyCommand('italic')}
                    style={{
                        fontStyle: 'italic',
                        padding: '5px 10px',
                        background: '#fff',
                        border: '1px solid #ced4da',
                        borderRadius: '4px',
                    }}
                    >
                    I
                    </button>
                    <button
                    onClick={() => applyCommand('underline')}
                    style={{
                        textDecoration: 'underline',
                        padding: '5px 10px',
                        background: '#fff',
                        border: '1px solid #ced4da',
                        borderRadius: '4px',
                    }}
                    >
                    U
                    </button>
                    <button
                    onClick={() => applyCommand('insertUnorderedList')}
                    style={{
                        padding: '5px 10px',
                        background: '#fff',
                        border: '1px solid #ced4da',
                        borderRadius: '4px',
                    }}
                    >
                    •
                    </button>
                    <select
                    onChange={(e) => applyCommand('fontSize', e.target.value)}
                    style={{ padding: '5px', borderRadius: '4px' }}
                    defaultValue="3"
                    >
                    <option value="1">10px</option>
                    <option value="2">12px</option>
                    <option value="3">16px</option>
                    <option value="4">18px</option>
                    <option value="5">24px</option>
                    <option value="6">32px</option>
                    <option value="7">36px</option>
                    </select>
                </div>
                )}
            </div>
            </div>
            </Modal.Body>
            <Modal.Footer style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button variant="secondary" onClick={handleCloseEmailModal}>
                Cancel
                </Button>
                <Button variant="primary" onClick={handleSendEmail}>
                Send
                </Button>
            </Modal.Footer>
            </Modal>
            {/* LINE Modal */}
            <Modal show={showLineModal} onHide={handleCloseLineModal}>
                <Modal.Header closeButton>
                    <Modal.Title>Send via LINE</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {sendingLine && (
                        <Alert variant="info" className="mb-3">
                            <Spinner animation="border" size="sm" /> Sending via LINE...
                        </Alert>
                    )}
                    {lineTargets.length > 0 && (
                        <div className="mb-3">
                            <label>Recipients</label>
                            <ul className="list-unstyled small mb-0">
                                {lineTargets.map((target, idx) => {
                                    const key = `${target.source || 'manual'}:${target.peerId || idx}`;
                                    return (
                                        <li key={key}>
                                            <span className="fw-semibold">{target.label || target.peerId || 'Unknown recipient'}</span>
                                            {target.peerId && target.peerId !== target.label && (
                                                <span className="text-muted"> ({target.peerId})</span>
                                            )}
                                            {target.source && (
                                                <span className="text-muted"> (source: {target.source})</span>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}
                    {/* Unified recipient dropdown for users and groups */}
                    <div className="mb-3">
                        <label>Select Additional Recipients</label>
                        <div>
                            <Dropdown autoClose="outside">
                                <Dropdown.Toggle variant="outline-secondary" id="line-recipient-dropdown">
                                    {(() => {
                                        const count = selectedLineUserIds.length + selectedLineGroupIds.length;
                                        return count > 0 ? `Selected ${count}` : 'Choose recipients...';
                                    })()}
                                </Dropdown.Toggle>
                                <Dropdown.Menu style={{ maxHeight: 300, overflowY: 'auto', minWidth: 320 }}>
                                    <div className="px-3 py-2 text-muted" style={{ fontSize: 12 }}>Users</div>
                                    {lineUsers.length === 0 && (
                                        <div className="px-3 text-muted" style={{ fontSize: 12 }}>No linked LINE users</div>
                                    )}
                                    {lineUsers.map((user) => {
                                        const id = user.user_id;
                                        const label = user.display_name || id;
                                        const checked = selectedLineUserIds.includes(id);
                                        return (
                                            <Dropdown.Item as="div" key={`user-${id}`} className="px-3 py-1">
                                                <Form.Check
                                                    type="checkbox"
                                                    id={`line-user-${id}`}
                                                    label={label}
                                                    checked={checked}
                                                    onChange={() => {
                                                        setSelectedLineUserIds((prev) =>
                                                            prev.includes(id)
                                                                ? prev.filter((v) => v !== id)
                                                                : [...prev, id]
                                                        );
                                                    }}
                                                />
                                            </Dropdown.Item>
                                        );
                                    })}
                                    <Dropdown.Divider />
                                    <div className="px-3 py-2 text-muted" style={{ fontSize: 12 }}>Groups</div>
                                    {lineGroups.length === 0 && (
                                        <div className="px-3 text-muted" style={{ fontSize: 12 }}>No LINE groups</div>
                                    )}
                                    {lineGroups.map((group) => {
                                        const id = group.id;
                                        const label = group.label || id;
                                        const checked = selectedLineGroupIds.includes(id);
                                        return (
                                            <Dropdown.Item as="div" key={`group-${id}`} className="px-3 py-1">
                                                <Form.Check
                                                    type="checkbox"
                                                    id={`line-group-${id}`}
                                                    label={label}
                                                    checked={checked}
                                                    onChange={() => {
                                                        setSelectedLineGroupIds((prev) =>
                                                            prev.includes(id)
                                                                ? prev.filter((v) => v !== id)
                                                                : [...prev, id]
                                                        );
                                                    }}
                                                />
                                            </Dropdown.Item>
                                        );
                                    })}
                                </Dropdown.Menu>
                            </Dropdown>
                        </div>
                        {(selectedLineUserIds.length > 0 || selectedLineGroupIds.length > 0) && (
                            <div className="mt-2">
                                <div className="small text-muted mb-1">Selected recipients</div>
                                <ul className="list-unstyled small mb-0">
                                    {selectedLineUserIds.map((userId) => {
                                        const user = lineUsers.find((u) => u.user_id === userId);
                                        const display = user?.display_name || userId;
                                        return (
                                            <li key={`sel-user:${userId}`}>
                                                <span className="fw-semibold">{display}</span>
                                                {display !== userId && <span className="text-muted"> ({userId})</span>}
                                                <span className="text-muted"> (user)</span>
                                            </li>
                                        );
                                    })}
                                    {selectedLineGroupIds.map((groupId) => {
                                        const group = lineGroups.find((g) => g.id === groupId);
                                        const display = group?.label || groupId;
                                        return (
                                            <li key={`sel-group:${groupId}`}>
                                                <span className="fw-semibold">{display}</span>
                                                {display !== groupId && <span className="text-muted"> ({groupId})</span>}
                                                <span className="text-muted"> (group)</span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </div>
                    
                    <div className="mb-3">
                        <label>Message</label>
                        <textarea
                            className="form-control"
                            rows={6}
                            value={lineData.message}
                            onChange={handleLineMessageChange}
                            placeholder="Add message for LINE..."
                        />
                    </div>
                    <small className="text-muted">Invoice PDF will be generated automatically.</small>
                </Modal.Body>
                <Modal.Footer style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button variant="secondary" onClick={handleCloseLineModal}>
                        Cancel
                    </Button>
                    <Button variant="success" onClick={handleSendLine} disabled={sendingLine}>
                        Send LINE
                    </Button>
                </Modal.Footer>
            </Modal>

        </>
        );
}

