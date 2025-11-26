import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

export default function Registration() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const apiBase = useMemo(() => (process.env.REACT_APP_API_URL || '').replace(/\/$/, ''), []);
  const token = localStorage.getItem('token') || '';

  useEffect(() => {
    const fetchTypes = async () => {
      if (!apiBase) {
        setError('API URL is missing. Please set REACT_APP_API_URL.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const res = await axios.get(`${apiBase}/api/regis-type`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
            ? payload
            : [];
        setTypes(list);
      } catch (err) {
        const message =
          err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          'Failed to load registration types.';
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    fetchTypes();
  }, [apiBase, token]);

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f9fafb 0%, #eef2ff 100%)', padding: '24px' }}>
      <style>{`
        .regis-container {
          max-width: 1024px;
          margin: 0 auto;
        }
        .regis-header {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 16px;
          color: #111827;
        }
        .regis-title {
          font-size: 28px;
          font-weight: 700;
          letter-spacing: -0.02em;
        }
        .regis-subtitle {
          color: #4b5563;
        }
        .regis-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 16px;
        }
        .regis-card {
          background: #ffffff;
          border-radius: 14px;
          padding: 16px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
          border: 1px solid #e5e7eb;
          transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        .regis-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 40px rgba(15, 23, 42, 0.12);
        }
        .regis-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #eef2ff;
          color: #4338ca;
          border-radius: 999px;
          padding: 6px 10px;
          font-weight: 600;
          font-size: 13px;
        }
        .regis-name {
          margin-top: 10px;
          font-size: 18px;
          font-weight: 700;
          color: #111827;
        }
        .regis-empty,
        .regis-error,
        .regis-loading {
          background: #fff;
          border: 1px dashed #d1d5db;
          padding: 24px;
          border-radius: 12px;
          text-align: center;
          color: #4b5563;
        }
        .regis-spinner {
          width: 28px;
          height: 28px;
          border: 3px solid #e5e7eb;
          border-top-color: #4f46e5;
          border-radius: 50%;
          margin: 0 auto 12px;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        @media (max-width: 600px) {
          .regis-title { font-size: 24px; }
        }
      `}</style>

      <div className="regis-container">
        <header className="regis-header">
          <div className="regis-title">Registration Types</div>
          <div className="regis-subtitle">รายการประเภทเอกสารพร้อมรหัส สำหรับงานทะเบียน</div>
        </header>

        {loading && (
          <div className="regis-loading">
            <div className="regis-spinner" />
            กำลังโหลดข้อมูล...
          </div>
        )}

        {!loading && error && (
          <div className="regis-error">
            ไม่สามารถโหลดข้อมูลได้: {error}
          </div>
        )}

        {!loading && !error && types.length === 0 && (
          <div className="regis-empty">
            ไม่พบข้อมูลประเภทการลงทะเบียน
          </div>
        )}

        {!loading && !error && types.length > 0 && (
          <div className="regis-grid">
            {types.map((item) => (
              <div className="regis-card" key={item.id || item.type_code}>
                <div className="regis-chip">
                  <span>Code</span>
                  <strong>{item.type_code || '-'}</strong>
                </div>
                <div className="regis-name">{item.type_name || 'Untitled'}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
