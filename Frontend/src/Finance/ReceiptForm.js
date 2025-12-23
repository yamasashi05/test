import React, { useState, useEffect, useMemo } from 'react';
import {
    Form, Button, FloatingLabel, Row, Col, Card, Nav, Badge,
    OverlayTrigger, Tooltip, Spinner, Alert
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import Select from 'react-select';

// Lightweight i18n (EN/TH) synced with Sidebar.js
const I18N = {
    th: {
        formTitle: 'ฟอร์มบันทึกใบเสร็จรับเงิน',
        invoiceRef: 'เลขที่ใบแจ้งหนี้',
        total: 'ยอดรวม',
        paidForType: 'ยอดที่ชำระแล้ว',
        remaining: 'ยอดค้างชำระ',
        selectInvoiceTitle: 'เลือกใบแจ้งหนี้',
        selectInvoiceDesc: 'กรุณาเลือกใบแจ้งหนี้เพื่อสร้างใบเสร็จ',
        selectInvoicePlaceholder: 'ค้นหาใบแจ้งหนี้...',
        emptyPrompt: '🧾 กรุณากดปุ่ม ➕ เพื่อสร้างใบเสร็จใหม่ก่อน',
        createReceipt: 'สร้างใบเสร็จ',
        receiptDate: '📅 วันที่ออกใบเสร็จ',
        paymentDate: '📆 วันที่รับเงิน',
        selectTypesToCreate: 'เลือกประเภทใบเสร็จที่ต้องการสร้าง',
        type_RI: 'RI - ใบรับเงิน',
        type_RE: 'RE - ใบเสร็จรับเงิน',
        type_TAX: 'TAX - ใบกำกับภาษี',
        paymentMethod: '💳 รูปแบบการชำระเงิน',
        pay_transfer: 'โอน',
        pay_cash: 'เงินสด',
        pay_cheque: 'เช็ค',
        bankAccount: '🏦 เข้าบัญชี (ถ้ามี)',
        bankAccountNoData: 'ยังไม่มีบัญชีธนาคารของบริษัทนี้',
        bankAccountLoadError: 'ไม่สามารถโหลดบัญชีธนาคารได้',
        bankAccountLoading: 'กำลังโหลดบัญชีธนาคาร...',
        invoiceItems: 'รายการสินค้า/บริการในใบแจ้งหนี้',
        th_index: '#',
        th_code: 'รหัสสินค้า',
        th_desc: 'รายละเอียด',
        th_qty: 'จำนวน',
        th_wht: 'WHT',
        th_unitPrice: 'ราคาต่อหน่วย',
        th_discount: 'ส่วนลด',
        th_vat: 'VAT',
        th_totalBaht: 'รวม (บาท)',
        payAmount: '💰 ยอดชำระเงิน (บาท)',
        amountInvalid: 'กรุณาระบุยอดชำระให้ถูกต้อง',
        attachProof: '📎 แนบหลักฐานการชำระเงิน',
        viewOldAttach: 'ดูไฟล์แนบเดิม',
        note: '📝 หมายเหตุเพิ่มเติม',
        autoPaymentDetailHint: 'ข้อความจะแสดงใน Payment Detail อัตโนมัติ',
        btnDelete: 'ลบ',
        btnCancel: 'ยกเลิก',
        btnSave: 'บันทึกใบเสร็จ',
        btnUpdate: 'แก้ไขใบเสร็จ',
        loadError: 'เกิดข้อผิดพลาดในการโหลดข้อมูล',
        deleteConfirmTitle: 'คุณแน่ใจหรือไม่?',
        deleteConfirmText: 'การลบใบเสร็จนี้จะไม่สามารถย้อนกลับได้',
        deleteConfirmYes: 'ลบเลย',
        deleteConfirmNo: 'ยกเลิก',
        deleteSuccess: 'ลบเรียบร้อยแล้ว',
        deleteFail: 'ลบไม่สำเร็จ',
        saveSuccess: 'สำเร็จ',
        saveSuccessHtmlPrefix: 'สร้างใบเสร็จ:',
        saveFail: 'ไม่สามารถบันทึกได้',
    },
    en: {
        formTitle: 'Receipt Form',
        invoiceRef: 'Invoice Ref',
        total: 'Total',
        paidForType: 'Paid',
        remaining: 'Remaining',
        selectInvoiceTitle: 'Select Invoice',
        selectInvoiceDesc: 'Please select an invoice to create receipt',
        selectInvoicePlaceholder: 'Search invoice...',
        emptyPrompt: '🧾 Click ➕ to create a receipt first',
        createReceipt: 'Create Receipt',
        receiptDate: '📅 Receipt Date',
        paymentDate: '📆 Payment Date',
        selectTypesToCreate: 'Select receipt types to create',
        type_RI: 'RI - Receipt',
        type_RE: 'RE - Official Receipt',
        type_TAX: 'TAX - Tax Invoice',
        paymentMethod: '💳 Payment Method',
        pay_transfer: 'Transfer',
        pay_cash: 'Cash',
        pay_cheque: 'Cheque',
        bankAccount: '🏦 To Bank Account (optional)',
        bankAccountNoData: 'No bank accounts set for this company',
        bankAccountLoadError: 'Unable to load bank accounts',
        bankAccountLoading: 'Loading bank accounts...',
        invoiceItems: 'Invoice Items',
        th_index: '#',
        th_code: 'Product Code',
        th_desc: 'Description',
        th_qty: 'Qty',
        th_wht: 'WHT',
        th_unitPrice: 'Unit Price',
        th_discount: 'Discount',
        th_vat: 'VAT',
        th_totalBaht: 'Total (THB)',
        payAmount: '💰 Payment Amount (THB)',
        amountInvalid: 'Please enter a valid amount',
        attachProof: '📎 Attach payment proof',
        viewOldAttach: 'View existing attachment',
        note: '📝 Additional note',
        autoPaymentDetailHint: 'This message will appear in Payment Detail automatically',
        btnDelete: 'Delete',
        btnCancel: 'Cancel',
        btnSave: 'Save Receipt',
        btnUpdate: 'Update Receipt',
        loadError: 'Failed to load data',
        deleteConfirmTitle: 'Are you sure?',
        deleteConfirmText: 'Deleting this receipt cannot be undone',
        deleteConfirmYes: 'Delete',
        deleteConfirmNo: 'Cancel',
        deleteSuccess: 'Deleted successfully',
        deleteFail: 'Delete failed',
        saveSuccess: 'Success',
        saveSuccessHtmlPrefix: 'Created receipts:',
        saveFail: 'Unable to save',
    }
};

const isTransferMethod = (method) => {
    if (!method) return false;
    const normalized = String(method).trim().toLowerCase();
    return normalized === 'โอน'
        || normalized === 'transfer'
        || normalized.includes('โอน')
        || normalized.includes('transfer');
};

const formatThaiDate = (isoDate) => {
    if (!isoDate) return '';
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return '';
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const year = parsed.getFullYear() + 543;
    return `${day}/${month}/${year}`;
};

const formatCurrencyTh = (value) => {
    const numValue = Number(value);
    if (!Number.isFinite(numValue)) return '';
    return numValue.toLocaleString('th-TH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
};

function ReceiptForm({ invoiceId: propInvoiceId, onSuccess, onClose, companyId, teamId, initialReceiptRef = null }) {
    const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
    useEffect(() => {
        const handleLang = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
        const handleStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
        window.addEventListener('language-changed', handleLang);
        window.addEventListener('storage', handleStorage);
        return () => {
            window.removeEventListener('language-changed', handleLang);
            window.removeEventListener('storage', handleStorage);
        };
    }, []);
    const t = (k) => (I18N[language] && I18N[language][k]) || I18N.th[k] || k;
    const [invoiceId, setInvoiceId] = useState(propInvoiceId);
    const [allInvoices, setAllInvoices] = useState([]);
    const [invoice, setInvoice] = useState(null);
    const [receipts, setReceipts] = useState([]);
    const [activeReceiptIndex, setActiveReceiptIndex] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const current = receipts[activeReceiptIndex];
    const [companyBanks, setCompanyBanks] = useState({});
    const [bankOptionsLoading, setBankOptionsLoading] = useState(false);
    const [bankOptionsError, setBankOptionsError] = useState('');
    const token = localStorage.getItem('token');
    const markInvoicePaid = async () => {
        if (!invoiceId) return;
        try {
            await axios.put(
                `${process.env.REACT_APP_API_URL}/api/invoices/${invoiceId}/status`,
                { status: 'paid' },
                { headers: { Authorization: `Bearer ${token}` } }
            );
        } catch (err) {
            console.error('Failed to set invoice as paid', err);
        }
    };
    const transformReceipts = (list = []) => (list || []).map(r => ({
        ...r,
        receipt_date: r.receipt_date?.slice(0, 10) || '',
        payment_date: r.payment_date?.slice(0, 10) || '',
        attachment: null,
        attachment_url: r.attachment ? `${process.env.REACT_APP_API_URL}/${r.attachment}` : null
    }));
    const isTransferPayment = useMemo(() => isTransferMethod(current?.payment_method), [current?.payment_method]);
    const companyIdsForBank = useMemo(() => {
        const ids = new Set();
        const pushId = (val) => {
            if (val === null || typeof val === 'undefined') return;
            const normalized = String(val).trim();
            if (!normalized || normalized.toLowerCase() === 'null') return;
            ids.add(normalized);
        };
        pushId(companyId);
        if (invoice) {
            pushId(invoice.company_id);
            pushId(invoice.companyId);
            if (Array.isArray(invoice.company_ids)) invoice.company_ids.forEach(pushId);
            if (Array.isArray(invoice.companyIds)) invoice.companyIds.forEach(pushId);
            if (invoice.company) {
                pushId(invoice.company.id);
                pushId(invoice.company.company_id);
            }
            if (Array.isArray(invoice.companies)) {
                invoice.companies.forEach(comp => {
                    pushId(comp?.id);
                    pushId(comp?.company_id);
                });
            }
        }
        return Array.from(ids);
    }, [companyId, invoice]);
    const bankOptions = useMemo(() => {
        return companyIdsForBank.flatMap(id => {
            const list = companyBanks[id] || [];
            return list.map((bank, idx) => {
                if (bank == null) {
                    return {
                        key: `${id}-${idx}`,
                        value: '',
                        label: '',
                    };
                }
                const isPrimitiveBank = typeof bank === 'string' || typeof bank === 'number';
                const primitiveText = isPrimitiveBank ? String(bank) : '';
                const bankName = bank.bank_name || bank.bank || bank.name || '';
                const accountNo = bank.account_number || bank.accountNo || bank.account || bank.account_id || '';
                const accountName = bank.account_name || bank.accountName || '';
                const labelParts = [bankName, accountNo, accountName].filter(Boolean);
                const label = labelParts.length > 0
                    ? labelParts.join(' • ')
                    : (primitiveText || (language === 'en' ? 'Bank account' : 'บัญชีธนาคาร'));
                const compiledValue = [bankName, accountNo, accountName].filter(Boolean).join(' - ') || primitiveText || label;
                const key = bank.id ?? bank.bank_id ?? `${id}-${idx}`;
                return {
                    key: `${id}-${key}`,
                    value: compiledValue,
                    label,
                    meta: {
                        bankName,
                        accountNo,
                        accountName,
                        raw: !isPrimitiveBank ? bank : null
                    },
                };
            });
        }).filter(opt => opt.value || opt.label);
    }, [companyIdsForBank, companyBanks, language]);
    const limitedBankOptions = useMemo(() => {
        const base = bankOptions.slice(0, 2);
        if (current?.bank_account) {
            const existsInBase = base.some(opt => opt.value === current.bank_account);
            if (!existsInBase) {
                const match = bankOptions.find(opt => opt.value === current.bank_account);
                if (match) base.push(match);
            }
        }
        return base;
    }, [bankOptions, current?.bank_account]);
    const bankSelectValue = (isTransferPayment && current?.bank_account && bankOptions.some(opt => opt.value === current.bank_account))
        ? current.bank_account
        : '';
    const selectedBankOption = useMemo(
        () => bankOptions.find(opt => opt.value === current?.bank_account),
        [bankOptions, current?.bank_account]
    );
    const autoPaymentDetail = useMemo(() => {
        if (!isTransferPayment || !selectedBankOption) return '';
        const meta = selectedBankOption.meta || {};
        const rawBank = (meta.raw && typeof meta.raw === 'object') ? meta.raw : {};
        const bankLabelRaw = meta.bankName || rawBank.bank_name || rawBank.bank || selectedBankOption.label || '';
        const hasBankPrefix = bankLabelRaw.startsWith('ธนาคาร');
        const bankLabel = bankLabelRaw
            ? (hasBankPrefix ? bankLabelRaw : `ธนาคาร${bankLabelRaw}`)
            : '';
        const accountNo = meta.accountNo || rawBank.account_number || rawBank.account_id || rawBank.account || '';
        const accountName = meta.accountName || rawBank.account_name || '';
        const dateText = formatThaiDate(current?.payment_date);
        const amountText = formatCurrencyTh(current?.amount);
        if (!bankLabel && !accountNo && !accountName && !dateText && !amountText) return '';
        let detail = 'โอนเข้า';
        if (bankLabel) detail += ` ${bankLabel}`;
        if (accountNo) detail += ` ${accountNo}`;
        if (accountName) detail += ` (${accountName})`;
        if (dateText) detail += ` วันที่ ${dateText}`;
        if (amountText) detail += ` จำนวน ${amountText} บาท`;
        return detail;
    }, [isTransferPayment, selectedBankOption, current?.payment_date, current?.amount]);
    useEffect(() => {
        if (!isTransferPayment) return;
        if (current?.bank_account) return;
        const firstBankOption = limitedBankOptions.find(opt => opt.value && !String(opt.key || '').startsWith('custom-'));
        if (firstBankOption) {
            updateActiveReceipt('bank_account', firstBankOption.value);
        }
    }, [isTransferPayment, limitedBankOptions, current?.bank_account]);

    useEffect(() => {
        if (!propInvoiceId && companyId && teamId) {
            const fetchInvoices = async () => {
                try {
                    const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations`, {
                        params: { company_id: companyId, team_id: teamId, is_invoice: 1 },
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    setAllInvoices(res.data?.data || []);
                } catch (err) {
                    console.error("Failed to fetch invoices", err);
                }
            };
            fetchInvoices();
        }
    }, [propInvoiceId, companyId, teamId, token]);

    useEffect(() => {
        setInvoiceId(propInvoiceId);
    }, [propInvoiceId]);
    useEffect(() => {
        if (!isTransferPayment && current?.bank_account) {
            updateActiveReceipt('bank_account', '');
        }
    }, [isTransferPayment, current?.bank_account]);
    useEffect(() => {
        if (!isTransferPayment) return;
        if (!autoPaymentDetail) return;
        if (current?.receipt_note === autoPaymentDetail) return;
        updateActiveReceipt('receipt_note', autoPaymentDetail);
    }, [isTransferPayment, autoPaymentDetail, current?.receipt_note]);
    useEffect(() => {
        if (isTransferPayment) return;
        if (!current?.receipt_note) return;
        updateActiveReceipt('receipt_note', '');
    }, [isTransferPayment, current?.receipt_note]);
    useEffect(() => {
        if (!isTransferPayment) {
            setBankOptionsError('');
            setBankOptionsLoading(false);
        }
    }, [isTransferPayment]);

    const paidForCurrentType = receipts
        .filter(r => r.receipt_type === current?.receipt_type)
        .reduce((sum, r) => sum + parseFloat(r.amount || 0), 0);
    const remainingForCurrentType = (parseFloat(invoice?.total || 0) - paidForCurrentType).toFixed(2);

    const [receiptTypesToCreate, setReceiptTypesToCreate] = useState(['RI']);
    const RECEIPT_TYPE_OPTIONS = useMemo(() => ([
        { value: 'RI', label: t('type_RI') },
        { value: 'RE', label: t('type_RE') },
        { value: 'TAX', label: t('type_TAX') }
    ]), [language]);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setError('');
            try {
            const [invoiceRes, receiptsRes] = await Promise.all([
                axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${invoiceId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                axios.get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ]);
            setInvoice(invoiceRes.data);
            const transformed = transformReceipts(receiptsRes.data);
                setReceipts(transformed);
                // After loading receipts and invoice, set sensible default selection for new receipts
                try {
                    const items = invoiceRes.data?.items || [];
                    const vatConfigRaw = invoiceRes.data?.issuer_vat_rate;
                    const vatConfig = (vatConfigRaw === null || typeof vatConfigRaw === 'undefined')
                        ? null
                        : Number(vatConfigRaw);
                    const existingTypes = new Set((receiptsRes.data || []).map(r => r.receipt_type).filter(Boolean));

                    let defaultTypes = [];
                    if (vatConfig !== null && !Number.isNaN(vatConfig)) {
                        if (vatConfig > 0) {
                            defaultTypes = ['TAX', 'RI'];
                        } else {
                            defaultTypes = ['RE', 'RI'];
                        }
                    } else {
                        const vatPercents = items.map(it => Number(it.item_vat_percent || 0));
                        const hasAnyVat = vatPercents.some(p => p > 0);
                        const hasOnlyNoVat = items.length > 0 ? vatPercents.every(p => p === 0) : true;
                        const hasOnlyVat = items.length > 0 ? vatPercents.every(p => p > 0) : false;

                        if (hasOnlyNoVat) {
                            defaultTypes = ['RE', 'RI'];
                        } else if (hasOnlyVat) {
                            defaultTypes = ['TAX', 'RI'];
                        } else if (hasAnyVat) {
                            defaultTypes = ['RI', 'RE', 'TAX'];
                        }
                    }

                    defaultTypes = defaultTypes.filter(t => !existingTypes.has(t));
                    if (defaultTypes.length > 0) setReceiptTypesToCreate(defaultTypes);
                } catch (err) {
                    // ignore, fall back to current defaults
                }
                // If caller requested a specific receipt_ref, find and select it
                if (initialReceiptRef) {
                    const idx = transformed.findIndex(r => r.receipt_ref === initialReceiptRef);
                    setActiveReceiptIndex(idx >= 0 ? idx : 0);
                } else {
                    setActiveReceiptIndex(0);
                }
            } catch (err) {
                setError(t('loadError'));
                Swal.fire(t('loadError'), '', 'error');
            }
            setLoading(false);
        };
        if (invoiceId) fetchData();
    }, [invoiceId, token, initialReceiptRef]);
    useEffect(() => {
        if (!isTransferPayment || companyIdsForBank.length === 0 || !token) return;
        const missing = companyIdsForBank.filter(id => !companyBanks[id]);
        if (missing.length === 0) return;
        let cancelled = false;
        const fetchBanks = async () => {
            setBankOptionsLoading(true);
            setBankOptionsError('');
            try {
                const responses = await Promise.all(missing.map(id =>
                    axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${id}/banks`, {
                        headers: { Authorization: `Bearer ${token}` },
                    })
                ));
                if (cancelled) return;
                setCompanyBanks(prev => {
                    const next = { ...prev };
                    responses.forEach((res, idx) => {
                        const companyKey = missing[idx];
                        const payload = res?.data;
                        const banks = Array.isArray(payload)
                            ? payload
                            : Array.isArray(payload?.banks)
                                ? payload.banks
                                : Array.isArray(payload?.data)
                                    ? payload.data
                                    : [];
                        next[companyKey] = banks;
                    });
                    return next;
                });
            } catch (err) {
                if (!cancelled) {
                    console.error('Failed to fetch SME bank accounts', err);
                    const fallback = (I18N[language] && I18N[language].bankAccountLoadError) || I18N.th.bankAccountLoadError;
                    setBankOptionsError(fallback);
                }
            } finally {
                if (!cancelled) setBankOptionsLoading(false);
            }
        };
        fetchBanks();
        return () => { cancelled = true; };
    }, [isTransferPayment, companyIdsForBank, token, language, companyBanks]);

    const handleAddReceiptTab = () => {
        const remainingAmount = Math.max(parseFloat(remainingForCurrentType || 0), 0);
        const newReceipt = {
            receipt_date: new Date().toISOString().slice(0, 10),
            payment_method: 'โอน',
            bank_account: '',
            amount: remainingAmount,
            payment_date: new Date().toISOString().slice(0, 10),
            receipt_note: '',
            attachment: null,
        };

        setReceipts([...receipts, newReceipt]);
        setActiveReceiptIndex(receipts.length);

    };

    // แสดงค่า WHT ในคอลัมน์ (ทั้งรูปแบบและจำนวนเงิน)
    const renderWhtCell = (it) => {
        const mode = String(it.item_wht_mode || 'none');
        const v = num(it.item_wht_value);
        const amt = calcItemWhtAmt(it).toLocaleString();
        if (mode === 'percent') return `${v}% (${amt})`;
        if (mode === 'amount') return amt;
        return '-';
    };

    const updateActiveReceipt = (field, value) => {
        const updated = [...receipts];
        updated[activeReceiptIndex][field] = value;
        setReceipts(updated);
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: t('deleteConfirmTitle'),
            text: t('deleteConfirmText'),
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: t('deleteConfirmYes'),
            cancelButtonText: t('deleteConfirmNo')
        });
        if (result.isConfirmed) {
            setLoading(true);
            try {
                await axios.delete(`${process.env.REACT_APP_API_URL}/api/receipts/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setReceipts(transformReceipts(res.data));
                setActiveReceiptIndex(0);
                Swal.fire({
                    title: t('deleteSuccess'),
                    icon: 'success',
                    timer: 1000,
                    showConfirmButton: false
                });
            } catch (err) {
                Swal.fire(t('deleteFail'), '', 'error');
            }
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const re = receipts[activeReceiptIndex];
        const isEditingExisting = Boolean(re?.id);
        if (!re.amount || isNaN(re.amount)) {
            Swal.fire(t('amountInvalid'), '', 'warning');
            return;
        }
        if (!isEditingExisting && receiptTypesToCreate.length === 0) {
            Swal.fire(language === 'en' ? 'Please select at least 1 receipt type' : 'กรุณาเลือกประเภทใบเสร็จอย่างน้อย 1 ประเภท', '', 'warning');
            return;
        }
        setLoading(true);
        try {
            if (isEditingExisting) {
                const formData = new FormData();
                formData.append('invoice_id', invoiceId);
                formData.append('receipt_date', re.receipt_date);
                formData.append('payment_method', re.payment_method);
                formData.append('bank_account', re.bank_account);
                formData.append('amount', parseFloat(re.amount));
                formData.append('payment_date', re.payment_date);
                formData.append('receipt_note', re.receipt_note);
                formData.append('receipt_type', re.receipt_type);
                if (re.attachment) formData.append('attachment', re.attachment);

                const updateRes = await axios.put(`${process.env.REACT_APP_API_URL}/api/receipts/${re.id}`, formData, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const refreshed = await axios.get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const mapped = transformReceipts(refreshed.data);
                setReceipts(mapped);
                const idx = mapped.findIndex(r => r.id === re.id);
                setActiveReceiptIndex(idx >= 0 ? idx : 0);
                await markInvoicePaid();
                if (onSuccess) onSuccess(updateRes.data);
                Swal.fire({
                    title: t('saveSuccess'),
                    icon: 'success',
                    timer: 1200,
                    showConfirmButton: false
                });
            } else {
                const createResults = [];
                for (const type of receiptTypesToCreate) {
                    if (receipts.some(r => r.receipt_type === type && r.id)) continue;

                    const formData = new FormData();
                    formData.append('invoice_id', invoiceId);
                    formData.append('receipt_date', re.receipt_date);
                    formData.append('payment_method', re.payment_method);
                    formData.append('bank_account', re.bank_account);
                    formData.append('amount', parseFloat(re.amount));
                    formData.append('payment_date', re.payment_date);
                    formData.append('receipt_note', re.receipt_note);
                    formData.append('receipt_type', type);
                    if (re.attachment) formData.append('attachment', re.attachment);

                    const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/receipts`, formData, {
                        headers: { Authorization: `Bearer ${token}` },
                    });
                    createResults.push(res.data);
                }
                const newRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const mapped = transformReceipts(newRes.data);
                setReceipts(mapped);
                setActiveReceiptIndex(mapped.length - 1);
                await markInvoicePaid();
                if (onSuccess) onSuccess(createResults);
                Swal.fire({
                    title: t('saveSuccess'),
                    html: `${t('saveSuccessHtmlPrefix')} <br>${receiptTypesToCreate.join(', ')}`,
                    icon: 'success',
                    timer: 1200,
                    showConfirmButton: false
                });
            }
        } catch (err) {
            Swal.fire(t('saveFail'), '', 'error');
        }
        setLoading(false);
    };

    if (!invoiceId && !propInvoiceId) {
        return (
            <Card className="p-4 shadow-sm border-0 rounded-4">
                <Card.Body>
                    <Card.Title>{t('selectInvoiceTitle')}</Card.Title>
                    <p>{t('selectInvoiceDesc')}</p>
                    <Select
                        options={allInvoices.map(iv => ({ value: iv.id, label: `${iv.invoice_ref} - ${iv.customer_name}` }))}
                        onChange={option => setInvoiceId(option ? option.value : null)}
                        placeholder={t('selectInvoicePlaceholder')}
                        isClearable
                        classNamePrefix="select"
                    />
                </Card.Body>
            </Card>
        );
    }

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                <Spinner animation="border" variant="primary" />
            </div>
        );
    }

    if (error) {
        return (
            <Alert variant="danger" className="mt-4">
                {error}
            </Alert>
        );
    }

    if (!current) {
        return (
            <Card className="p-4 shadow-sm border-0 rounded-4 bg-gradient" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #e0e7ff 100%)' }}>
                <Card.Body className="text-center">
                    <p className="text-muted fs-5">{t('emptyPrompt')}</p>
                    <Button variant="primary" size="lg" onClick={handleAddReceiptTab}>
                        <i className="bi bi-plus-circle me-2"></i> {t('createReceipt')}
                    </Button>
                </Card.Body>
            </Card>
        );
    }

    // --- helpers สำหรับคำนวณยอดต่อบรรทัด ---
    const num = (x) => Number(x || 0);

    const calcItemBase = (it) => Math.max(0, num(it.quantity) * num(it.unit_price) - num(it.item_discount));

    const calcItemVatAmt = (it) => {
        const base = calcItemBase(it);
        const vatP = num(it.item_vat_percent);
        return base * (vatP / 100);
    };

    const calcItemWhtAmt = (it) => {
        const base = calcItemBase(it);
        const mode = String(it.item_wht_mode || 'none');
        const v = num(it.item_wht_value);
        if (mode === 'percent') return base * (v / 100);
        if (mode === 'amount') return v;
        return 0;
    };

    const calcItemTotal = (it) => calcItemBase(it) + calcItemVatAmt(it) - calcItemWhtAmt(it);




    return (
        <Card className="p-4 themed-card" >
            <Card.Body>
                <div className="d-flex align-items-center mb-3">
                    <Card.Title className="fw-bold fs-3 text-primary mb-0 flex-grow-1">
                        <i className="bi bi-receipt-cutoff me-2"></i> {t('formTitle')}
                    </Card.Title>
                    {current?.receipt_ref && (
                        <Badge bg="info" className="fs-6 ms-2">
                            {current.receipt_ref}
                        </Badge>
                    )}
                </div>

                {invoice && (
                    <Card className="mb-3 themed-subcard" >
                        <Card.Body className="py-2">
                            <Row>
                                <Col md={4} xs={12} className="mb-2 mb-md-0">
                                    <strong><i className="bi bi-file-earmark-text me-1"></i> {t('invoiceRef')}:</strong>
                                    <div className="fs-6">{invoice.invoice_ref || '-'}</div>
                                </Col>
                                <Col md={4} xs={12} className="mb-2 mb-md-0">
                                    <strong><i className="bi bi-cash-coin me-1"></i> {t('total')}:</strong>
                                    <div className="fs-6">{parseFloat(invoice.total || 0).toLocaleString()} บาท</div>
                                </Col>
                                <Col md={4} xs={12}>
                                    <strong><i className="bi bi-check2-circle me-1"></i> {t('paidForType')} ({current.receipt_type || 'RE'}):</strong>
                                    <div className="fs-6">{paidForCurrentType.toLocaleString()} บาท</div>
                                    <strong><i className="bi bi-wallet2 me-1"></i> {t('remaining')}:</strong>
                                    <span className={remainingForCurrentType > 0 ? 'text-danger fw-bold ms-1' : 'text-success fw-bold ms-1'}>
                                        {remainingForCurrentType} บาท
                                    </span>
                                </Col>

                            </Row>
                        </Card.Body>
                    </Card>
                )}

                <Nav variant="pills" className="mb-4 justify-content-center">
                    {receipts.map((r, idx) => (
                        <Nav.Item key={idx}>
                            <OverlayTrigger
                                placement="top"
                                overlay={
                                    <Tooltip>
                                        {r.receipt_ref || `${language === 'en' ? 'Receipt' : 'ใบเสร็จ'} #${idx + 1}`}
                                    </Tooltip>
                                }
                            >
                                <Nav.Link
                                    active={idx === activeReceiptIndex}
                                    onClick={() => setActiveReceiptIndex(idx)}
                                    className="rounded-pill px-4"
                                >
                                    <i className="bi bi-receipt me-1"></i>
                                    {r.receipt_ref ? r.receipt_ref : `#${idx + 1}`}
                                </Nav.Link>
                            </OverlayTrigger>
                        </Nav.Item>
                    ))}
                    <Nav.Item>
                        <Nav.Link onClick={handleAddReceiptTab} className="rounded-pill px-4 text-success">
                            <i className="bi bi-plus-circle me-1"></i>
                        </Nav.Link>
                    </Nav.Item>
                </Nav>

                <Form onSubmit={handleSubmit} className="mt-2">
                    <Row className="mb-3">
                        <Col md={6}>
                            <FloatingLabel label={t('receiptDate')}>
                                <Form.Control
                                    type="date"
                                    value={current.receipt_date || ''}
                                    onChange={(e) => updateActiveReceipt('receipt_date', e.target.value)}
                                    className="shadow-sm"
                                    required
                                />
                            </FloatingLabel>
                        </Col>
                        <Col md={6}>
                            <FloatingLabel label={t('paymentDate')}>
                                <Form.Control
                                    type="date"
                                    value={current.payment_date || ''}
                                    onChange={(e) => updateActiveReceipt('payment_date', e.target.value)}
                                    className="shadow-sm"
                                />
                            </FloatingLabel>
                        </Col>
                    </Row>

                    {/* Only show the create-type checkboxes when the active receipt is new (no id).
                        Hide this section after a receipt has been created/loaded. */}
                    {!current?.id && (
                        <Form.Group className="mb-3">
                            <Form.Label><b>{t('selectTypesToCreate')}</b></Form.Label>
                            <div className="d-flex gap-3 flex-wrap">
                                {RECEIPT_TYPE_OPTIONS.map(rt => (
                                    <Form.Check
                                        key={rt.value}
                                        type="checkbox"
                                        id={'type-create-' + rt.value}
                                        label={rt.label}
                                        checked={receiptTypesToCreate.includes(rt.value)}
                                        onChange={e => {
                                            if (e.target.checked) {
                                                setReceiptTypesToCreate(prev => [...prev, rt.value]);
                                            } else {
                                                setReceiptTypesToCreate(prev => prev.filter(v => v !== rt.value));
                                            }
                                        }}
                                        disabled={receipts.some(r => r.receipt_type === rt.value && r.id)}
                                    />
                                ))}
                            </div>
                        </Form.Group>
                    )}

                    <Row className="mb-3">
                        <Col md={6}>
                            <FloatingLabel label={t('paymentMethod')}>
                                <Form.Select
                                    value={current.payment_method || 'โอน'}
                                    onChange={(e) => updateActiveReceipt('payment_method', e.target.value)}
                                    className="shadow-sm"
                                >
                                    <option value="โอน">{t('pay_transfer')}</option>
                                    <option value="เงินสด">{t('pay_cash')}</option>
                                    <option value="เช็ค">{t('pay_cheque')}</option>
                                </Form.Select>
                            </FloatingLabel>
                        </Col>
                        <Col md={6}>
                            <Form.Group>
                                <Form.Label>{t('bankAccount')}</Form.Label>
                                {isTransferPayment ? (
                                    <>
                                        <Form.Select
                                            value={bankSelectValue}
                                            onChange={(e) => updateActiveReceipt('bank_account', e.target.value)}
                                            className="shadow-sm mb-2"
                                            disabled={limitedBankOptions.length === 0}
                                        >
                                            {limitedBankOptions.map(opt => (
                                                <option key={opt.key} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </Form.Select>
                                        {bankOptionsLoading && (
                                            <Form.Text className="text-muted d-block mb-2">
                                                {t('bankAccountLoading')}
                                            </Form.Text>
                                        )}
                                        {!bankOptionsLoading && bankOptions.length === 0 && (
                                            <Form.Text className="text-muted d-block mb-2">
                                                {t('bankAccountNoData')}
                                            </Form.Text>
                                        )}
                                        {bankOptionsError && (
                                            <Form.Text className="text-danger d-block mb-2">
                                                {bankOptionsError}
                                            </Form.Text>
                                        )}
                                    </>
                                ) : (
                                    <Form.Control
                                        type="text"
                                        value={current.bank_account || ''}
                                        onChange={(e) => updateActiveReceipt('bank_account', e.target.value)}
                                        className="shadow-sm"
                                    />
                                )}
                            </Form.Group>
                        </Col>
                    </Row>
                    {invoice && Array.isArray(invoice.items) && (
                        <Card className="mb-3 border-0 shadow-sm rounded-3">
                            <Card.Body>
                                <div className="fw-bold mb-2">
                                    <i className="bi bi-list-ul me-2"></i>
                                    {t('invoiceItems')}
                                </div>
                                <div className="table-responsive">
                                    <table className="table table-bordered table-sm align-middle mb-0">
                                        <thead className="table-light">
                                            <tr>
                                                <th>{t('th_index')}</th>
                                                <th>{t('th_code')}</th>
                                                <th>{t('th_desc')}</th>
                                                <th className="text-end">{t('th_qty')}</th>
                                                <th className="text-end">{t('th_wht')}</th>
                                                <th className="text-end">{t('th_unitPrice')}</th>
                                                <th className="text-end">{t('th_discount')}</th>
                                                <th className="text-end">{t('th_vat')}</th>
                                                <th className="text-end">{t('th_totalBaht')}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {invoice.items.map((it, idx) => (
                                                <tr key={idx}>
                                                    <td>{idx + 1}</td>
                                                    <td>{it.product_code}</td>
                                                    <td>{it.description}</td>
                                                    <td className="text-end">{it.quantity}</td>
                                                    <td className="text-end">{renderWhtCell(it)}</td>
                                                    <td className="text-end">{parseFloat(it.unit_price).toLocaleString()}</td>
                                                    <td className="text-end">{parseFloat(it.item_discount || 0).toLocaleString()}</td>
                                                    <td className="text-end">
                                                        {num(it.item_vat_percent) > 0
                                                            ? `${num(it.item_vat_percent)}% (${calcItemVatAmt(it).toLocaleString()})`
                                                            : '-'}
                                                    </td>
                                                    <td className="text-end">
                                                        {calcItemTotal(it).toLocaleString()}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </Card.Body>
                        </Card>
                    )}

                    <FloatingLabel label={t('payAmount')} className="mb-3">
                        <Form.Control
                            type="number"
                            className={`shadow-sm ${isNaN(current.amount) || current.amount === '' ? 'is-invalid' : 'is-valid'}`}
                            min="0"
                            step="0.01"
                            value={current.amount || ''}
                            onChange={(e) => updateActiveReceipt('amount', e.target.value)}
                            placeholder="0.00"
                            required
                        />
                        <Form.Control.Feedback type="invalid">
                            {t('amountInvalid')}
                        </Form.Control.Feedback>
                    </FloatingLabel>

                    <Form.Group controlId="attachment" className="mb-3">
                        <Form.Label>{t('attachProof')}</Form.Label>
                        <Form.Control
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            onChange={(e) => updateActiveReceipt('attachment', e.target.files[0])}
                            className="shadow-sm"
                        />
                        {current.attachment_url && (
                            <div className="mt-2">
                                <a
                                    href={current.attachment_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-outline-primary btn-sm rounded-pill"
                                >
                                    <i className="bi bi-file-earmark-arrow-down me-1"></i> {t('viewOldAttach')}
                                </a>
                            </div>
                        )}
                    </Form.Group>

                    <FloatingLabel label={t('note')} className="mb-4">
                        <Form.Control
                            as="textarea"
                            style={{ height: '100px' }}
                            value={isTransferPayment ? (autoPaymentDetail || '') : ''}
                            placeholder="..."
                            className="shadow-sm"
                            readOnly
                        />
                        {isTransferPayment && autoPaymentDetail && (
                            <Form.Text className="text-muted">
                                {t('autoPaymentDetailHint')}
                            </Form.Text>
                        )}
                    </FloatingLabel>

                    <div className="d-flex justify-content-end gap-2 mt-4">
                        {current.id && (
                            <Button variant="danger" onClick={() => handleDelete(current.id)} className="rounded-pill px-4">
                                <i className="bi bi-trash me-1"></i> {t('btnDelete')}
                            </Button>
                        )}
                        <Button variant="outline-secondary" onClick={onClose} className="rounded-pill px-4">
                            <i className="bi bi-x-circle me-1"></i> {t('btnCancel')}
                        </Button>
                        <Button type="submit" variant="primary" className="rounded-pill px-4">
                            <i className="bi bi-save me-1"></i>
                            {current.id ? t('btnUpdate') : t('btnSave')}
                        </Button>
                    </div>
                </Form>
            </Card.Body>
        </Card>
    );
}

export default ReceiptForm;
