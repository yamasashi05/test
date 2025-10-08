import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import * as XLSX from 'xlsx';
import CreatableSelect from 'react-select/creatable';
import Sidebar from '../Components/Sidebar';
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Form,
  Modal,
  Alert,
  Spinner,
  OverlayTrigger,
  Tooltip,
  Badge,
  Table,
  ListGroup
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import ReceiptForm from '../pages/sales/ReceiptForm';

const MySwal = withReactContent(Swal);

const BILLING_BASE = process.env.REACT_APP_BILLING_BASE_URL || window.location.origin;

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (match) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[match]));

const normalizeCoa = (raw = []) =>
  (Array.isArray(raw) ? raw : [])
    .map(r => ({
      sub_account_id: r.sub_account_id ?? r.sub ?? '',
      code: r.code ?? r.product_code ?? '',
      name: r.name ?? r.product_name ?? r.product_code ?? ''
    }))
    .filter(i => i.sub_account_id && i.code);

const toSafeUrl = (input) => {
  const value = String(input || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (/^www\./i.test(value)) return `https://${value}`;
  try {
    return new URL(value).href;
  } catch {
    return '';
  }
};


const formatNumber = (value) => {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return '0';
  return amount.toLocaleString('th-TH');
};

const formatCurrency = (value) => {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return '0.00';
  return amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};


const companyName = (company) =>
  String(
    company?.name ||
    company?.company_name ||
    company?.companyName ||
    ''
  );

const companyTaxId = (company) =>
  String(company?.tax_id ?? company?.taxid ?? company?.taxId ?? '');

const LOCAL_STORAGE_KEY = 'serviceContractSelectedProducts';
const AUTOMATION_MODE_KEY = 'serviceContractAutomationMode';
const EXPORT_FIELDS_STORAGE_KEY = 'serviceContractExportFields';

const EXPORT_FIELD_DEFINITIONS = [
  { key: 'Company Name', label: 'ชื่อบริษัท', width: 36 },
  { key: 'Tax ID', label: 'เลขประจำตัวผู้เสียภาษี', width: 18 },
  { key: 'Product Code', label: 'รหัสสินค้า/บริการ', width: 18 },
  { key: 'Product Name', label: 'ชื่อสินค้า/บริการ', width: 32 },
  { key: 'Sub Account', label: 'Sub Account', width: 14 },
  { key: 'Amount (THB)', label: 'จำนวนเงิน (บาท)', width: 18 },
  { key: 'Notes', label: 'หมายเหตุ', width: 32 },
  { key: 'Start Date', label: 'วันที่เริ่มสัญญา', width: 16 },
  { key: 'End Date', label: 'วันที่สิ้นสุดสัญญา', width: 16 },
  { key: 'Invoice Ref', label: 'เลขที่ใบแจ้งหนี้', width: 20 },
  { key: 'SME Company', label: 'บริษัท SME', width: 20 },
  { key: 'Has Invoice', label: 'มีใบแจ้งหนี้หรือไม่', width: 14 },
  { key: 'Receipts', label: 'ใบเสร็จ', width: 32 },
  { key: 'Contract Source URL', label: 'ลิงก์เอกสารต้นทาง', width: 40 },
];

const buildDefaultExportSelection = () => EXPORT_FIELD_DEFINITIONS.reduce((acc, field) => {
  acc[field.key] = true;
  return acc;
}, {});

const ALLOWED_CONTRACT_SUBS = ['G1', 'G2'];

const isAllowedSub = (value) => ALLOWED_CONTRACT_SUBS.includes(String(value || '').toUpperCase());

const sanitizeContractItems = (items = [], allowedCodesSet) => {
  const allowedSet = allowedCodesSet instanceof Set ? allowedCodesSet : new Set(allowedCodesSet || []);
  return (Array.isArray(items) ? items : [])
    .map(item => ({ ...item, product_code: item?.product_code || item?.code }))
    .filter(item => {
      const code = item.product_code;
      const sub = String(item?.sub_account_id || '').toUpperCase();
      if (code && allowedSet.size > 0 && allowedSet.has(code)) return true;
      return ALLOWED_CONTRACT_SUBS.includes(sub);
    });
};

const getContractNumberFromItem = (item = {}) => (
  item?.contract_number ||
  item?.contract_no ||
  item?.contractNo ||
  item?.contractNumber ||
  item?.contract_ref ||
  item?.contractRef ||
  item?.document_number ||
  item?.reference_no ||
  item?.referenceNo ||
  item?.reference ||
  item?.number ||
  ''
);

export default function ServiceContract() {
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [contractSummary, setContractSummary] = useState({});
  const [contractDetails, setContractDetails] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [period, setPeriod] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });

  const [catalog, setCatalog] = useState([]);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productPickerSearch, setProductPickerSearch] = useState('');
  const [selectedProductCodes, setSelectedProductCodes] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      const decoded = JSON.parse(saved || '[]');
      return Array.isArray(decoded) ? decoded : [];
    } catch {
      return [];
    }
  });
  const [activeProductFilter, setActiveProductFilter] = useState(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFieldSelection, setExportFieldSelection] = useState(() => {
    try {
      const saved = localStorage.getItem(EXPORT_FIELDS_STORAGE_KEY);
      const parsed = JSON.parse(saved || '{}');
      const defaults = buildDefaultExportSelection();
      Object.keys(defaults).forEach(key => {
        if (Object.prototype.hasOwnProperty.call(parsed, key)) {
          defaults[key] = !!parsed[key];
        }
      });
      return defaults;
    } catch {
      return buildDefaultExportSelection();
    }
  });
  const [showBatchCreateModal, setShowBatchCreateModal] = useState(false);
  const [batchSelectedCompanyIds, setBatchSelectedCompanyIds] = useState([]);
  const [batchInvoiceDate, setBatchInvoiceDate] = useState('');
  const [batchDueDate, setBatchDueDate] = useState('');
  const [batchSelectedProducts, setBatchSelectedProducts] = useState([]);
  const [batchCreateSubmitting, setBatchCreateSubmitting] = useState(false);
  const [batchValidationError, setBatchValidationError] = useState('');
  const [batchCompanySearch, setBatchCompanySearch] = useState('');
  const [batchProductSearch, setBatchProductSearch] = useState('');

  const [contractModalCompany, setContractModalCompany] = useState(null);
  const [contractBusy, setContractBusy] = useState(false);
  const [contractSelected, setContractSelected] = useState([]);
  const [contractAmount, setContractAmount] = useState({});
  const [contractSourceUrl, setContractSourceUrl] = useState('');
  const [contractSearch, setContractSearch] = useState('');
  const [showContractPicker, setShowContractPicker] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [contractModalMode, setContractModalMode] = useState('manage');
  const [quickContractSearch, setQuickContractSearch] = useState('');

  const [contractHeaders, setContractHeaders] = useState({});
  const [smeOptions, setSmeOptions] = useState([]);
  const [smeSelected, setSmeSelected] = useState(null);
  const [smeBusy, setSmeBusy] = useState(false);
  const [smeSaving, setSmeSaving] = useState(false);

  const [automationMode, setAutomationMode] = useState(() => {
    try {
      const saved = localStorage.getItem(AUTOMATION_MODE_KEY);
      return saved === 'ai' ? 'ai' : 'manual';
    } catch {
      return 'manual';
    }
  });
  const [aiBusy, setAiBusy] = useState(false);
  const [aiLog, setAiLog] = useState([]);
  const [aiActionPlan, setAiActionPlan] = useState([]);
  const [aiWorkflow, setAiWorkflow] = useState({ preparation: [], printing: [] });
  const [aiAutopilotQueue, setAiAutopilotQueue] = useState([]);
  const [aiExecuting, setAiExecuting] = useState(false);
  const [aiCurrentTask, setAiCurrentTask] = useState(null);
  const [aiPendingCount, setAiPendingCount] = useState(0);
  const isCreateMode = contractModalMode === 'create';

  const appendAiLog = useCallback((message, level = "info") => {
    setAiLog(prev => {
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        level,
        message,
        timestamp: new Date().toISOString()
      };
      const next = [...prev, entry];
      if (next.length > 12) {
        next.shift();
      }
      return next;
    });
  }, []);

  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptCompany, setReceiptCompany] = useState(null);
  const [receiptInvoiceId, setReceiptInvoiceId] = useState(null);
  const [receiptsByCompany, setReceiptsByCompany] = useState({});
  const [invoiceCreatingId, setInvoiceCreatingId] = useState(null);
  const [autoInvoiceRunning, setAutoInvoiceRunning] = useState(false);
  const [autoInvoiceProgress, setAutoInvoiceProgress] = useState({ current: 0, total: 0 });
  const [autoReceiptRunning, setAutoReceiptRunning] = useState(false);
  const [autoReceiptProgress, setAutoReceiptProgress] = useState({ current: 0, total: 0 });

  const toggleBatchCompany = useCallback((companyId) => {
    setBatchSelectedCompanyIds(prev => {
      const id = String(companyId);
      if (prev.includes(id)) return [];
      return [id];
    });
  }, []);

  const toggleBatchProduct = useCallback((productCode) => {
    setBatchSelectedProducts(prev => {
      const code = String(productCode);
      if (prev.includes(code)) {
        return prev.filter(item => item !== code);
      }
      return [...prev, code];
    });
  }, []);

  const token = localStorage.getItem('token');
  const navigate = useNavigate();
  const location = useLocation();
  const autoOpenRef = useRef(null);
  const automationInitialRenderRef = useRef(true);
  const aiBusyRef = useRef(false);
  const lastAutomationSignatureRef = useRef('');
  const aiAutopilotTimerRef = useRef(null);
  const smeLinkSyncRef = useRef(null);
  const receiptsLoadedRef = useRef(new Set());

  useEffect(() => () => {
    if (aiAutopilotTimerRef.current) {
      clearTimeout(aiAutopilotTimerRef.current);
      aiAutopilotTimerRef.current = null;
    }
  }, []);

  const monthValue = useMemo(
    () => `${period.year}-${String(period.month).padStart(2, '0')}`,
    [period]
  );

  const currentSmeLinkKey = useMemo(() => {
    if (!contractModalCompany) return null;
    const header = contractHeaders[contractModalCompany.id];
    const linkId = header?.sme_company_id;
    if (linkId == null || linkId === '') return null;
    return `${contractModalCompany.id}:${linkId}`;
  }, [contractModalCompany, contractHeaders]);
  useEffect(() => {
    setContractHeaders({});
  }, [monthValue]);
  const allowedCodeSet = useMemo(() => new Set(catalog.map(item => item.code)), [catalog]);

  const sanitizeItems = useCallback(
    (items) => sanitizeContractItems(items, allowedCodeSet),
    [allowedCodeSet]
  );

  const sanitizeDetailMap = useCallback(
    (detailMap = {}) => {
      const result = {};
      Object.entries(detailMap).forEach(([id, data]) => {
        const sanitizedItems = sanitizeItems(data?.items);
        result[id] = { ...data, items: sanitizedItems };
      });
      return result;
    },
    [sanitizeItems]
  );

  const openInvoicePrintByRef = useCallback(async (ivRef) => {
    if (!ivRef) return;
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const id = res?.data?.id;
      if (!id) throw new Error('not_found');
      const url = `${BILLING_BASE}/invoice/${id}/print`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      console.error('openInvoicePrintByRef error:', error);
      Swal.fire('ไม่พบใบแจ้งหนี้', ivRef, 'info');
    }
  }, [token]);

  const openReceiptPrint = useCallback(async (receiptObj) => {
    if (!receiptObj) return;

    if (receiptObj.id) {
      window.open(`${BILLING_BASE}/receipt/${receiptObj.id}/print`, '_blank', 'noopener,noreferrer');
      return;
    }

    if (receiptObj.ref) {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/receipts/by-ref/${encodeURIComponent(receiptObj.ref)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const id = res?.data?.id;
        if (id) {
          window.open(`${BILLING_BASE}/receipt/${id}/print`, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch (error) {
        console.error('openReceiptPrint error:', error);
      }
    }

    Swal.fire('ไม่พบใบเสร็จ', receiptObj.ref || '', 'info');
  }, [token]);

  const lastDayOfMonth = (y, m) => {
    const d = new Date(Date.UTC(y, m, 0));
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  };

  const addDays = (iso, days) => {
    const d = new Date(iso);
    d.setDate(d.getDate() + days);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const loadReceiptsForHeaders = useCallback(async (headersMap = contractHeaders) => {
    if (!token) return;
    const entries = Object.entries(headersMap || {});
    if (!entries.length) return;
    const updates = {};

    for (const [companyId, header] of entries) {
      const ivRef = header?.invoice_ref;
      if (!ivRef || receiptsLoadedRef.current.has(ivRef)) continue;

      let invoiceId = header?.invoice_id || null;
      try {
        if (!invoiceId && ivRef) {
          const res = await axios.get(
            `${process.env.REACT_APP_API_URL}/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          invoiceId = res?.data?.id || null;
        }

        if (!invoiceId) continue;

        const receiptRes = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const rows = Array.isArray(receiptRes.data) ? receiptRes.data : [];

        rows.sort((a, b) => new Date(b.created_at || b.receipt_date || 0) - new Date(a.created_at || a.receipt_date || 0));
        const latestByType = {};
        rows.forEach(row => {
          const t = String(row.receipt_type || '').toUpperCase();
          if (!latestByType[t]) {
            latestByType[t] = {
              type: t,
              id: row.id || null,
              ref: row.receipt_ref || '',
              date: row.receipt_date || '',
              amount: row.amount || 0,
              by: row.created_by_name || row.created_by || ''
            };
          }
        });

        updates[companyId] = latestByType;
        receiptsLoadedRef.current.add(ivRef);
      } catch (error) {
        console.error('loadReceiptsForHeaders error:', error);
      }
    }

    if (Object.keys(updates).length) {
      setReceiptsByCompany(prev => ({ ...prev, ...updates }));
    }
  }, [contractHeaders, token]);

  const fetchSmeCompanies = useCallback(async (q = '') => {
    if (!token) return [];
    setSmeBusy(true);
    try {
      const res = await axios.get("/api/sme_company", {
        params: { q, limit: 50 },
        headers: { Authorization: `Bearer ${token}` },
      });
      const opts = (Array.isArray(res.data) ? res.data : []).map(r => {
        const labelBase = String(r.company_name || r.name || "").trim() || `#${r.id}`;
        const taxPart = r.tax_id ? ` (${r.tax_id})` : "";
        return {
          value: String(r.id),
          label: `${labelBase}${taxPart}`
        };
      });
      setSmeOptions(opts);
      return opts;
    } catch (error) {
      console.error("fetchSmeCompanies error:", error);
      return [];
    } finally {
      setSmeBusy(false);
    }
  }, [token]);


  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(selectedProductCodes));
  }, [selectedProductCodes]);
  useEffect(() => {
    try {
      localStorage.setItem(EXPORT_FIELDS_STORAGE_KEY, JSON.stringify(exportFieldSelection));
    } catch {
      // ignore write errors
    }
  }, [exportFieldSelection]);

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const [g1, g2] = await Promise.all([
          axios.get('/api/chart-of-accounts-sub', {
            params: { sub: 'G1' },
            headers: { Authorization: `Bearer ${token}` }
          }),
          axios.get('/api/chart-of-accounts-sub', {
            params: { sub: 'G2' },
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        const merged = [...normalizeCoa(g1.data), ...normalizeCoa(g2.data)];
        const items = [];
        const seen = new Set();
        merged.forEach(item => {
          if (!isAllowedSub(item.sub_account_id)) return;
          if (!seen.has(item.code)) {
            seen.add(item.code);
            items.push(item);
          }
        });
        items.sort((a, b) =>
          a.sub_account_id.localeCompare(b.sub_account_id) ||
          String(a.name || '').localeCompare(String(b.name || '')) ||
          String(a.code || '').localeCompare(String(b.code || ''))
        );
        setCatalog(items);
        setContractDetails(prev => sanitizeDetailMap(prev));
        setSelectedProductCodes(prev => {
          if (!prev.length) return prev;
          const codes = new Set(items.map(it => it.code));
          return prev.filter(code => codes.has(code));
        });
      } catch (error) {
        console.error('load contract catalog error:', error);
      }
    })();
  }, [token]);

  const fetchCompanies = useCallback(async () => {
    if (!token) return [];
    setLoadingCompanies(true);
    try {
      const res = await axios.get('/api/companies', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const list = Array.isArray(res.data) ? res.data : [];
      const normalized = list
        .map(item => ({
          ...item,
          name: item.name || item.company_name || item.companyName || '',
          tax_id: item.tax_id ?? item.taxid ?? item.taxId ?? ''
        }))
        .sort((a, b) => companyName(a).localeCompare(companyName(b)));
      setCompanies(normalized);
      return normalized;
    } catch (error) {
      console.error('fetch companies error:', error);
      MySwal.fire('โหลดรายชื่อบริษัทไม่สำเร็จ', error?.response?.data?.error || '', 'error');
      return [];
    } finally {
      setLoadingCompanies(false);
    }
  }, [token]);

  const fetchContractDetailsForCompanies = useCallback(async (companyIds = []) => {
    if (!token || !companyIds.length) return {};
    const results = await Promise.allSettled(
      companyIds.map(async (id) => {
        const res = await axios.get(`/api/company-contracts/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        return [id, res.data || {}];
      })
    );
    const map = {};
    results.forEach(result => {
      if (result.status === 'fulfilled') {
        const [id, data] = result.value;
        map[id] = data;
      }
    });
    return map;
  }, [token]);

  const fetchContractSummary = useCallback(async (year, month, companyList = []) => {
    if (!token) return;
    setSummaryLoading(true);
    try {
      const res = await axios.get('/api/company-contracts/summary', {
        params: { year, month },
        headers: { Authorization: `Bearer ${token}` }
      });
      const rows = Array.isArray(res.data) ? res.data : [];
      const summaryMap = {};
      rows.forEach(row => {
        summaryMap[row.company_id] = !!(row.has_contract ?? row.count);
      });
      const idsToFetch = (companyList || [])
        .filter(company => summaryMap[company.id])
        .map(company => company.id);
      const detailMap = await fetchContractDetailsForCompanies(idsToFetch);
      const sanitizedDetails = sanitizeDetailMap(detailMap);
      const normalizedSummary = { ...summaryMap };
      Object.entries(sanitizedDetails).forEach(([id, data]) => {
        normalizedSummary[id] = (Array.isArray(data?.items) ? data.items.length : 0) > 0;
      });
      setContractSummary(normalizedSummary);
      setContractDetails(sanitizedDetails);
    } catch (error) {
      console.error('contract summary error:', error);
      cancelAiAutopilot();
      if (companyList?.length) {
        try {
          const detailMap = await fetchContractDetailsForCompanies(
            companyList.map(company => company.id)
          );
          const sanitizedDetails = sanitizeDetailMap(detailMap);
          const summaryMap = {};
          Object.entries(sanitizedDetails).forEach(([id, data]) => {
            const items = Array.isArray(data?.items) ? data.items : [];
            summaryMap[id] = items.length > 0;
          });
          setContractSummary(summaryMap);
          setContractDetails(sanitizedDetails);
        } catch (innerError) {
          console.error('contract detail fallback error:', innerError);
          setContractSummary({});
          setContractDetails({});
        }
      } else {
        setContractSummary({});
        setContractDetails({});
      }
    } finally {
      setSummaryLoading(false);
    }
  }, [token, fetchContractDetailsForCompanies, sanitizeDetailMap]);

  const ensureContractHeader = useCallback(async (companyId, overrides = {}) => {
    if (!token || !companyId) return null;
    try {
      const payload = {
        company_id: companyId,
        year: period.year,
        month: period.month,
        ...overrides,
      };
      const res = await axios.post('/api/monthly-tax-checklists/headers/ensure', payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const header = res?.data?.header || null;
      if (header) {
        setContractHeaders(prev => ({ ...prev, [companyId]: header }));
        if (header.invoice_ref) {
          receiptsLoadedRef.current.delete(header.invoice_ref);
          loadReceiptsForHeaders({ [companyId]: header });
        }
      }
      return header;
    } catch (error) {
      console.error('ensureContractHeader error:', error);
      throw error;
    }
  }, [loadReceiptsForHeaders, period.month, period.year, token]);

  useEffect(() => {
    const ids = Object.keys(contractDetails || {});
    if (!ids.length) return;
    const missing = ids.filter(id => !contractHeaders[id]);
    if (!missing.length) return;
    (async () => {
      await Promise.all(
        missing.map(id => ensureContractHeader(Number(id)).catch(() => null))
      );
    })();
  }, [contractDetails, contractHeaders, ensureContractHeader]);

  useEffect(() => {
    if (!Object.keys(contractHeaders || {}).length) return;
    loadReceiptsForHeaders(contractHeaders);
  }, [contractHeaders, loadReceiptsForHeaders]);

  const prepareInvoiceData = useCallback(async (company, options = {}) => {
    const companyId = company?.id;
    if (!companyId) {
      const error = new Error('ไม่พบบริษัท');
      error.code = 'invalid_company';
      throw error;
    }

    let header = contractHeaders[companyId];
    if (!header) {
      header = await ensureContractHeader(companyId);
    }

    if (!header?.header_id) {
      const error = new Error('ไม่พบข้อมูลหัวข้อของเดือนนี้');
      error.code = 'no_header';
      throw error;
    }

    if (!header?.sme_company_id) {
      const error = new Error('โปรดเชื่อมบริษัท SME ผู้ออกบิลก่อน');
      error.code = 'missing_sme';
      throw error;
    }

    if (header?.invoice_ref) {
      const error = new Error('สร้างใบแจ้งหนี้แล้ว');
      error.code = 'already';
      error.invoiceRef = header.invoice_ref;
      throw error;
    }

    const detail = contractDetails[companyId];
    const items = Array.isArray(detail?.items) ? detail.items : [];
    const sanitizedCodes = Array.isArray(options?.productCodes)
      ? Array.from(new Set(options.productCodes.map(code => String(code || '').trim()).filter(Boolean)))
      : [];
    let payableContracts = items.filter(item => Number(item.amount || 0) > 0);
    if (sanitizedCodes.length) {
      const allowed = new Set(sanitizedCodes.map(code => String(code)));
      payableContracts = payableContracts.filter(item => allowed.has(String(item.product_code || '')));
    }

    if (!payableContracts.length) {
      const error = new Error(
        sanitizedCodes.length
          ? 'ไม่มีบริการที่เลือกสำหรับบริษัทนี้'
          : 'ไม่มีรายการสัญญาจ้างที่เป็นจำนวนเงิน'
      );
      error.code = 'no_contracts';
      throw error;
    }

    return { header, payableContracts };
  }, [contractDetails, contractHeaders, ensureContractHeader]);

  const handleCreateInvoice = useCallback(async (company) => {
    if (!company) return;

    const companyId = company.id;
    setInvoiceCreatingId(companyId);
    try {
      let prepared;
      try {
        prepared = await prepareInvoiceData(company);
      } catch (error) {
        if (error?.code === 'already') {
          MySwal.fire('สร้างใบแจ้งหนี้แล้ว', `เลขที่: ${esc(error?.invoiceRef || '')}`, 'info');
        } else if (error?.code === 'missing_sme') {
          MySwal.fire(error?.message || 'โปรดเชื่อมบริษัท SME ผู้ออกบิลก่อน', '', 'warning');
        } else if (error?.code === 'no_contracts') {
          MySwal.fire(error?.message || 'ไม่มีรายการสัญญาจ้างที่เป็นจำนวนเงิน', '', 'warning');
        } else if (error?.code === 'no_header') {
          MySwal.fire(error?.message || 'ไม่พบข้อมูลหัวข้อของเดือนนี้', '', 'error');
        } else {
          console.error('prepareInvoiceData error:', error);
          MySwal.fire('❌ สร้างใบแจ้งหนี้ไม่สำเร็จ', error?.message || '', 'error');
        }
        return;
      }

      const { header, payableContracts } = prepared;
      const formatAmount = (value) => Number(value || 0).toLocaleString();
      const year = header.year || period.year;
      const month = header.month || period.month;
      const invoiceDateDefault = lastDayOfMonth(year, month);
      const dueDateDefault = addDays(invoiceDateDefault, 0);

      const contractListHtml = payableContracts
        .map(item => `
          <li>${esc(item.name || item.product_code)}
            <small class="text-muted"> [${esc(item.product_code)}]</small>
            — ${formatAmount(item.amount)} บาท
          </li>
        `)
        .join('');

      const totalAmount = payableContracts.reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const html = `
        <div class="text-start">
          <div class="mb-2"><strong>บริษัทลูกค้า:</strong> ${esc(companyName(company))}</div>
          <div class="mb-2"><strong>SME (ผู้ออกบิล):</strong> ${esc(header.sme_company_id || '-')}</div>
          <div class="mb-2"><strong>Invoice By:</strong> ${esc(header.invoice_by || '-')}</div>
          <div class="mb-2"><strong>เดือน:</strong> ${year}-${String(month).padStart(2, '0')}</div>
          <div class="mb-2"><strong>รายการสัญญาจ้าง (${payableContracts.length.toLocaleString()} รายการ)</strong></div>
          <ul class="mb-3">${contractListHtml}</ul>
          <div class="mb-3"><strong>ยอดรวม:</strong> ${formatAmount(totalAmount)} บาท</div>
          <div class="row g-2">
            <div class="col-6">
              <label class="form-label">Invoice Date</label>
              <input id="contract_iv_date" type="date" class="form-control" value="${invoiceDateDefault}">
            </div>
            <div class="col-6">
              <label class="form-label">Due Date</label>
              <input id="contract_iv_due" type="date" class="form-control" value="${dueDateDefault}">
            </div>
          </div>
          <div class="form-text mt-2">
            * ใบแจ้งหนี้จะสร้างจากสัญญาจ้างที่มีจำนวนเงินมากกว่า 0 ทั้งหมด
          </div>
        </div>
      `;

      const result = await MySwal.fire({
        title: 'สร้างใบแจ้งหนี้จากสัญญาจ้าง',
        html,
        width: 680,
        showCancelButton: true,
        confirmButtonText: 'สร้างใบแจ้งหนี้',
        cancelButtonText: 'ยกเลิก',
        focusConfirm: false,
        preConfirm: () => {
          const invoiceDate = document.getElementById('contract_iv_date')?.value;
          const dueDate = document.getElementById('contract_iv_due')?.value;
          if (!invoiceDate || !dueDate) {
            MySwal.showValidationMessage('กรุณากรอกวันที่ให้ครบ');
            return false;
          }
          return { invoice_date: invoiceDate, due_date: dueDate };
        }
      });

      if (!result.isConfirmed) return;
      const { invoice_date, due_date } = result.value;

      try {
        const payload = {
          header_id: header.header_id,
          invoice_date,
          due_date,
          include_contracts: true,
          contract_codes: payableContracts.map(item => item.product_code)
        };
        const storedTeamId = localStorage.getItem('team_id');
        if (storedTeamId) {
          const parsedTeam = Number(storedTeamId);
          payload.team_id = Number.isNaN(parsedTeam) ? storedTeamId : parsedTeam;
        }
        const response = await axios.post('/api/invoices/from-monthly-tax', payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const ivRef = response?.data?.invoice_ref || '';
        const already = response?.data?.already_exists;
        MySwal.fire(
          already ? 'มีใบแจ้งหนี้อยู่แล้ว' : '✅ สร้างใบแจ้งหนี้สำเร็จ',
          ivRef ? `เลขที่: ${esc(ivRef)}` : '',
          already ? 'info' : 'success'
        );

        const refreshed = await ensureContractHeader(companyId);
        if (refreshed?.invoice_ref) {
          receiptsLoadedRef.current.delete(refreshed.invoice_ref);
          await loadReceiptsForHeaders({ [companyId]: refreshed });
        }
        await fetchContractSummary(period.year, period.month, companies);
      } catch (error) {
        console.error('handleCreateInvoice error:', error);
        MySwal.fire('❌ สร้างใบแจ้งหนี้ไม่สำเร็จ', error?.response?.data?.error || '', 'error');
      }
    } finally {
      setInvoiceCreatingId(null);
    }
  }, [
    addDays,
    companies,
    ensureContractHeader,
    fetchContractSummary,
    lastDayOfMonth,
    loadReceiptsForHeaders,
    period.month,
    period.year,
    prepareInvoiceData,
    token
  ]);

  const defaultInvoiceDate = useMemo(
    () => lastDayOfMonth(period.year, period.month),
    [lastDayOfMonth, period.month, period.year]
  );

  const defaultDueDate = useMemo(
    () => addDays(defaultInvoiceDate, 0),
    [addDays, defaultInvoiceDate]
  );

  const filteredCompanies = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return companies.filter(company => {
      const name = companyName(company).toLowerCase();
      const tax = companyTaxId(company).toLowerCase();
      if (term && !name.includes(term) && !tax.includes(term)) return false;

      const detail = contractDetails[company.id];
      const items = Array.isArray(detail?.items) ? detail.items : [];
      if (!items.length && !contractSummary[company.id]) return false;

      if (activeProductFilter) {
        const hasProduct = items.some(item => (item.product_code || item.code) === activeProductFilter);
        if (!hasProduct) return false;
      }

      return items.length > 0 || !!contractSummary[company.id];
    });
  }, [companies, searchTerm, activeProductFilter, contractDetails, contractSummary]);

  const summaryMetrics = useMemo(() => {
    const stats = {
      totalCompanies: filteredCompanies.length,
      withContracts: 0,
      withoutContracts: 0,
      contractItems: 0,
      payableContracts: 0,
      totalAmount: 0,
      withInvoice: 0,
      readyForInvoice: 0,
      withReceipts: 0,
      averageAmount: 0,
    };

    filteredCompanies.forEach(company => {
      const detail = contractDetails[company.id];
      const items = Array.isArray(detail?.items) ? detail.items : [];
      const hasContract = !!contractSummary[company.id] || items.length > 0;
      if (hasContract) stats.withContracts += 1;
      stats.contractItems += items.length;

      const header = contractHeaders[company.id] || {};
      const invoiceRef = header.invoice_ref || '';
      const hasInvoice = !!invoiceRef;
      const hasSmeLink = header?.sme_company_id != null && header.sme_company_id !== '';
      const receipts = receiptsByCompany[company.id] || {};
      const hasReceipts = ['RI', 'RE', 'TAX'].some(type => receipts[type]);

      items.forEach(item => {
        const amount = Number(item.amount || 0);
        if (Number.isFinite(amount) && amount > 0) {
          stats.payableContracts += 1;
          stats.totalAmount += amount;
        }
      });

      if (hasInvoice) {
        stats.withInvoice += 1;
        if (hasReceipts) {
          stats.withReceipts += 1;
        }
      } else if (hasSmeLink && items.some(item => Number(item.amount || 0) > 0)) {
        stats.readyForInvoice += 1;
      }
    });

    stats.withoutContracts = Math.max(stats.totalCompanies - stats.withContracts, 0);
    stats.averageAmount = stats.payableContracts > 0
      ? stats.totalAmount / stats.payableContracts
      : 0;
    return stats;
  }, [
    filteredCompanies,
    contractDetails,
    contractSummary,
    contractHeaders,
    receiptsByCompany,
  ]);

  const quickContractCompanies = useMemo(() => {
    const term = quickContractSearch.trim().toLowerCase();
    const list = [...companies].sort((a, b) => {
      const nameA = companyName(a).toLowerCase();
      const nameB = companyName(b).toLowerCase();
      if (nameA === nameB) {
        return companyTaxId(a).localeCompare(companyTaxId(b));
      }
      return nameA.localeCompare(nameB);
    });
    if (!term) return list;
    return list.filter(company => {
      const name = companyName(company).toLowerCase();
      const taxId = companyTaxId(company).toLowerCase();
      return name.includes(term) || taxId.includes(term);
    });
  }, [companies, quickContractSearch]);

  const handleOpenBatchCreateModal = useCallback(() => {
    setBatchSelectedCompanyIds([]);
    setBatchSelectedProducts([]);
    setBatchInvoiceDate(defaultInvoiceDate);
    setBatchDueDate(defaultDueDate);
    setBatchValidationError('');
    setBatchCompanySearch('');
    setBatchProductSearch('');
    setShowBatchCreateModal(true);
  }, [defaultDueDate, defaultInvoiceDate]);

  const handleCloseBatchCreateModal = useCallback(() => {
    if (batchCreateSubmitting) return;
    setShowBatchCreateModal(false);
  }, [batchCreateSubmitting]);

  const handleBatchCreateSubmit = useCallback(async () => {
    if (!token) {
      MySwal.fire('โปรดเข้าสู่ระบบอีกครั้ง', '', 'warning');
      return;
    }
    if (!batchSelectedCompanyIds.length) {
      setBatchValidationError('กรุณาเลือกบริษัทที่ต้องการ');
      return;
    }
    if (!batchInvoiceDate || !batchDueDate) {
      setBatchValidationError('กรุณากรอกวันที่ให้ครบ');
      return;
    }

    setBatchValidationError('');
    setBatchCreateSubmitting(true);

    const selectedProducts = batchSelectedProducts.map(code => String(code));
    const summary = { success: [], skipped: [], errors: [] };

    try {
      for (const id of batchSelectedCompanyIds) {
        const company = companies.find(item => String(item.id) === String(id));
        if (!company) {
          summary.skipped.push({ company: { name: `ID: ${id}` }, reason: 'ไม่พบบริษัท' });
          continue;
        }

        let prepared;
        try {
          prepared = await prepareInvoiceData(company, { productCodes: selectedProducts });
        } catch (error) {
          if (error?.code === 'already') {
            summary.skipped.push({
              company,
              reason: error?.invoiceRef ? `มีใบแจ้งหนี้แล้ว (${error.invoiceRef})` : 'มีใบแจ้งหนี้อยู่แล้ว'
            });
          } else if (error?.code === 'missing_sme') {
            summary.skipped.push({ company, reason: error?.message || 'ยังไม่เชื่อมบริษัท SME' });
          } else if (error?.code === 'no_contracts') {
            summary.skipped.push({ company, reason: error?.message || 'ไม่มีบริการที่พร้อมสร้าง' });
          } else if (error?.code === 'no_header') {
            summary.errors.push({ company, reason: error?.message || 'ไม่พบข้อมูลหัวข้อของเดือนนี้' });
          } else {
            console.error('prepareInvoiceData error:', error);
            summary.errors.push({ company, reason: error?.message || 'ไม่สามารถเตรียมข้อมูลได้' });
          }
          continue;
        }

        try {
          const { header, payableContracts } = prepared;
          const payload = {
            header_id: header.header_id,
            invoice_date: batchInvoiceDate,
            due_date: batchDueDate,
            include_contracts: true,
            contract_codes: payableContracts.map(item => item.product_code)
          };
          const storedTeamId = localStorage.getItem('team_id');
          if (storedTeamId) {
            const parsedTeam = Number(storedTeamId);
            payload.team_id = Number.isNaN(parsedTeam) ? storedTeamId : parsedTeam;
          }
          const response = await axios.post('/api/invoices/from-monthly-tax', payload, {
            headers: { Authorization: `Bearer ${token}` }
          });
          const ivRef = response?.data?.invoice_ref || '';
          const already = response?.data?.already_exists;
          if (already) {
            summary.skipped.push({
              company,
              reason: ivRef ? `มีใบแจ้งหนี้แล้ว (${ivRef})` : 'มีใบแจ้งหนี้อยู่แล้ว'
            });
          } else {
            summary.success.push({ company, invoiceRef: ivRef });
          }

          const refreshed = await ensureContractHeader(company.id);
          if (refreshed?.invoice_ref) {
            receiptsLoadedRef.current.delete(refreshed.invoice_ref);
            await loadReceiptsForHeaders({ [company.id]: refreshed });
          }
        } catch (error) {
          console.error('batch invoice create error:', error);
          const reason = error?.response?.data?.error || error?.message || 'ไม่สามารถสร้างใบแจ้งหนี้ได้';
          summary.errors.push({ company, reason });
        }
      }

      const total = batchSelectedCompanyIds.length;
      const formatList = (list, formatter) => {
        if (!Array.isArray(list) || !list.length) return '';
        return list
          .slice(0, 10)
          .map(formatter)
          .filter(Boolean)
          .join('<br>');
      };

      const summaryHtml = [
        `<div><strong>ทั้งหมด:</strong> ${total.toLocaleString()} บริษัท</div>`,
        `<div><strong>สำเร็จ:</strong> ${summary.success.length.toLocaleString()} บริษัท</div>`,
        `<div><strong>ข้าม:</strong> ${summary.skipped.length.toLocaleString()} บริษัท</div>`,
        `<div><strong>ผิดพลาด:</strong> ${summary.errors.length.toLocaleString()} บริษัท</div>`
      ];

      const successPreview = formatList(summary.success, entry => {
        const ref = entry.invoiceRef ? ` (${esc(entry.invoiceRef)})` : '';
        return `${esc(companyName(entry.company) || '-')}${ref}`;
      });
      if (successPreview) {
        summaryHtml.push(`<div class="mt-2"><strong>สำเร็จ</strong><br>${successPreview}</div>`);
      }

      const skippedPreview = formatList(summary.skipped, entry => (
        `${esc(companyName(entry.company) || '-')}: ${esc(entry.reason || '-')}`
      ));
      if (skippedPreview) {
        summaryHtml.push(`<div class="mt-2"><strong>ข้าม</strong><br>${skippedPreview}</div>`);
      }

      const errorPreview = formatList(summary.errors, entry => (
        `${esc(companyName(entry.company) || '-')}: ${esc(entry.reason || '-')}`
      ));
      if (errorPreview) {
        summaryHtml.push(`<div class="mt-2"><strong>ผิดพลาด</strong><br>${errorPreview}</div>`);
      }

      MySwal.fire('สรุปการสร้างใบแจ้งหนี้ (หลายบริษัท)', summaryHtml.join(''), 'info');

      await fetchContractSummary(period.year, period.month, companies);
      setShowBatchCreateModal(false);
    } finally {
      setBatchCreateSubmitting(false);
    }
  }, [
    batchDueDate,
    batchInvoiceDate,
    batchSelectedCompanyIds,
    batchSelectedProducts,
    companies,
    ensureContractHeader,
    fetchContractSummary,
    loadReceiptsForHeaders,
    period.month,
    period.year,
    prepareInvoiceData,
    token
  ]);

  const openReceiptForm = useCallback(async (company) => {
    if (!company) return;
    try {
      setReceiptCompany(company);
      setReceiptInvoiceId(null);

      let header = contractHeaders[company.id];
      if (!header) {
        header = await ensureContractHeader(company.id);
      }

      let invoiceId = header?.invoice_id || null;
      const ivRef = header?.invoice_ref;

      if (!invoiceId && ivRef) {
        try {
          const res = await axios.get(
            `${process.env.REACT_APP_API_URL}/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          invoiceId = res?.data?.id || null;
        } catch (error) {
          console.error('openReceiptForm lookup error:', error);
        }
      }

      if (invoiceId) {
        setReceiptInvoiceId(invoiceId);
      }

      setShowReceiptModal(true);
    } catch (error) {
      console.error('openReceiptForm error:', error);
      MySwal.fire('ไม่สามารถเปิดฟอร์มใบเสร็จได้', '', 'error');
    }
  }, [contractHeaders, ensureContractHeader, token]);

  const handleReceiptSuccess = useCallback(async () => {
    const company = receiptCompany;
    if (company?.id) {
      try {
        const header = await ensureContractHeader(company.id);
        if (header?.invoice_ref) {
          receiptsLoadedRef.current.delete(header.invoice_ref);
          await loadReceiptsForHeaders({ [company.id]: header });
        }
      } catch (error) {
        console.error('handleReceiptSuccess ensure error:', error);
      }
    }

    try {
      await fetchContractSummary(period.year, period.month, companies);
    } catch (error) {
      console.error('handleReceiptSuccess refresh error:', error);
    }

    setShowReceiptModal(false);
    setReceiptInvoiceId(null);
    setReceiptCompany(null);
  }, [
    companies,
    ensureContractHeader,
    fetchContractSummary,
    loadReceiptsForHeaders,
    period.month,
    period.year,
    receiptCompany
  ]);

  const closeReceiptModal = useCallback(() => {
    setShowReceiptModal(false);
    setReceiptInvoiceId(null);
    setReceiptCompany(null);
  }, []);

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  useEffect(() => {
    if (!companies.length) return;
    fetchContractSummary(period.year, period.month, companies);
  }, [companies, period, fetchContractSummary]);
  const updateContractSelection = useCallback((code, shouldInclude) => {
    setContractSelected(prev => {
      const set = new Set(prev);
      if (shouldInclude) {
        set.add(code);
      } else {
        set.delete(code);
      }
      return Array.from(set);
    });
    if (shouldInclude) {
      setContractAmount(prev => (
        prev[code] != null ? prev : { ...prev, [code]: 0 }
      ));
    }
  }, []);

  const visibleContractItems = useMemo(() => {
    const query = contractSearch.trim().toLowerCase();
    if (!catalog.length) return [];
    if (!query) return catalog;
    return catalog.filter(item =>
      String(item.name || '').toLowerCase().includes(query) ||
      String(item.code || '').toLowerCase().includes(query)
    );
  }, [catalog, contractSearch]);

  const displayedProducts = useMemo(() => {
    if (!catalog.length) return [];
    if (!selectedProductCodes.length) return catalog;
    const selected = new Set(selectedProductCodes);
    return catalog.filter(item => selected.has(item.code));
  }, [catalog, selectedProductCodes]);

  const productPickerItems = useMemo(() => {
    const term = productPickerSearch.trim().toLowerCase();
    if (!catalog.length) return [];
    if (!term) return catalog;
    return catalog.filter(item =>
      String(item.name || '').toLowerCase().includes(term) ||
      String(item.code || '').toLowerCase().includes(term)
    );
  }, [catalog, productPickerSearch]);

  const populatedProducts = useMemo(() => catalog, [catalog]);

  const batchVisibleCompanies = useMemo(() => {
    const term = batchCompanySearch.trim().toLowerCase();
    return companies
      .slice()
      .sort((a, b) => companyName(a).localeCompare(companyName(b)))
      .filter(company => {
        if (!term) return true;
        const name = companyName(company).toLowerCase();
        const tax = companyTaxId(company).toLowerCase();
        return name.includes(term) || tax.includes(term);
      });
  }, [companies, batchCompanySearch]);

  const batchVisibleProducts = useMemo(() => {
    const list = Array.isArray(catalog) ? catalog : [];
    const term = batchProductSearch.trim().toLowerCase();
    const filtered = term
      ? list.filter(item => {
          const name = String(item.name || '').toLowerCase();
          const code = String(item.code || '').toLowerCase();
          const sub = String(item.sub_account_id || '').toLowerCase();
          return name.includes(term) || code.includes(term) || sub.includes(term);
        })
      : list;
    return filtered
      .slice()
      .sort((a, b) => String(a.name || a.code || '').localeCompare(String(b.name || b.code || '')));
  }, [catalog, batchProductSearch]);

  const selectedExportHeaders = useMemo(
    () => EXPORT_FIELD_DEFINITIONS
      .filter(field => exportFieldSelection[field.key])
      .map(field => field.key),
    [exportFieldSelection]
  );

  const runInvoiceAutomation = useCallback(async () => {
    if (!token) {
      MySwal.fire('โปรดเข้าสู่ระบบอีกครั้ง', '', 'warning');
      return;
    }
    if (autoInvoiceRunning || autoReceiptRunning) {
      return;
    }

    const targets = filteredCompanies;
    if (!targets.length) {
      MySwal.fire('ไม่มีบริษัทในตัวกรองปัจจุบัน', 'เลือกบริษัทที่ต้องการก่อนเริ่มสร้างใบแจ้งหนี้อัตโนมัติ', 'info');
      return;
    }

    const summary = { success: [], skipped: [], errors: [] };
    setAutoInvoiceRunning(true);
    setAutoInvoiceProgress({ current: 0, total: targets.length });

    try {
      for (let index = 0; index < targets.length; index += 1) {
        const company = targets[index];
        const label = companyName(company) || '-';

        try {
          let header = contractHeaders[company.id];
          if (!header) {
            header = await ensureContractHeader(company.id);
          }

          if (!header?.header_id) {
            summary.skipped.push({ company, reason: 'ยังไม่มีหัวข้อสำหรับเดือนนี้' });
            appendAiLog(`Skipped auto invoice for ${label}: header not ready.`, 'info');
            continue;
          }

          if (!header?.sme_company_id) {
            summary.skipped.push({ company, reason: 'ยังไม่ได้เชื่อมบริษัท SME ผู้ออกบิล' });
            appendAiLog(`Skipped auto invoice for ${label}: SME billing company missing.`, 'info');
            continue;
          }

          if (header?.invoice_ref) {
            summary.skipped.push({ company, reason: `มีใบแจ้งหนี้แล้ว (${header.invoice_ref})` });
            appendAiLog(`Skipped auto invoice for ${label}: already created (${header.invoice_ref}).`, 'info');
            continue;
          }

          const detail = contractDetails[company.id];
          const items = Array.isArray(detail?.items) ? detail.items : [];
          const payableContracts = items.filter(item => Number(item.amount || 0) > 0);
          if (!payableContracts.length) {
            summary.skipped.push({ company, reason: 'ไม่มีรายการสัญญาที่เป็นจำนวนเงิน' });
            appendAiLog(`Skipped auto invoice for ${label}: no payable contracts.`, 'info');
            continue;
          }

          const invoiceYear = header.year || period.year;
          const invoiceMonth = header.month || period.month;
          const invoiceDate = lastDayOfMonth(invoiceYear, invoiceMonth);
          const dueDate = addDays(invoiceDate, 0);

          const payload = {
            header_id: header.header_id,
            invoice_date: invoiceDate,
            due_date: dueDate,
            include_contracts: true,
            contract_codes: payableContracts.map(item => item.product_code)
          };

          try {
            if (typeof window !== 'undefined') {
              const storedTeamId = window.localStorage?.getItem('team_id');
              if (storedTeamId) {
                const parsedTeam = Number(storedTeamId);
                payload.team_id = Number.isNaN(parsedTeam) ? storedTeamId : parsedTeam;
              }
            }
          } catch (storageError) {
            console.error('auto invoice team id error:', storageError);
          }

          const response = await axios.post('/api/invoices/from-monthly-tax', payload, {
            headers: { Authorization: `Bearer ${token}` }
          });
          const ivRef = response?.data?.invoice_ref || '';
          const already = response?.data?.already_exists;

          const refreshed = await ensureContractHeader(company.id);
          if (refreshed?.invoice_ref) {
            receiptsLoadedRef.current.delete(refreshed.invoice_ref);
            await loadReceiptsForHeaders({ [company.id]: refreshed });
          }

          if (already) {
            summary.skipped.push({ company, reason: `สร้างไว้แล้ว (${ivRef || refreshed?.invoice_ref || '-'})` });
            appendAiLog(`Skipped auto invoice for ${label}: already exists (${ivRef || refreshed?.invoice_ref || '-'})`, 'info');
            continue;
          }

          summary.success.push({ company, invoiceRef: ivRef || refreshed?.invoice_ref || '' });
          appendAiLog(
            `Auto invoice created for ${label}${ivRef ? ` (IV: ${ivRef})` : ''}.`,
            'success'
          );
        } catch (error) {
          const message = error?.response?.data?.error || error?.message || 'unknown error';
          summary.errors.push({ company, reason: message });
          appendAiLog(`Auto invoice failed for ${label}: ${message}`, 'error');
        } finally {
          setAutoInvoiceProgress({ current: index + 1, total: targets.length });
        }
      }
    } finally {
      setAutoInvoiceRunning(false);
      setAutoInvoiceProgress({ current: 0, total: 0 });
    }

    if (summary.success.length) {
      try {
        await fetchContractSummary(period.year, period.month, companies);
      } catch (refreshError) {
        console.error('auto invoice refresh error:', refreshError);
      }
    }

    const formatList = (list, formatter) => {
      if (!list.length) return '';
      const preview = list.slice(0, 6).map(formatter);
      const extra = list.length > 6 ? '<br>…' : '';
      return `${preview.join('<br>')}${extra}`;
    };

    const summaryHtml = [
      `<div><strong>ทั้งหมด:</strong> ${targets.length.toLocaleString()} บริษัท</div>`,
      `<div><strong>สำเร็จ:</strong> ${summary.success.length.toLocaleString()} บริษัท</div>`,
      `<div><strong>ข้าม:</strong> ${summary.skipped.length.toLocaleString()} บริษัท</div>`,
      `<div><strong>ผิดพลาด:</strong> ${summary.errors.length.toLocaleString()} บริษัท</div>`
    ];

    const successPreview = formatList(summary.success, entry => {
      const ref = entry.invoiceRef ? ` (${esc(entry.invoiceRef)})` : '';
      return `${esc(companyName(entry.company) || '-')}${ref}`;
    });
    if (successPreview) {
      summaryHtml.push(`<div class="mt-2"><strong>สำเร็จ</strong><br>${successPreview}</div>`);
    }

    const skippedPreview = formatList(summary.skipped, entry => (
      `${esc(companyName(entry.company) || '-')}: ${esc(entry.reason || '-')}`
    ));
    if (skippedPreview) {
      summaryHtml.push(`<div class="mt-2"><strong>ข้าม</strong><br>${skippedPreview}</div>`);
    }

    const errorPreview = formatList(summary.errors, entry => (
      `${esc(companyName(entry.company) || '-')}: ${esc(entry.reason || '-')}`
    ));
    if (errorPreview) {
      summaryHtml.push(`<div class="mt-2"><strong>ผิดพลาด</strong><br>${errorPreview}</div>`);
    }

    MySwal.fire('สรุปการสร้างใบแจ้งหนี้อัตโนมัติ', summaryHtml.join(''), 'info');
  }, [
    token,
    autoInvoiceRunning,
    autoReceiptRunning,
    filteredCompanies,
    contractHeaders,
    ensureContractHeader,
    appendAiLog,
    contractDetails,
    period.year,
    period.month,
    lastDayOfMonth,
    addDays,
    loadReceiptsForHeaders,
    fetchContractSummary,
    companies
  ]);

  const runReceiptAutomation = useCallback(async () => {
    if (!token) {
      MySwal.fire('โปรดเข้าสู่ระบบอีกครั้ง', '', 'warning');
      return;
    }
    if (autoReceiptRunning || autoInvoiceRunning) {
      return;
    }

    const targets = filteredCompanies;
    if (!targets.length) {
      MySwal.fire('ไม่มีบริษัทในตัวกรองปัจจุบัน', 'เลือกบริษัทที่ต้องการก่อนเริ่มสร้างใบเสร็จอัตโนมัติ', 'info');
      return;
    }

    const summary = { success: [], skipped: [], errors: [] };
    setAutoReceiptRunning(true);
    setAutoReceiptProgress({ current: 0, total: targets.length });

    try {
      for (let index = 0; index < targets.length; index += 1) {
        const company = targets[index];
        const label = companyName(company) || '-';

        try {
          let header = contractHeaders[company.id];
          if (!header) {
            header = await ensureContractHeader(company.id);
          }

          const ivRef = header?.invoice_ref || '';
          if (!ivRef) {
            summary.skipped.push({ company, reason: 'ยังไม่มีใบแจ้งหนี้' });
            appendAiLog(`Skipped auto receipt for ${label}: invoice not ready.`, 'info');
            continue;
          }

          let invoiceId = header?.invoice_id || null;
          if (!invoiceId) {
            try {
              const lookup = await axios.get(
                `${process.env.REACT_APP_API_URL}/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
                { headers: { Authorization: `Bearer ${token}` } }
              );
              invoiceId = lookup?.data?.id || null;
            } catch (lookupError) {
              console.error('auto receipt lookup error:', lookupError);
            }
          }

          if (!invoiceId) {
            summary.errors.push({ company, reason: 'ไม่พบใบแจ้งหนี้สำหรับออกใบเสร็จ' });
            appendAiLog(`Auto receipt failed for ${label}: invoice not found.`, 'error');
            continue;
          }

          if (!header?.invoice_id || header.invoice_id !== invoiceId) {
            setContractHeaders(prev => ({
              ...prev,
              [company.id]: { ...header, invoice_id: invoiceId }
            }));
          }

          let invoiceData = null;
          try {
            const invoiceRes = await axios.get(
              `${process.env.REACT_APP_API_URL}/api/quotations/${invoiceId}`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            invoiceData = invoiceRes?.data || null;
          } catch (invoiceError) {
            console.error('auto receipt invoice fetch error:', invoiceError);
          }

          const totalAmount = Number(invoiceData?.total || 0);
          const todayIso = new Date().toISOString().slice(0, 10);
          const formData = new FormData();
          formData.append('invoice_id', invoiceId);
          formData.append('receipt_date', todayIso);
          formData.append('payment_date', todayIso);
          formData.append('payment_method', 'โอน');
          formData.append('receipt_note', `Auto receipt for ${monthValue}`);
          if (Number.isFinite(totalAmount) && totalAmount > 0) {
            formData.append('amount', totalAmount);
          }

          const response = await axios.post(
            `${process.env.REACT_APP_API_URL}/api/receipts`,
            formData,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const created = Array.isArray(response?.data?.created) ? response.data.created : [];

          const refreshed = await ensureContractHeader(company.id);
          const effectiveHeader = refreshed || header;
          if (effectiveHeader?.invoice_ref) {
            receiptsLoadedRef.current.delete(effectiveHeader.invoice_ref);
            await loadReceiptsForHeaders({
              [company.id]: { ...effectiveHeader, invoice_id: invoiceId }
            });
          }

          if (!created.length) {
            summary.skipped.push({ company, reason: 'มีใบเสร็จครบแล้ว' });
            appendAiLog(`Skipped auto receipt for ${label}: receipts already created.`, 'info');
            continue;
          }

          summary.success.push({ company, receipts: created });
          const createdTypes = created.map(item => item.receipt_type).filter(Boolean).join(', ');
          appendAiLog(
            `Auto receipts created for ${label}${createdTypes ? ` (${createdTypes})` : ''}.`,
            'success'
          );
        } catch (error) {
          const message = error?.response?.data?.error || error?.message || 'unknown error';
          summary.errors.push({ company, reason: message });
          appendAiLog(`Auto receipt failed for ${label}: ${message}`, 'error');
        } finally {
          setAutoReceiptProgress({ current: index + 1, total: targets.length });
        }
      }
    } finally {
      setAutoReceiptRunning(false);
      setAutoReceiptProgress({ current: 0, total: 0 });
    }

    const formatList = (list, formatter) => {
      if (!list.length) return '';
      const preview = list.slice(0, 6).map(formatter);
      const extra = list.length > 6 ? '<br>…' : '';
      return `${preview.join('<br>')}${extra}`;
    };

    const summaryHtml = [
      `<div><strong>ทั้งหมด:</strong> ${targets.length.toLocaleString()} บริษัท</div>`,
      `<div><strong>สำเร็จ:</strong> ${summary.success.length.toLocaleString()} บริษัท</div>`,
      `<div><strong>ข้าม:</strong> ${summary.skipped.length.toLocaleString()} บริษัท</div>`,
      `<div><strong>ผิดพลาด:</strong> ${summary.errors.length.toLocaleString()} บริษัท</div>`
    ];

    const successPreview = formatList(summary.success, entry => {
      const receiptLabels = Array.isArray(entry.receipts)
        ? entry.receipts.map(item => item.receipt_type).filter(Boolean).join(', ')
        : '';
      const suffix = receiptLabels ? ` (${esc(receiptLabels)})` : '';
      return `${esc(companyName(entry.company) || '-')}${suffix}`;
    });
    if (successPreview) {
      summaryHtml.push(`<div class="mt-2"><strong>สำเร็จ</strong><br>${successPreview}</div>`);
    }

    const skippedPreview = formatList(summary.skipped, entry => (
      `${esc(companyName(entry.company) || '-')}: ${esc(entry.reason || '-')}`
    ));
    if (skippedPreview) {
      summaryHtml.push(`<div class="mt-2"><strong>ข้าม</strong><br>${skippedPreview}</div>`);
    }

    const errorPreview = formatList(summary.errors, entry => (
      `${esc(companyName(entry.company) || '-')}: ${esc(entry.reason || '-')}`
    ));
    if (errorPreview) {
      summaryHtml.push(`<div class="mt-2"><strong>ผิดพลาด</strong><br>${errorPreview}</div>`);
    }

    MySwal.fire('สรุปการสร้างใบเสร็จอัตโนมัติ', summaryHtml.join(''), 'info');
  }, [
    token,
    autoReceiptRunning,
    autoInvoiceRunning,
    filteredCompanies,
    contractHeaders,
    ensureContractHeader,
    appendAiLog,
    loadReceiptsForHeaders,
    monthValue,
    setContractHeaders
  ]);

  const handleExportToExcel = useCallback(() => {
    try {
      if (!selectedExportHeaders.length) {
        MySwal.fire('กรุณาเลือกฟิลด์อย่างน้อย 1 รายการ', '', 'warning');
        return;
      }

      const headerLabels = selectedExportHeaders;

      const rows = [];

      filteredCompanies.forEach(company => {
        const header = contractHeaders[company.id] || {};
        const detail = contractDetails[company.id] || {};
        const items = Array.isArray(detail?.items) ? detail.items : [];
        const receipts = receiptsByCompany[company.id] || {};
        const receiptSummary = Object.values(receipts)
          .map(entry => {
            if (!entry) return '';
            const type = entry.type || '';
            const ref = entry.ref || '';
            const amount = Number(entry.amount || 0);
            const formattedAmount = Number.isFinite(amount) && amount !== 0
              ? `${amount.toLocaleString()} บาท`
              : '';
            const parts = [type, ref, formattedAmount].filter(Boolean);
            return parts.join(' ');
          })
          .filter(Boolean)
          .join('; ');

        const applyProductFilter = (item = {}) => {
          const code = item.product_code || item.code || '';
          if (activeProductFilter && code !== activeProductFilter) return false;
          if (selectedProductCodes.length && !selectedProductCodes.includes(code)) return false;
          return true;
        };

        const filteredItems = items.filter(item => applyProductFilter(item));
        const baseRow = {
          'Company Name': companyName(company),
          'Tax ID': companyTaxId(company),
          'Invoice Ref': header?.invoice_ref || '',
          'SME Company': header?.sme_company_id ?? '',
          'Has Invoice': header?.invoice_ref ? 'Yes' : 'No',
          'Receipts': receiptSummary,
          'Contract Source URL': detail?.source_url || ''
        };

        if (filteredItems.length === 0) {
          rows.push({
            ...baseRow,
            'Product Code': '',
            'Product Name': '',
            'Sub Account': '',
            'Amount (THB)': '',
            'Notes': '',
            'Start Date': '',
            'End Date': ''
          });
          return;
        }

        filteredItems.forEach(item => {
          const code = item.product_code || item.code || '';
          const amountValue = Number(item.amount || 0);
          const normalizedAmount = Number.isFinite(amountValue) ? amountValue : '';
          const note = item.note || item.description || item.remark || '';
          const startDate = item.start_date || item.begin_date || item.contract_start || '';
          const endDate = item.end_date || item.finish_date || item.contract_end || '';

          rows.push({
            ...baseRow,
            'Product Code': code,
            'Product Name': item.name || '',
            'Sub Account': item.sub_account_id || '',
            'Amount (THB)': normalizedAmount,
            'Notes': note,
            'Start Date': startDate,
            'End Date': endDate
          });
        });
      });

      if (!rows.length) {
        MySwal.fire('ไม่มีข้อมูลให้ส่งออก', 'กรุณาตรวจสอบตัวกรองหรือข้อมูลในระบบ', 'info');
        return;
      }

      const worksheet = XLSX.utils.aoa_to_sheet([
        ['Service Contract Export', monthValue],
        [],
        headerLabels
      ]);

      const dataMatrix = rows.map(row => headerLabels.map(label => row[label] ?? ''));
      XLSX.utils.sheet_add_aoa(worksheet, dataMatrix, { origin: 'A4' });

      worksheet['!cols'] = headerLabels.map(label => {
        const meta = EXPORT_FIELD_DEFINITIONS.find(field => field.key === label);
        return { wch: meta?.width || 20 };
      });

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Contracts');

      const filename = `service_contract_${period.year}_${String(period.month).padStart(2, '0')}.xlsx`;
      XLSX.writeFile(workbook, filename);
      setShowExportModal(false);
      MySwal.fire('ส่งออกไฟล์สำเร็จ', filename, 'success');
    } catch (error) {
      console.error('handleExportToExcel error:', error);
      MySwal.fire('ส่งออกข้อมูลไม่สำเร็จ', error?.message || '', 'error');
    }
  }, [
    activeProductFilter,
    contractDetails,
    contractHeaders,
    filteredCompanies,
    monthValue,
    period.month,
    period.year,
    receiptsByCompany,
    selectedProductCodes,
    selectedExportHeaders
  ]);

  const updateProductSelection = useCallback((code, shouldInclude) => {
    setSelectedProductCodes(prev => {
      const set = new Set(prev);
      if (shouldInclude) {
        set.add(code);
      } else {
        set.delete(code);
      }
      return Array.from(set);
    });
  }, []);

  const toggleProductSelection = useCallback((code) => {
    setSelectedProductCodes(prev => {
      const set = new Set(prev);
      if (set.has(code)) {
        set.delete(code);
      } else {
        set.add(code);
      }
      return Array.from(set);
    });
  }, []);

  const toggleExportField = useCallback((key) => {
    setExportFieldSelection(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const handleSelectAllProducts = useCallback(() => {
    setSelectedProductCodes(catalog.map(item => item.code));
  }, [catalog]);

  const handleClearProducts = useCallback(() => {
    setSelectedProductCodes([]);
  }, []);
  useEffect(() => {
    if (activeProductFilter && !populatedProducts.some(item => item.code === activeProductFilter)) {
      setActiveProductFilter(null);
    }
  }, [activeProductFilter, populatedProducts]);
  const resetContractFormState = useCallback(() => {
    setContractSelected([]);
    setContractAmount({});
    setContractSourceUrl('');
    setContractSearch('');
    setSmeSelected(null);
    setSmeSaving(false);
    setShowContractPicker(false);
    setContractBusy(false);
  }, []);

  const openContractModal = useCallback(async (company, mode = 'manage') => {
    if (!company) return;
    setContractModalMode(mode);
    setShowContractModal(true);
    resetContractFormState();
    setContractModalCompany(company);
    setContractBusy(true);
    try {
      if (!catalog.length) {
        const [g1, g2] = await Promise.all([
          axios.get('/api/chart-of-accounts-sub', {
            params: { sub: 'G1' },
            headers: { Authorization: `Bearer ${token}` }
          }),
          axios.get('/api/chart-of-accounts-sub', {
            params: { sub: 'G2' },
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        const merged = [...normalizeCoa(g1.data), ...normalizeCoa(g2.data)];
        const items = [];
        const seen = new Set();
        merged.forEach(item => {
          if (!isAllowedSub(item.sub_account_id)) return;
          if (!seen.has(item.code)) {
            seen.add(item.code);
            items.push(item);
          }
        });
        items.sort((a, b) =>
          a.sub_account_id.localeCompare(b.sub_account_id) ||
          String(a.name || '').localeCompare(String(b.name || '')) ||
          String(a.code || '').localeCompare(String(b.code || ''))
        );
        setCatalog(items);
        setContractDetails(prev => sanitizeDetailMap(prev));
        setSelectedProductCodes(prev => {
          if (!prev.length) return prev;
          const codes = new Set(items.map(it => it.code));
          return prev.filter(code => codes.has(code));
        });
      }

      try {
        await ensureContractHeader(company.id);
      } catch (headerError) {
        console.error("ensureContractHeader (openContractModal) error:", headerError);
      }

      const res = await axios.get(`/api/company-contracts/${company.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = res.data || {};
      const rawItems = Array.isArray(data.items) ? data.items : [];
      const sanitizedItems = sanitizeItems(rawItems);
      setContractSelected(sanitizedItems.map(item => item.product_code));
      const amountMap = {};
      sanitizedItems.forEach(item => {
        amountMap[item.product_code] = Number(item.amount || 0);
      });
      setContractAmount(amountMap);
      setContractSourceUrl(
        data.source_url ||
        (sanitizedItems.find(x => x.url)?.url) ||
        ''
      );
      setContractDetails(prev => ({ ...prev, [company.id]: { ...data, items: sanitizedItems } }));
    } catch (error) {
      console.error('load contract modal error:', error);
      MySwal.fire('โหลดข้อมูลสัญญาจ้างไม่สำเร็จ', error?.response?.data?.error || '', 'error');
    } finally {
      setContractBusy(false);
    }
  }, [catalog.length, ensureContractHeader, resetContractFormState, token]);

  useEffect(() => {
    if (!companies.length) return;
    const params = new URLSearchParams(location.search);
    const companyParam = params.get('company');
    if (!companyParam) {
      autoOpenRef.current = null;
      return;
    }
    if (autoOpenRef.current === companyParam) return;
    const target = companies.find(company => String(company.id) === companyParam);
    if (target) {
      autoOpenRef.current = companyParam;
      openContractModal(target, 'manage');
    }
  }, [companies, location.search, openContractModal]);

  useEffect(() => {
    if (!contractModalCompany) {
      smeLinkSyncRef.current = null;
      setSmeSelected(null);
      return;
    }

    if (!currentSmeLinkKey) {
      smeLinkSyncRef.current = null;
      return;
    }

    if (smeLinkSyncRef.current === currentSmeLinkKey) {
      return;
    }
    smeLinkSyncRef.current = currentSmeLinkKey;

    const [, linkIdPart = ''] = currentSmeLinkKey.split(':');
    if (!linkIdPart) {
      return;
    }
    const linkValue = String(linkIdPart);

    const applySelection = (optionList = []) => {
      const found = optionList.find(opt => opt.value === linkValue);
      setSmeSelected(found || { value: linkValue, label: `#${linkValue}` });
    };

    const existing = smeOptions.find(opt => opt.value === linkValue);
    if (existing) {
      applySelection(smeOptions);
      return;
    }

    let cancelled = false;

    (async () => {
      const opts = await fetchSmeCompanies();
      if (cancelled) return;
      applySelection(opts);
    })();

    return () => {
      cancelled = true;
    };
  }, [contractModalCompany, currentSmeLinkKey, fetchSmeCompanies, smeOptions]);

  const closeContractModal = useCallback(() => {
    resetContractFormState();
    setContractModalCompany(null);
    setShowContractModal(false);
    setContractModalMode('manage');
    setQuickContractSearch('');
    autoOpenRef.current = null;
    navigate('/service-contract', { replace: true });
  }, [navigate, resetContractFormState]);

  const saveContracts = useCallback(async () => {
    if (!contractModalCompany) return;
    const items = contractSelected.map(code => ({
      product_code: code,
      amount: Number(contractAmount[code] || 0)
    }));
    try {
      setContractBusy(true);
      await axios.put(
        `/api/company-contracts/${contractModalCompany.id}`,
        {
          source_url: String(contractSourceUrl || '').trim(),
          items
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      MySwal.fire('✅ บันทึกสัญญาจ้างสำเร็จ', '', 'success');
      await fetchContractSummary(period.year, period.month, companies);
      closeContractModal();
    } catch (error) {
      console.error('save contracts error:', error);
      MySwal.fire('❌ บันทึกไม่สำเร็จ', error?.response?.data?.error || '', 'error');
    } finally {
      setContractBusy(false);
    }
  }, [
    companies,
    contractAmount,
    contractModalCompany,
    contractSelected,
    contractSourceUrl,
    fetchContractSummary,
    period,
    token,
    closeContractModal
  ]);

  const handleSaveSmeLink = useCallback(async () => {
    if (!contractModalCompany) return;
    const rawValue = smeSelected?.value;
    const parsed = rawValue == null || rawValue === "" ? null : Number(rawValue);
    const smeId = parsed != null && !Number.isNaN(parsed) ? parsed : null;
    try {
      setSmeSaving(true);
      smeLinkSyncRef.current = null;
      const header = await ensureContractHeader(contractModalCompany.id, { sme_company_id: smeId });
      if (smeId == null) {
        setContractHeaders(prev => ({
          ...prev,
          [contractModalCompany.id]: {
            ...(prev[contractModalCompany.id] || {}),
            sme_company_id: null
          }
        }));
        setSmeSelected(null);
      } else if (header?.sme_company_id != null) {
        setContractHeaders(prev => ({
          ...prev,
          [contractModalCompany.id]: {
            ...(prev[contractModalCompany.id] || {}),
            sme_company_id: header.sme_company_id
          }
        }));
      }
      const label = smeId != null ? (smeSelected?.label || `#${smeId}`) : "ลบการเชื่อมแล้ว";
      MySwal.fire("เชื่อมบริษัทสำเร็จ", label, "success");
    } catch (error) {
      console.error("handleSaveSmeLink error:", error);
      MySwal.fire("เกิดข้อผิดพลาดในการเชื่อมบริษัท", error?.response?.data?.error || "", "error");
    } finally {
      setSmeSaving(false);
    }
  }, [contractModalCompany, ensureContractHeader, smeSelected]);

  const handleManageContracts = useCallback((company, mode = 'manage') => {
    if (!company) return;
    autoOpenRef.current = String(company.id);
    navigate(`/service-contract?company=${company.id}`);
    openContractModal(company, mode);
  }, [navigate, openContractModal]);

  const startCreateMode = useCallback(() => {
    autoOpenRef.current = null;
    resetContractFormState();
    setContractModalMode('create');
    setShowContractModal(true);
    setContractModalCompany(null);
    setQuickContractSearch('');
    navigate('/service-contract', { replace: true });
  }, [navigate, resetContractFormState]);
  const applyRecommendedProductCodes = useCallback((codes = []) => {
    const sanitized = Array.isArray(codes)
      ? Array.from(new Set(codes.map(code => String(code || '').trim()).filter(Boolean)))
      : [];
    if (!sanitized.length) return;

    let changed = false;
    setSelectedProductCodes(prev => {
      const prevKey = Array.isArray(prev) ? prev.join('|') : '';
      const nextKey = sanitized.join('|');
      if (prevKey === nextKey) {
        return prev;
      }
      changed = true;
      return sanitized;
    });

    if (changed) {
      const preview = sanitized.slice(0, 5).join(', ');
      appendAiLog(
        `AI recommended focus products (${sanitized.length}): ${preview}${sanitized.length > 5 ? ', ...' : ''}`,
        'info'
      );
    }
  }, [appendAiLog]);

  const cancelAiAutopilot = useCallback(() => {
    if (aiAutopilotTimerRef.current) {
      clearTimeout(aiAutopilotTimerRef.current);
      aiAutopilotTimerRef.current = null;
    }
    setAiExecuting(false);
    setAiAutopilotQueue([]);
    setAiCurrentTask(null);
    setAiPendingCount(0);
  }, []);

  const startAiAutopilot = useCallback(() => {
    if (!aiActionPlan.length) {
      appendAiLog("No AI tasks queued. Run AI first or adjust filters.", "info");
      return;
    }
    cancelAiAutopilot();
    setAiAutopilotQueue(aiActionPlan.map(item => ({
      id: item.id,
      company: item.company
    })));
    setAiPendingCount(aiActionPlan.length);
    setAiExecuting(true);
    appendAiLog(`Autopilot queued ${aiActionPlan.length.toLocaleString()} companies.`, "info");
  }, [aiActionPlan, appendAiLog]);

  useEffect(() => {
    if (!aiExecuting) return;
    if (aiBusy || contractModalCompany) return;

    if (!aiAutopilotQueue.length) {
      appendAiLog("Autopilot finished. Review the prepared contracts.", "success");
      cancelAiAutopilot();
      return;
    }

    const nextTask = aiAutopilotQueue[0];
    const companySource = nextTask?.company;
    const companyId = companySource?.id ?? nextTask?.id;
    const company = companySource ?? companies.find(item => String(item.id) === String(companyId));
    if (!company) {
      appendAiLog(`Autopilot skipped a missing company (${companyId}).`, "warning");
      const remainingCount = Math.max(aiAutopilotQueue.length - 1, 0);
      setAiAutopilotQueue(prev => prev.slice(1));
      setAiPendingCount(remainingCount);
      setAiCurrentTask(null);
      return;
    }

    const outstanding = Math.max(aiAutopilotQueue.length - 1, 0) + 1;
    setAiAutopilotQueue(prev => prev.slice(1));
    setAiPendingCount(outstanding);
    setAiCurrentTask(companyName(company));
    appendAiLog(`Autopilot preparing ${companyName(company)}.`, "info");
    handleManageContracts(company);

    if (aiAutopilotTimerRef.current) {
      clearTimeout(aiAutopilotTimerRef.current);
      aiAutopilotTimerRef.current = null;
    }

    aiAutopilotTimerRef.current = setTimeout(() => {
      if (selectedProductCodes.length) {
        selectedProductCodes.forEach(code => updateContractSelection(code, true));
        appendAiLog(`Autopilot selected ${selectedProductCodes.length.toLocaleString()} products for ${companyName(company)}.`, "success");
      } else {
        appendAiLog(`Autopilot left ${companyName(company)} ready for manual configuration.`, "info");
      }
      aiAutopilotTimerRef.current = null;
    }, 200);
  }, [
    aiExecuting,
    aiBusy,
    contractModalCompany,
    aiAutopilotQueue,
    companies,
    selectedProductCodes,
    handleManageContracts,
    updateContractSelection,
    appendAiLog,
    cancelAiAutopilot
  ]);

  const runAgenticAutomation = useCallback(async (trigger = "auto", options = {}) => {
    if (automationMode !== "ai") return;
    if (trigger === "manual-run") {
      cancelAiAutopilot();
    }

    const { force = false } = options;
    const signatureBase = `${trigger}|${period.year}-${String(period.month).padStart(2, "0")}|${(selectedProductCodes || []).slice().sort().join(",")}`;
    if (!force && lastAutomationSignatureRef.current === signatureBase) return;
    lastAutomationSignatureRef.current = signatureBase;

    if (aiBusyRef.current) return;
    aiBusyRef.current = true;
    setAiBusy(true);
    setAiWorkflow({ preparation: [], printing: [] });
    appendAiLog(`AI automation triggered (${trigger}).`, "info");

    try {
      let workingCompanies = companies;
      if (!workingCompanies.length) {
        appendAiLog("Fetching company list...", "info");
        const fetched = await fetchCompanies();
        if (Array.isArray(fetched) && fetched.length) {
          workingCompanies = fetched;
        } else {
          workingCompanies = [];
        }
      }

      appendAiLog(`Sending ${workingCompanies.length.toLocaleString()} companies to AI for ${monthValue}.`, "info");

      const summaryResponse = await fetchContractSummary(period.year, period.month, workingCompanies);
      const summaryData = summaryResponse?.summary ?? contractSummary;
      const detailData = summaryResponse?.details ?? contractDetails;

      const payload = {
        period: { year: period.year, month: period.month },
        selectedProductCodes,
        companies: workingCompanies.map(company => ({
          id: company.id,
          name: companyName(company),
          taxId: companyTaxId(company)
        })),
        summary: summaryData,
        details: detailData,
      };

      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await axios.post('/api/automation/service-contract/plan', payload, { headers });
      const data = res?.data || {};

      const logs = Array.isArray(data.logs) ? data.logs : [];
      if (logs.length) {
        logs.forEach(entry => {
          if (!entry) return;
          const level = entry.level || entry.status || 'info';
          const message = entry.message || entry.text || '';
          if (message) appendAiLog(message, level);
        });
      } else {
        appendAiLog('AI plan ready.', 'success');
      }

      const planItems = Array.isArray(data.actionPlan) ? data.actionPlan : [];
      setAiActionPlan(planItems.map((item, index) => {
        const companyFromPlan = item && typeof item.company === 'object' ? item.company : null;
        const companyId = item?.companyId || item?.company_id || item?.id || companyFromPlan?.id || '';
        const match = workingCompanies.find(c => String(c.id) === String(companyId)) || companyFromPlan || null;
        const fallbackTitle = item?.title || (match ? companyName(match) : `Task ${index + 1}`);
        const taxIdFromPlan = item?.taxId || item?.tax_id;
        const subtitle = item?.subtitle
          || (taxIdFromPlan ? `Tax ID: ${taxIdFromPlan}` : '')
          || (match && companyTaxId(match) ? `Tax ID: ${companyTaxId(match)}` : '');

        const normalizeArray = (value) => Array.isArray(value)
          ? Array.from(new Set(value.map(entry => String(entry || '').trim()).filter(Boolean)))
          : [];

        return {
          id: companyId || `task-${index + 1}`,
          companyId: companyId || (match ? String(match.id) : ''),
          title: fallbackTitle,
          subtitle,
          reason: item?.reason || item?.summary || item?.note || '',
          steps: normalizeArray(item?.steps),
          productCodes: normalizeArray(item?.productCodes || item?.products),
          amountNotes: normalizeArray(item?.amountNotes || item?.amounts || item?.amountHints),
          company: match,
        };
      }));

      if (Array.isArray(data.recommendedProductCodes) && data.recommendedProductCodes.length) {
        applyRecommendedProductCodes(data.recommendedProductCodes);
      }

      const workflowPrep = Array.isArray(data?.workflow?.preparation)
        ? data.workflow.preparation.filter(Boolean)
        : [];
      const workflowPrint = Array.isArray(data?.workflow?.printing)
        ? data.workflow.printing.filter(Boolean)
        : [];
      setAiWorkflow({ preparation: workflowPrep, printing: workflowPrint });

      if (!planItems.length) {
        cancelAiAutopilot();
      }
    } catch (error) {
      console.error("agentic automation error:", error);
      const message = error?.response?.data?.error || error?.message || "Unknown error";
      appendAiLog(`Automation failed: ${message}`, "error");
      setAiActionPlan([]);
      setAiWorkflow({ preparation: [], printing: [] });
    } finally {
      aiBusyRef.current = false;
      setAiBusy(false);
    }
  }, [
    appendAiLog,
    applyRecommendedProductCodes,
    automationMode,
    cancelAiAutopilot,
    companies,
    contractDetails,
    contractSummary,
    fetchCompanies,
    fetchContractSummary,
    monthValue,
    period.year,
    period.month,
    selectedProductCodes,
    token
  ]);

  const handleAutomationModeChange = useCallback((event) => {
    setAutomationMode(event.target.checked ? "ai" : "manual");
  }, []);

  const handleManualAiRun = useCallback(() => {
    runAgenticAutomation("manual-run", { force: true });
  }, [runAgenticAutomation]);

  useEffect(() => {
    try {
      const mode = automationMode === "ai" ? "ai" : "manual";
      localStorage.setItem(AUTOMATION_MODE_KEY, mode);
    } catch (error) {
      console.error("persist automation mode error:", error);
    }
    if (automationInitialRenderRef.current) {
      automationInitialRenderRef.current = false;
      return;
    }
    if (automationMode === "ai") {
      appendAiLog("AI automation enabled.", "success");
      lastAutomationSignatureRef.current = "";
    } else {
      appendAiLog("AI automation disabled.", "info");
      aiBusyRef.current = false;
      setAiBusy(false);
      cancelAiAutopilot();
      setAiActionPlan([]);
    }
  }, [appendAiLog, automationMode, cancelAiAutopilot]);

  useEffect(() => {
    if (automationMode !== "ai") return;
    runAgenticAutomation("mode-switch", { force: true });
  }, [automationMode, runAgenticAutomation]);

  useEffect(() => {
    if (automationMode !== "ai") return;
    runAgenticAutomation("period-change");
  }, [automationMode, monthValue, selectedProductCodes, runAgenticAutomation]);

  const activeContractHeader = contractModalCompany ? contractHeaders[contractModalCompany.id] : null;
  const activeContractDetail = contractModalCompany ? contractDetails[contractModalCompany.id] : null;
  const activeContractItems = Array.isArray(activeContractDetail?.items) ? activeContractDetail.items : [];
  const activeInvoiceRef = activeContractHeader?.invoice_ref || '';
  const activeHasInvoice = !!activeInvoiceRef;
  const activeHasSmeLink = activeContractHeader?.sme_company_id != null && activeContractHeader.sme_company_id !== '';
  const activeProductCount = activeContractItems.length;
  const activeContractTotal = activeContractItems.reduce(
    (sum, item) => sum + (Number.isFinite(Number(item.amount)) ? Number(item.amount) : 0),
    0
  );
  const activePayableCount = activeContractItems.filter(item => Number(item.amount || 0) > 0).length;
  const activeSelectedCount = contractSelected.length;
  const activeSelectedTotal = contractSelected.reduce((sum, code) => {
    const value = Number(contractAmount[code] ?? 0);
    return sum + (Number.isNaN(value) ? 0 : value);
  }, 0);

  return (
    <div className="d-flex">
      <Sidebar />
      <Container className="mt-4">
        <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-3">
          <div>
            <h2 className="mb-1">สัญญาจ้าง</h2>
            <div className="text-muted small">
              จัดการรายการ COA กลุ่ม G1/G2 ที่ผูกกับแต่ละบริษัท
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={fetchCompanies}
              disabled={loadingCompanies}
            >
              <i className="bi bi-arrow-repeat me-1" /> รีเฟรช
            </Button>
          </div>

        </div>

        <Row className="g-3 mb-4">
          <Col lg={3} md={6}>
            <Card className="shadow-sm h-100 border-0">
              <Card.Body>
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <div className="text-muted text-uppercase small fw-semibold">บริษัทที่แสดง</div>
                    <div className="fs-2 fw-bold mb-1">{formatNumber(summaryMetrics.totalCompanies)}</div>
                    <div className="text-muted small">
                      ทั้งหมด {formatNumber(companies.length)} บริษัท
                    </div>
                  </div>
                  {summaryLoading && (
                    <Spinner animation="border" size="sm" variant="primary" />
                  )}
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col lg={3} md={6}>
            <Card className="shadow-sm h-100 border-0">
              <Card.Body>
                <div className="text-muted text-uppercase small fw-semibold">บริษัทที่มีสัญญาจ้าง</div>
                <div className="fs-2 fw-bold mb-1">{formatNumber(summaryMetrics.withContracts)}</div>
                <div className="text-muted small mb-1">
                  รวม {formatNumber(summaryMetrics.contractItems)} รายการสัญญา
                </div>
                <div className="text-muted small">
                  ยังไม่มีสัญญา {formatNumber(summaryMetrics.withoutContracts)} บริษัท
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col lg={3} md={6}>
            <Card className="shadow-sm h-100 border-0">
              <Card.Body>
                <div className="text-muted text-uppercase small fw-semibold">พร้อมสร้างใบแจ้งหนี้</div>
                <div className="fs-2 fw-bold mb-1">{formatNumber(summaryMetrics.readyForInvoice)}</div>
                <div className="text-muted small mb-1">
                  สร้างแล้ว {formatNumber(summaryMetrics.withInvoice)} บริษัท
                </div>
                <div className="text-muted small">
                  มีใบเสร็จแล้ว {formatNumber(summaryMetrics.withReceipts)} บริษัท
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col lg={3} md={6}>
            <Card className="shadow-sm h-100 border-0">
              <Card.Body>
                <div className="text-muted text-uppercase small fw-semibold">ยอดสัญญาที่เป็นจำนวนเงิน</div>
                <div className="fs-2 fw-bold mb-1">{formatCurrency(summaryMetrics.totalAmount)} บาท</div>
                <div className="text-muted small">
                  เฉลี่ย {formatCurrency(summaryMetrics.averageAmount)} บาท/รายการที่ชำระได้
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        <Row className="g-3 align-items-end mb-3">
          <Col md={4}>
            <Form.Label>ค้นหาบริษัท</Form.Label>
            <Form.Control
              type="text"
              placeholder="พิมพ์ชื่อบริษัทหรือเลขผู้เสียภาษี..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </Col>
          <Col md={4}>
            <Form.Label>รายการบริการ</Form.Label>
            <div className="d-flex gap-2">
              <Form.Select
                value={activeProductFilter || ''}
                onChange={(event) => setActiveProductFilter(event.target.value || null)}
                className="flex-grow-1"
              >
                <option value="">บริการทั้งหมด</option>
                {displayedProducts.map(item => (
                  <option key={item.code} value={item.code}>
                    {item.name || item.code}
                  </option>
                ))}
              </Form.Select>
              <Button
                variant="outline-primary"
                size="sm"
                className="flex-shrink-0"
                onClick={() => setShowProductPicker(true)}
              >
                <i className="bi bi-ui-checks-grid me-1" /> จัดการ
              </Button>
            </div>
            <div className="form-text mt-1">
              {selectedProductCodes.length > 0
                ? `แสดงเฉพาะ ${selectedProductCodes.length.toLocaleString()} รายการที่เลือก`
                : 'แสดงทุกผลิตภัณฑ์ G1/G2'}
            </div>
          </Col>
          <Col md="auto" className="ms-auto">
            <div className="d-flex gap-2 mt-2 mt-md-4">
              <Button
                variant="primary"
                className="d-flex align-items-center"
                onClick={startCreateMode}
              >
                <span className="me-2" role="img" aria-label="create">➕</span>
                สร้าง
              </Button>
              <Button
                variant="success"
                className="d-flex align-items-center"
                onClick={() => setShowExportModal(true)}
              >
                <i className="bi bi-file-earmark-excel me-2" /> ส่งออก Excel
              </Button>
            </div>
          </Col>
        </Row>
        <Modal show={showExportModal} onHide={() => setShowExportModal(false)} centered>
          <Modal.Header closeButton>
            <Modal.Title>เลือกฟิลด์ที่จะส่งออก</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {EXPORT_FIELD_DEFINITIONS.map(field => {
              const sanitized = field.key.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
              return (
                <Form.Check
                  key={field.key}
                  id={`export-field-${sanitized}`}
                  type="checkbox"
                  label={`${field.label} (${field.key})`}
                  checked={!!exportFieldSelection[field.key]}
                  onChange={() => toggleExportField(field.key)}
                />
              );
            })}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowExportModal(false)}>
              ยกเลิก
            </Button>
            <Button variant="primary" onClick={handleExportToExcel}>
              ส่งออก
            </Button>
          </Modal.Footer>
        </Modal>

        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <Button
            variant="outline-primary"
            className="d-flex align-items-center"
            onClick={runInvoiceAutomation}
            disabled={autoInvoiceRunning || autoReceiptRunning || !filteredCompanies.length}
          >
            {autoInvoiceRunning ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                กำลังสร้างใบแจ้งหนี้...
              </>
            ) : (
              <>
                <i className="bi bi-robot me-2" /> สร้างใบแจ้งหนี้อัตโนมัติ
              </>
            )}
          </Button>
          <Button
            variant="outline-success"
            className="d-flex align-items-center"
            onClick={runReceiptAutomation}
            disabled={autoReceiptRunning || autoInvoiceRunning || !filteredCompanies.length}
          >
            {autoReceiptRunning ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                กำลังสร้างใบเสร็จ...
              </>
            ) : (
              <>
                <i className="bi bi-cash-coin me-2" /> สร้างใบเสร็จอัตโนมัติ
              </>
            )}
          </Button>
          {(autoInvoiceRunning || autoReceiptRunning) && (
            <div className="small text-muted ms-1">
              {autoInvoiceRunning && autoInvoiceProgress.total
                ? `กำลังประมวลผล ${autoInvoiceProgress.current.toLocaleString()}/${autoInvoiceProgress.total.toLocaleString()} บริษัท`
                : autoReceiptRunning && autoReceiptProgress.total
                  ? `กำลังประมวลผล ${autoReceiptProgress.current.toLocaleString()}/${autoReceiptProgress.total.toLocaleString()} บริษัท`
                  : 'กำลังดำเนินการ...'}
            </div>
          )}
        </div>



        {loadingCompanies ? (
          <div className="d-flex align-items-center justify-content-center" style={{ minHeight: '30vh' }}>
            <Spinner animation="border" role="status">
              <span className="visually-hidden">กำลังโหลด...</span>
            </Spinner>
          </div>
        ) : filteredCompanies.length === 0 ? (
          <Alert variant="secondary">ไม่พบบริษัทที่ตรงกับเงื่อนไข</Alert>
        ) : (
          <Card className="shadow-sm">
            <Card.Body className="p-0">
              <div className="table-responsive">
                <Table striped hover responsive className="mb-0 align-middle">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: '60px' }}>No.</th>
                      <th>Company Name</th>
                      <th>Contract No.</th>
                      <th>Services</th>
                      <th>Status</th>
                      <th style={{ width: '260px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCompanies.map((company, index) => {
                      const hasContract = !!contractSummary[company.id];
                      const detail = contractDetails[company.id];
                      const contractItems = Array.isArray(detail?.items) ? detail.items : [];
                      const contractNumbers = Array.from(new Set(
                        contractItems
                          .map(item => getContractNumberFromItem(item))
                          .filter(Boolean)
                      ));
                      const serviceList = Array.from(new Set(
                        contractItems
                          .map(item => item.name || item.product_name || item.productName || item.product_code || item.code)
                          .filter(Boolean)
                      ));
                      const totalContract = contractItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
                      const header = contractHeaders[company.id];
                      const invoiceRef = header?.invoice_ref || '';
                      const hasInvoice = !!invoiceRef;
                      const hasSmeLink = header?.sme_company_id != null && header.sme_company_id !== '';
                      const payableContracts = contractItems.filter(item => Number(item.amount || 0) > 0);
                      const receipts = receiptsByCompany[company.id] || {};
                      const hasAnyReceipt = ['RI', 'RE', 'TAX'].some(type => receipts[type]);
                      const invoiceButtonDisabled = hasInvoice || !hasSmeLink || payableContracts.length === 0 || invoiceCreatingId === company.id;
                      const invoiceTooltipMessage = (() => {
                        if (hasInvoice) return `สร้างแล้ว (IV: ${invoiceRef})`;
                        if (!header?.header_id) return 'กำลังเตรียมข้อมูลหัวข้อของเดือนนี้';
                        if (!hasSmeLink) return 'โปรดเชื่อมบริษัท SME ผู้ออกบิลก่อน';
                        if (!payableContracts.length) return 'ไม่มีรายการสัญญาจ้างที่เป็นจำนวนเงิน';
                        if (invoiceCreatingId === company.id) return 'กำลังสร้างใบแจ้งหนี้...';
                        return 'สร้างใบแจ้งหนี้จากสัญญาจ้างของเดือนนี้';
                      })();
                      return (
                        <tr key={company.id}>
                          <td>{index + 1}</td>
                          <td>
                            <div className="fw-semibold">{companyName(company) || '-'}</div>
                            <div className="text-muted small">เลขผู้เสียภาษี: {companyTaxId(company) || '-'}</div>
                          </td>
                          <td>{contractNumbers.length ? contractNumbers.join(', ') : '-'}</td>
                          <td>
                            {serviceList.length ? (
                              <div className="d-flex flex-wrap gap-1">
                                {serviceList.map(service => (
                                  <Badge key={`${company.id}-${service}`} bg="light" text="dark" className="fw-normal">
                                    {service}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-muted">-</span>
                            )}
                          </td>
                          <td>
                            <div className="d-flex flex-column gap-2">
                              <div className="d-flex flex-wrap gap-2">
                                <Badge bg={hasContract ? 'success' : 'secondary'} className="fw-normal text-uppercase">
                                  {hasContract ? 'มีสัญญาจ้าง' : 'ยังไม่มีสัญญา'}
                                </Badge>
                                <Badge
                                  bg={hasInvoice ? 'success' : 'warning'}
                                  className={`fw-semibold ${hasInvoice ? '' : 'text-dark'}`}
                                >
                                  {hasInvoice ? 'มีใบแจ้งหนี้แล้ว' : 'ยังไม่สร้างใบแจ้งหนี้'}
                                </Badge>
                              </div>
                              {hasContract && (
                                <div className="text-muted small">ยอดรวมสัญญา: {totalContract.toLocaleString()} บาท</div>
                              )}
                              {hasInvoice && (
                                <div className="d-flex flex-wrap gap-2 align-items-center">
                                  <Button
                                    variant="link"
                                    size="sm"
                                    className="p-0 text-decoration-none"
                                    onClick={() => openInvoicePrintByRef(invoiceRef)}
                                  >
                                    <i className="bi bi-receipt-cutoff me-1" /> IV: {invoiceRef}
                                  </Button>
                                  {['RI', 'RE', 'TAX'].map(type => {
                                    const receipt = receipts[type];
                                    if (!receipt) return null;
                                    return (
                                      <Button
                                        key={`${company.id}-${type}`}
                                        variant="outline-success"
                                        size="sm"
                                        className="d-flex align-items-center gap-1"
                                        onClick={() => openReceiptPrint(receipt)}
                                      >
                                        <i className="bi bi-printer" /> {type}: {receipt.ref || '-'}
                                      </Button>
                                    );
                                  })}
                                  {!hasAnyReceipt && (
                                    <Badge bg="secondary" className="fw-normal">ยังไม่มีใบเสร็จ</Badge>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="d-flex flex-wrap gap-2">
                              <OverlayTrigger
                                placement="top"
                                overlay={<Tooltip id={`invoice-tip-${company.id}`}>{invoiceTooltipMessage}</Tooltip>}
                              >
                                <span className="d-inline-block">
                                  <Button
                                    variant={hasInvoice ? 'success' : 'outline-primary'}
                                    size="sm"
                                    disabled={invoiceButtonDisabled}
                                    style={invoiceButtonDisabled ? { pointerEvents: 'none' } : undefined}
                                    onClick={() => handleCreateInvoice(company)}
                                  >
                                    {invoiceCreatingId === company.id ? (
                                      <>
                                        <Spinner animation="border" size="sm" className="me-1" />
                                        กำลังสร้าง...
                                      </>
                                    ) : (
                                      <>
                                        <i className="bi bi-receipt-cutoff me-1" /> {hasInvoice ? 'สร้างแล้ว' : 'สร้าง Invoice'}
                                      </>
                                    )}
                                  </Button>
                                </span>
                              </OverlayTrigger>
                              <Button
                                variant="outline-success"
                                size="sm"
                                onClick={() => openReceiptForm(company)}
                              >
                                <i className="bi bi-cash-coin me-1" /> รับชำระเงิน
                              </Button>
                              <Button
                                variant="outline-primary"
                                size="sm"
                                onClick={() => handleManageContracts(company)}
                              >
                                <i className="bi bi-pencil-square me-1" /> จัดการสัญญา
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </div>
            </Card.Body>
          </Card>
        )}
        <Modal show={showContractModal} onHide={closeContractModal} size="lg" centered>
          <Modal.Header closeButton>
            <Modal.Title>
              {contractModalCompany ? (
                <>
                  {isCreateMode ? 'สร้างสัญญาใหม่' : 'สัญญาจ้าง'} — {companyName(contractModalCompany)}
                </>
              ) : (
                isCreateMode ? 'สร้างสัญญาใหม่' : 'สัญญาจ้าง'
              )}
            </Modal.Title>
          </Modal.Header>

          <Modal.Body>
            {!contractModalCompany ? (
              isCreateMode ? (
                <>
                  <div className="mb-3">
                    <div className="fw-semibold">เลือกบริษัทที่ต้องการสร้างสัญญา</div>
                    <div className="text-muted small">ค้นหาด้วยชื่อบริษัทหรือเลขประจำตัวผู้เสียภาษี</div>
                  </div>
                  <Form.Control
                    type="text"
                    placeholder="พิมพ์ชื่อบริษัทหรือเลขผู้เสียภาษี..."
                    value={quickContractSearch}
                    onChange={(event) => setQuickContractSearch(event.target.value)}
                    className="mb-3"
                  />
                  <div className="small text-muted mb-3">
                    พบ {quickContractCompanies.length.toLocaleString()} บริษัทที่พร้อมสำหรับการตั้งค่าสัญญา
                  </div>
                  <div style={{ maxHeight: '50vh', overflowY: 'auto' }}>
                    {quickContractCompanies.length === 0 ? (
                      <Alert variant="secondary" className="py-3 text-center">
                        ไม่พบบริษัทตามเงื่อนไขการค้นหา
                      </Alert>
                    ) : (
                      <ListGroup variant="flush">
                        {quickContractCompanies.map(company => {
                          const header = contractHeaders[company.id] || {};
                          const detail = contractDetails[company.id];
                          const items = Array.isArray(detail?.items) ? detail.items : [];
                          const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
                          const hasContract = !!contractSummary[company.id];
                          const hasSmeLink = header?.sme_company_id != null && header.sme_company_id !== '';
                          const hasInvoice = !!header?.invoice_ref;
                          return (
                            <ListGroup.Item key={company.id} className="py-3">
                              <div className="d-flex flex-column flex-lg-row gap-3 align-items-lg-center">
                                <div className="flex-grow-1">
                                  <div className="fw-semibold">{companyName(company) || '-'}</div>
                                  <div className="text-muted small">เลขผู้เสียภาษี: {companyTaxId(company) || '-'}</div>
                                  <div className="d-flex flex-wrap gap-2 mt-2">
                                    <Badge bg={hasContract ? 'success' : 'secondary'} className="fw-normal">
                                      {hasContract ? 'มีสัญญาเดิม' : 'ยังไม่มีสัญญา'}
                                    </Badge>
                                    <Badge bg={total > 0 ? 'info' : 'secondary'} className="fw-normal text-dark">
                                      {total > 0 ? `มูลค่าสัญญา ${total.toLocaleString()} บาท` : 'ยังไม่ระบุยอด'}
                                    </Badge>
                                    <Badge bg={hasSmeLink ? 'primary' : 'secondary'} className="fw-normal">
                                      {hasSmeLink ? 'เชื่อม SME แล้ว' : 'ยังไม่เชื่อม SME'}
                                    </Badge>
                                    {hasInvoice && (
                                      <Badge bg="success" className="fw-normal">
                                        มีใบแจ้งหนี้
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                                <div className="d-grid gap-2 d-lg-flex">
                                  <Button
                                    variant="outline-primary"
                                    size="sm"
                                    className="d-flex align-items-center justify-content-center gap-2"
                                    onClick={() => handleManageContracts(company, 'create')}
                                  >
                                    <i className="bi bi-pencil-square" /> เปิดฟอร์ม
                                  </Button>
                                </div>
                              </div>
                            </ListGroup.Item>
                          );
                        })}
                      </ListGroup>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-5 text-center">
                  <Spinner animation="border" className="mb-2" />
                  <div className="text-muted">กำลังโหลดข้อมูล...</div>
                </div>
              )
            ) : (
              <>
            <Row className="g-3 mb-3">
              <Col md={6}>
                <Form.Label className="fw-semibold">Invoice Date</Form.Label>
                <Form.Control
                  type="date"
                  value={batchInvoiceDate}
                  onChange={(event) => setBatchInvoiceDate(event.target.value)}
                  disabled={batchCreateSubmitting}
                />
              </Col>
              <Col md={6}>
                <Form.Label className="fw-semibold">Due Date</Form.Label>
                <Form.Control
                  type="date"
                  value={batchDueDate}
                  onChange={(event) => setBatchDueDate(event.target.value)}
                  disabled={batchCreateSubmitting}
                />
              </Col>
            </Row>
            <div className="bg-light border rounded-4 p-3 p-md-4 mb-4">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                <div>
                  <div className="small text-muted text-uppercase">บริษัท</div>
                  <div className="fw-semibold fs-5">{companyName(contractModalCompany) || '-'}</div>
                  <div className="text-muted small">เลขผู้เสียภาษี: {companyTaxId(contractModalCompany) || '-'}</div>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <Badge bg={activeHasInvoice ? 'success' : 'warning'} className={`fw-semibold ${activeHasInvoice ? '' : 'text-dark'}`}>
                    <i className="bi bi-receipt-cutoff me-1" />
                    {activeHasInvoice ? 'มีใบแจ้งหนี้ประจำเดือนแล้ว' : 'รอสร้างใบแจ้งหนี้'}
                  </Badge>
                  <Badge bg={activeHasSmeLink ? 'primary' : 'secondary'} className="fw-semibold">
                    <i className="bi bi-building-gear me-1" />
                    {activeHasSmeLink ? 'เชื่อมบริษัท SME แล้ว' : 'ยังไม่เชื่อม SME' }
                  </Badge>
                  <Badge bg={activeProductCount ? 'info' : 'secondary'} className="fw-semibold text-dark">
                    <i className="bi bi-box-seam me-1" />
                    {activeProductCount ? `${activeProductCount.toLocaleString()} ผลิตภัณฑ์` : 'ยังไม่มีผลิตภัณฑ์'}
                  </Badge>
                </div>
              </div>
              <Row className="g-3 mt-1">
                <Col md={4}>
                  <div className="p-3 bg-white rounded-3 border h-100">
                    <div className="small text-muted text-uppercase">ยอดรวมปัจจุบัน</div>
                    <div className="fs-5 fw-semibold mt-1 text-primary">{activeContractTotal.toLocaleString()} บาท/เดือน</div>
                    <div className="small text-muted mt-2">รวม {activePayableCount.toLocaleString()} รายการที่มีมูลค่า</div>
                  </div>
                </Col>
                <Col md={4}>
                  <div className="p-3 bg-white rounded-3 border h-100">
                    <div className="small text-muted text-uppercase">รายการที่เลือกในฟอร์ม</div>
                    <div className="fs-5 fw-semibold mt-1">{activeSelectedCount ? `${activeSelectedCount.toLocaleString()} รายการ` : 'ยังไม่ได้เลือก'}</div>
                    <div className="small text-muted mt-2">ยอดที่จะบันทึก {activeSelectedTotal.toLocaleString()} บาท/เดือน</div>
                  </div>
                </Col>
                <Col md={4}>
                  <div className="p-3 bg-white rounded-3 border h-100">
                    <div className="small text-muted text-uppercase">ลิงก์ต้นทางสัญญา</div>
                    {contractSourceUrl ? (
                      <Button
                        variant="link"
                        size="sm"
                        className="p-0 text-decoration-none"
                        onClick={() => {
                          if (!contractSourceUrl) return;
                          const url = toSafeUrl(contractSourceUrl);
                          if (url && typeof window !== 'undefined') {
                            window.open(url, '_blank', 'noopener');
                          }
                        }}
                      >
                        <i className="bi bi-box-arrow-up-right me-1" /> เปิดลิงก์สัญญา
                      </Button>
                    ) : (
                      <div className="small text-muted mt-1">ยังไม่มีการแนบลิงก์</div>
                    )}
                  </div>
                </Col>
              </Row>
            </div>

            <div className="border rounded-3 p-3 p-md-4 mb-4">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div>
                  <div className="fw-semibold">เชื่อมบริษัท SME ผู้ออกบิล</div>
                  <div className="text-muted small">เลือกบริษัทที่ต้องการใช้สำหรับการออกใบแจ้งหนี้</div>
                </div>
                {activeHasSmeLink && (
                  <Badge bg="success" className="fw-normal">
                    <i className="bi bi-check2-circle me-1" /> เชื่อมแล้ว
                  </Badge>
                )}
              </div>
              <Row className="g-3 align-items-end">
                <Col lg={5} md={12}>
                  <Form.Group>
                    <Form.Label className="fw-semibold">บริษัท SME</Form.Label>
                    <CreatableSelect
                      isClearable
                      isLoading={smeBusy}
                      options={smeOptions}
                      value={smeSelected}
                      onMenuOpen={() => fetchSmeCompanies()}
                      onInputChange={(input) => { fetchSmeCompanies(input); return input; }}
                      getOptionValue={(opt) => String(opt?.value ?? "")}
                      getOptionLabel={(opt) => String(opt?.label ?? "")}
                      onChange={(opt) => {
                        setSmeSelected(opt);
                        smeLinkSyncRef.current = null;
                        if (contractModalCompany) {
                          const rawValue = opt?.value;
                          const parsed = rawValue == null || rawValue === '' ? null : Number(rawValue);
                          const nextValue = parsed != null && !Number.isNaN(parsed) ? parsed : (rawValue ?? null);
                          setContractHeaders(prev => ({
                            ...prev,
                            [contractModalCompany.id]: {
                              ...(prev[contractModalCompany.id] || {}),
                              sme_company_id: nextValue
                            }
                          }));
                        }
                      }}
                      placeholder="ค้นหา/เลือกบริษัท SME..."
                      menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                      menuPosition="fixed"
                      styles={{ menuPortal: base => ({ ...base, zIndex: 9999 }) }}
                    />
                  </Form.Group>
                </Col>
                <Col lg={3} md={6}>
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-100 d-flex align-items-center justify-content-center gap-2"
                    onClick={handleSaveSmeLink}
                    disabled={smeSaving}
                  >
                    {smeSaving ? (
                      <>
                        <Spinner animation="border" size="sm" className="me-1">
                          <span className="visually-hidden">Linking...</span>
                        </Spinner>
                        กำลังเชื่อม...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-link-45deg" /> บันทึกการเชื่อม
                      </>
                    )}
                  </Button>
                </Col>
                <Col lg={4} md={6}>
                  <div className="d-flex flex-column flex-lg-row gap-2">
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      className="w-100 d-flex align-items-center justify-content-center gap-2"
                      onClick={() => setShowContractPicker(true)}
                    >
                      <i className="bi bi-plus-square" /> เพิ่มรายการสัญญา
                    </Button>
                    <Button
                      variant="outline-primary"
                      size="sm"
                      className="w-100 d-flex align-items-center justify-content-center gap-2"
                      onClick={startCreateMode}
                    >
                      <i className="bi bi-file-earmark-plus" /> สร้างสัญญาใหม่
                    </Button>
                  </div>
                </Col>
              </Row>
            </div>

            <div className="border rounded-3 p-3 p-md-4">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div>
                  <div className="fw-semibold">รายการสัญญาที่เลือก</div>
                  <div className="text-muted small">กรอกจำนวนเงินต่อเดือนสำหรับแต่ละผลิตภัณฑ์</div>
                </div>
                <div className="small text-muted">เลือกเฉพาะที่จำเป็น เพื่อลดความหนาแน่นของข้อมูล</div>
              </div>

              {contractSelected.length === 0 ? (
                <Alert variant="secondary" className="py-3 text-center">ยังไม่มีรายการที่ถูกเลือก</Alert>
              ) : (
                <>
                  <div className="rounded-3 border overflow-hidden">
                    <div className="d-none d-md-flex bg-light fw-semibold small text-muted px-3 py-2">
                      <div className="flex-grow-1">หัวข้อ</div>
                      <div style={{ width: '220px' }} className="text-end">จำนวนเงิน/เดือน (บาท)</div>
                    </div>
                    {contractSelected.map(code => {
                      const meta = catalog.find(x => x.code === code) ||
                        (Array.isArray(contractDetails[contractModalCompany?.id]?.items)
                          ? contractDetails[contractModalCompany?.id].items.find(item => item.product_code === code)
                          : null);
                      return (
                        <div
                          key={code}
                          className="border-top px-3 py-3 d-flex flex-column flex-md-row align-items-md-center gap-2"
                          style={{ backgroundColor: 'rgba(248,249,250,0.6)' }}
                        >
                          <div className="flex-grow-1">
                            <div className="fw-semibold">{meta?.name || code}</div>
                            <div className="small text-muted">[{code}] · {meta?.sub_account_id || '-'}</div>
                          </div>
                          <div className="w-50 w-md-30">
                            <Form.Control
                              type="number"
                              min="0"
                              step="0.01"
                              value={contractAmount[code] ?? ''}
                              placeholder="0.00"
                              className="shadow-sm"
                              onChange={(e) => setContractAmount(prev => ({ ...prev, [code]: e.target.value }))}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="d-flex justify-content-between align-items-center bg-white border rounded-3 px-3 py-2 mt-3">
                    <div className="small text-muted">ยอดรวมที่จะบันทึก</div>
                    <div className="fw-semibold text-primary">{activeSelectedTotal.toLocaleString()} บาท/เดือน</div>
                  </div>
                </>
              )}

              <div className="form-text mt-3">
                * ระบบจะบันทึกเฉพาะรายการที่ “ถูกเลือกไว้” พร้อมจำนวนเงิน และลิงก์ที่มาระดับสัญญา (ทั้งชุด)
              </div>
            </div>
          </>
        )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={closeContractModal}>ปิด</Button>
            {contractModalCompany && (
              <Button variant="primary" onClick={saveContracts} disabled={contractBusy}>
                {contractBusy && (
                  <Spinner animation="border" size="sm" className="me-2">
                    <span className="visually-hidden">กำลังบันทึก...</span>
                  </Spinner>
                )}
                <i className="bi bi-save me-1" /> บันทึก
              </Button>
            )}
          </Modal.Footer>
        </Modal>
        <Modal show={showContractPicker} onHide={() => setShowContractPicker(false)} size="lg" centered>
          <Modal.Header closeButton>
            <Modal.Title>
              เลือกสัญญา (COA กลุ่ม G1/G2)
            </Modal.Title>
          </Modal.Header>

          <Modal.Body>
            {aiExecuting && (
              <Alert variant="info" className="d-flex align-items-center justify-content-between gap-3 mb-3">
                <div className="d-flex flex-column">
                  <span className="fw-semibold">
                    <i className="bi bi-robot me-2" />
                    {aiCurrentTask ? `Autopilot: ${aiCurrentTask}` : 'Autopilot in progress'}
                  </span>
                  <span className="small text-muted">
                    {aiPendingCount > 1
                      ? `Close this contract to continue (${aiPendingCount - 1} left in queue).`
                      : 'Close the contract or stop autopilot to finish.'}
                  </span>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <Button variant="outline-danger" size="sm" onClick={cancelAiAutopilot}>
                    <i className="bi bi-stop-circle me-1" /> Stop
                  </Button>
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    onClick={() => {
                      cancelAiAutopilot();
                      closeContractModal();
                    }}
                  >
                    <i className="bi bi-x-circle me-1" /> Stop & Close
                  </Button>
                </div>
              </Alert>
            )}
            <div className="mb-3">
              <Form.Control
                type="text"
                placeholder="พิมพ์ชื่อหรือรหัส (เช่น ค่าบริการ… / G101)…"
                value={contractSearch}
                onChange={(e) => setContractSearch(e.target.value)}
              />
              <div className="small text-muted mt-1">
                แสดงเฉพาะ COA กลุ่ม G1/G2 — พบ {visibleContractItems.length.toLocaleString()} รายการ
              </div>
            </div>

            <div style={{ maxHeight: '50vh', overflow: 'auto' }}>
              {visibleContractItems.length === 0 && (
                <Alert variant="secondary" className="py-2">ไม่พบรายการ COA (G1/G2)</Alert>
              )}

              <Row className="g-2">
                {visibleContractItems.map(item => {
                  const checked = contractSelected.includes(item.code);
                  return (
                    <Col md={6} key={`${item.sub_account_id}_${item.code}`}>
                      <div
                        role="button"
                        tabIndex={0}
                        className={`contract-option ${checked ? 'selected' : ''}`}
                        style={{
                          borderRadius: '12px',
                          border: checked ? '2px solid #0d6efd' : '1px solid #dee2e6',
                          padding: '10px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          backgroundColor: checked ? 'rgba(13,110,253,0.08)' : '#ffffff',
                          boxShadow: checked ? '0 2px 6px rgba(13,110,253,0.18)' : '0 1px 3px rgba(15,23,42,0.08)',
                          transition: 'all 0.15s ease-in-out',
                          cursor: 'pointer'
                        }}
                        onClick={() => updateContractSelection(item.code, !checked)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            updateContractSelection(item.code, !checked);
                          }
                        }}
                      >
                        <div className="me-3">
                          <div className="fw-semibold" style={{ fontSize: '0.9rem' }}>
                            {item.name || item.code}
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                            [{item.code}] · {item.sub_account_id}
                          </div>
                        </div>
                        <Form.Check
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => updateContractSelection(item.code, e.target.checked)}
                          onClick={(e) => e.stopPropagation()}
                          style={{ pointerEvents: 'auto' }}
                        />
                      </div>
                    </Col>
                  );
                })}
              </Row>
            </div>

            <div className="form-text mt-2">
              * กดติ๊กเพื่อเพิ่ม/เอาออกจากรายการที่ผูกไว้ จากนั้น “ตกลง”
            </div>
          </Modal.Body>

          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowContractPicker(false)}>ยกเลิก</Button>
            <Button variant="primary" onClick={() => setShowContractPicker(false)}>
              ตกลง
            </Button>
          </Modal.Footer>
        </Modal>
        <Modal show={showReceiptModal} onHide={closeReceiptModal} size="xl" centered>
          <Modal.Header closeButton>
            <Modal.Title>🧾 บันทึกใบเสร็จ — {companyName(receiptCompany) || '-'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <ReceiptForm
              invoiceId={receiptInvoiceId}
              companyId={receiptCompany?.id || null}
              teamId={localStorage.getItem('team_id') || undefined}
              onSuccess={handleReceiptSuccess}
              onClose={closeReceiptModal}
            />
          </Modal.Body>
        </Modal>

        <Modal show={showProductPicker} onHide={() => setShowProductPicker(false)} size="lg" centered>
          <Modal.Header closeButton>
            <Modal.Title>เลือกผลิตภัณฑ์ G1/G2 ที่จะแสดง</Modal.Title>
          </Modal.Header>

          <Modal.Body>
            <div className="mb-3">
              <Form.Control
                type="text"
                placeholder="ค้นหาชื่อหรือรหัส..."
                value={productPickerSearch}
                onChange={(e) => setProductPickerSearch(e.target.value)}
              />
              <div className="small text-muted mt-1">
                พบ {productPickerItems.length.toLocaleString()} รายการ
              </div>
            </div>

            <div className="mb-3 d-flex gap-2 flex-wrap">
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={handleSelectAllProducts}
                disabled={!catalog.length}
              >
                เลือกทั้งหมด
              </Button>
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={handleClearProducts}
                disabled={!selectedProductCodes.length}
              >
                ล้างการเลือก
              </Button>
            </div>

            <div style={{ maxHeight: '60vh', overflow: 'auto' }}>
              {productPickerItems.length === 0 && (
                <Alert variant="secondary" className="py-2">ไม่พบรายการ</Alert>
              )}

              <Row className="g-2">
                {productPickerItems.map(item => {
                  const picked = selectedProductCodes.includes(item.code);
                  return (
                    <Col md={6} key={`${item.sub_account_id}_${item.code}`}>
                      <div
                        role="button"
                        tabIndex={0}
                        className={`contract-option ${picked ? 'selected' : ''}`}
                        style={{
                          borderRadius: '12px',
                          border: picked ? '2px solid #0d6efd' : '1px solid #dee2e6',
                          padding: '10px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          backgroundColor: picked ? 'rgba(13,110,253,0.08)' : '#ffffff',
                          boxShadow: picked ? '0 2px 6px rgba(13,110,253,0.18)' : '0 1px 3px rgba(15,23,42,0.08)',
                          transition: 'all 0.15s ease-in-out',
                          cursor: 'pointer'
                        }}
                        onClick={() => toggleProductSelection(item.code)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleProductSelection(item.code);
                          }
                        }}
                      >
                        <div className="me-3" style={{ flex: 1 }}>
                          <div className="fw-semibold d-flex align-items-center gap-2" style={{ fontSize: '0.9rem' }}>
                            <i className="bi bi-calculator" />
                            <span>{item.name || item.code}</span>
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                            [{item.code}] ? {item.sub_account_id}
                          </div>
                        </div>
                        <Form.Check
                          type="checkbox"
                          checked={picked}
                          onChange={(e) => updateProductSelection(item.code, e.target.checked)}
                          onClick={(e) => e.stopPropagation()}
                          style={{ pointerEvents: 'auto' }}
                        />
                      </div>
                    </Col>
                  );
                })}
              </Row>
            </div>
          </Modal.Body>

          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowProductPicker(false)}>ปิด</Button>
          </Modal.Footer>
        </Modal>
      </Container>
    </div>
  );
}


