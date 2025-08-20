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
  const token = localStorage.getItem('token');

  const getOutstandingByCompany = (companyId) => {
    return 0;
  };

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
        start_time: data.start_time ? new Date(`${headerData.year}-${String(headerData.month).padStart(2, '0')}-01 ${data.start_time}`).toISOString().slice(0, 19).replace('T', ' ') : '',
        end_time: data.end_time ? new Date(`${headerData.year}-${String(headerData.month).padStart(2, '0')}-01 ${data.end_time}`).toISOString().slice(0, 19).replace('T', ' ') : '',
        time_gap: data.time_gap || ''
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('Save Response:', response.data);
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
        headers: { Authorization: `Bearer ${token}` }
      }),
      axios.get('/api/registration-checklists', {
        params: { month: monthStr },
        headers: { Authorization: `Bearer ${token}` }
      })
    ]);

    console.log('Checklist Response:', checklistRes.data);

    setCompanies(companiesRes.data);

    const grouped = {};
    const form = {};

    checklistRes.data.forEach(row => {
      if (!grouped[row.company_id]) {
        grouped[row.company_id] = {
          header: {
            year: row.year,
            month: row.month,
          },
          checklists: {}
        };
      }

      if (row.item_type) {
        grouped[row.company_id].checklists[row.item_type] = {
          prepared_date: row.prepared_date || '',
          prepared_by: row.prepared_by || '',
          remarks: row.remarks || '',
          invoice_fee: row.invoice_fee || '',
          invoice_service: row.invoice_service || '',
          start_time: row.start_time ? new Date(row.start_time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '',
          end_time: row.end_time ? new Date(row.end_time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '',
          time_gap: row.time_gap || '',
          invoice_by: row.invoice_by || '',
          paid_amount: row.paid_amount || 0
        };

        form[`${row.company_id}_${row.item_type}`] = grouped[row.company_id].checklists[row.item_type];
      }
    });

    setDataByCompany(grouped);
    setFormData(form);
    console.log('Updated formData:', form);

    if (activeCompany && selectedItem) {
      const key = `${activeCompany.id}_${selectedItem.type}`;
      setEditingForm(prev => {
        const currentFormData = prev[key] || {};
        const fetchedFormData = form[key] || {
          prepared_date: '',
          prepared_by: '',
          remarks: '',
          invoice_fee: '',
          invoice_service: '',
          start_time: '',
          end_time: '',
          time_gap: '',
          invoice_by: '',
          paid_amount: 0
        };
        return {
          ...prev,
          [key]: {
            ...fetchedFormData,
            prepared_date: currentFormData.prepared_date || fetchedFormData.prepared_date || '',
            prepared_by: currentFormData.prepared_by || fetchedFormData.prepared_by || '',
            remarks: currentFormData.remarks || fetchedFormData.remarks || '',
            invoice_fee: currentFormData.invoice_fee || fetchedFormData.invoice_fee || '',
            invoice_service: currentFormData.invoice_service || fetchedFormData.invoice_service || '',
            invoice_by: currentFormData.invoice_by || fetchedFormData.invoice_by || '',
            start_time: currentFormData.start_time || fetchedFormData.start_time || '',
            end_time: currentFormData.end_time || fetchedFormData.end_time || '',
            time_gap: currentFormData.time_gap || fetchedFormData.time_gap || ''
          }
        };
      });
    }
  }, [globalHeaderData.year, globalHeaderData.month, searchTerm, token, activeCompany, selectedItem]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const handler = async (data) => {
      showToast({
        icon: 'info',
        title: `บริษัท ${data.company_name || 'ไม่ทราบชื่อบริษัท'}`,
        html: data.items?.length > 0 ? data.items.join('') : 'รายการอัปเดตใหม่'
      });
      await fetchAll();
    };

    socket.on('checklistUpdated', handler);
    return () => socket.off('checklistUpdated', handler);
  }, [fetchAll]);

  useEffect(() => {
    if (activeCompany && selectedItem && Object.keys(formData).length > 0) {
      const companyData = dataByCompany[activeCompany.id] || {};
      setHeaderData({
        year: companyData.header?.year || globalHeaderData.year,
        month: companyData.header?.month || globalHeaderData.month,
      });

      const key = `${activeCompany.id}_${selectedItem.type}`;
      setEditingForm(prev => {
        const currentFormData = prev[key] || {};
        const fetchedFormData = formData[key] || {
          prepared_date: '',
          prepared_by: '',
          remarks: '',
          invoice_fee: '',
          invoice_service: '',
          start_time: '',
          end_time: '',
          time_gap: '',
          invoice_by: '',
          paid_amount: 0
        };
        return {
          ...prev,
          [key]: {
            ...currentFormData,
            ...fetchedFormData,
            prepared_date: currentFormData.prepared_date || fetchedFormData.prepared_date || '',
            prepared_by: currentFormData.prepared_by || fetchedFormData.prepared_by || '',
            remarks: currentFormData.remarks || fetchedFormData.remarks || '',
            invoice_fee: currentFormData.invoice_fee || fetchedFormData.invoice_fee || '',
            invoice_service: currentFormData.invoice_service || fetchedFormData.invoice_service || '',
            invoice_by: currentFormData.invoice_by || fetchedFormData.invoice_by || '',
            start_time: currentFormData.start_time || fetchedFormData.start_time || '',
            end_time: currentFormData.end_time || fetchedFormData.end_time || '',
            time_gap: currentFormData.time_gap || fetchedFormData.time_gap || ''
          }
        };
      });
      console.log('Updated editingForm for:', key, editingForm[key]);
    }
  }, [activeCompany, selectedItem, formData, dataByCompany, globalHeaderData]);

  const handleEditInputChange = (itemType, field, value) => {
    if (activeCompany && itemType) {
      const key = `${activeCompany.id}_${itemType}`;
      console.log('Updating field:', field, 'with value:', value);
      setEditingForm(prev => ({
        ...prev,
        [key]: { ...prev[key] || {}, [field]: value }
      }));
    }
  };

  const handleSelectItem = async (item) => {
  if (activeCompany && selectedItem && selectedItem.type !== item.type) {
    const key = `${activeCompany.id}_${selectedItem.type}`;
    const currentFormData = editingForm[key] || {};
    const savedFormData = formData[key] || {};

    // Check if there are unsaved changes
    const hasUnsavedChanges = Object.keys(currentFormData).some(
      (field) => currentFormData[field] !== savedFormData[field]
    );

    if (hasUnsavedChanges) {
      const result = await MySwal.fire({
        title: 'Unsaved Changes',
        text: 'You have unsaved changes. Would you like to save them before switching?',
        icon: 'warning',
        showCancelButton: true,
        showDenyButton: true,
        confirmButtonText: 'Save and Switch',
        denyButtonText: 'Discard Changes',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#3085d6',
        denyButtonColor: '#d33',
        cancelButtonColor: '#6c757d',
      });

      if (result.isConfirmed) {
        // Save changes before switching
        const saved = await saveFormData(activeCompany.id, selectedItem.type);
        if (!saved) {
          showToast({ icon: 'error', title: 'Failed to save changes. Please try again.' });
          return; // Prevent switching if save fails
        }
      } else if (result.isDismissed) {
        // User canceled, do not switch
        return;
      } else if (result.isDenied) {
        // Discard changes: Reset editingForm for the current item to saved formData
        setEditingForm((prev) => ({
          ...prev,
          [key]: { ...savedFormData },
        }));
      }
    }
  }

  if (activeCompany) {
    const monthStr = `${headerData.year}-${String(headerData.month).padStart(2, '0')}`;
    const key = `${activeCompany.id}_${item.type}`;
    try {
      await axios.post('/api/registration-checklists/', {
        company_id: activeCompany.id,
        item_type: item.type,
        month: monthStr,
        invoice_by: editingForm[key]?.invoice_by || '',
        prepared_by: editingForm[key]?.prepared_by || '',
        prepared_date: editingForm[key]?.prepared_date || '',
        remarks: editingForm[key]?.remarks || '',
        invoice_fee: editingForm[key]?.invoice_fee || 0,
        invoice_service: editingForm[key]?.invoice_service || '',
        start_time: editingForm[key]?.start_time
          ? new Date(`${headerData.year}-${String(headerData.month).padStart(2, '0')}-01 ${editingForm[key].start_time}`)
              .toISOString()
              .slice(0, 19)
              .replace('T', ' ')
          : '',
        end_time: editingForm[key]?.end_time
          ? new Date(`${headerData.year}-${String(headerData.month).padStart(2, '0')}-01 ${editingForm[key].end_time}`)
              .toISOString()
              .slice(0, 19)
              .replace('T', ' ')
          : '',
        time_gap: editingForm[key]?.time_gap || '',
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSelectedItem(item);
      showToast({ icon: 'success', title: `Checklist initialized for ${item.name}.` });
      await fetchAll();
    } catch (err) {
      showToast({ icon: 'error', title: err.response?.data?.error || 'Error initializing checklist.' });
    }
  } else {
    setSelectedItem(item);
  }
};

  const handleStartTimeLocal = async (itemType, prepared_date) => {
  if (selectedItem && activeCompany) {
    const key = `${activeCompany.id}_${itemType}`;
    const monthStr = `${headerData.year}-${String(headerData.month).padStart(2, '0')}`;
    const preparedDate = prepared_date || editingForm[key]?.prepared_date || '';

    const saved = await saveFormData(activeCompany.id, itemType);
    if (!saved) return;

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
        const timeStr = response.data.start_time
          ? new Date(response.data.start_time).toLocaleTimeString('en-GB', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          : '';
        setEditingForm((prev) => ({
          ...prev,
          [key]: { ...prev[key], start_time: timeStr, end_time: '', time_gap: '' },
        }));
        showToast({ icon: 'success', title: 'Timer started.' });
        await fetchAll();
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
    const monthStr = `${headerData.year}-${String(headerData.month).padStart(2, '0')}`;
    const startTime = editingForm[key]?.start_time;
    const preparedDate = editingForm[key]?.prepared_date || ''; // Retrieve prepared_date from editingForm

    if (!startTime) {
      showToast({ icon: 'warning', title: 'Please start the timer first.' });
      return;
    }

    const saved = await saveFormData(activeCompany.id, itemType);
    if (!saved) return;

    try {
      const response = await axios.post(
        '/api/registration-checklists/finish',
        {
          company_id: activeCompany.id,
          item_type: itemType,
          month: monthStr,
          start_time: new Date(`${headerData.year}-${String(headerData.month).padStart(2, '0')}-01 ${startTime}`)
            .toISOString()
            .slice(0, 19)
            .replace('T', ' '),
          prepared_date: preparedDate, 
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (response.data.success) {
        const endTimeStr = response.data.end_time
          ? new Date(response.data.end_time).toLocaleTimeString('en-GB', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          : '';
        setEditingForm((prev) => ({
          ...prev,
          [key]: { ...prev[key], end_time: endTimeStr, time_gap: response.data.time_gap || '' },
        }));
        showToast({ icon: 'success', title: 'Timer ended.' });
        await fetchAll();
      } else {
        showToast({ icon: 'error', title: response.data.error || 'Failed to end timer.' });
      }
    } catch (err) {
      showToast({ icon: 'error', title: err.response?.data?.error || 'Error ending timer.' });
    }
  }
};

const handleCalculate = async (itemType) => {
  if (selectedItem && activeCompany) {
    const key = `${activeCompany.id}_${itemType}`;
    const { start_time, end_time, prepared_date } = editingForm[key] || {};
    const monthStr = `${headerData.year}-${String(headerData.month).padStart(2, '0')}`;

    if (start_time && end_time) {
      const saved = await saveFormData(activeCompany.id, itemType);
      if (!saved) return;

      try {
        const response = await axios.post(
          '/api/registration-checklists/manual-timer',
          {
            company_id: activeCompany.id,
            item_type: itemType,
            month: monthStr,
            start_time: new Date(`${headerData.year}-${String(headerData.month).padStart(2, '0')}-01 ${start_time}`)
              .toISOString()
              .slice(0, 19)
              .replace('T', ' '),
            end_time: new Date(`${headerData.year}-${String(headerData.month).padStart(2, '0')}-01 ${end_time}`)
              .toISOString()
              .slice(0, 19)
              .replace('T', ' '),
            prepared_date: prepared_date || '', // Include prepared_date in the payload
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
          showToast({ icon: 'success', title: 'Time gap calculated.' });
          await fetchAll();
        } else {
          showToast({ icon: 'error', title: response.data.error || 'Failed to calculate time gap.' });
        }
      } catch (err) {
        showToast({ icon: 'error', title: err.response?.data?.error || 'Error calculating time gap.' });
      }
    } else {
      showToast({ icon: 'warning', title: 'Please enter start and end time.' });
    }
  }
};

  const handleSaveAll = async () => {
    if (!activeCompany || !selectedItem) return;
    const key = `${activeCompany.id}_${selectedItem.type}`;
    console.log('Saving prepared_date:', editingForm[key]?.prepared_date);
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
        await axios.delete(`/api/registration-checklists/${companyId}/${selectedItem.type}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showToast({ icon: 'success', title: 'Delete successfully.' });
        setSelectedItem(null);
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
                        <Col>
                          <Form.Label>Invoice Fee</Form.Label>
                          <Form.Control
                            type="number"
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_fee || ''}
                            onChange={e => handleEditInputChange(selectedItem.type, 'invoice_fee', e.target.value)}
                          />
                        </Col>
                        <Col>
                          <Form.Label>Invoice Service</Form.Label>
                          <Form.Control
                            type="text"
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_service || ''}
                            onChange={e => handleEditInputChange(selectedItem.type, 'invoice_service', e.target.value)}
                          />
                        </Col>
                      </Row>
                      <Row className="mb-3 align-items-center">
                        <Col>
                          <Form.Label>Start Time</Form.Label>
                          <Row className="align-items-center">
                            <Col xs="auto">
                              <Form.Control
                                type="time"
                                value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.start_time?.slice(0, 5) || ''}
                                onChange={e => handleEditInputChange(selectedItem.type, 'start_time', `${e.target.value}:00`)}
                                style={{ width: '150px' }}
                              />
                            </Col>
                            <Col xs="auto">
                              <Button variant="warning" onClick={() => handleStartTimeLocal(selectedItem.type, selectedItem.prepared_date)} className="ms-2">Start</Button>
                            </Col>
                          </Row>
                        </Col>
                        <Col>
                          <Form.Label>Time Gap</Form.Label>
                          <Form.Control
                            plaintext
                            readOnly
                            value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.time_gap || '-'}
                          />
                          <Button variant="info" onClick={() => handleCalculate(selectedItem.type)} className="mt-2 w-50">Calculate</Button>
                        </Col>
                      </Row>
                      <Row className="mb-3 align-items-center">
                        <Col>
                          <Form.Label>End Time</Form.Label>
                          <Row className="align-items-center">
                            <Col xs="auto">
                              <Form.Control
                                type="time"
                                value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.end_time?.slice(0, 5) || ''}
                                onChange={e => handleEditInputChange(selectedItem.type, 'end_time', `${e.target.value}:00`)}
                                style={{ width: '150px' }}
                              />
                            </Col>
                            <Col xs="auto">
                              <Button variant="warning" onClick={() => handleEndTimeLocal(selectedItem.type)} className="ms-2">End</Button>
                            </Col>
                          </Row>
                        </Col>
                      </Row>
                      <div className="mt-3 text-end">
                        <Button variant="danger" onClick={handleDelete} className="me-2">Delete</Button>
                        <Button variant="primary" onClick={handleSaveAll}>Save</Button>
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