import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import Swal from 'sweetalert2';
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

  const getBaseURL = () => {
    switch (bankType) {
      case 'kbank':
        return 'http://192.168.0.126:3000/api/ocrKbank';
      case 'bbl':
        return 'http://192.168.0.126:3000/api/ocrBBLbank';
      case 'uob':
        return 'http://192.168.0.126:3000/api/ocrUOBbank';
      case 'krungsri':
        return 'http://192.168.0.126:3000/api/ocrKrungsri';
      default:
        return '';
    }
  };

  const fetchHistory = async () => {
    const baseURL = getBaseURL();
    if (!baseURL) return;

    setLoading(true);
    try {
      const response = await axios.get(`${baseURL}/history`, {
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

  const handleExport = async () => {
    const baseURL = getBaseURL();
    if (!baseURL) return;

    if (selectedDocs.length === 0) {
      Swal.fire('No files selected for export.', '', 'warning');
      return;
    }

    try {
      if (selectedDocs.length === results.length) {
        const response = await axios.get(`${baseURL}/excel/export-all`, {
          responseType: 'blob',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `${bankType || 'bank'}_all_export.xlsx`);
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        for (const docId of selectedDocs) {
          const response = await axios.get(`${baseURL}/excel/${docId}/export`, {
            responseType: 'blob',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          const url = window.URL.createObjectURL(new Blob([response.data]));
          const link = document.createElement('a');
          link.href = url;
          link.setAttribute('download', `${bankType || 'bank'}_${docId}.xlsx`);
          document.body.appendChild(link);
          link.click();
          link.remove();
        }
      }
    } catch (error) {
      console.error('Export error:', error);
      Swal.fire('Failed to export Excel file(s).', '', 'error');
    }
  };

  const handleDeleteSelected = async () => {
    const baseURL = getBaseURL();
    if (!baseURL || selectedDocs.length === 0) return;

    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `Delete ${selectedDocs.length} selected file(s)?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete them!',
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${baseURL}/delete-multiple`, { ids: selectedDocs }, {
          headers: { Authorization: `Bearer ${token}` },
        });
        Swal.fire('Deleted!', 'Selected files have been deleted.', 'success');
        setSelectedDocs([]);
        fetchHistory();
      } catch (err) {
        console.error('Failed to delete files:', err);
        Swal.fire('Error deleting files.', '', 'error');
      }
    }
  };

  const handleView = async (doc) => {
    const docId = doc._id || doc.id;
    const baseURL = getBaseURL();
    if (!docId || !baseURL) {
      Swal.fire('Missing document ID or base URL', '', 'error');
      return;
    }

    if (expandedId === docId) {
      setExpandedId(null);
      setExpandedData([]);
      return;
    }

    try {
      const response = await axios.get(`${baseURL}/${docId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const rawData = response.data?.data || response.data || [];
      setExpandedId(docId);
      setExpandedData(Array.isArray(rawData) ? rawData : [rawData]);
    } catch (err) {
      console.error('Failed to fetch full file data:', err);
      Swal.fire('Error loading file data', '', 'error');
    }
  };

  const handleEdit = (doc) => {
    Swal.fire('Edit File', `You clicked to edit "${doc.filename || doc.originalname}"`, 'info');
  };

  useEffect(() => {
    fetchHistory();
  }, [bankType]);

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <button className="btn btn-outline-dark" onClick={() => navigate('/bankstatement')}>
          🏦 Go back to BankStatement Page
        </button>
        <div>
          <button
            className="btn btn-success me-2"
            onClick={handleExport}
            disabled={selectedDocs.length === 0}
          >
            📄 Export to Excel
          </button>
          <button
            className="btn btn-danger"
            onClick={handleDeleteSelected}
            disabled={selectedDocs.length === 0}
          >
            🗑️ Delete 
          </button>
        </div>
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
                const uniqueId = doc._id || doc.id || index.toString();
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
                    <td>{uniqueId}</td>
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
                <h5 className="modal-title">List of items on the invoice</h5>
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
                        <th>#</th>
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
                <button
                  className="btn btn-primary"
                  onClick={() => handleEdit({ _id: expandedId })}
                >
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
