import React, { useCallback, useEffect, useState } from 'react';
import CreatableSelect from 'react-select/creatable';
import axios from 'axios';
import { Card, Button, Form, Row, Col, Container, OverlayTrigger, Tooltip, Alert, ListGroup } from 'react-bootstrap';
import io from 'socket.io-client';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import Sidebar from '../Components/Sidebar';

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
  const [itemTotals, setItemTotals] = useState({
    DBD: 0,
    RD: 0,
    SSO: 0,
    VISAWORK: 0,
    PERMIT: 0,
  });
  const [selectedItemType, setSelectedItemType] = useState(null);
  const token = localStorage.getItem('token');

  const [usernames, setUsernames] = useState([]);
  const [savedItems, setSavedItems] = useState(() => {
      const saved = localStorage.getItem('savedItems');
      return saved ? JSON.parse(saved) : {};
    });  

  const getCompanyStatus = (companyId) => {
  const itemTypes = registrationItems.map(item => item.type);
  const filledAndSavedCount = itemTypes.reduce((count, itemType) => {
    const key = `${companyId}_${itemType}`;
    const formData = editingForm[key] || {};
    const isAllFilled = formData.invoice_by && formData.prepared_by && formData.reviewed_by && formData.invoice_fee !== '' && formData.invoice_service;
    const isSaved = savedItems[key] || false;
    return count + (isAllFilled && isSaved ? 1 : 0);
  }, 0);

  if (filledAndSavedCount === itemTypes.length) {
    return 'success'; // All tasks done
  } else if (filledAndSavedCount > 0) {
    return 'warning'; // Some tasks in progress
  } else {
    return 'outline-secondary'; // Not started
  }
};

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
    const response = await axios.post('/api/registration-checklists/', {
      company_id: companyId,
      item_type: itemType,
      month: monthStr,
      invoice_by: data.invoice_by || '',
      prepared_by: data.prepared_by || '',
      reviewed_by: data.reviewed_by || '',
      remarks: data.remarks || '',
      invoice_fee: data.invoice_fee || 0,
      invoice_service: data.invoice_service || '',
      start_time: startTime || data.start_time || '',
      end_time: endTime || data.end_time || '',
      time_gap: timeGap || data.time_gap || ''
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Save Response:', response.data);

    setFormData((prev) => ({
      ...prev,
      [key]: {
        invoice_by: data.invoice_by || '',
        prepared_by: data.prepared_by || '',
        reviewed_by: data.reviewed_by || '',
        remarks: data.remarks || '',
        invoice_fee: data.invoice_fee || 0,
        invoice_service: data.invoice_service || '',
        start_time: startTime || data.start_time || '',
        end_time: endTime || data.end_time || '',
        time_gap: timeGap || data.time_gap || '',
      },
    }));
    
    setEditingForm((prev) => ({
      ...prev,
      [key]: {
        ...prev[key], // keep any in-progress edits
        invoice_by: data.invoice_by || prev[key]?.invoice_by || '',
        prepared_by: data.prepared_by || prev[key]?.prepared_by || '',
        reviewed_by: data.reviewed_by || prev[key]?.reviewed_by || '',
        remarks: data.remarks || prev[key]?.remarks || '',
        invoice_fee: data.invoice_fee ?? prev[key]?.invoice_fee ?? 0,
        invoice_service: data.invoice_service || prev[key]?.invoice_service || '',
        start_time: startTime || data.start_time || prev[key]?.start_time || '',
        end_time: endTime || data.end_time || prev[key]?.end_time || '',
        time_gap: timeGap || data.time_gap || prev[key]?.time_gap || '',
      },
    }));
    setSavedItems((prev) => {
      const newSavedItems = {
        ...prev,
        [key]: true,
      };
      localStorage.setItem('savedItems', JSON.stringify(newSavedItems)); // Persist to localStorage
      return newSavedItems;
    });
    showToast({ icon: 'success', title: 'Form data saved successfully.' });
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
        invoice_fee: row.invoice_fee ?? 0,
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

    setDataByCompany(grouped);
    setEditingForm(form);
    setSavedItems(newSavedItems);
    localStorage.setItem('savedItems', JSON.stringify(newSavedItems));
  } catch (err) {
    showToast({ icon: 'error', title: 'Error fetching checklists.' });
  }
}, [globalHeaderData.year, globalHeaderData.month, token]);

const fetchCompanies = useCallback(async () => {
  const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
  const headers = { Authorization: `Bearer ${token}` };

  try {
    if (selectedItemType) {
      const [allCompaniesRes, checklistRes] = await Promise.all([
        axios.get('/api/registration-checklists/company-names', { headers }), // Use /api/companies or revert to /api/registration-checklists/company-names if issues persist
        axios.get('/api/registration-checklists/item-types/companies', {
          params: { item_type: selectedItemType, month: monthStr },
          headers,
        }),
      ]);

      const allCompanies = Array.isArray(allCompaniesRes.data) ? allCompaniesRes.data : [];
      const checklist = checklistRes.data?.companies ?? [];

      const enriched = allCompanies
        .map(company => {
          const rec = checklist.find(c => c.company_id === company.id);
          return {
            ...company,
            total_invoice_fee: rec?.total_invoice_fee ?? 0,
          };
        })
        .filter(c => c.total_invoice_fee > 0);

      setCompanies(enriched);
    } else {
      const res = await axios.get('/api/registration-checklists/company-names', {
        params: { search: searchTerm },
        headers,
      });

      let companies = Array.isArray(res.data) ? res.data : [];

      try {
        const totalsRes = await axios.get('/api/registration-checklists/item-types/companies', {
          params: { month: monthStr },
          headers,
        });
        const totals = totalsRes.data?.companies ?? [];

        companies = companies.map(company => {
          const t = totals.find(c => c.company_id === company.id);
          return {
            ...company,
            total_invoice_fee: t?.total_invoice_fee ?? 0,
          };
        });
      } catch {
        companies = companies.map(c => ({ ...c, total_invoice_fee: 0 }));
      }

      setCompanies(companies);
    }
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
    fetchCompanies();
    fetchChecklists();
    fetchItemTotals();
  }, [fetchCompanies, fetchChecklists, fetchItemTotals]);

  useEffect(() => {
  setEditingForm({});
  setSelectedItem(null);
  setSavedItems({});
  localStorage.removeItem('savedItems');
  fetchChecklists();
  fetchCompanies();
  fetchItemTotals();
}, [globalHeaderData.year, globalHeaderData.month, fetchChecklists, fetchCompanies, fetchItemTotals]);


  useEffect(() => {
    const handler = async (data) => {
      const company = companies.find((c) => c.id === data.company_id);
      showToast({
        icon: 'info',
        title: `บริษัท ${data.company_name || 'Unknown Company name'}`,
        html: data.items?.length > 0 ? data.items.join('') : 'New update list'
      });
      await fetchChecklists();
      fetchCompanies();
      fetchItemTotals();
    };

    socket.on('checklistUpdated', handler);
    return () => socket.off('checklistUpdated', handler);
  }, [fetchChecklists, fetchCompanies, fetchItemTotals]);

  

  const handleEditInputChange = async (itemType, field, value) => {
  if (!activeCompany || !itemType) return;

  const key = `${activeCompany.id}_${itemType}`;
  console.log('Updating field:', field, 'with value:', value);

  setEditingForm(prev => ({
    ...prev,
    [key]: { ...prev[key] || {}, [field]: value }
  }));

  // Trigger API call only for specific fields (e.g., prepared_by)
  if (field === value) { // Adjust this condition based on requirements
    const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`;
    try {
      const response = await axios.get('/api/registration-checklists/summary', {
        params: {
          company_id: activeCompany.id,
          item_type: itemType,
          month: monthStr,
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
          reviewed_by: summaryData.reviewed_by || prev[key]?.reviewed_by || '',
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
      console.error('Error fetching summary:', err.response?.data || err);
    }
  }
};


const handleSelectItem = async (item) => {
  setSelectedItem(item); // Set selectedItem immediately
  if (!activeCompany) {
    return;
  }

  const monthStr = `${globalHeaderData.year}-${String(globalHeaderData.month).padStart(2, '0')}`; // Use globalHeaderData for consistency
  const key = `${activeCompany.id}_${item.type}`;

  try {
    const response = await axios.get('/api/registration-checklists/summary', {
      params: {
        company_id: activeCompany.id,
        item_type: item.type,
        month: monthStr,
      },
      headers: { Authorization: `Bearer ${token}` },
    });

    const data =  response.data || {};

    setEditingForm((prev) => ({
      ...prev,
      [key]: {
        invoice_by: data.invoice_by ?? formData[key]?.invoice_by ?? '',
        prepared_by: data.prepared_by ?? formData[key]?.prepared_by ?? '',
        reviewed_by: data.reviewed_by ?? formData[key]?.reviewed_by ?? '',
        remarks: data.remarks ?? formData[key]?.remarks ?? '',
        invoice_fee: data.invoice_fee ?? formData[key]?.invoice_fee ?? 0,
        invoice_service: data.invoice_service ?? formData[key]?.invoice_service ?? '',
        start_time: data.start_time ?? formData[key]?.start_time ?? '',
        end_time: data.end_time ?? formData[key]?.end_time ?? '',
        time_gap: data.time_gap ?? formData[key]?.time_gap ?? '',
      },
    }));

    showToast({ icon: 'success', title: `Checklist retrieved for ${item.name}.` });
  } catch (err) {
    setEditingForm((prev) => ({
      ...prev,
      [key]: { ...formData[key] || {}, item_type: item.type }, // Ensure item_type is set
    }));
    showToast({ icon: 'info', title: 'No checklist data found for this item.' });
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
        // Pass formatted time to saveFormData to ensure consistency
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
          console.log('Updated editingForm:', updatedForm[key]); // Debug log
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
      showToast({ icon: 'success', title: 'Successfully saved.' });
      await fetchChecklists();
      fetchCompanies();
      fetchItemTotals();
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
      setSavedItems(prev => {
        const newSaved = { ...prev };
        delete newSaved[key];
        localStorage.setItem('savedItems', JSON.stringify(newSaved)); // Update localStorage
        return newSaved;
      });
      await fetchChecklists();
      fetchCompanies();
      fetchItemTotals();
    } catch (err) {
      showToast({ icon: 'error', title: err.response?.data?.error || 'An error occurred while deleting.' });
    }
  }
};
  const filteredCompanies = companies.filter(c => 
  (c.company_name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
  c.id.toString().toLowerCase().includes(searchTerm.toLowerCase())
);


  return (
    
    
  <Container className="mt-4">
    
    <Sidebar/>
    <Row className="mb-3 justify-content-center">
      {registrationItems.map((item) => (
        <Col xs={2} className="text-center" key={item.type}>
          <Card className={`mb-3 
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
              className={`mb-3 ${activeCompany?.id === comp.id ? 'border-primary' : ''} ${
                getCompanyStatus(comp.id) === 'success' ? 'bg-success text-white' :
                getCompanyStatus(comp.id) === 'warning' ? 'bg-warning text-dark' : ''
              }`}
              onClick={() => setActiveCompany(comp)}
              style={{ cursor: 'pointer' }}
            >
              <Card.Body>
                <Card.Title>{comp.company_name}</Card.Title>
                <Card.Text>
                  {comp.id} | Total Fees: {comp.total_invoice_fee} ฿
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
            formData.invoice_service;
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
                  <strong>Item Name</strong>
                  <div>{selectedItem.name}</div>
                </Col>
                <Col>
                  <Form.Label>Invoice by</Form.Label>
                  <Form.Select
                    value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.invoice_by || ''}
                    onChange={e => handleEditInputChange(selectedItem.type, 'invoice_by', e.target.value)}
                  >
                    <option value="">Select Username</option>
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
                        <Form.Label>Prepared by</Form.Label>
                        <Form.Select
                          value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.prepared_by || ''}
                          onChange={e => handleEditInputChange(selectedItem.type, 'prepared_by', e.target.value)}
                        >
                          <option value="">Select Username</option>
                          {usernames.map(user => (
                            <option key={user.id || user.username} value={user.username || user.name || user}>
                              {user.username || user.name || user.toString()}
                            </option>
                          ))}
                        </Form.Select>
                      </Col>
                      <Col md={6}>
                        <Form.Label>Reviewed by</Form.Label>
                        <Form.Select
                          value={editingForm[`${activeCompany.id}_${selectedItem.type}`]?.reviewed_by || ''}
                          onChange={e => handleEditInputChange(selectedItem.type, 'reviewed_by', e.target.value)}
                        >
                          <option value="">Select Username</option>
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
                            <Button variant="warning" onClick={() => handleStartTimeLocal(selectedItem.type)} className="w-100">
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