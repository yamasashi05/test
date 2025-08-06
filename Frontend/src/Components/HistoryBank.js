import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import 'bootstrap/dist/css/bootstrap.min.css';

export default function HistoryBank() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDocs, setSelectedDocs] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [expandedData, setExpandedData] = useState([]);
  const navigate = useNavigate();
  const { bankType } = useParams();
  const token = localStorage.getItem('token');

  const fetchHistory = async () => {
    if (!bankType) return;
    setLoading(true);
    try {
      const response = await axios.get(`http://192.168.0.126:3000/api/ocrBBLbank/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dataArray = response.data?.data || response.data || [];
      setResults(dataArray);
    } catch (err) {
      console.error(`Failed to fetch ${bankType} history:`, err);
      Swal.fire('Error fetching data', '', 'error');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (uniqueId) => {
    setSelectedDocs((prev) =>
      prev.includes(uniqueId) ? prev.filter((id) => id !== uniqueId) : [...prev, uniqueId]
    );
  };

  const handleExport = () => {
    const selected = results.filter((doc, idx) => {
      const id = doc._id || doc.id || idx.toString();
      return selectedDocs.includes(id);
    });

    if (selected.length === 0) {
      Swal.fire('No files selected for export.', '', 'warning');
      return;
    }

    const exportData = selected.map((doc, idx) => ({
      No: idx + 1,
      Filename: doc.filename || doc.originalname || 'Unnamed file',
      UploadedAt: doc.timestamp
        ? new Date(doc.timestamp).toLocaleString('th-TH')
        : 'No date',
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'SelectedData');
    XLSX.writeFile(wb, `${bankType || 'bank'}_selected_export.xlsx`);
  };

  const handleView = async (doc) => {
    const docId = doc._id;
    if (expandedId === docId) {
      setExpandedId(null);
      setExpandedData([]);
      return;
    }

    try {
      const response = await axios.get(
        `http://192.168.0.126:3000/api/ocrBBLbank/:id`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      // Check the shape of the response and adapt if needed
      const data = response.data?.data || response.data || [];
      setExpandedId(docId);
      setExpandedData(data);
    } catch (err) {
      console.error('Failed to fetch full file data:', err);
      Swal.fire('Error loading file data', '', 'error');
    }
  };

  const handleEdit = (doc) => {
    Swal.fire('Edit File', `You clicked to edit "${doc.filename || doc.originalname}"`, 'info');
  };

  const handleDelete = async (doc) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `Delete "${doc.filename || doc.originalname}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it!',
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`http://192.168.0.126:3000/api/ocrBBLbank/:id`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        Swal.fire('Deleted!', 'File has been deleted.', 'success');
        fetchHistory();
      } catch (err) {
        Swal.fire('Error deleting file.', '', 'error');
      }
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [bankType]);

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <button className="btn btn-outline-dark" onClick={() => navigate('/bankstatement')}>
          🏦 กลับหน้า BankStatement
        </button>
        <button
          className="btn btn-success"
          onClick={handleExport}
          disabled={selectedDocs.length === 0}
        >
          📤 Export Selected
        </button>
      </div>

      <h2 className="mb-4">📚 {bankType?.toUpperCase() || 'BANK'} Data History</h2>

      {loading ? (
        <p>Loading...</p>
      ) : results.length === 0 ? (
        <p>No data found.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-bordered table-striped">
            <thead className="table-dark">
              <tr>
                <th>
                  <input
                    type="checkbox"
                    onChange={(e) => {
                      const allIds = results.map((doc, idx) => doc._id || doc.id || idx.toString());
                      setSelectedDocs(e.target.checked ? allIds : []);
                    }}
                    checked={selectedDocs.length > 0 && selectedDocs.length === results.length}
                  />
                </th>
                <th>ID</th>
                <th>Filename</th>
                <th>Uploaded At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {results.map((doc, index) => {
                const uniqueId = doc.id || doc._id || index.toString();
                const filename = doc.filename || doc.originalname || 'Unnamed file';
                const uploadedAt = doc.timestamp
                  ? new Date(doc.timestamp).toLocaleString('th-TH')
                  : 'No date';

                return (
                  <tr key={uniqueId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedDocs.includes(uniqueId)}
                        onChange={() => toggleSelect(uniqueId)}
                      />
                    </td>
                    <td>{index + 1}</td>
                    <td>{filename}</td>
                    <td>{uploadedAt}</td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-sm btn-info" onClick={() => handleView(doc)}>
                          👁️ View
                        </button>
                        <button className="btn btn-sm btn-warning" onClick={() => handleEdit(doc)}>
                          ✏️ Edit
                        </button>
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(doc)}>
                          🗑️ Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {expandedId && (
        <div
          className="modal show fade d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        >
          <div className="modal-dialog modal-xl" role="document">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">รายการสินค้าในใบแจ้งหนี้</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setExpandedId(null)}
                ></button>
              </div>
              <div className="modal-body">
                <div className="table-responsive" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                  <table className="table table-bordered table-striped table-sm">
                    <thead className="table-secondary">
                      <tr>
                        <th>ลำดับ</th>
                        <th>Account No.</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                        <th>Transaction Date</th>
                        <th>Particulars</th>
                        <th>Chq No.</th>
                        <th>Deposit</th>
                        <th>Withdrawal</th>
                        <th>Balance</th>
                        <th>Via</th>
                        <th>Remark</th>
                        <th>Timestamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expandedData.map((entry, idx) => (
                        <tr key={idx}>
                          <td>{idx + 1}</td>
                          <td>{entry.account_number}</td>
                          <td>{entry.statement_start_date}</td>
                          <td>{entry.statement_end_date}</td>
                          <td>{entry.transaction_date}</td>
                          <td>{entry.particulars}</td>
                          <td>{entry['Chq.No.']}</td>
                          <td>{entry.deposit}</td>
                          <td>{entry.withdrawal}</td>
                          <td>{entry.balance}</td>
                          <td>{entry.via}</td>
                          <td>{entry.remark}</td>
                          <td>{entry.timestamp}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setExpandedId(null)}>
                  Close
                </button>
                <button className="btn btn-primary" onClick={() => handleEdit({ _id: expandedId })}>
                  ✏️ Edit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
