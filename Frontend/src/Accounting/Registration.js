import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';

export default function Registration() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedType, setSelectedType] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [preparedList, setPreparedList] = useState([]);
  const [manualForm, setManualForm] = useState({
    orderNo: '',
    customer: '',
    purpose: '',
    workCount: '',
    dueDate: '',
    note: '',
    smeCompanyId: '',
    customerId: '',
    invoiceStatus: '',
    preparedBy: '',
  });

  const apiBase = useMemo(() => (process.env.REACT_APP_API_URL || '').replace(/\/$/, ''), []);
  const token = localStorage.getItem('token') || '';

  const mockPrefill = useMemo(() => ({
    orderNo: 'RD-2406-001',
    customer: 'ACME Co., Ltd.',
    purpose: 'Renewal / Work',
    workCount: '1',
    dueDate: new Date().toISOString().slice(0, 10),
    note: 'แนบสลิป และเอกสารประกอบ',
    smeCompanyId: '4',
    customerId: '297',
    invoiceStatus: 'invoice_issued',
    preparedBy: 'BEAM',
  }), []);

  const initializedTypeRef = useRef(false);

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
        if (!initializedTypeRef.current && list.length > 0) {
          initializedTypeRef.current = true;
          setSelectedType(list[0]);
          setManualForm(mockPrefill);
        }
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
  }, [apiBase, token, mockPrefill]);

  useEffect(() => {
    // Mock only for prepared list (replace with API when available)
    setPreparedList([
      { id: 'beam', name: 'BEAM' },
      { id: 'mint', name: 'MINT' },
      { id: 'john', name: 'JOHN' },
    ]);
  }, []);

  useEffect(() => {
    const fetchCompanies = async () => {
      if (!apiBase) return;
      try {
        const res = await axios.get(`${apiBase}/api/regis/sme-companies`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
            ? payload
            : [];
        setCompanies(list);
      } catch (err) {
        console.error('Failed to load companies', err);
      }
    };
    fetchCompanies();
  }, [apiBase, token]);

  useEffect(() => {
    const fetchCustomers = async () => {
      if (!apiBase) return;
      try {
        const res = await axios.get(`${apiBase}/api/regis/customers`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
            ? payload
            : [];
        setCustomers(list);
      } catch (err) {
        console.error('Failed to load customers', err);
      }
    };
    fetchCustomers();
  }, [apiBase, token]);

  const handleSelectType = (item) => {
    setSelectedType(item);
    setManualForm(mockPrefill);
  };

  const handleFormChange = (field, value) => {
    setManualForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleFormClear = () => {
    setManualForm({
      orderNo: '',
      customer: '',
      purpose: '',
      workCount: '',
      dueDate: '',
      note: '',
      smeCompanyId: '',
      customerId: '',
      invoiceStatus: '',
      preparedBy: '',
    });
  };

  const handleFormSave = () => {
    console.log('Manual form (mock submit):', { selectedType, manualForm });
    alert('บันทึกตัวอย่าง (mock) แล้ว — รอเชื่อม API จริง');
  };

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f9fafb 0%, #eef2ff 100%)', padding: '24px' }}>
      <style>{`
        .regis-container { max-width: 1080px; margin: 0 auto; }
        .regis-header { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; color: #111827; }
        .regis-title { font-size: 28px; font-weight: 700; letter-spacing: -0.02em; }
        .regis-subtitle { color: #4b5563; }
        .regis-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
        .regis-card { background: #ffffff; border-radius: 14px; padding: 16px; box-shadow: 0 10px 30px rgba(15,23,42,0.08); border: 1px solid #e5e7eb; transition: transform 0.15s ease, box-shadow 0.15s ease; cursor: pointer; }
        .regis-card:hover { transform: translateY(-4px); box-shadow: 0 16px 40px rgba(15,23,42,0.12); }
        .regis-card.selected { border-color: #4338ca; box-shadow: 0 18px 45px rgba(67,56,202,0.15); }
        .regis-chip { display: inline-flex; align-items: center; gap: 6px; background: #eef2ff; color: #4338ca; border-radius: 999px; padding: 6px 10px; font-weight: 600; font-size: 13px; }
        .regis-name { margin-top: 10px; font-size: 18px; font-weight: 700; color: #111827; }
        .regis-empty, .regis-error, .regis-loading { background: #fff; border: 1px dashed #d1d5db; padding: 24px; border-radius: 12px; text-align: center; color: #4b5563; }
        .regis-spinner { width: 28px; height: 28px; border: 3px solid #e5e7eb; border-top-color: #4f46e5; border-radius: 50%; margin: 0 auto 12px; animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .manual-panel { margin-top: 20px; background: #ffffff; border-radius: 16px; padding: 18px; border: 1px solid #e5e7eb; box-shadow: 0 10px 30px rgba(15,23,42,0.08); }
        .manual-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
        .manual-title { font-weight: 700; font-size: 18px; color: #111827; }
        .manual-subtitle { color: #6b7280; }
        .manual-chip { padding: 6px 12px; border-radius: 999px; background: #eef2ff; color: #4338ca; font-weight: 700; }
        .manual-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
        .manual-field { display: flex; flex-direction: column; gap: 6px; }
        .manual-label { font-weight: 600; color: #374151; }
        .manual-input { padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 10px; background: #f9fafb; transition: border-color 0.2s ease, background 0.2s ease; }
        .manual-input:focus { outline: none; border-color: #4338ca; background: #ffffff; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .manual-select { padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 10px; background: #ffffff; }
        .manual-actions { margin-top: 14px; display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
        .btn-primary { background: #4338ca; color: #ffffff; border: none; border-radius: 10px; padding: 10px 14px; font-weight: 700; cursor: pointer; transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.2s ease; }
        .btn-primary:hover { background: #3730a3; transform: translateY(-1px); box-shadow: 0 10px 20px rgba(55,48,163,0.18); }
        .btn-secondary { background: #e5e7eb; color: #111827; border: none; border-radius: 10px; padding: 10px 14px; font-weight: 700; cursor: pointer; transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.2s ease; }
        .btn-secondary:hover { background: #d1d5db; transform: translateY(-1px); box-shadow: 0 8px 18px rgba(15,23,42,0.12); }
        .manual-placeholder { padding: 16px; border: 1px dashed #d1d5db; border-radius: 12px; color: #6b7280; background: #f8fafc; text-align: center; }
        @media (max-width: 600px) { .regis-title { font-size: 24px; } }
      `}</style>

      <div className="regis-container">
        <header className="regis-header">
          <div className="regis-title">Registration Types</div>
          <div className="regis-subtitle">เลือกประเภทรายการก่อน จากนั้นกรอกฟอร์มด้านล่าง (mock-up)</div>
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
            ไม่พบข้อมูลประเภทรายการ
          </div>
        )}

        {!loading && !error && types.length > 0 && (
          <div className="regis-grid">
            {types.map((item) => (
              <div
                className={`regis-card ${selectedType?.id === item.id ? 'selected' : ''}`}
                key={item.id || item.type_code}
                onClick={() => handleSelectType(item)}
              >
                <div className="regis-chip">
                  <span>Code</span>
                  <strong>{item.type_code || '-'}</strong>
                </div>
                <div className="regis-name">{item.type_name || 'Untitled'}</div>
              </div>
            ))}
          </div>
        )}

        <div className="manual-panel">
          <div className="manual-header">
            <div>
              <div className="manual-title">ฟอร์มกรอกเอง (Manual)</div>
              <div className="manual-subtitle">เลือก “ประเภทรายการ” ก่อน แล้วกรอกข้อมูลเบื้องต้น (ยังไม่เชื่อม API)</div>
            </div>
            <div className="manual-chip">
              {selectedType ? `เลือก: ${selectedType.type_name || selectedType.type_code}` : 'ยังไม่ได้เลือกประเภท'}
            </div>
          </div>

          {selectedType ? (
            <>
              <div className="manual-grid">
                <label className="manual-field">
                  <span className="manual-label">Order No.</span>
                  <input
                    className="manual-input"
                    value={manualForm.orderNo}
                    onChange={(e) => handleFormChange('orderNo', e.target.value)}
                    placeholder="RD-YYMM-xxx"
                  />
                </label>
                <label className="manual-field">
                  <span className="manual-label">Customer</span>
                  <select
                    className="manual-select"
                    value={manualForm.customerId}
                    onChange={(e) => handleFormChange('customerId', e.target.value)}
                  >
                    <option value="">เลือกจากรายชื่อลูกค้า</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.code ? `(${c.code})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="manual-field">
                  <span className="manual-label">บริษัท (เจ้าของงาน)</span>
                  <select
                    className="manual-select"
                    value={manualForm.smeCompanyId}
                    onChange={(e) => handleFormChange('smeCompanyId', e.target.value)}
                  >
                    <option value="">เลือกบริษัท</option>
                    {companies.map((c) => {
                      const label = [
                        c.name || c.company_name || c.sme_company_name || '-',
                        c.taxId || c.tax_id ? `| ${c.taxId || c.tax_id}` : '',
                        c.branch ? `(${c.branch})` : ''
                      ].join(' ').trim();
                      return (
                        <option key={c.id || c.company_id} value={`${c.id || c.company_id || ''}`}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <label className="manual-field">
                  <span className="manual-label">Purpose / งาน</span>
                  <input
                    className="manual-input"
                    value={manualForm.purpose}
                    onChange={(e) => handleFormChange('purpose', e.target.value)}
                    placeholder="เช่น ต่ออายุ / ยื่นขอใหม่"
                  />
                </label>
                <label className="manual-field">
                  <span className="manual-label">จำนวนงาน</span>
                  <input
                    className="manual-input"
                    value={manualForm.workCount}
                    onChange={(e) => handleFormChange('workCount', e.target.value)}
                    placeholder="เช่น 1"
                  />
                </label>
                <label className="manual-field">
                  <span className="manual-label">สถานะใบแจ้งหนี้</span>
                  <select
                    className="manual-select"
                    value={manualForm.invoiceStatus}
                    onChange={(e) => handleFormChange('invoiceStatus', e.target.value)}
                  >
                    <option value="">เลือกสถานะ</option>
                    <option value="draft">draft</option>
                    <option value="invoice_issued">invoice_issued</option>
                    <option value="paid">paid</option>
                  </select>
                </label>
                <label className="manual-field">
                  <span className="manual-label">ผู้เตรียมข้อมูล (Prepared by)</span>
                  <select
                    className="manual-select"
                    value={manualForm.preparedBy}
                    onChange={(e) => handleFormChange('preparedBy', e.target.value)}
                  >
                    <option value="">เลือกผู้รับผิดชอบ</option>
                    {preparedList.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="manual-field">
                  <span className="manual-label">วันที่ต้องส่ง/นัดหมาย</span>
                  <input
                    type="date"
                    className="manual-input"
                    value={manualForm.dueDate}
                    onChange={(e) => handleFormChange('dueDate', e.target.value)}
                  />
                </label>
                <label className="manual-field" style={{ gridColumn: '1 / -1' }}>
                  <span className="manual-label">หมายเหตุ</span>
                  <textarea
                    rows={3}
                    className="manual-input"
                    value={manualForm.note}
                    onChange={(e) => handleFormChange('note', e.target.value)}
                    placeholder="เช่น แนบสลิป/เอกสารประกอบ หรือรายละเอียดพิเศษ"
                  />
                </label>
              </div>
              <div className="manual-actions">
                <button className="btn-secondary" type="button" onClick={handleFormClear}>เคลียร์ฟอร์ม</button>
                <button className="btn-primary" type="button" onClick={handleFormSave}>บันทึก (mock)</button>
              </div>
            </>
          ) : (
            <div className="manual-placeholder">กรุณาเลือก “ประเภทรายการ” ก่อน เพื่อกรอกฟอร์มตัวอย่าง</div>
          )}
        </div>
      </div>
    </div>
  );
}
