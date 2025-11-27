import React, { useCallback, useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { Card, Button, Form, Row, Col, Container, OverlayTrigger, Tooltip, Alert, ListGroup, Modal } from 'react-bootstrap';
import io from 'socket.io-client';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import LineChat from '../Line/LineChat';

const MySwal = withReactContent(Swal);
const socket = io(`${process.env.REACT_APP_API_URL}`);

const registrationItems = [
  { type: 'DBD', name: 'DBD' },
  { type: 'RD', name: 'RD' },
  { type: 'SSO', name: 'SSO' },
  { type: 'VISAWORK', name: 'Visa+Work' },
  { type: 'PERMIT', name: 'Permit' },
];

export default function Registration() {
  // Language support synced with Sidebar profile
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
  useEffect(() => {
    const onLangEvt = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
    const onStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
    window.addEventListener('language-changed', onLangEvt);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('language-changed', onLangEvt);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const STR = useMemo(() => ({
    en: {
      exportExcel: 'Export to Excel',
      finished: 'Finished',
      unfinished: 'Unfinished',
      searchPlaceholder: 'Search by Company name or ID...',
      totalFees: 'Total Fees',
      totalTime: 'Total Time',
      itemName: 'Item Name',
      invoiceBy: 'Invoice by',
      preparedBy: 'Prepared by',
      reviewedBy: 'Reviewed by',
      selectUsername: 'Select Username',
      remarks: 'Remarks',
      invoiceFee: 'Invoice Fee',
      invoiceService: 'Invoice Service',
      startTime: 'Start Time',
      endTime: 'End Time',
      current: 'Current',
      notSet: 'Not set',
      startBtn: 'Start',
      endBtn: 'End',
      timeGap: 'Time Gap',
      calculate: 'Calculate',
      delete: 'Delete',
      save: 'Save',
      selectCompanyPrompt: 'Select a company to view details.',
      modalTitle: 'Select fields to export.',
      cancel: 'Cancel',
      export: 'Export',
    },
    th: {
      exportExcel: 'ส่งออก Excel',
      finished: 'เสร็จสิ้น',
      unfinished: 'ยังไม่เสร็จ',
      searchPlaceholder: 'ค้นหาด้วยชื่อบริษัทหรือรหัส...',
      totalFees: 'ค่าบริการรวม',
      totalTime: 'เวลารวม',
      itemName: 'ชื่อรายการ',
      invoiceBy: 'ผู้ออกใบแจ้งหนี้',
      preparedBy: 'ผู้จัดเตรียม',
      reviewedBy: 'ผู้ตรวจสอบ',
      selectUsername: 'เลือกผู้ใช้',
      remarks: 'หมายเหตุ',
      invoiceFee: 'ค่าบริการ',
      invoiceService: 'บริการ',
      startTime: 'เวลาเริ่ม',
      endTime: 'เวลาสิ้นสุด',
      current: 'ปัจจุบัน',
      notSet: 'ยังไม่ได้ตั้งค่า',
      startBtn: 'เริ่ม',
      endBtn: 'สิ้นสุด',
      timeGap: 'ช่วงเวลา',
      calculate: 'คำนวณ',
      delete: 'ลบ',
      save: 'บันทึก',
      selectCompanyPrompt: 'เลือกบริษัทเพื่อดูรายละเอียด',
      modalTitle: 'เลือกฟิลด์ที่จะส่งออก',
      cancel: 'ยกเลิก',
      export: 'ส่งออก',
    }
  }), []);
  const L = STR[language] || STR.en;
  const [companies, setCompanies] = useState([]);
  const [dataByCompany, setDataByCompany] = useState({});
  const [activeCompany, setActiveCompany] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [editingForm, setEditingForm] = useState({});

  const [globalHeaderData, setGlobalHeaderData] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear()
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [itemTotals, setItemTotals] = useState({
    DBD: 0,
    RD: 0,
    SSO: 0,
    VISAWORK: 0,
    PERMIT: 0,
  });
  const [selectedItemType, setSelectedItemType] = useState(null);
  const [filterStatus, setFilterStatus] = useState(null);
  const [companyCounts, setCompanyCounts] = useState({ finished: 0, unfinished: 0 });

  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFields, setExportFields] = useState({
    invoice_fee: true,
    invoice_by: true,
    prepared_by: true,
    reviewed_by: true,
    invoice_service: true,
    time_gap: true,
  });

  const token = localStorage.getItem('token');

  const [usernames, setUsernames] = useState([]);
  const [savedItems, setSavedItems] = useState(() => {
    const saved = localStorage.getItem('savedItems');
    return saved ? JSON.parse(saved) : {};
  });

  const getCompanyStatus = useCallback(
    (companyId) => {
      const itemTypes = registrationItems.map((item) => item.type);
      const filledAndSavedCount = itemTypes.reduce((count, itemType) => {
        const key = `${companyId}_${itemType}`;
        const formData = editingForm[key] || {};
        const isAllFilled =
          formData.invoice_by &&
          formData.prepared_by &&
          formData.reviewed_by &&
          formData.invoice_fee !== '' &&
          formData.invoice_service;
        const isSaved = savedItems[key] || false;
        return count + (isAllFilled && isSaved ? 1 : 0);
      }, 0);

      if (filledAndSavedCount === itemTypes.length) {
        return 'success';
      } else if (filledAndSavedCount > 0) {
        return 'warning';
      } else {
        return 'outline-secondary';
      }
    },
    [editingForm, savedItems]
  );

  useEffect(() => {
    const fetchUsernames = async () => {
      try {
        const response = await axios.get('/api/registration-checklists/usernames', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUsernames(response.data || []);
      } catch (err) {
        showToast({ icon: 'error', title: 'Error fetching usernames.' });
      }
    };
    fetchUsernames();
  }, [token]);

  useEffect(() => {
    localStorage.setItem('savedItems', JSON.stringify(savedItems));
  }, [savedItems]);

  const showToast = ({ icon = 'info', title = 'Notification', html = '', timer = 5000 }) => {
    MySwal.fire({
      toast: true,
      icon,
      position: 'top-end',
      title,
      html: `<div class="text-start">${html}</div>`,
      showConfirmButton: false,
      timer,
      timerProgressBar: true
    });
  };

  const saveFormData = async (companyId, itemType, startTime = null, endTime = null, timeGap = null) => {
    const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
    const key = `${companyId}_${itemType}`;
    const data = editingForm[key] || {};

    try {
      await axios.post('/api/registration-checklists/', {
        company_id: companyId,
        item_type: itemType,
        month: monthStr,
        invoice_by: data.invoice_by || '',
        prepared_by: data.prepared_by || '',
        reviewed_by: data.reviewed_by || '',
        remarks: data.remarks || '',
        invoice_fee: Number(data.invoice_fee || 0),  // Convert to number
        invoice_service: data.invoice_service || '',
        start_time: startTime || data.start_time || '',
        end_time: endTime || data.end_time || '',
        time_gap: timeGap || data.time_gap || ''
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setSavedItems((prev) => {
        const newSavedItems = { ...prev, [key]: true };
        localStorage.setItem('savedItems', JSON.stringify(newSavedItems));
        return newSavedItems;
      });

      await fetchChecklists();
      showToast({ icon: 'success', title: 'Time saved.' });
      return true;
    } catch (err) {
      showToast({ icon: 'error', title: err.response?.data?.error || 'Error saving form data.' });
      return false;
    }
  };

  const fetchChecklists = useCallback(async () => {
    const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
    try {
      const checklistRes = await axios.get('/api/registration-checklists', {
        params: { month: monthStr },
        headers: { Authorization: `Bearer ${token}` },
      });
      const grouped = {};
      const form = {};
      const newSavedItems = {};

      checklistRes.data.forEach((row) => {
        if (!grouped[row.company_id]) {
          grouped[row.company_id] = {
            header: { year: row.year, month: row.month },
            checklists: {},
          };
        }
        if (!grouped[row.company_id].checklists[row.item_type]) {
          grouped[row.company_id].checklists[row.item_type] = [];
        }
        const checklistData = {
          invoice_by: row.invoice_by ?? '',
          prepared_by: row.prepared_by ?? '',
          reviewed_by: row.reviewed_by ?? '',
          remarks: row.remarks ?? '',
          invoice_fee: Number(row.invoice_fee ?? 0),  // Convert to number
          invoice_service: row.invoice_service ?? '',
          start_time: row.start_time ?? '',
          end_time: row.end_time ?? '',
          time_gap: row.time_gap ?? '',
        };
        grouped[row.company_id].checklists[row.item_type].push(checklistData);
        const key = `${row.company_id}_${row.item_type}`;
        form[key] = checklistData;
        if (row.invoice_by || row.prepared_by || row.reviewed_by || row.invoice_fee || row.invoice_service) {
          newSavedItems[key] = true;
        }
      });

      setDataByCompany((prev) => ({ ...prev, ...grouped }));
      setEditingForm((prev) => ({ ...prev, ...form }));
      setSavedItems((prev) => {
        const updatedSavedItems = { ...prev, ...newSavedItems };
        localStorage.setItem('savedItems', JSON.stringify(updatedSavedItems));
        return updatedSavedItems;
      });
    } catch (err) {
      showToast({ icon: 'error', title: 'Error fetching checklists.' });
      console.error('Checklist fetch error:', err);
    }
  }, [globalHeaderData.year, globalHeaderData.month, token]);

  const fetchCompanies = useCallback(async () => {
    const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
    const headers = { Authorization: `Bearer ${token}` };

    try {
      const res = await axios.get('/api/registration-checklists/company-names', {
        params: { search: searchTerm },
        headers,
      });

      let companies = Array.isArray(res.data) ? res.data : [];

      if (selectedItemType) {
        try {
          const totalsRes = await axios.get('/api/registration-checklists/item-types/companies', {
            params: { item_type: selectedItemType, month: monthStr },
            headers,
          });
          const totals = totalsRes.data?.companies ?? [];

          companies = companies.map((company) => {
            const t = totals.find((c) => c.company_id === company.id);
            let totalTime = t?.total_time || company.total_time || '0h 0m 0s';

            if (!totalTime || totalTime === '0h 0m 0s') {
              const totalSeconds = totals.filter((r) => r.company_id === company.id).reduce((sum, row) => {
                if (row.time_gap) {
                  const match = row.time_gap.match(/(\d+)h\s*(\d+)m\s*(\d+)s/);
                  if (match) {
                    const [_, hours, minutes, seconds] = match.map(Number);
                    return sum + hours * 3600 + minutes * 60 + seconds;
                  }
                }
                return sum;
              }, 0);
              const hours = Math.floor(totalSeconds / 3600);
              const minutes = Math.floor((totalSeconds % 3600) / 60);
              const seconds = totalSeconds % 60;
              totalTime = totalSeconds > 0 ? `${hours}h ${minutes}m ${seconds}s` : '0h 0m 0s';
            }

            return {
              ...company,
              total_invoice_fee: Number(t?.total_invoice_fee ?? 0),  // Convert to number
              total_time: totalTime,
            };
          }).filter((c) => c.total_invoice_fee > 0);
        } catch (err) {
          companies = companies.map((company) => ({
            ...company,
            total_invoice_fee: 0,
            total_time: '0h 0m 0s',
          }));
        }
      } else {
        try {
          const totalsRes = await axios.get('/api/registration-checklists', {
            params: { month: monthStr },
            headers,
          });
          const checklistData = totalsRes.data ?? [];

          companies = companies.map((company) => {
            const companyRows = checklistData.filter((r) => r.company_id === company.id);
            let totalTime = companyRows[0]?.total_time || company.total_time || '0h 0m 0s';

            if (!totalTime || totalTime === '0h 0m 0s') {
              const totalSeconds = companyRows.reduce((sum, row) => {
                if (row.time_gap) {
                  const match = row.time_gap.match(/(\d+)h\s*(\d+)m\s*(\d+)s/);
                  if (match) {
                    const [_, hours, minutes, seconds] = match.map(Number);
                    return sum + hours * 3600 + minutes * 60 + seconds;
                  }
                }
                return sum;
              }, 0);
              const hours = Math.floor(totalSeconds / 3600);
              const minutes = Math.floor((totalSeconds % 3600) / 60);
              const seconds = totalSeconds % 60;
              totalTime = totalSeconds > 0 ? `${hours}h ${minutes}m ${seconds}s` : '0h 0m 0s';
            }

            return {
              ...company,
              total_invoice_fee: companyRows.reduce((sum, row) => sum + Number(row.invoice_fee || 0), 0),  // Convert to number
              total_time: totalTime,
            };
          });
        } catch (err) {
          companies = companies.map((company) => ({
            ...company,
            total_invoice_fee: 0,
            total_time: '0h 0m 0s',
          }));
        }
      }

      setCompanies(companies);
    } catch (err) {
      showToast({ icon: 'error', title: 'Error fetching companies.' });
    }
  }, [selectedItemType, globalHeaderData.year, globalHeaderData.month, searchTerm, token]);

  const fetchItemTotals = useCallback(async () => {
    const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
    try {

      const response = await axios.get('/api/registration-checklists/item-types', {
        params: { month: monthStr },
        headers: { Authorization: `Bearer ${token}` },
      });

      let totals = { DBD: 0, RD: 0, SSO: 0, VISAWORK: 0, PERMIT: 0 };
      if (Array.isArray(response.data)) {
        totals = response.data.reduce((acc, item) => {
          acc[item.item_type] = item.grand_total_invoice_fee || 0;
          return acc;
        }, totals);
      } else if (response.data && typeof response.data === 'object' && response.data !== null) {
        totals = { ...totals, ...response.data }; // Fallback if API changes to return an object
      }
      setItemTotals(totals);
    } catch (err) {
      showToast({ icon: 'error', title: 'Error fetching item totals.' });
      setItemTotals({ DBD: 0, RD: 0, SSO: 0, VISAWORK: 0, PERMIT: 0 });
    }
  }, [globalHeaderData.year, globalHeaderData.month, token]);

  useEffect(() => {
    const resetAndFetch = async () => {
      setEditingForm({});
      setSelectedItem(null);
      setSavedItems({});
      localStorage.removeItem('savedItems');
      await fetchCompanies();
      await fetchChecklists();
      await fetchItemTotals();
    };
    resetAndFetch();
  }, [globalHeaderData.year, globalHeaderData.month]);

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);


  useEffect(() => {
    const handler = async (data) => {
      const { company_id, item_type } = data;

      if (activeCompany && company_id === activeCompany.id) {
        const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;

        try {
          const response = await axios.get('/api/registration-checklists/summary', {
            params: { company_id, item_type, month: monthStr },
            headers: { Authorization: `Bearer ${token} ` },
          });

          const summaryData = Array.isArray(response.data) ? response.data[0] || {} : response.data || {};
          const key = `${company_id}_${item_type}`;

          setEditingForm(prev => ({
            ...prev,
            [key]: {
              ...prev[key],
              invoice_by: summaryData.invoice_by || prev[key]?.invoice_by || '',
              prepared_by: summaryData.prepared_by || prev[key]?.prepared_by || '',
              reviewed_by: summaryData.reviewed_by || prev[key]?.reviewed_by || '',
              remarks: summaryData.remarks || prev[key]?.remarks || '',
              invoice_fee: summaryData.invoice_fee ?? prev[key]?.invoice_fee ?? 0,
              invoice_service: summaryData.invoice_service || prev[key]?.invoice_service || '',
              start_time: summaryData.start_time || prev[key]?.start_time || '',
              end_time: summaryData.end_time || prev[key]?.end_time || '',
              time_gap: summaryData.time_gap || prev[key]?.time_gap || '',
            },
          }));

          await fetchChecklists();
        } catch (err) {
          console.error('Error refreshing checklist item:', err);
        }
      }
    };

    socket.on('checklistUpdated', handler);
    return () => socket.off('checklistUpdated', handler);
  }, [activeCompany, token, globalHeaderData, fetchChecklists]);

  const handleEditInputChange = (itemType, field, value) => {
    if (!activeCompany || !itemType) return;

    const key = `${activeCompany.id}_${itemType}`;
    const updatedValue = field === 'invoice_fee' ? Number(value) : value;
    setEditingForm((prev) => ({
      ...prev,
      [key]: { ...prev[key] || {}, [field]: updatedValue },
    }));
  };


  const handleSelectItem = async (item) => {
    if (!activeCompany) return;

    const key = `${activeCompany.id}_${item.type}`;
    setSelectedItem(item);

    // If item was deleted, initialize blank
    const existingData = editingForm[key] || {
      invoice_by: '',
      prepared_by: '',
      reviewed_by: '',
      remarks: '',
      invoice_fee: 0,
      invoice_service: '',
      start_time: '',
      end_time: '',
      time_gap: ''
    };

    setEditingForm(prev => ({
      ...prev,
      [key]: existingData,
    }));

    try {
      const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
      const response = await axios.get('/api/registration-checklists/summary', {
        params: { company_id: activeCompany.id, item_type: item.type, month: monthStr },
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data) {
        setEditingForm(prev => ({
          ...prev,
          [key]: { ...prev[key], ...response.data }
        }));
      }
    } catch (err) {
      // API might not have data yet — keep the blank form
      console.warn('No data for selected item:', key);
    }
  };

  const handleStartTimeLocal = async (itemType) => {
    if (selectedItem && activeCompany) {
      const key = `${activeCompany.id}_${itemType}`;
      const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;

      try {
        const response = await axios.post(
          '/api/registration-checklists/start',
          {
            company_id: activeCompany.id,
            item_type: itemType,
            month: monthStr,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (response.data.success) {
          const rawTimeStr = response.data.start_time || '';
          // Update editingForm immediately
          setEditingForm((prev) => {
            const updatedForm = {
              ...prev,
              [key]: { ...prev[key], start_time: rawTimeStr, end_time: '', time_gap: '' },
            };
            return updatedForm;
          });
          await saveFormData(activeCompany.id, itemType, rawTimeStr);
          fetchItemTotals(); // Refresh totals
        } else {
          showToast({ icon: 'error', title: response.data.error || 'Failed to start timer.' });
        }
      } catch (err) {
        showToast({ icon: 'error', title: err.response?.data?.error || 'Error starting timer.' });
      }
    }
  };

  const handleEndTimeLocal = async (itemType) => {
    if (selectedItem && activeCompany) {
      const key = `${activeCompany.id}_${itemType}`;
      const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
      const startTime = editingForm[key]?.start_time || '';

      try {
        const response = await axios.post(
          '/api/registration-checklists/finish', // Changed from /end to /stop
          {
            company_id: activeCompany.id,
            item_type: itemType,
            month: monthStr,
            start_time: startTime,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (response.data.success) {
          const endTimeStr = response.data.end_time || '';
          const timeGap = response.data.time_gap || '';
          // Update editingForm immediately
          setEditingForm((prev) => {
            const updatedForm = {
              ...prev,
              [key]: { ...prev[key], end_time: endTimeStr, time_gap: timeGap },
            };
            return updatedForm;
          });
          // Pass formatted time to saveFormData to ensure consistency
          await saveFormData(activeCompany.id, itemType, null, endTimeStr, timeGap);
          fetchItemTotals(); // Refresh totals
        } else {
          showToast({ icon: 'error', title: response.data.error || 'Failed to stop timer.' });
        }
      } catch (err) {
        console.error('Error in handleEndTimeLocal:', err.response?.data || err);
        showToast({ icon: 'error', title: err.response?.data?.error || 'Error stopping timer. Endpoint may be incorrect.' });
      }
    }
  };

  const handleCalculate = async (itemType) => {
    if (selectedItem && activeCompany) {
      const key = `${activeCompany.id}_${itemType}`;
      const data = editingForm[key] || {};

      if (data.start_time && data.end_time) {
        try {
          const start = new Date(`2000-01-01T${data.start_time}`);
          const end = new Date(`2000-01-01T${data.end_time}`);
          if (isNaN(start) || isNaN(end)) {
            throw new Error('Invalid start or end time format');
          }
          let diff = end - start;
          if (diff < 0) diff += 24 * 60 * 60 * 1000; // Handle overnight times
          const hours = Math.floor(diff / (1000 * 60 * 60));
          const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
          const timeGap = `${hours}h ${minutes}m`;

          // Update editingForm immediately
          setEditingForm((prev) => {
            const updatedForm = {
              ...prev,
              [key]: { ...prev[key], time_gap: timeGap },
            };
            return updatedForm;
          });
          // Pass timeGap to saveFormData to ensure consistency
          await saveFormData(activeCompany.id, itemType, null, null, timeGap);
          fetchItemTotals(); // Refresh totals
        } catch (e) {
          console.error('Error calculating time gap:', e);
          showToast({ icon: 'error', title: 'Error calculating time gap.' });
        }
      } else {
        showToast({ icon: 'error', title: 'Start and end time required to calculate.' });
      }
    }
  };

  const handleSaveAll = async () => {
    if (!activeCompany || !selectedItem) return;
    const key = `${activeCompany.id}_${selectedItem.type}`;
    const saved = await saveFormData(activeCompany.id, selectedItem.type);
    if (saved) {
      showToast({ icon: 'success', title: 'Form data successfully saved.' });
      await fetchChecklists();
      await fetchItemTotals();
    }
  };

  const handleDelete = async () => {
    if (!activeCompany || !selectedItem) return;
    const companyId = activeCompany.id;
    const key = `${companyId}_${selectedItem.type}`;

    const result = await MySwal.fire({
      title: 'Are you sure?',
      text: 'The whole data will be deleted...',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'No, keep it'
    });

    if (result.isConfirmed) {
      try {
        await axios.post(
          '/api/registration-checklists/delete',
          {
            company_id: companyId,
            item_type: selectedItem.type,
            month: `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`,
          },
          { headers: { Authorization: `Bearer ${token} ` } }
        );

        showToast({ icon: 'success', title: 'Deleted successfully.' });

        // Clear UI immediately
        setSelectedItem(null);
        setEditingForm(prev => {
          const newForm = { ...prev };
          delete newForm[key];
          return newForm;
        });
        setSavedItems(prev => {
          const newSaved = { ...prev };
          delete newSaved[key];
          localStorage.setItem('savedItems', JSON.stringify(newSaved));
          return newSaved;
        });

        // Refresh only totals & company list, NOT full checklist
        fetchItemTotals();
        fetchCompanies();

      } catch (err) {
        showToast({ icon: 'error', title: err.response?.data?.error || 'Error deleting item.' });
      }
    }
  };

  const handleFieldToggle = (field) => {
    setExportFields((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handleExport = async () => {
    const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
    try {
      const response = await axios.get('/api/registration-checklists/excel/export', {
        params: {
          month: monthStr,
          fields: Object.keys(exportFields).filter((key) => exportFields[key]).join(','),
        },
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `registration_checklist_${monthStr}_${Date.now()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();

      setShowExportModal(false);
      showToast({ icon: 'success', title: 'Export completed.' });
    } catch (err) {
      showToast({ icon: 'error', title: 'Error exporting to Excel.' });
    }
  };


  const filteredCompanies = useMemo(() => {
    return companies.filter((c) => {
      const status = getCompanyStatus(c.id);
      const companyName = (c.company_name || '').toLowerCase().replace(/\s/g, '');
      const search = searchTerm.toLowerCase().replace(/\s/g, '');
      return (
        (companyName.includes(search) || c.id.toString().toLowerCase().includes(search)) &&
        (filterStatus === null ||
          (filterStatus === 'finished' && status === 'success') ||
          (filterStatus === 'unfinished' && status === 'warning'))
      );
    });
  }, [companies, searchTerm, filterStatus, getCompanyStatus]);

  useEffect(() => {
    const finished = companies.filter(c => getCompanyStatus(c.id) === 'success').length;
    const unfinished = companies.filter(c => getCompanyStatus(c.id) === 'warning').length;
    setCompanyCounts({ finished, unfinished });
  }, [companies, getCompanyStatus]);

  return (
    <Container className="mt-4">

      <Row className="g-3" xs={1} sm={2} md={3} lg={4} >
        {registrationItems.map((item) => (
          <Col key={item.type}>
            <Card
              className={`mb-3 
          ${selectedItemType === item.type
                  ? 'bg-success text-dark'   // Green when selected
                  : itemTotals[item.type] > 0
                    ? 'bg-info text-white' // Blue when has totals
                    : ''
                }`}
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedItemType(prev => prev === item.type ? null : item.type)}
            >
              <Card.Body>
                <Card.Title>{item.name}</Card.Title>
                <Card.Text>{itemTotals[item.type]} ฿</Card.Text>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>

      <Row className="mb-3">
        <Col md={{ span: 8, offset: 4 }} className="text-end">
          <Button variant="success" onClick={() => setShowExportModal(true)}>
            📤 Export to Excel
          </Button>

          <Button
            variant="secondary"
            className="ms-2"
            onClick={() => window.open("/registration-paper/1", "_blank")}
          >
            📄 {L.preview}
          </Button>

        </Col>
      </Row>


      <Row className="mb-3">
        <Col xs={12} md={6} className="d-flex gap-2 mb-2 mb-md-0">
          <Button
            variant="success"
            style={{ width: '100px', height: '60px' }}
            onClick={() => setFilterStatus(filterStatus === 'finished' ? null : 'finished')}
          >
            {L.finished} ({companyCounts.finished})
          </Button>
          <Button
            variant="warning"
            style={{ width: '120px', height: '60px' }}
            onClick={() => setFilterStatus(filterStatus === 'unfinished' ? null : 'unfinished')}
          >
            {L.unfinished} ({companyCounts.unfinished})
          </Button>
        </Col>

        <Col xs={12} md={6} className="d-flex justify-content-end gap-2">
          <Form.Control
            type="text"
            placeholder={L.searchPlaceholder}
            className="flex-grow-1"
            style={{ width: '800px', height: '50px' }}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
          <Form.Control
            type="month"
            className="text-center fw-bold"
            style={{ width: '250px', height: '50px', }}
            value={`${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`}
            onChange={e => {
              const [year, month] = e.target.value.split('-');
              setGlobalHeaderData({ year: parseInt(year), month: parseInt(month) });
            }}
          />
        </Col>
      </Row>

      <Row>
        <Col md={4}>
          <div className="mb-4 p-3 border rounded shadow-sm" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
            {filteredCompanies.map(comp => (
              <Card
                key={comp.id}
                className={`mb-3 ${activeCompany?.id === comp.id ? 'border-primary' : ''} ${getCompanyStatus(comp.id) === 'success' ? 'bg-success text-white' :
                  getCompanyStatus(comp.id) === 'warning' ? 'bg-warning text-dark' : ''
                  }`}
                onClick={() => setActiveCompany(comp)}
                style={{ cursor: 'pointer' }}
              >
                <Card.Body>
                  <Card.Title>{comp.company_name}</Card.Title>
                  <Card.Text>
                    {comp.id} | Total Fees: {comp.total_invoice_fee} ฿ | Total Time: {comp.total_time}
                  </Card.Text>
                </Card.Body>
              </Card>
            ))}
          </div>
        </Col>

        <Col md={8}>
          {activeCompany ? (
            <>
              <h4>{activeCompany.company_name}</h4>
              <div className="d-flex flex-wrap gap-2 mb-3">
                {registrationItems.map(item => {
                  const key = `${activeCompany.id}_${item.type}`;
                  const formData = editingForm[key] || {};
                  const isAllFilled =
                    formData.invoice_by &&
                    formData.prepared_by &&
                    formData.reviewed_by &&
                    formData.invoice_fee !== '' &&
                    formData.invoice_service &&
                    formData.start_time &&
                    formData.end_time &&
                    formData.time_gap;
                  const isSaved = savedItems[key] || false;

                  return (
                    <Button
                      key={item.type}
                      variant={
                        isAllFilled && isSaved
                          ? 'success' // Green for completed and saved
                          : selectedItem?.type === item.type
                            ? 'warning' // Yellow for selected item
                            : 'outline-secondary' // White/not started
                      }
                      onClick={() => handleSelectItem(item)}
                    >
                      {item.name}
                    </Button>
                  );
                })}
              </div>

              {selectedItem && (
                <div className="border rounded p-3">
                  <Card>
                    <Card.Header style={{ backgroundColor: '#a5d8ff' }}>
                      <Row>
                        <Col>
                          <strong>{L.itemName}</strong>
                          <div>{selectedItem.name}</div>
                        </Col>
                        <Col>
                          <Form.Label>{L.invoiceBy}</Form.Label>
                          <Form.Select
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_by || ''}
                            onChange={e => handleEditInputChange(selectedItem.type, 'invoice_by', e.target.value)}
                          >
                            <option value="">{L.selectUsername}</option>
                            {usernames.map(user => (
                              <option
                                key={user.id || user.username}
                                value={user.username || user.name || user}
                              >
                                {user.username || user.name || user.toString()}
                              </option>
                            ))}
                          </Form.Select>
                        </Col>
                      </Row>
                    </Card.Header>
                    <Card.Body>
                      <Form.Group className="mb-3">
                        <Row>
                          <Col md={6}>
                            <Form.Label>{L.preparedBy}</Form.Label>
                            <Form.Select
                              value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.prepared_by || ''}
                              onChange={e => handleEditInputChange(selectedItem.type, 'prepared_by', e.target.value)}
                            >
                              <option value="">{L.selectUsername}</option>
                              {usernames.map(user => (
                                <option key={user.id || user.username} value={user.username || user.name || user}>
                                  {user.username || user.name || user.toString()}
                                </option>
                              ))}
                            </Form.Select>
                          </Col>
                          <Col md={6}>
                            <Form.Label>{L.reviewedBy}</Form.Label>
                            <Form.Select
                              value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.reviewed_by || ''}
                              onChange={e => handleEditInputChange(selectedItem.type, 'reviewed_by', e.target.value)}
                            >
                              <option value="">{L.selectUsername}</option>
                              {usernames.map(user => (
                                <option key={user.id || user.username} value={user.username || user.name || user}>
                                  {user.username || user.name || user.toString()}
                                </option>
                              ))}
                            </Form.Select>
                          </Col>
                        </Row>
                      </Form.Group>
                      <Form.Group className="mb-3">
                        <Form.Label>{L.remarks}</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.remarks || ''}
                          onChange={e => handleEditInputChange(selectedItem.type, 'remarks', e.target.value)}
                        />
                      </Form.Group>
                      <Row className="mb-3">
                        <Col md={6}>
                          <Form.Label>{L.invoiceFee}</Form.Label>
                          <Form.Control
                            type="number"
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_fee || ''}
                            onChange={e => handleEditInputChange(selectedItem.type, 'invoice_fee', e.target.value)}
                          />
                        </Col>
                        <Col md={6}>
                          <Form.Label>{L.invoiceService}</Form.Label>
                          <Form.Control
                            type="text"
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_service || ''}
                            onChange={e => handleEditInputChange(selectedItem.type, 'invoice_service', e.target.value)}
                          />
                        </Col>
                      </Row>
                      <Row className="mb-3">
                        <Col xs={12} md={6}>
                          <Form.Label>{L.startTime}</Form.Label>
                          <Col xs={12} md={9} className="mb-2 mb-md-0">
                            <Form.Control
                              type="time"
                              value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.start_time?.slice(0, 5) || ''}
                              onChange={e => handleEditInputChange(selectedItem.type, 'start_time', `${e.target.value}:00`)}
                              style={{ width: '100%' }}
                            />
                            <Form.Text className="text-muted">
                              {L.current}: {editingForm[`${activeCompany.id}_${selectedItem.type}`]?.start_time || L.notSet}
                            </Form.Text>
                          </Col>
                          <Col xs={12} md={3}>
                            <Button variant="warning" onClick={() => handleStartTimeLocal(selectedItem.type)} className="w-150">
                              {L.startBtn}
                            </Button>
                          </Col>
                        </Col>
                        <Col xs={12} md={6}>
                          <Form.Label>{L.timeGap}</Form.Label>
                          <Form.Control
                            plaintext
                            readOnly
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.time_gap || '-'}
                          />
                          <Button variant="info" onClick={() => handleCalculate(selectedItem.type)} className="mt-2 w-100">
                            {L.calculate}
                          </Button>
                        </Col>
                      </Row>
                      <Row className="mb-3">
                        <Col xs={12} md={6}>
                          <Form.Label>{L.endTime}</Form.Label>
                          <Col xs={12} md={9} className="mb-2 mb-md-0">
                            <Form.Control
                              type="time"
                              value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.end_time?.slice(0, 5) || ''}
                              onChange={e => handleEditInputChange(selectedItem.type, 'end_time', `${e.target.value}:00`)}
                              style={{ width: '100%' }}
                            />
                            <Form.Text className="text-muted">
                              {L.current}: {editingForm[`${activeCompany.id}_${selectedItem.type}`]?.end_time || L.notSet}
                            </Form.Text>
                          </Col>
                          <Col xs={12} md={3}>
                            <Button variant="warning" onClick={() => handleEndTimeLocal(selectedItem.type)} className="w-150">
                              {L.endBtn}
                            </Button>
                          </Col>
                        </Col>
                      </Row>

                      <div className="mt-3 d-flex justify-content-end">
                        <Button variant="danger" onClick={handleDelete} className="me-2">
                          {L.delete}
                        </Button>
                        <Button variant="primary" onClick={handleSaveAll}>
                          {L.save}
                        </Button>
                      </div>
                    </Card.Body>
                  </Card>
                </div>
              )}
            </>
          ) : (
            <div className="text-center text-muted">
              <i className="bi bi-journal-x display-1" />
              <p>{L.selectCompanyPrompt}</p>
            </div>
          )}
        </Col>
      </Row>

      <Modal show={showExportModal} onHide={() => setShowExportModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{L.modalTitle}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {Object.keys(exportFields).map((field) => (
            <Form.Check
              key={field}
              type="checkbox"
              label={field}
              checked={exportFields[field]}
              onChange={() => handleFieldToggle(field)}
            />
          ))}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowExportModal(false)}>
            {L.cancel}
          </Button>
          <Button variant="primary" onClick={handleExport}>
            {L.export}
          </Button>
        </Modal.Footer>
      </Modal>
      <LineChat />

    </Container>

  );
}
