import React, { useEffect, useState } from 'react';
import { Modal, Button, Spinner } from 'react-bootstrap';
import Select from 'react-select';
import axios from 'axios';
import { toast } from 'react-toastify';

export default function AssignCompanyModal({ show, onHide, userId }) {
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // โหลดข้อมูลบริษัท
  useEffect(() => {
    const fetchCompanies = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/financials?year=2024`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const options = res.data.map(c => ({
          value: c.id,
          label: `${c.company_name} (${c.tax_id})`,
        }));
        setCompanies(options);
      } catch (err) {
        toast.error('❌ ดึงข้อมูลบริษัทไม่สำเร็จ');
      } finally {
        setLoading(false);
      }
    };

    if (show) {
      fetchCompanies();
      setSelectedCompany(null); // reset เมื่อเปิดใหม่
    }
  }, [show]);

  // กดบันทึก
  const handleSave = async () => {
    if (!selectedCompany) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/linkuser`,
        {
          user_id: userId,
          company_id: selectedCompany.value,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      toast.success('✅ เชื่อมบริษัทสำเร็จ');
      onHide();
    } catch (err) {
      toast.error('❌ ล้มเหลว: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title>🔗 เชื่อมผู้ใช้กับบริษัท</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loading ? (
          <div className="text-center my-4">
            <Spinner animation="border" />
            <div className="mt-2">กำลังโหลดข้อมูล...</div>
          </div>
        ) : (
          <Select
            options={companies}
            value={selectedCompany}
            onChange={setSelectedCompany}
            isSearchable
            placeholder="🔍 ค้นหาบริษัท..."
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>
          ❌ ยกเลิก
        </Button>
        <Button variant="primary" onClick={handleSave} disabled={saving || !selectedCompany}>
          {saving ? '🔄 กำลังเชื่อม...' : '💾 บันทึก'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
