import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import InvoicePaper from './InvoicePaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup, Modal } from 'react-bootstrap';
import html2pdf from 'html2pdf.js';
import "./InvoicePaper.css";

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
        subject: '',
        message: '',
    });
    const [attachedFiles, setAttachedFiles] = useState([]); // New state for attached files
    const [sending, setSending] = useState(false);
    const [previewLoading, setPreviewLoading] = useState(null); // 'email' | 'line'
    const [showLineModal, setShowLineModal] = useState(false);
    const [lineData, setLineData] = useState({ message: '' });
    const [sendingLine, setSendingLine] = useState(false);
    const [lineDisabledReason, setLineDisabledReason] = useState(null);
    const [lineTargets, setLineTargets] = useState([]);
    const [lineManualIds, setLineManualIds] = useState('');
    const [lineManualInput, setLineManualInput] = useState('');
    const [lineAttachments, setLineAttachments] = useState([]);
    const manualLineList = React.useMemo(
        () =>
            lineManualIds
                .split(/[\n,]/)
                .map((s) => s.trim())
                .filter(Boolean),
        [lineManualIds]
    );

    useEffect(() => {
    setLoading(true);
    setError('');
    axios
        .get(`${process.env.REACT_APP_API_URL}/api/quotations/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
        .then((res) => {
            const q = { ...res.data, items: res.data.items || [] };
            console.log('Quotation data:', q); // Log quotation data
            setQuotation(q);
            setLoading(false);

            // Initialize emailData with empty to field
            const initialEmailData = {
                to: '',
                subject: `Invoice ${q.invoice_ref || q.quotation_no || ''}`.trim(),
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


                        setEmailData((prev) => {
                            const updated = { ...prev, to: customerEmail };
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

        html2pdf()
            .from(node)
            .set({
                margin: [0, 0, 0, 0],
                filename: `${quotation?.invoice_ref || 'quotation'}.pdf`,
                html2canvas: { scale: 2 },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                pagebreak: { mode: ['css', 'legacy'] }
            })
            .save();
    };

    const generateInvoicePdfFile = async (fileLabel = 'invoice.pdf') => {
        if (!printRef.current) {
            throw new Error('Invoice preview is not ready for PDF generation.');
        }

        const targetName = fileLabel.endsWith('.pdf') ? fileLabel : `${fileLabel}.pdf`;
        const pdfBlob = await html2pdf()
            .from(printRef.current)
            .set({
                margin: [0, 0, 0, 0],
                filename: targetName,
                html2canvas: { scale: 2 },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            })
            .output('blob');

        return new File([pdfBlob], targetName, { type: 'application/pdf' });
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

    const handleShowLineModal = async () => {
        if (!quotation?.invoice_ref) {
            alert('Please create an invoice before sending via LINE');
            return;
        }
        setPreviewLoading('line');
        try {
            const response = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/invoices/${id}/line-preview`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setLineDisabledReason(null);
            setLineData({ message: response.data?.message || '' });
            setLineTargets(Array.isArray(response.data?.targets) ? response.data.targets : []);
            setLineManualIds('');
            setLineManualInput('');
            setLineAttachments(Array.isArray(response.data?.attachments) ? response.data.attachments : []);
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
            setLineAttachments([]);
        } finally {
            setPreviewLoading(null);
        }
    };

    const handleCloseLineModal = () => {
        setShowLineModal(false);
        setLineManualIds('');
        setLineTargets([]);
        setLineManualInput('');
        setLineAttachments([]);
    };

    const handleLineMessageChange = (e) => {
        setLineData({ message: e.target.value });
    };

    const handleAddManualLine = () => {
        const candidate = lineManualInput.trim();
        if (!candidate) {
            return;
        }
        if (manualLineList.includes(candidate)) {
            setLineManualInput('');
            return;
        }
        const updated = [...manualLineList, candidate];
        setLineManualIds(updated.join('\n'));
        setLineManualInput('');
    };

    const handleManualLineKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddManualLine();
        }
    };

    const handleRemoveManualLine = (target) => {
        const updated = manualLineList.filter((item) => item !== target);
        setLineManualIds(updated.join('\n'));
    };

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
            if (manualLineList.length > 0) {
              formData.append('manual_line_ids', JSON.stringify(manualLineList));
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
            setLineManualIds('');
            setLineManualInput('');
            setLineTargets([]);
            setLineAttachments([]);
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
  const { to, subject, message } = emailData;

  if (!to) {
    alert('Please enter recipient email');
    return;
  }

  setSending(true);

  const formData = new FormData();
  formData.append('to', to);
  formData.append('subject', subject);
  formData.append('body', message); // 👈 send Gemini preview (or edited) body directly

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
  const { name } = e.target;
  if (name === 'message') {
    const value = messageRef.current.innerHTML.replace(
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      ''
    );
    setEmailData((prev) => ({ ...prev, message: value }));
  }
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
                <label>To:</label>
                <input
                    type="email"
                    name="to"
                    value={emailData.to}
                    onChange={(e) =>
                    setEmailData((prev) => ({ ...prev, to: e.target.value }))
                    }
                    className="form-control mb-2"
                    placeholder="Set an email"
                />
                </div>
                <div>
                <label>Subject:</label>
                <input
                    type="text"
                    name="subject"
                    value={emailData.subject}
                    onChange={(e) =>
                    setEmailData((prev) => ({ ...prev, subject: e.target.value }))
                    }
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
                outline: 'none',
                boxSizing: 'border-box',
                }}
                placeholder="Add message here..."
                ref={messageRef}
                dangerouslySetInnerHTML={{ __html: emailData.message || '' }}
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
                    {lineAttachments.length > 0 && (
                        <div className="mb-3">
                            <label>Attachments</label>
                            <ul className="list-unstyled small mb-0">
                                {lineAttachments.map((attachment, idx) => {
                                    const key = attachment.fileName || attachment.displayName || idx;
                                    const primaryLabel = attachment.displayName || attachment.label || attachment.fileName || `Attachment ${idx + 1}`;
                                    return (
                                        <li key={key} className="border rounded px-2 py-1 mb-1">
                                            <div className="fw-semibold">{primaryLabel}</div>
                                            {attachment.label && attachment.label !== primaryLabel && (
                                                <div className="text-muted">{attachment.label}</div>
                                            )}
                                            {attachment.url ? (
                                                <a href={attachment.url} target="_blank" rel="noopener noreferrer">
                                                    Open
                                                </a>
                                            ) : (
                                                attachment.willGenerate && (
                                                    <div className="text-muted">Generated when sending</div>
                                                )
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}
                    <div className="mb-3">
                        <label>Add LINE usernames or IDs</label>
                        <div className="d-flex gap-2">
                            <input
                                type="text"
                                className="form-control"
                                value={lineManualInput}
                                onChange={(e) => setLineManualInput(e.target.value)}
                                onKeyDown={handleManualLineKeyDown}
                                placeholder="Enter LINE username and press Enter"
                            />
                            <Button variant="outline-primary" onClick={handleAddManualLine}>
                                Add
                            </Button>
                        </div>
                        {manualLineList.length > 0 && (
                            <ul className="list-unstyled small mt-2 mb-0">
                                {manualLineList.map((item) => (
                                    <li key={item} className="d-flex align-items-center justify-content-between border rounded px-2 py-1 mb-1">
                                        <span className="me-2">{item}</span>
                                        <Button
                                            variant="link"
                                            className="p-0 text-danger"
                                            onClick={() => handleRemoveManualLine(item)}
                                        >
                                            Remove
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <small className="text-muted">Manual usernames or IDs will be included along with detected recipients.</small>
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
                    <small className="text-muted">Invoice PDF attachment will be generated automatically when sending.</small>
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
