import React from 'react';
import './CardList.css'; // สำหรับ fade-in และ dot-loading
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

export default function CardList({
  data,
  getStatusColor,
  getLatestProgress,
  handleEdit,
  progressFields = [],
  progressLabels = {},
  onTogglePayment
}) {
  const getStatusIcon = (status) => {
    switch (status) {
      case 'เสร็จสิ้นแล้ว': return '✅';
      case 'กำลังดำเนินการ':
        return (
          <div className="dot-loading">
            <span></span><span></span><span></span>
          </div>
        );
      case 'ยังไม่มีการดำเนินงาน':
      case '': return '❌';
      default: return '❔';
    }
  };

  const getBadgeColor = (status) => {
    switch (status) {
      case 'เสร็จสิ้นแล้ว': return 'success';
      case 'กำลังดำเนินการ': return 'warning';
      case 'ยังไม่มีการดำเนินงาน':
      case '': return 'secondary';
      default: return 'light';
    }
  };

  const formatThaiDate = (dateStr) => {
    try {
      if (!dateStr) return '⛔';
      return new Date(dateStr).toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Bangkok'
      });
    } catch {
      return '—';
    }
  };


  return (
    <div className="row g-3">
      {data.map((row) => {
        const current = getLatestProgress(row);

        return (
          <div key={row.id} className="col-12 col-md-6 fade-in">
            <div
              className="card shadow-sm"
              style={{ fontSize: '0.85rem', cursor: 'pointer' }}
              onClick={() => handleEdit(row)}
            >
              
              <div className="card-body p-2">
                <h5 className="mb-2 fw-bold text-primary text-truncate">{row.company_name}</h5>
                <div className="d-flex justify-content-between mb-2">
                  <span><strong>ขั้นตอน:</strong> {current.step}</span>
                  <span className={`badge bg-${getBadgeColor(current.status)}`}>
                    {current.status || 'ยังไม่มีการดำเนินงาน'}
                  </span>
                </div>

                {/* แสดงขั้นตอนทั้งหมดแนวนอน */}
                <div className="d-flex flex-wrap justify-content-start gap-3 mt-2">
                  {progressFields.map(field => {
                    const label = progressLabels[field] || field;
                    const status = row[`${field}_status`] || 'ยังไม่มีการดำเนินงาน';
                    const name = row[field] || ''; // ✅ ชื่อผู้ดำเนินงาน

                    return (
                      <div className="text-center" key={field} style={{ minWidth: '72px', flex: '0 0 auto' }}>
                        <div className="fw-semibold text-truncate" style={{ maxWidth: '72px' }} title={name}>👤
                          {name || '-'}
                        </div>
                        <div style={{ fontSize: '1.3rem' }}>{getStatusIcon(status)}</div>
                        <div className="text-muted small text-truncate" style={{ maxWidth: '72px' }} title={label}>
                          {label}
                        </div>
                        <div className="text-muted small">
                          📅 {formatThaiDate(row[`${field}_date`])}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ✅ หมายเหตุ/Comment เป็น bubble */}
                {row.note && (
                  <div className="mt-3 p-2 rounded bg-warning bg-opacity-10 border-start border-3 border-warning shadow-sm small">
                    <div className="fw-bold text-warning mb-1">📝 หมายเหตุ</div>
                    <div className="text-dark">{row.note}</div>
                  </div>
                )}
                {/* ✅ ปุ่มเปลี่ยนสถานะชำระเงิน */}
                <div className="mt-3 d-flex justify-content-end">
                  <button
                    className={`btn btn-sm ${row.payment_status === 'ชำระแล้ว' ? 'btn-success' : 'btn-outline-secondary'}`}
                    onClick={(e) => {
                      e.stopPropagation(); // ❗ ป้องกันไม่ให้เปิด modal แก้ไข
                      onTogglePayment?.(row.id, row.payment_status || 'ยังไม่ชำระ');
                    }}
                  >
                    💰 {row.payment_status === 'ชำระแล้ว' ? 'ชำระแล้ว' : 'ยังไม่ชำระ'}
                  </button>

                  <button
                    className="btn btn-success btn-sm ms-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.dispatchEvent(new CustomEvent('open-line-chat', {
                        detail: { companyId: row.id }
                      }));
                    }}
                  >
                    <i className="bi bi-line fs-5" />
                  </button>
                </div>


              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

