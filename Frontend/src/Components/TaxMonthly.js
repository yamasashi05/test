import React, { useCallback, useEffect, useState } from 'react';
import CreatableSelect from 'react-select/creatable';
import axios from 'axios';
import { Card, Button, Form, Modal, Row, Col, Container, OverlayTrigger, Tooltip, Alert, ListGroup } from 'react-bootstrap';
import io from 'socket.io-client';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import * as XLSX from 'xlsx';


const MySwal = withReactContent(Swal);
const socket = io(`${process.env.REACT_APP_API_URL}`);

const checklistItems = [
  'ภงด.1', 'ภงด.2', 'SSO', 'กยศ.', 'ภงด.53', 'ภงด.3',
  'ภพ.30', 'ภธ.40', 'ภพ.36', 'ภงด.54', 'ภาษีอื่นๆ', 'รายงานภาษีขาย', 'รายงานภาษีซื้อ', 'Invoice By','Invoice Tax'
];
const preparedByOptions = [
  { value: 'Nid', label: 'Nid' },
  { value: 'Mai', label: 'Mai' },
  { value: 'Nene', label: 'Nene' },
  { value: 'Podo', label: 'Pado' },
  { value: 'Lukpuk', label: 'Lukpuk' },
  { value: 'Husnee', label: 'Husnee' },
  { value: 'Saweeyah', label: 'Saweeyah' },
  { value: 'Uswatee', label: 'Uswatee' },
  { value: 'Nidnoi', label: 'Nidnoi' },
  { value: 'Earth', label: 'Earth' },
  { value: 'Piii Mai', label: 'Piii Mai' },
];
export default function TaxMonthlyCards() {
  const [companies, setCompanies] = useState([]);
  const [dataByCompany, setDataByCompany] = useState({});
  const [formData, setFormData] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [activeCompany, setActiveCompany] = useState(null);
  const [editingForm, setEditingForm] = useState({});

  const [headerData, setHeaderData] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
    invoice_by: ''
  });
  const [totalsByItem, setTotalsByItem] = useState({});
  const [filterItem, setFilterItem] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFields, setExportFields] = useState({
    amount: true,
    prepared_by: true,
    prepared_date: true,
    reviewed_by: true,
    reviewed_date: true,
    payment_type: true
  });
  const [paymentsReceived, setPaymentsReceived] = useState({});
  const [receiveAmount, setReceiveAmount] = useState('');
  const [receiveDate, setReceiveDate] = useState('');
  const [receiveNote, setReceiveNote] = useState('');
  const [receiveFiles, setReceiveFiles] = useState([]);
  const [receiveModalCompany, setReceiveModalCompany] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [filterPaymentType, setFilterPaymentType] = useState(null);
  const companyId = receiveModalCompany?.id;
  const alreadyReceived = paymentsReceived?.[companyId] || 0;
  const [globalHeaderData, setGlobalHeaderData] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear()
  });
  const [triedSubmit, setTriedSubmit] = useState(false);









  const currentMonth = new Date().toISOString().slice(0, 7);

  const showToast = ({ icon = 'info', title = 'แจ้งเตือน', html = '', timer = 5000 }) => {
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
  const token = localStorage.getItem('token');

  const fetchAll = useCallback(async () => {
    const monthStr = `${headerData.year}-${String(headerData.month).padStart(2, '0')}`;

    const [companiesRes, checklistRes] = await Promise.all([
      axios.get('/api/companies', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }),
      axios.get('/api/monthly-tax-checklists', {
        params: { month: monthStr },
        headers: {
          Authorization: `Bearer ${token}`
        }
      })
    ]);

    setCompanies(companiesRes.data);

    const grouped = {};
    const form = {};
    const totals = {};
    let header_id = null;

    checklistRes.data.forEach(row => {
      if (!grouped[row.company_id]) {
        grouped[row.company_id] = {
          header: {
            year: row.year,
            month: row.month,
            invoice_by: row.invoice_by,
            header_id: row.header_id
          },
          checklists: {}
        };
      }

      // ✅ เก็บ header_id แรกเจอไว้ (ใช้ร่วมกับ summary)
      if (!header_id && row.header_id) {
        header_id = row.header_id;
      }

      if (row.item_type) {
        const formatDate = (str) => str ? str.slice(0, 10) : '';
        grouped[row.company_id].checklists[row.item_type] = {
          amount: row.amount || '',
          prepared_by: row.prepared_by || '',
          prepared_date: formatDate(row.prepared_date),
          reviewed_by: row.reviewed_by || '',
          reviewed_date: formatDate(row.reviewed_date),
          updated_at: row.updated_at || null,
          payment_type: row.payment_type || '',
        };

        form[`${row.company_id}_${row.item_type}`] = grouped[row.company_id].checklists[row.item_type];

        const amount = parseFloat(row.amount || 0);
        if (!isNaN(amount)) {
          if (!totals[row.item_type]) totals[row.item_type] = 0;
          totals[row.item_type] += amount;
        }
      }
    });

    setTotalsByItem(totals);
    setDataByCompany(grouped);
    setFormData(form);

    // ✅ ดึง summary ตาม month และ year ทั้งเดือน
    const receivedRes = await axios.get('/api/payment-receipts/summary', {
      params: {
        year: headerData.year,
        month: headerData.month
      },
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    setPaymentsReceived(receivedRes.data);
    console.log('💰 Received summary:', receivedRes.data);

  }, [headerData.year, headerData.month]);



  const handlePaymentTypeClick = (type) => {
    setFilterPaymentType(filterPaymentType === type ? null : type);
  };
  useEffect(() => {
    fetchAll();

    const handler = async (data) => {
      if (showModal) return; // กำลังกรอกอยู่ ห้าม fetch

      const html = data.items?.length > 0 ? data.items.join('') : 'รายการอัปเดตใหม่';
      const companyName = data.company_name || 'ไม่ทราบชื่อบริษัท';

      showToast({
        icon: 'info',
        title: `บริษัท ${companyName}`,
        html
      });

      await fetchAll();
    };

    socket.on('checklistUpdated', handler);
    return () => socket.off('checklistUpdated', handler);
  }, [fetchAll]);
  useEffect(() => {
    const handlePayment = (data) => {
      showToast({
        icon: 'success',
        title: `💰 รับเงินใหม่: ${data.company_name || 'ไม่ทราบชื่อ'}`,
        html: `จำนวน: ${parseFloat(data.amount_received).toLocaleString()} บาท`
      });
      fetchAll(); // โหลดใหม่
    };
    socket.on('paymentReceived', handlePayment);
    return () => socket.off('paymentReceived', handlePayment);
  }, [fetchAll]);

  const isChecklistComplete = (data) =>
    data.amount && data.prepared_by && data.prepared_date && data.reviewed_by && data.reviewed_date;

  const handleEditInputChange = (companyId, item, field, value) => {
    const key = `${companyId}_${item}`;
    setEditingForm(prev => ({
      ...prev,
      [key]: { ...prev[key], [field]: value }
    }));
  };



  // useEffect(() => {
  //   const fetchReceived = async () => {
  //     const res = await axios.get('/api/payment-receipts/summary', {
  //       headers: {
  //         Authorization: `Bearer ${token}`
  //       }
  //     }); // ต้องรองรับ company_id → amount_received รวม
  //     setPaymentsReceived(res.data); // ex: { 22: 12000, 23: 5000 }
  //   };

  //   fetchReceived();
  // }, []);


  const getTotalDueByCompany = (companyId) => {
    const checklist = dataByCompany[companyId]?.checklists || {};
    return Object.values(checklist).reduce((sum, item) => {
      const amt = parseFloat(item.amount || 0);
      return item.payment_type?.trim() === 'ฝากจ่าย' ? sum + amt : sum;
    }, 0);
  };
  const getOutstandingByCompany = (companyId) => {
    const due = getTotalDueByCompany(companyId);
    const received = paymentsReceived[companyId] || 0;
    return Math.max(due - received, 0);        // ไม่ให้ติดลบ
  };
  const getTotalOutstanding = () =>
    companies.reduce((sum, c) => sum + getOutstandingByCompany(c.id), 0);
  const totalDue = companyId ? getTotalDueByCompany(companyId) : 0;



  const handleChecklistClick = async (companyId, item) => {
    const key = `${companyId}_${item}`;
    const header = dataByCompany[companyId]?.header || {};
    const isSelected = !!formData[key] && Object.keys(formData[key]).length > 0;
    const itemName = item || 'รายการ';

    const monthStr = `${header.year || headerData.year}-${String(header.month || headerData.month).padStart(2, '0')}`;
    const invoice_by = header.invoice_by || headerData.invoice_by;

    const company = companies.find(c => c.id === companyId);
    const companyName = company?.company_name || 'ไม่ทราบชื่อบริษัท';

    try {
      if (isSelected) {
        const confirm = await MySwal.fire({
          icon: 'warning',
          title: 'ยืนยันการลบรายการ',
          html: `คุณแน่ใจหรือไม่ว่าต้องการลบ <strong>${itemName}</strong>?<br><span class="text-danger">ข้อมูลทั้งหมดของรายการนี้จะหายไป</span>`,
          showCancelButton: true,
          confirmButtonText: 'ลบ',
          cancelButtonText: 'ยกเลิก',
          reverseButtons: true
        });

        if (!confirm.isConfirmed) return;

        await axios.delete('/api/monthly-tax-checklists', {
          data: { company_id: companyId, item_type: item, month: monthStr },
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        showToast({ icon: 'success', title: companyName, html: `${itemName}<br>ลบรายการสำเร็จ` });
      }
      else {
        await axios.post(
          '/api/monthly-tax-checklists',
          {
            company_id: companyId,
            item_type: item,
            month: monthStr,
            invoice_by: invoice_by || null
          },
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        showToast({ icon: 'success', title: companyName, html: `${itemName}<br>เพิ่มรายการสำเร็จ` });
      }

      await fetchAll();
    } catch {
      showToast({ icon: 'error', title: companyName, html: `${itemName}<br>ไม่สามารถอัปเดตได้` });
    }
  };

  const handleGlobalMonthYearChange = (newYear, newMonth) => {
    // 🔁 อัปเดต Header ของทุก checklist
    const updatedFormData = { ...formData };

    Object.keys(updatedFormData).forEach(key => {
      updatedFormData[key] = {
        ...updatedFormData[key],
        prepared_date: `${newYear}-${String(newMonth).padStart(2, '0')}-01`,
        reviewed_date: `${newYear}-${String(newMonth).padStart(2, '0')}-01`
      };
    });

    setFormData(updatedFormData);

    // ถ้ามี headerData per company → อัปเดตมันด้วย
    setHeaderData(prev => ({
      ...prev,
      year: newYear,
      month: newMonth
    }));
  };


  useEffect(() => {
    if (receiveModalCompany) {
      const headerId = dataByCompany[receiveModalCompany.id]?.header?.header_id;
      if (!headerId) return;

      axios
        .get(`/api/payment-receipts/company/${receiveModalCompany.id}`, {
          params: { header_id: headerId },
          headers: {
            Authorization: `Bearer ${token}`
          }
        })
        .then(res => setPaymentHistory(res.data))
        .catch(err => console.error('❌ Load history error:', err));
    }
  }, [receiveModalCompany]);


  const openModal = (company) => {
    setActiveCompany(company);

    const header = dataByCompany[company.id]?.header || {};
    setHeaderData({
      year: globalHeaderData.year,
      month: globalHeaderData.month,
      invoice_by: header.invoice_by || ''
    });

    // 🆕 ดึง formData ของบริษัทนั้นมาเฉพาะ key ที่เกี่ยวข้อง
    const formSubset = {};
    checklistItems.forEach(item => {
      const key = `${company.id}_${item}`;
      if (formData[key]) {
        formSubset[key] = { ...formData[key] }; // copy
      }
    });
    setEditingForm(formSubset);

    setShowModal(true);
  };



  const handleSaveAll = async () => {
    if (!activeCompany) return;
    const { year, month, invoice_by } = headerData;
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;

    try {
      for (const item of checklistItems) {
        const key = `${activeCompany.id}_${item}`;
        const data = editingForm[key];
        if (!data) continue;

        const amount = parseFloat(data?.amount || 0);

        // ✅ ถ้ามีจำนวนเงินมากกว่า 0 → ต้องเลือกประเภทการจ่าย
        if (amount > 0 && !data?.payment_type) {
          setTriedSubmit(true); // เพื่อแสดง border เตือนถ้ายังไม่ได้เลือก

          return MySwal.fire({
            icon: 'warning',
            title: 'กรุณาเลือกประเภทการจ่ายเงิน',
            html: `ยังไม่ได้เลือกประเภทการจ่ายเงินสำหรับรายการ <strong>${item}</strong>`,
          });
        }

        // ✅ ส่งข้อมูล
        if (data) {
          await axios.post(
            '/api/monthly-tax-checklists',
            {
              company_id: activeCompany.id,
              item_type: item,
              month: monthStr,
              invoice_by: invoice_by || null,
              ...data
            },
            {
              headers: {
                Authorization: `Bearer ${token}`
              }
            }
          );

        }
      }


      const updatedItems = checklistItems.flatMap(item => {
        const key = `${activeCompany.id}_${item}`;
        const oldData = dataByCompany[activeCompany.id]?.checklists?.[item] || {};
        const newData = formData[key] || {};

        const changes = [];
        const fields = {
          amount: 'จำนวนเงิน',
          prepared_by: 'ผู้จัดทำ',
          prepared_date: 'วันที่จัดทำ',
          reviewed_by: 'ผู้ตรวจทาน',
          reviewed_date: 'วันที่ตรวจ',
          payment_type: 'ประเภทการจ่ายเงิน'
        };

        for (const field in fields) {
          const oldValue = oldData[field] || '-';
          const newValue = newData[field] || '-';
          if (oldValue !== newValue) {
            changes.push(`<div><small>└ ${fields[field]}: ${oldValue} → ${newValue}</small></div>`);
          }
        }

        if (changes.length > 0) {
          return [`<div><strong>• ${item}</strong></div>`, ...changes];
        }
        return [];
      });

      const company = companies.find(c => c.id === activeCompany.id);
      const companyName = company?.company_name || 'ไม่ทราบชื่อบริษัท';

      showToast({
        icon: 'success',
        title: `บันทึก: ${companyName}`,
        html: updatedItems.length > 0
          ? updatedItems.join('')
          : '<div class="text-muted">ไม่มีการเปลี่ยนแปลง</div>'
      });

      socket.emit('checklistUpdated', {
        company_id: activeCompany.id,
        items: updatedItems,
        company_name: companyName
      });

      await fetchAll();
      setShowModal(false);
    } catch (err) {
      console.error('❌ Save Error:', err); // เพิ่มบรรทัดนี้
      showToast({ icon: 'error', title: 'บันทึกไม่สำเร็จ' });
    }
  };
  const handleReceiveSubmit = async () => {
    if (!receiveModalCompany || !receiveAmount || parseFloat(receiveAmount) <= 0) {
      return MySwal.fire('กรุณากรอกจำนวนเงินที่ได้รับ', '', 'warning');
    }

    const header_id = dataByCompany[receiveModalCompany.id]?.header?.header_id;
    if (!header_id) {
      return MySwal.fire('ไม่พบข้อมูล header_id ของบริษัทนี้', '', 'error');
    }

    const formData = new FormData();
    formData.append('company_id', receiveModalCompany.id);
    formData.append('header_id', header_id); // ✅ เพิ่มตรงนี้
    formData.append('amount_received', receiveAmount);
    formData.append('received_at', receiveDate);
    formData.append('note', receiveNote);
    receiveFiles.forEach(file => {
      formData.append('files', file);
    });

    try {
      await axios.post('/api/payment-receipts', formData, {
        headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${token}` }
      });

      await fetchAll();
      MySwal.fire('✅ บันทึกสำเร็จ', '', 'success');

      setReceiveModalCompany(null);
      setReceiveAmount('');
      setReceiveNote('');
      setReceiveDate('');
      setReceiveFiles([]);
    } catch (err) {
      console.error(err);
      MySwal.fire('❌ ไม่สามารถบันทึกได้', '', 'error');
    }
  };


  const filteredCompanies = companies.filter(c => {
    const nameMatch = c.company_name.toLowerCase().includes(searchTerm.toLowerCase());
    if (!filterPaymentType) return nameMatch; // ไม่เลือก → แสดงทั้งหมดที่ตรงชื่อ

    if (filterPaymentType === 'ยอดค้าง') {
      return nameMatch && getOutstandingByCompany(c.id) > 0;
    }

    if (filterPaymentType === 'ยอดรับ') {
      const paid = paymentsReceived[c.id] || 0;
      return nameMatch && paid > 0;
    }

    // กรณีอื่น ๆ เช่น 'ลูกค้าจ่าย', 'จ่ายแทน', 'ฝากจ่าย'
    const checklist = dataByCompany[c.id]?.checklists || {};
    const match = Object.values(checklist).some(item =>
      item.payment_type?.trim() === filterPaymentType && parseFloat(item.amount || 0) > 0
    );
    return nameMatch && match;
  });

  const handleDeletePayment = async (id) => {
    const confirm = await MySwal.fire({
      title: 'ยืนยันลบรายการ?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });

    if (!confirm.isConfirmed) return;

    try {
      await axios.delete(`/api/payment-receipts/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      MySwal.fire('✅ ลบสำเร็จ', '', 'success');

      // 🔁 โหลดประวัติใหม่
      const res = await axios.get(`/api/payment-receipts/company/${receiveModalCompany.id}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setPaymentHistory(res.data);

      // 🧮 โหลดยอดรวมใหม่เพื่ออัปเดต "ค้างชำระ"
      const summaryRes = await axios.get('/api/payment-receipts/summary', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setPaymentsReceived(summaryRes.data); // <- เพิ่มบรรทัดนี้
    } catch (err) {
      console.error(err);
      MySwal.fire('❌ เกิดข้อผิดพลาด', '', 'error');
    }
  };




  function handleExportToExcel() {
    setShowExportModal(false);
    MySwal.fire({
      title: 'ยืนยันการดาวน์โหลด?',
      text: 'คุณต้องการส่งออกไฟล์ Excel หรือไม่?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'ใช่, ดาวน์โหลดเลย',
      cancelButtonText: 'ยกเลิก'
    }).then(result => {
      if (result.isConfirmed) {
        const headers = ['ชื่อบริษัท'];
        checklistItems.forEach(item => {
          if (exportFields.amount) headers.push(`${item} - จำนวนเงิน`);
          if (exportFields.prepared_by) headers.push(`${item} - ผู้จัดทำ`);
          if (exportFields.prepared_date) headers.push(`${item} - วันที่จัดทำ`);
          if (exportFields.reviewed_by) headers.push(`${item} - ผู้ตรวจ`);
          if (exportFields.reviewed_date) headers.push(`${item} - วันที่ตรวจ`);
        });
        if (exportFields.amount) headers.push('รวมภาษี&SSO');

        const rows = [];

        filteredCompanies.forEach(company => {
          const checklist = dataByCompany[company.id]?.checklists || {};
          const row = [company.company_name];
          let total = 0;

          checklistItems.forEach(item => {
            const entry = checklist[item] || {};

            const amount = parseFloat(entry.amount);
            if (exportFields.amount) {
              row.push(!isNaN(amount) ? amount : '');
              if (!isNaN(amount)) total += amount;
            }
            if (exportFields.prepared_by) row.push(entry.prepared_by || '');
            if (exportFields.prepared_date) row.push(entry.prepared_date || '');
            if (exportFields.reviewed_by) row.push(entry.reviewed_by || '');
            if (exportFields.reviewed_date) row.push(entry.reviewed_date || '');
          });

          if (exportFields.amount) row.push(total);
          rows.push(row);
        });

        const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Checklist Summary');
        XLSX.writeFile(workbook, 'tax_monthly_summary.xlsx');
      }
    });
  }

  function handleImportFromExcel(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws, { header: 1 });

      const [headerRow, ...rows] = data;
      const imported = {};

      rows.forEach(row => {
        const companyName = row[0];
        const company = companies.find(c => c.company_name === companyName);
        if (!company) return;

        const checklists = {};
        checklistItems.forEach((item, index) => {
          const baseIndex = index * 5 + 1;
          const amount = parseFloat(row[baseIndex]);
          const prepared_by = row[baseIndex + 1] || '';
          const prepared_date = row[baseIndex + 2] || '';
          const reviewed_by = row[baseIndex + 3] || '';
          const reviewed_date = row[baseIndex + 4] || '';

          if (!isNaN(amount)) {
            checklists[item] = {
              amount,
              prepared_by,
              prepared_date,
              reviewed_by,
              reviewed_date,
            };
          }
        });

        imported[company.id] = {
          header: {},
          checklists
        };
      });

      setDataByCompany(imported);

      const newFormData = {};
      Object.entries(imported).forEach(([companyId, value]) => {
        Object.entries(value.checklists).forEach(([item, itemData]) => {
          const key = `${companyId}_${item}`;
          newFormData[key] = itemData;
        });
      });
      setFormData(newFormData);

      MySwal.fire('✅ นำเข้าข้อมูลสำเร็จ', '', 'success');
    };
    reader.readAsBinaryString(file);
  }

  const getTotalByPaymentType = (type) => {
    let sum = 0;
    if (type === 'ยอดรับ') {
      // รวมยอดรับทั้งหมดจาก paymentsReceived
      return Object.values(paymentsReceived).reduce((sum, amount) => sum + parseFloat(amount || 0), 0);
    }
    if (type === 'ยอดค้าง') {
      // รวม 'ฝากจ่าย' แล้วลบยอดที่จ่ายแล้ว
      Object.entries(dataByCompany).forEach(([companyId, company]) => {
        const checklists = company.checklists || {};
        let companyDue = 0;

        Object.values(checklists).forEach(item => {
          const amt = parseFloat(item.amount || 0);
          if (item.payment_type === 'ฝากจ่าย' && !isNaN(amt)) {
            companyDue += amt;
          }
        });

        const received = paymentsReceived[companyId] || 0;
        sum += (companyDue - received);
      });
    } else {
      // ปกติ: รวมตามประเภทที่เลือก
      Object.values(dataByCompany).forEach(company => {
        const checklists = company.checklists || {};
        Object.values(checklists).forEach(item => {
          const amt = parseFloat(item.amount || 0);
          if (item.payment_type === type && !isNaN(amt)) {
            sum += amt;
          }
        });
      });
    }

    return sum;
  };



  const formatTotalAmount = (companyId) => {
    const checklist = dataByCompany[companyId]?.checklists || {};
    return checklistItems.reduce((sum, item) => {
      const value = parseFloat(checklist[item]?.amount || 0);
      return sum + (isNaN(value) ? 0 : value);
    }, 0).toLocaleString();
  };

  return (
    <Container className="mt-4">


      {filterItem && (
        <div className="mb-3 text-end">
          <Button variant="outline-secondary" size="sm" onClick={() => setFilterItem(null)}>
            <i className="bi bi-x-circle me-1" /> ล้างการกรอง
          </Button>
        </div>
      )}

      <Row className="g-3 mb-3">
        <Col xs={12}>
          <Card className="text-center bg-info text-white shadow-sm">
            <Card.Body>
              <Card.Title>
                <i className="bi bi-bar-chart-line-fill me-2" />
                ยอดรวมภาษีทั้งหมดจากทุกบริษัท
              </Card.Title>
              <div className="fs-4 fw-bold">
                {Object.values(totalsByItem).reduce((sum, val) => sum + (parseFloat(val) || 0), 0).toLocaleString()} บาท
              </div>
            </Card.Body>
          </Card>
        </Col>


        {[
          {
            title: 'ลูกค้าจ่าย', key: 'ลูกค้าจ่าย', color: 'success', icon: 'wallet2',
            amount: () => getTotalByPaymentType('ลูกค้าจ่าย')
          },
          {
            title: 'จ่ายแทน', key: 'จ่ายแทน', color: 'primary', icon: 'person-check',
            amount: () => getTotalByPaymentType('จ่ายแทน')
          },
          {
            title: 'ฝากจ่าย (ต้องเรียกเก็บ)', key: 'ฝากจ่าย', color: 'warning', icon: 'arrow-repeat',
            amount: () => getTotalByPaymentType('ฝากจ่าย')
          },
          {
            title: 'ยอดรับชำระแล้ว',
            key: 'ยอดรับ',
            color: '#bfff00', // Lime
            icon: 'arrow-repeat',
            amount: () => getTotalByPaymentType('ยอดรับ')
          },
          {
            title: 'ยอดค้างชำระ', key: 'ยอดค้าง', color: 'danger', icon: 'exclamation-circle',
            amount: () => getTotalOutstanding()
          }
        ].map(({ title, key, color, icon, amount }) => {
          const isHex = color.startsWith('#');
          const isActive = filterPaymentType === key;

          return (
            <Col md={3} key={key}>
              <Card
                className={`text-center shadow-sm rounded-3 ${!isHex && !isActive ? `bg-${color} text-white` : ''} ${isActive ? 'border border-primary border-2 bg-white text-dark' : ''}`}
                onClick={() => setFilterPaymentType(isActive ? null : key)}
                style={{
                  cursor: 'pointer',
                  transition: 'transform .2s',
                  backgroundColor: !isActive && isHex ? color : undefined,
                  color: !isActive && isHex ? '#000' : undefined
                }}
                onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.02)')}
                onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
              >
                <Card.Body>
                  <Card.Title>
                    <i className={`bi bi-${icon} me-2`} />
                    {title}
                  </Card.Title>
                  <div className="fs-5 fw-bold">{amount().toLocaleString()} บาท</div>
                </Card.Body>
              </Card>
            </Col>
          );
        })}

      </Row>




      <Row xs={2} md={5} className="g-3 mb-4">
        {checklistItems.map(item => (
          <Col key={item}>
            <Card
              className={`text-center shadow-sm rounded-3 ${item === filterItem ? 'border border-primary border-2 bg-white' : 'bg-light'}`}
              onClick={() => setFilterItem(item === filterItem ? null : item)}
              style={{ cursor: 'pointer' }}
            >
              <Card.Body>
                <Card.Title className="small text-primary">
                  <i className="bi bi-calculator me-1" />{item}
                </Card.Title>
                <div className="fw-bold">{(totalsByItem[item] || 0).toLocaleString()} บาท</div>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>
      <Row className="mb-3">
        <Col xs={12} className="d-flex justify-content-center">
          <div style={{ maxWidth: '300px', width: '100%' }}>
            <Form.Group>
              <Form.Label
                className="fw-bold text-primary text-center d-block"
                style={{ fontSize: '1.25rem' }} // เพิ่มขนาด Label
              >
                📆 เลือกเดือน
              </Form.Label>
              <Form.Control
                type="month"
                className="text-center fw-bold"
                style={{
                  fontSize: '1.25rem', // เพิ่มขนาดในช่องเลือกเดือน
                  padding: '10px',
                  borderColor: '#0d6efd',
                  boxShadow: '0 0 5px rgba(13,110,253,0.5)'
                }}
                value={`${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`}
                onChange={e => {
                  const [year, month] = e.target.value.split('-');
                  setGlobalHeaderData({ year: parseInt(year), month: parseInt(month) });
                  handleGlobalMonthYearChange(parseInt(year), parseInt(month));
                }}
              />
            </Form.Group>
          </div>
        </Col>
      </Row>


      <Row className="mb-3">
        <Col xs={12} md={6}>
          <Form.Control
            type="text"
            placeholder="🔍 ค้นหาชื่อบริษัท..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </Col>
      </Row>

      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold text-primary mb-0">
          <i className="bi bi-journal-check me-2" />รายการภาษีรายเดือน
          <Button variant="outline-secondary" onClick={fetchAll}>
            🔄
          </Button>
        </h4>
        <div>
          <Button variant="outline-success" onClick={() => setShowExportModal(true)} className="me-2">
            <i className="bi bi-file-earmark-excel me-2" />ส่งออก Excel
          </Button>
          <Form.Control type="file" accept=".xlsx" onChange={handleImportFromExcel} style={{ display: 'inline-block', width: 'auto' }} />
        </div>
      </div>
      <Modal show={showExportModal} onHide={() => setShowExportModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>เลือกฟิลด์ที่จะส่งออก</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {['amount', 'prepared_by', 'prepared_date', 'reviewed_by', 'reviewed_date'].map(field => (
            <Form.Check
              type="checkbox"
              label={field}
              key={field}
              checked={exportFields[field]}
              onChange={e => setExportFields(prev => ({ ...prev, [field]: e.target.checked }))}
            />
          ))}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowExportModal(false)}>ยกเลิก</Button>
          <Button variant="primary" onClick={handleExportToExcel}>ส่งออก</Button>
        </Modal.Footer>
      </Modal>
      <Row xs={1} md={2} className="g-4">
        {filteredCompanies
          .filter(company => {
            if (!filterItem) return true;
            const checklist = dataByCompany[company.id]?.checklists || {};
            return checklist[filterItem];
          })
          .map(company => {
            const checklist = dataByCompany[company.id]?.checklists || {};
            const isFullyPaid = getTotalDueByCompany(company.id) > 0 &&
              (getTotalDueByCompany(company.id) - (paymentsReceived[company.id] || 0)) <= 0;

            return (
              <Col key={company.id}>
                <OverlayTrigger
                  placement="top"
                  overlay={<Tooltip>คลิกที่ช่องว่างเพิ่มหรือแก้ไขรายการภาษี</Tooltip>}
                >
                  <Card
                    className={`position-relative shadow-sm rounded-4 border-0 mb-3 ${isFullyPaid ? 'bg-success bg-opacity-10' : 'bg-light'
                      }`}
                    onClick={() => openModal(company)}
                    style={{
                      cursor: 'pointer',
                      transition: 'transform 0.2s ease',
                      animation: isFullyPaid ? 'pulse 1.5s ease-in-out infinite' : 'none',
                    }}
                  >
                    {/* 🎀 Ribbon */}
                    {isFullyPaid && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '0.5rem',
                          right: '0.5rem',
                          backgroundColor: '#28a745',
                          color: '#fff',
                          padding: '0.25rem 0.75rem',
                          fontSize: '0.75rem',
                          borderRadius: '1rem',
                          boxShadow: '0 0 4px rgba(0,0,0,0.2)',
                          zIndex: 10,
                        }}
                      >
                        <i className="bi bi-check-circle me-1 spin" /> ชำระครบแล้ว
                      </div>
                    )}

                    <Card.Body>
                      <Card.Title className="fw-bold fs-5 text-dark mb-3">
                        <i className="bi bi-building me-2 text-primary" />
                        {company.company_name}
                      </Card.Title>

                      <div className="alert alert-primary py-1 px-2 small mb-3 rounded-3 shadow-sm d-inline-flex align-items-center">
                        <i className="bi bi-pencil-square me-2"></i>
                        คลิกเพื่อกรอกหรือแก้ไขข้อมูลภาษี
                      </div>

                      <Row className="g-2 mb-3">
                        {checklistItems.map(item => {
                          const key = `${company.id}_${item}`;
                          const selected = !!formData[key];
                          const complete = selected && isChecklistComplete(formData[key]);
                          const color = !selected
                            ? 'bg-white border'
                            : complete
                              ? 'bg-success text-white'
                              : 'bg-warning text-dark';

                          return (
                            <Col key={item} xs={6} md={4} lg={3}>
                              <div
                                className={`p-2 rounded text-center small fw-semibold ${color}`}
                                style={{
                                  minHeight: '100px',
                                  height: '100%',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s ease-in-out',
                                }}
                                onClick={e => {
                                  e.stopPropagation();
                                  handleChecklistClick(company.id, item);
                                }}
                              >
                                <div className="mb-2">
                                  <i className="bi bi-card-checklist me-1" />
                                  {item}
                                </div>
                                {selected ? (
                                  <>
                                    <div>
                                      <i className="bi bi-person me-1" />
                                      {formData[key]?.prepared_by || '-'}
                                    </div>
                                    <div>
                                      <i className="bi bi-cash-coin me-1" />
                                      {parseFloat(formData[key]?.amount || 0).toLocaleString()} บาท
                                    </div>
                                  </>
                                ) : (
                                  <div className="text-muted mt-2">
                                    <i className="bi bi-plus-circle me-1" />
                                    เพิ่มข้อมูล
                                  </div>
                                )}
                              </div>
                            </Col>
                          );
                        })}
                      </Row>

                      {/* ✅ Summary Section */}
                      <Row className="text-center g-2 mb-2">
                        <Col md={4}>
                          <Alert variant="info" className="py-2 mb-0 shadow-sm">
                            <i className="bi bi-calculator me-1" />
                            <strong>รวมภาษี:</strong>{' '}
                            {formatTotalAmount(company.id).toLocaleString()} บาท
                          </Alert>
                        </Col>
                        <Col md={4}>
                          <Alert variant="warning" className="py-2 mb-0 shadow-sm">
                            <i className="bi bi-arrow-repeat me-1" />
                            <strong>ลูกค้าต้องชำระ:</strong>{' '}
                            {getTotalDueByCompany(company.id).toLocaleString()} บาท
                          </Alert>
                        </Col>
                        <Col md={4}>
                          <Alert variant="danger" className="py-2 mb-0 shadow-sm">
                            <i className="bi bi-exclamation-circle-fill me-1" />
                            <strong>ยอดค้าง:</strong>{' '}
                            {(getTotalDueByCompany(company.id) - (paymentsReceived[company.id] || 0)).toLocaleString()} บาท
                          </Alert>
                        </Col>
                      </Row>

                      {/* ✅ ปุ่มรับชำระ */}
                      <Button
                        variant="outline-success"
                        size="sm"
                        className="position-absolute end-0 bottom-0 m-2"
                        onClick={e => {
                          e.stopPropagation();
                          setReceiveModalCompany(company);
                          setReceiveAmount('');
                          setReceiveFiles([]);
                        }}
                      >
                        <i className="bi bi-cash-coin me-1" />
                        รับชำระเงิน
                      </Button>
                    </Card.Body>
                  </Card>

                </OverlayTrigger>
              </Col>
            );
          })}
      </Row>

      {/* import 'bootstrap/dist/js/bootstrap.bundle.min.js'; */}

      {/* // ✅ ภายใน Component (JSX) */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
        <Modal.Header closeButton className="bg-primary text-white">
          <Modal.Title>
            🧾 ข้อมูล {activeCompany?.company_name}
            <div className="mt-2">
              <Row className="g-2">
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="text-white fw-bold">เดือน</Form.Label>
                    <Form.Control
                      type="month"
                      className="form-control"
                      value={`${headerData.year}-${String(headerData.month).padStart(2, '0')}`}
                      onChange={e => {
                        const [year, month] = e.target.value.split('-');
                        setHeaderData(prev => ({ ...prev, year: parseInt(year), month: parseInt(month) }));
                      }}
                    />
                  </Form.Group>
                </Col>

                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="text-white fw-bold">ปี</Form.Label>
                    <Form.Control
                      type="number"
                      value={headerData.year}
                      onChange={e => setHeaderData(prev => ({ ...prev, year: parseInt(e.target.value) }))}
                    />
                  </Form.Group>
                </Col>

                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="text-white fw-bold">Invoice By</Form.Label>
                    <Form.Control
                      placeholder="ชื่อผู้วางบิล"
                      value={headerData.invoice_by}
                      onChange={e => setHeaderData(prev => ({ ...prev, invoice_by: e.target.value }))}
                    />
                  </Form.Group>
                </Col>
              </Row>
            </div>
          </Modal.Title>
        </Modal.Header>

        <Modal.Body className="bg-light px-4 pt-3" style={{ maxHeight: '70vh', overflowY: 'hidden' }}>
          <Row>
            {/* Sidebar Bookmark */}
            <Col md={3} className="border-end pe-2" style={{ overflowY: 'auto', maxHeight: '65vh' }}>
              <div className="fw-bold mb-2"><i className="bi bi-bookmarks me-1" />รายการ</div>
              {checklistItems.filter(item => formData[`${activeCompany?.id}_${item}`]).map(item => (
                <Button
                  key={item}
                  variant="outline-primary"
                  size="sm"
                  className="w-100 mb-2 text-start"
                  onClick={() => {
                    const el = document.getElementById(`checklist-${item}`);
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  <i className="bi bi-dot me-1" />{item}
                </Button>
              ))}
            </Col>

            {/* Checklist Content */}
            <Col md={9} style={{ overflowY: 'auto', maxHeight: '65vh' }}>
              {activeCompany && checklistItems.map(item => {
                const key = `${activeCompany.id}_${item}`;
                const data = editingForm[key];
                if (!data) return null;
                return (
                  <div key={item} id={`checklist-${item}`} className="border rounded-3 p-3 mb-4 bg-white shadow-sm">
                    <h5 className="fw-bold text-primary border-bottom pb-2 mb-3">
                      <i className="bi bi-card-checklist me-1" />{item}
                    </h5>
                    <Row className="g-3">
                      <Col md={6}><Form.Label>ผู้จัดทำ</Form.Label><CreatableSelect options={preparedByOptions}value={data.prepared_by? preparedByOptions.find(option => option.value === data.prepared_by) || { value: data.prepared_by, label: data.prepared_by }: null}onChange={selected =>handleEditInputChange(activeCompany.id,item,'prepared_by',selected ? selected.value : '')}placeholder="เลือกหรือพิมพ์ชื่อ"isClearable/></Col>
                      <Col md={6}><Form.Label>ผู้ตรวจทาน</Form.Label><CreatableSelect options={preparedByOptions}value={data.prepared_by? preparedByOptions.find(o => o.value === data.reviewed_by) || { value: data.reviewed_by, label: data.prepared_by }: null}onChange={selected => handleEditInputChange(activeCompany.id, item, 'reviewed_by', selected ? selected.value : '')}placeholder="เลือกหรือพิมพ์ชื่อ"isClearablemenuPortalTarget={typeof document !== 'undefined' ? document.body : null}menuPosition="fixed"styles={{menuPortal: base => ({ ...base, zIndex: 9999 }),menu: base => ({ ...base, zIndex: 9999 })}}classNamePrefix="rs"/></Col>
                      <Col md={6}><Form.Label>วันที่จัดทำ</Form.Label><Form.Control type="date" value={data.prepared_date} onChange={e => handleEditInputChange(activeCompany.id, item, 'prepared_date', e.target.value)} /></Col>
                      <Col md={6}><Form.Label>วันที่ตรวจ</Form.Label><Form.Control type="date" value={data.reviewed_date} onChange={e => handleEditInputChange(activeCompany.id, item, 'reviewed_date', e.target.value)} /></Col>
                      <Col md={6}><Form.Label>จำนวนเงิน</Form.Label><Form.Control type="number" step="0.01" min="0" value={data.amount} onChange={e => handleEditInputChange(activeCompany.id, item, 'amount', e.target.value)} /></Col>
                      <Col md={6}>
                        <Form.Label>ประเภทการจ่ายเงิน</Form.Label>
                        <div className="btn-group w-100" role="group">
                          {['ลูกค้าจ่าย', 'จ่ายแทน', 'ฝากจ่าย'].map(type => (
                            <input
                              key={type}
                              type="button"
                              className={`btn btn-outline-primary ${data.payment_type === type ? 'active' : ''} 
        ${!data.payment_type && triedSubmit ? 'border-danger' : ''}`} // 👈 เงื่อนไขเติม class
                              value={type}
                              onClick={() => handleEditInputChange(activeCompany.id, item, 'payment_type', type)}
                            />
                          ))}
                        </div>

                      </Col>
                    </Row>
                  </div>
                );
              })}
            </Col>
          </Row>
        </Modal.Body>

        <Modal.Footer className="bg-white">
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            <i className="bi bi-x-lg me-1" />ปิด
          </Button>
          <Button variant="primary" onClick={handleSaveAll}>
            <i className="bi bi-save me-1" />บันทึกทั้งหมด
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal
        show={!!receiveModalCompany}
        onHide={() => setReceiveModalCompany(null)}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>
            📥 รับชำระเงินจาก: {receiveModalCompany?.company_name}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {/* 🔢 แสดงยอดรวม และค้างชำระ */}
          {receiveModalCompany && (
            <Alert variant="warning" className="small">
              ยอดที่ต้องชำระทั้งหมด: <strong>{totalDue.toLocaleString()}</strong> บาท<br />
              ค้างชำระปัจจุบัน: <strong>{(totalDue - alreadyReceived).toLocaleString()}</strong> บาท
            </Alert>
          )}


          <Form.Group className="mb-3">
            <Form.Label>จำนวนเงินที่ได้รับ (บาท)</Form.Label>
            <Form.Control
              type="number"
              min="0"
              value={receiveAmount}
              onChange={(e) => setReceiveAmount(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>วันที่รับเงิน</Form.Label>
            <Form.Control
              type="date"
              value={receiveDate}
              onChange={(e) => setReceiveDate(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>หมายเหตุ (ถ้ามี)</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={receiveNote}
              onChange={(e) => setReceiveNote(e.target.value)}
            />
          </Form.Group>

          <Form.Group>
            <Form.Label>แนบหลักฐาน (PDF, รูปภาพ)</Form.Label>
            <Form.Control
              type="file"
              multiple
              accept=".pdf,image/*"
              onChange={(e) => setReceiveFiles([...e.target.files])}
            />
            {receiveFiles.length > 0 && (
              <div className="mt-2">
                {receiveFiles.map((file, idx) =>
                  file.type.startsWith('image/') ? (
                    <img src={`${process.env.REACT_APP_API_URL}/uploads/payment_receipts/${file}`}
                      alt="แนบไฟล์"
                      className="img-thumbnail"
                      style={{ maxWidth: '100px' }}
                    />

                  ) : (
                    <div key={idx} className="text-muted small">📄 {file.name}</div>
                  )
                )}
              </div>
            )}
          </Form.Group>
        </Modal.Body>
        {paymentHistory.map(entry => (
          <div key={entry.id} className="border rounded p-3 mb-3 shadow-sm bg-light">
            <Row>
              <Col xs={12} md={9}>
                <div className="mb-1">
                  <i className="bi bi-calendar-event"></i>{' '}
                  <strong>{entry.received_at?.slice(0, 10)}</strong>
                </div>
                <div className="mb-1">
                  <i className="bi bi-cash-coin text-success"></i>{' '}
                  <span className="fw-bold text-success">
                    {parseFloat(entry.amount_received).toLocaleString()} บาท
                  </span>
                </div>
                {entry.note && (
                  <div className="mb-1">
                    <i className="bi bi-sticky"></i>{' '}
                    <span className="text-muted">{entry.note}</span>
                  </div>
                )}

                {entry.file_path && (
                  <div className="mt-2">
                    <i className="bi bi-paperclip"></i>{' '}
                    <span className="text-muted">ไฟล์แนบ:</span>
                    <ListGroup variant="flush" className="mt-1">
                      {entry.file_path.split(',').map((file, index) => {
                        const fileName = file.split('/').pop(); // ดึงชื่อไฟล์จาก path
                        return (
                          <ListGroup.Item key={index} className="px-0">
                            <a
                              href={`${process.env.REACT_APP_API_URL || ''}${file}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-decoration-none"
                            >
                              <i className="bi bi-paperclip me-1"></i>
                              {fileName}
                            </a>
                          </ListGroup.Item>
                        );
                      })}
                    </ListGroup>
                  </div>
                )}
              </Col>
              <Col xs={12} md={3} className="text-md-end mt-2 mt-md-0 d-flex align-items-start justify-content-end">
                <Button
                  variant="outline-danger"
                  size="sm"
                  onClick={() => handleDeletePayment(entry.id)}
                >
                  <i className="bi bi-trash"></i> ลบ
                </Button>
              </Col>
            </Row>
          </div>
        ))}


        <Modal.Footer>
          <Button variant="secondary" onClick={() => setReceiveModalCompany(null)}>
            ยกเลิก
          </Button>
          <Button variant="success" onClick={handleReceiveSubmit}>
            บันทึกการรับเงิน
          </Button>

        </Modal.Footer>
      </Modal>


    </Container>

  );


}
