import React, { useCallback, useEffect, useState } from 'react';
import CreatableSelect from 'react-select/creatable';
import axios from 'axios';
import { Card, Button, Form, Row, Col, Container, OverlayTrigger, Tooltip, Alert, ListGroup } from 'react-bootstrap';
import io from 'socket.io-client';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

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
  const [companies, setCompanies] = useState([]);
  const [dataByCompany, setDataByCompany] = useState({});
  const [formData, setFormData] = useState({});
  const [activeCompany, setActiveCompany] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [editingForm, setEditingForm] = useState({});
  const [headerData, setHeaderData] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });
  const [globalHeaderData, setGlobalHeaderData] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear()
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPaymentType, setFilterPaymentType] = useState(null);
  const [currentDateIndex, setCurrentDateIndex] = useState(0);
  const [navAvailability, setNavAvailability] = useState({ hasPrev: true, hasNext: true });
  const token = localStorage.getItem('token');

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

  const saveFormData = async (companyId, itemType) => {
    const monthStr = `${headerData.year}-${String(headerData.month).padStart(2, '0')}`;
    const key = `${companyId}_${itemType}`;
    const data = editingForm[key] || {};
    
    try {
      const response = await axios.post('/api/registration-checklists/', {
        company_id: companyId,
        item_type: itemType,
        month: monthStr,
        invoice_by: data.invoice_by || '',
        prepared_by: data.prepared_by || '',
        prepared_date: data.prepared_date || '',
        remarks: data.remarks || '',
        invoice_fee: data.invoice_fee || 0,
        invoice_service: data.invoice_service || '',
        start_time: data.start_time || '',
        end_time: data.end_time || '',
        time_gap: data.time_gap || ''
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('Save Response:', response.data);

      // Update formData with saved data
    setFormData((prev) => ({
      ...prev,
      [key]: {
        invoice_by: data.invoice_by || '',
        prepared_by: data.prepared_by || '',
        prepared_date: data.prepared_date || '',
        remarks: data.remarks || '',
        invoice_fee: data.invoice_fee || 0,
        invoice_service: data.invoice_service || '',
        start_time: data.start_time || '',
        end_time: data.end_time || '',
        time_gap: data.time_gap || '',
      },
    }));
      showToast({ icon: 'success', title: 'Form data saved successfully.' });
      return true;
    } catch (err) {
      showToast({ icon: 'error', title: err.response?.data?.error || 'Error saving form data.' });
      return false;
    }
  };

  const fetchAll = useCallback(async () => {
  const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;

  const [companiesRes, checklistRes] = await Promise.all([
    axios.get('/api/companies', {
      params: { search: searchTerm },
      headers: { Authorization: `Bearer ${token}` },
    }),
    axios.get('/api/registration-checklists', {
      params: { month: monthStr },
      headers: { Authorization: `Bearer ${token}` },
    }),
  ]);

  console.log('Checklist Response:', checklistRes.data);

  setCompanies(companiesRes.data);

  const grouped = {};
  const form = {};

  checklistRes.data.forEach((row) => {
    if (!grouped[row.company_id]) {
      grouped[row.company_id] = {
        header: {
          year: row.year,
          month: row.month,
        },
        checklists: {},
      };
    }

    if (!grouped[row.company_id].checklists[row.item_type]) {
      grouped[row.company_id].checklists[row.item_type] = [];
    }
    const checklistData = {
      prepared_date: row.prepared_date || '',
      prepared_by: row.prepared_by || '',
      remarks: row.remarks || '',
      invoice_fee: row.invoice_fee || 0,
      invoice_service: row.invoice_service || '',
      start_time: row.start_time
        ? new Date(row.start_time).toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        : '',
      end_time: row.end_time
        ? new Date(row.end_time).toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        : '',
      time_gap: row.time_gap || '',
      invoice_by: row.invoice_by || '',
      paid_amount: row.paid_amount || 0,
    };
    grouped[row.company_id].checklists[row.item_type].push(checklistData);
    form[`${row.company_id}_${row.item_type}`] = checklistData; // Single record per company/item_type
  });

  setDataByCompany(grouped);
  setFormData(form);
  console.log('Updated formData:', form);

  if (activeCompany && selectedItem) {
    const key = `${activeCompany.id}_${selectedItem.type}`;
    setEditingForm((prev) => {
      const currentFormData = prev[key] || {};
      const fetchedFormData = form[key] || {
        prepared_date: '',
        prepared_by: '',
        remarks: '',
        invoice_fee: 0,
        invoice_service: '',
        start_time: '',
        end_time: '',
        time_gap: '',
        invoice_by: '',
        paid_amount: 0,
      };
      const updatedForm = {
        ...prev,
        [key]: {
          ...fetchedFormData,
          start_time: currentFormData.start_time || fetchedFormData.start_time || '',
          end_time: currentFormData.end_time || fetchedFormData.end_time || '',
          time_gap: currentFormData.time_gap || fetchedFormData.time_gap || '',
          prepared_date: currentFormData.prepared_date || fetchedFormData.prepared_date || '',
          prepared_by: currentFormData.prepared_by || fetchedFormData.prepared_by || '',
          remarks: currentFormData.remarks || fetchedFormData.remarks || '',
          invoice_fee: currentFormData.invoice_fee || fetchedFormData.invoice_fee || 0,
          invoice_service: currentFormData.invoice_service || fetchedFormData.invoice_service || '',
          invoice_by: currentFormData.invoice_by || fetchedFormData.invoice_by || '',
        },
      };
      console.log('Updated editingForm in fetchAll:', updatedForm);
      return updatedForm;
    });
  }
}, [globalHeaderData.year, globalHeaderData.month, searchTerm, token, activeCompany, selectedItem]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const handler = async (data) => {
        const company = companies.find((c) => c.id === data.company_id);
        showToast({
            icon: 'info',
            title: `บริษัท ${data.company_name || 'Unknown Company name'}`,
            html: data.items?.length > 0 ? data.items.join('') : 'New update list'
        });
        await fetchAll();
    };

    socket.on('checklistUpdated', handler);
    return () => socket.off('checklistUpdated', handler);
  }, [fetchAll]);

  const handleEditInputChange = async (itemType, field, value) => {
    if (!activeCompany || !itemType) return;

    const key = `${activeCompany.id}_${itemType}`;
    console.log('Updating field:', field, 'with value:', value);

    setEditingForm(prev => ({
      ...prev,
      [key]: { ...prev[key] || {}, [field]: value }
    }));

    if (field === 'prepared_date' && value) {
      const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
      try {
        const response = await axios.get('/api/registration-checklists/summary/prepared-date', {
          params: {
            company_id: activeCompany.id,
            item_type: itemType,
            month: monthStr,
            prepared_date: value,
          },
          headers: { Authorization: `Bearer ${token}` },
        });

        const summaryData = Array.isArray(response.data) ? response.data[0] || {} : response.data || {};
        setEditingForm(prev => ({
            ...prev,
          [key]: {
            ...prev[key],
            invoice_by: summaryData.invoice_by || prev[key]?.invoice_by || '',
            prepared_by: summaryData.prepared_by || prev[key]?.prepared_by || '',
            prepared_date: value,
            remarks: summaryData.remarks || prev[key]?.remarks || '',
            invoice_fee: summaryData.invoice_fee ?? prev[key]?.invoice_fee ?? 0,
            invoice_service: summaryData.invoice_service || prev[key]?.invoice_service || '',
            start_time: summaryData.start_time || prev[key]?.start_time || '',
            end_time: summaryData.end_time || prev[key]?.end_time || '',
            time_gap: summaryData.time_gap || prev[key]?.time_gap || '',
          }

          }));
        showToast({ icon: 'success', title: `Checklist data retrieved for ${value}.` });
      } catch (err) {
        showToast({ 
          icon: 'error', 
          title: err.response?.data?.error || 'Failed to retrieve checklist for selected date.' 
        });
        console.error('Error fetching summary by prepared date:', err.response?.data || err);
      }
    }
  };

  useEffect(() => {
  if (activeCompany && selectedItem) {
    const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
    const key = `${activeCompany.id}_${selectedItem.type}`;

    axios.get('/api/registration-checklists/summary', {
      params: {
        company_id: activeCompany.id,
        item_type: selectedItem.type,
        month: monthStr,
      },
      headers: { Authorization: `Bearer ${token}` },
    })
    .then(res => {
      const data = res.data || {};
      setEditingForm(prev => ({
        ...prev,
        [key]: {
          invoice_by: data.invoice_by || '',
          prepared_by: data.prepared_by || '',
          prepared_date: data.prepared_date || '',
          remarks: data.remarks || '',
          invoice_fee: data.invoice_fee || 0,
          invoice_service: data.invoice_service || '',
          start_time: data.start_time || '',
          end_time: data.end_time || '',
          time_gap: data.time_gap || '',
        }
      }));
    })
    .catch(err => {
      showToast({ icon: 'error', title: err.response?.data?.error || 'Error retrieving checklist.' });
    });
  }
}, [globalHeaderData, activeCompany, selectedItem]);

  const handleSelectItem = async (item) => {
  if (!activeCompany) {
    setSelectedItem(item);
    return;
  }

  const monthStr = `${headerData.year}-${String(headerData.month).padStart(2, '0')}`;
  const key = `${activeCompany.id}_${item.type}`;
  const currentKey = selectedItem ? `${activeCompany.id}_${selectedItem.type}` : null;

  if (currentKey && editingForm[currentKey]) {
    const currentData = editingForm[currentKey];
    const savedData = formData[currentKey] || {};
    const hasUnsavedChanges = Object.keys(currentData).some(
      (field) => currentData[field] !== (savedData[field] || '')
    );
    if (hasUnsavedChanges) {
      const result = await MySwal.fire({
        title: 'Unsaved Changes',
        text: 'You have unsaved changes. Do you want to save them before switching?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Save and Switch',
        cancelButtonText: 'Discard Changes',
      });
      if (result.isConfirmed) {
        await saveFormData(activeCompany.id, selectedItem.type);
      }
    }
  }

  try {
    const response = await axios.get('/api/registration-checklists/summary', {
      params: {
        company_id: activeCompany.id,
        item_type: item.type,
        month: monthStr,
      },
      headers: { Authorization: `Bearer ${token}` },
    });
    setSelectedItem(item);
    const data = Array.isArray(response.data) ? response.data[0] || {} : response.data || {};
    setEditingForm((prev) => ({
      ...prev,
      [key]: {
        invoice_by: data.invoice_by || formData[key]?.invoice_by || '',
        prepared_by: data.prepared_by || formData[key]?.prepared_by || '',
        prepared_date: data.prepared_date || formData[key]?.prepared_date || '',
        remarks: data.remarks || formData[key]?.remarks || '',
        invoice_fee: data.invoice_fee || formData[key]?.invoice_fee || 0,
        invoice_service: data.invoice_service || formData[key]?.invoice_service || '',
        start_time: data.start_time || formData[key]?.start_time || '',
        end_time: data.end_time || formData[key]?.end_time || '',
        time_gap: data.time_gap || formData[key]?.time_gap || '',
      },
    }));
    showToast({ icon: 'success', title: `Checklist retrieved for ${item.name}.` });
  } catch (err) {
    setSelectedItem(item);
    setEditingForm((prev) => ({
      ...prev,
      [key]: {
        invoice_by: formData[key]?.invoice_by || '',
        prepared_by: formData[key]?.prepared_by || '',
        prepared_date: formData[key]?.prepared_date || '',
        remarks: formData[key]?.remarks || '',
        invoice_fee: formData[key]?.invoice_fee || 0,
        invoice_service: formData[key]?.invoice_service || '',
        start_time: formData[key]?.start_time || '',
        end_time: formData[key]?.end_time || '',
        time_gap: formData[key]?.time_gap || '',
      },
    }));
    showToast({ icon: 'info', title: 'No checklist data found for this item.' });
  }
  await fetchAll();
};

  const handleStartTimeLocal = async (itemType, prepared_date) => {
    if (selectedItem && activeCompany) {
      const key = `${activeCompany.id}_${itemType}`;
      const monthStr = `${headerData.year}-${String(headerData.month).padStart(2, '0')}`;
      const preparedDate = prepared_date || editingForm[key]?.prepared_date || new Date().toISOString().slice(0, 10);

      try {
        const response = await axios.post(
          '/api/registration-checklists/start',
          {
            company_id: activeCompany.id,
            item_type: itemType,
            month: monthStr,
            prepared_date: preparedDate,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (response.data.success) {
          const timeStr = response.data.start_time || '';
          setEditingForm((prev) => ({
            ...prev,
            [key]: { ...prev[key], start_time: timeStr, end_time: '', time_gap: '' },
          }));
          await saveFormData(activeCompany.id, itemType);
          showToast({ icon: 'success', title: 'Timer started.' });
          setTimeout(() => fetchAll(), 100);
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
      const startTime = editingForm[key]?.start_time || '';

      if (!startTime) {
        showToast({ icon: 'warning', title: 'Start time is required to end the timer.' });
        return;
      }

      try {
        const response = await axios.post(
          '/api/registration-checklists/finish',
          {
            company_id: activeCompany.id,
            item_type: itemType,
            month: `${headerData.year}-${String(headerData.month).padStart(2, '0')}`,
            start_time: startTime,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (response.data.success) {
          const endTimeStr = response.data.end_time || '';
          const timeGap = response.data.time_gap || '';
          setEditingForm((prev) => ({
            ...prev,
            [key]: { ...prev[key], end_time: endTimeStr, time_gap: timeGap },
          }));
          await saveFormData(activeCompany.id, itemType);
          showToast({ icon: 'success', title: 'Timer ended.' });
          setTimeout(() => fetchAll(), 100);
        } else {
          showToast({ icon: 'error', title: response.data.error || 'Failed to end timer.' });
        }
      } catch (err) {
        showToast({ icon: 'error', title: err.response?.data?.error || 'Error ending timer.' });
        console.error('Error in handleEndTimeLocal:', err.response?.data);
      }
    }
  };

  const handleCalculate = async (itemType) => {
    if (selectedItem && activeCompany) {
      const key = `${activeCompany.id}_${itemType}`;
      const { start_time, end_time } = editingForm[key] || {};

      if (!start_time || !end_time) {
        showToast({ icon: 'warning', title: 'Please enter both start and end time.' });
        return;
      }

      try {
        const response = await axios.post(
          '/api/registration-checklists/manual-timer',
          {
            company_id: activeCompany.id,
            item_type: itemType,
            month: `${headerData.year}-${String(headerData.month).padStart(2, '0')}`,
            start_time: start_time,
            end_time: end_time,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (response.data.success) {
          setEditingForm((prev) => ({
            ...prev,
            [key]: { ...prev[key], time_gap: response.data.time_gap || '' },
          }));
          await saveFormData(activeCompany.id, itemType);
          showToast({ icon: 'success', title: 'Time gap calculated.' });
          setTimeout(() => fetchAll(), 100);
        } else {
          showToast({ icon: 'error', title: response.data.error || 'Failed to calculate time gap.' });
        }
      } catch (err) {
        showToast({ icon: 'error', title: err.response?.data?.error || 'Error calculating time gap.' });
        console.error('Error in handleCalculate:', err.response?.data);
      }
    }
  };

  const handleSaveAll = async () => {
    if (!activeCompany || !selectedItem) return;
    const key = `${activeCompany.id}_${selectedItem.type}`;
    const saved = await saveFormData(activeCompany.id, selectedItem.type);
    if (saved) {
      showToast({ icon: 'success', title: 'Successfully saved.' });
      await fetchAll();
    }
  };

  const handleDelete = async () => {
  if (!activeCompany || !selectedItem) return;
  const companyId = activeCompany.id;
  const key = `${companyId}_${selectedItem.type}`;
  const currentPreparedDate = editingForm[key]?.prepared_date || '';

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
          month: `${headerData.year}-${String(headerData.month).padStart(2, '0')}`,
          prepared_date: currentPreparedDate,
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      showToast({ icon: 'success', title: 'Delete successfully.' });
      setSelectedItem(null);
      setEditingForm(prev => {
        const newForm = { ...prev };
        delete newForm[key];
        return newForm;
      });
      await fetchAll();
    } catch (err) {
      showToast({ icon: 'error', title: err.response?.data?.error || 'An error occurred while deleting.' });
    }
  }
};

  const filteredCompanies = companies.filter(c => 
    c.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.id.toString().toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleNavigatePreparedDate = async (direction) => {
  if (!activeCompany || !selectedItem) return;

  const key = `${activeCompany.id}_${selectedItem.type}`;
  const currentPreparedDate = editingForm[key]?.prepared_date || '';

  try {
    const response = await axios.get('/api/registration-checklists/item-types/companies/details', {
      params: {
        company_id: activeCompany.id,
        item_type: selectedItem.type,
        month: `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`,
        prepared_date: currentPreparedDate,
        direction, // "prev" | "next" | "current"
      },
      headers: { Authorization: `Bearer ${token}` },
    });

    const { record, hasPrev, hasNext } = response.data;

    if (record) {
      setEditingForm((prev) => ({
        ...prev,
        [key]: {
          ...prev[key], // keep any previous data if exists
          invoice_by: record.invoice_by ?? prev[key]?.invoice_by ?? '',
          prepared_by: record.prepared_by ?? prev[key]?.prepared_by ?? '',
          prepared_date: record.prepared_date ? new Date(record.prepared_date).toISOString().slice(0, 10) : '',
          remarks: record.remarks ?? prev[key]?.remarks ?? '',
          invoice_fee: record.invoice_fee ?? prev[key]?.invoice_fee ?? 0,
          invoice_service: record.invoice_service ?? prev[key]?.invoice_service ?? '',
          start_time: record.start_time ?? prev[key]?.start_time ?? '',
          end_time: record.end_time ?? prev[key]?.end_time ?? '',
          time_gap: record.time_gap ?? prev[key]?.time_gap ?? '',
        },
      }));

      setNavAvailability({ hasPrev, hasNext });
      showToast({ icon: 'success', title: `Loaded ${direction} record.` });
    } else {
      showToast({ icon: 'info', title: `No ${direction} record found.` });
    }
  } catch (err) {
    showToast({
      icon: 'error',
      title: err.response?.data?.error || `Failed to load ${direction} record.`,
    });
    console.error('Error navigating prepared date:', err.response?.data || err);
  }
};

  return (
    <Container className="mt-4">
      <Row className="mb-3">
        <Col>
          <Form.Control
            type="month"
            className="text-center fw-bold mb-3"
            value={`${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`}
            onChange={e => {
              const [year, month] = e.target.value.split('-');
              setGlobalHeaderData({ year: parseInt(year), month: parseInt(month) });
            }}
          />
          <Row>
            <Col>
              <Form.Control
                type="text"
                placeholder="Search Company name or ID..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </Col>
          </Row>
        </Col>
      </Row>

      <Row>
        <Col md={4}>
          <div className="mb-4 p-3 border rounded shadow-sm" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
            {filteredCompanies.map(comp => (
              <Card
                key={comp.id}
                className={`mb-3 ${activeCompany?.id === comp.id ? 'border-primary' : ''}`}
                onClick={() => setActiveCompany(comp)}
                style={{ cursor: 'pointer' }}
              >
                <Card.Body>
                  <Card.Title>{comp.company_name}</Card.Title>
                  <Card.Text>{comp.id}</Card.Text>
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
                {registrationItems.map(item => (
                  <Button
                    key={item.type}
                    variant={selectedItem?.type === item.type ? 'primary' : 'outline-secondary'}
                    onClick={() => handleSelectItem(item)}
                  >
                    {item.name}
                  </Button>
                ))}
              </div>

              {selectedItem && (
            <div className="border rounded p-3">
              <Card>
                <Card.Header style={{ backgroundColor: '#a5d8ff' }}>
                  <Row>
                    <Col>
                      <strong>Item Name</strong>
                      <div>{selectedItem.name}</div>
                    </Col>
                    <Col>
                      <Form.Label>Prepared Date</Form.Label>
                      <Form.Control
                        type="date"
                        value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.prepared_date || ''}
                        onChange={e => handleEditInputChange(selectedItem.type, 'prepared_date', e.target.value)}
                      />
                    </Col>
                    <Col>
                      <Form.Label>Invoice by</Form.Label>
                      <Form.Control
                        type="text"
                        value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_by || ''}
                        onChange={e => handleEditInputChange(selectedItem.type, 'invoice_by', e.target.value)}
                      />
                    </Col>
                  </Row>
                </Card.Header>
                <Card.Body>
                  <Form.Group className="mb-3">
                    <Form.Label>Prepared by</Form.Label>
                    <Form.Control
                      type="text"
                      value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.prepared_by || ''}
                      onChange={e => handleEditInputChange(selectedItem.type, 'prepared_by', e.target.value)}
                    />
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label>Remarks</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={3}
                      value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.remarks || ''}
                      onChange={e => handleEditInputChange(selectedItem.type, 'remarks', e.target.value)}
                    />
                  </Form.Group>
                  <Row className="mb-3">
                    <Col md={6}>
                      <Form.Label>Invoice Fee</Form.Label>
                      <Form.Control
                        type="number"
                        value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_fee || ''}
                        onChange={e => handleEditInputChange(selectedItem.type, 'invoice_fee', e.target.value)}
                      />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Invoice Service</Form.Label>
                      <Form.Control
                        type="text"
                        value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_service || ''}
                        onChange={e => handleEditInputChange(selectedItem.type, 'invoice_service', e.target.value)}
                      />
                    </Col>
                  </Row>
                  <Row className="mb-3 align-items-center">
                    <Col md={6}>
                      <Form.Label>Start Time</Form.Label>
                      <Row className="align-items-center">
                        <Col xs={8}>
                          <Form.Control
                            type="time"
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.start_time?.slice(0, 5) || ''}
                            onChange={e => handleEditInputChange(selectedItem.type, 'start_time', `${e.target.value}:00`)}
                            style={{ width: '100%' }}
                          />
                          <Form.Text className="text-muted">
                            Current: {editingForm[`${activeCompany.id}_${selectedItem.type}`]?.start_time || 'Not set'}
                          </Form.Text>
                        </Col>
                        <Col xs={4}>
                          <Button variant="warning" onClick={() => handleStartTimeLocal(selectedItem.type, editingForm[`${activeCompany.id}_${selectedItem.type}`]?.prepared_date)} className="w-100">
                            Start
                          </Button>
                        </Col>
                      </Row>
                    </Col>
                    <Col md={6}>
                      <Form.Label>Time Gap</Form.Label>
                      <Form.Control
                        plaintext
                        readOnly
                        value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.time_gap || '-'}
                      />
                      <Button variant="info" onClick={() => handleCalculate(selectedItem.type)} className="mt-2 w-100">
                        Calculate
                      </Button>
                    </Col>
                  </Row>
                  <Row className="mb-3 align-items-center">
                    <Col md={6}>
                      <Form.Label>End Time</Form.Label>
                      <Row className="align-items-center">
                        <Col xs={8}>
                          <Form.Control
                            type="time"
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.end_time?.slice(0, 5) || ''}
                            onChange={e => handleEditInputChange(selectedItem.type, 'end_time', `${e.target.value}:00`)}
                            style={{ width: '100%' }}
                          />
                          <Form.Text className="text-muted">
                            Current: {editingForm[`${activeCompany.id}_${selectedItem.type}`]?.end_time || 'Not set'}
                          </Form.Text>
                        </Col>
                        <Col xs={4}>
                          <Button variant="warning" onClick={() => handleEndTimeLocal(selectedItem.type)} className="w-100">
                            End
                          </Button>
                        </Col>
                      </Row>
                    </Col>
                  </Row>
                  <div className="mt-3 d-flex justify-content-center border-top pt-2">
                    <Button 
                      variant="secondary" 
                      onClick={() => handleNavigatePreparedDate('prev')} 
                      className="me-2"
                      disabled={!navAvailability.hasPrev}
                    >
                      ←
                    </Button>
                    <Button 
                      variant="secondary" 
                      onClick={() => handleNavigatePreparedDate('next')}
                      disabled={!navAvailability.hasNext}
                    >
                      →
                    </Button>           
                  </div>
                  <div className="mt-3 d-flex justify-content-end">
                    <Button variant="danger" onClick={handleDelete} className="me-2">
                      Delete
                    </Button>
                    <Button variant="primary" onClick={handleSaveAll}>
                      Save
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
              <p>Select a company to view details.</p>
            </div>
          )}
        </Col>
      </Row>
    </Container>
  );
}