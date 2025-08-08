// แสดงการ์ด "ลูกหนี้ที่ติดตาม" พร้อมปุ่มเลือกบริษัท (เลือกได้สูงสุด 4 รายการ) ใช้ Bootstrap ของโปรเจกต์
import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

// รูปแบบข้อมูลต่อรายการลูกหนี้
// {
//   id: string|number,
//   name: string,
//   pendingCount: number,     // รอรับชำระ (จำนวน)
//   pendingAmount: number,    // รอรับชำระ (จำนวนเงิน)
//   overdueCount: number,     // พ้นกำหนด (จำนวน)
//   overdueAmount: number     // พ้นกำหนด (จำนวนเงิน)
// }

const fmtBaht = (n = 0) =>
    (Number(n) || 0).toLocaleString('th-TH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }) + ' บาท';

function DebtorCard({ item, onClick }) {
    return (
        <div className="col-12 col-sm-6 col-lg-3 mb-3">
            <div
                className="card shadow-sm h-100"
                role="button"
                onClick={() => onClick?.(item)}
            >
                <div className="card-body text-center">
                    <div className="fw-semibold mb-2" style={{ color: '#495057' }}>
                        {item.name}
                    </div>

                    <div className="small text-muted">รอรับชำระทั้งสิ้น {item.pendingCount || 0} รายการ</div>
                                <div className="display-6 fw-bold" style={{ fontSize: '1.25rem', marginTop: '0.5rem' }}>
                                    {fmtBaht(item.pendingAmount)}
                                </div>

                    <hr className="my-3" />

                    <div className="small text-muted">พ้นกำหนดทั้งสิ้น {item.overdueCount || 0} รายการ</div>
                                <div className="display-6 fw-bold" style={{ fontSize: '1.25rem' }}>
                                    {fmtBaht(item.overdueAmount)}
                                </div>
                </div>
            </div>
        </div>
    );
}

function DebtorsPicker({
    show,
    options = [],
    maxSelect = 4,
    initialSelectedIds = [],
    onClose,
    onConfirm,
}) {
    const [selectedIds, setSelectedIds] = useState(initialSelectedIds);

    useEffect(() => {
        setSelectedIds(initialSelectedIds);
    }, [initialSelectedIds, show]);

    const toggle = (id) => {
        setSelectedIds((prev) => {
            const has = prev.includes(id);
            if (has) return prev.filter((x) => x !== id);
            if (prev.length >= maxSelect) return prev; // เกินจำนวนสูงสุด ไม่เพิ่ม
            return [...prev, id];
        });
    };

    const canAddMore = selectedIds.length < maxSelect;

    if (!show) return null;

    return (
        <div className="modal fade show" style={{ display: 'block', background: 'rgba(0,0,0,0.4)' }} role="dialog" aria-modal="true">
            <div className="modal-dialog modal-dialog-scrollable">
                <div className="modal-content">
                    <div className="modal-header">
                        <h6 className="modal-title">รายชื่อผู้ติดต่อ (เลือกได้สูงสุด {maxSelect} รายการ)</h6>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
                    </div>
                    <div className="modal-body">
                        <div className="list-group">
                            {options.map((op) => {
                                const checked = selectedIds.includes(op.id);
                                const disabled = !checked && !canAddMore;
                                return (
                                    <label key={op.id} className={`list-group-item d-flex align-items-center gap-2 ${disabled ? 'opacity-50' : ''}`} style={{ cursor: disabled ? 'not-allowed' : 'pointer' }}>
                                        <input
                                            type="checkbox"
                                            className="form-check-input m-0"
                                            checked={checked}
                                            disabled={disabled}
                                            onChange={() => toggle(op.id)}
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                        <span className="flex-grow-1">{op.displayName || op.name}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                    <div className="modal-footer d-flex justify-content-between">
                        <div className="small text-muted">เลือกแล้ว {selectedIds.length}/{maxSelect}</div>
                        <div className="d-flex gap-2">
                            <button type="button" className="btn btn-light" onClick={() => setSelectedIds([])}>ล้างการเลือก</button>
                            <button type="button" className="btn btn-secondary" onClick={onClose}>ยกเลิก</button>
                            <button type="button" className="btn btn-primary" onClick={() => onConfirm?.(selectedIds)}>ยืนยัน</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function DebtorsTracked({
    title = 'ลูกหนี้ที่ติดตาม',
    actionText = 'เลือกลูกหนี้',
    items,
    options, // รายการบริษัททั้งหมดให้เลือก (ถ้าไม่ส่งมาจะดึงจาก API)
    maxSelect = 4,
    onSelect, // callback ภายนอก (ถ้ามี) จะถูกเรียกเมื่อกดปุ่ม ก่อนเปิดตัวเลือก
    onChange, // callback เมื่อยืนยันการเลือก ส่งกลับเป็น array ของรายการที่เลือก
    onOpenItem, // คลิกการ์ด
}) {
    const STORAGE_KEY = 'debtorsTracked.selected';
    // ตัวอย่างข้อมูล เมื่อไม่ได้ส่ง props มา
    const demo = [
        {
            id: 1,
            name: 'ลูกค้าช่องทางออนไลน์ 1',
            pendingCount: 100,
            pendingAmount: 10,
            overdueCount: 10,
            overdueAmount: 10,
        },
        {
            id: 2,
            name: 'บริษัท ฟินสไปร์ จำกัด',
            pendingCount: 0,
            pendingAmount: 0,
            overdueCount: 0,
            overdueAmount: 0,
        },
        {
            id: 3,
            name: 'บริษัท พี ยู ยู เอ็ม อินเทลลิเจนท์ จำกัด',
            pendingCount: 0,
            pendingAmount: 0,
            overdueCount: 0,
            overdueAmount: 0,
        },
        {
            id: 4,
            name: 'บริษัท เอ บี ซี เทคโนโลยี จำกัด',
            pendingCount: 0,
            pendingAmount: 0,
            overdueCount: 0,
            overdueAmount: 0,
        },
        {
            id: 5,
            name: 'บริษัท สมาร์ท โซลูชั่น จำกัด',
            pendingCount: 0,
            pendingAmount: 0,
            overdueCount: 0,
            overdueAmount: 0,
        },
        {
            id: 6,
            name: 'หจก. นครทอง กรุ๊ป',
            pendingCount: 0,
            pendingAmount: 0,
            overdueCount: 0,
            overdueAmount: 0,
        },
    ];

    const [apiOptions, setApiOptions] = useState([]);

    useEffect(() => {
        let ignore = false;
        if (Array.isArray(options) && options.length) {
            // ถ้ามี options จาก props อยู่แล้ว ไม่ต้องเรียก API
            return;
        }
        const fetchCustomers = async () => {
            try {
                const token = localStorage.getItem('token');
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/customers`, {
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                });
                if (ignore) return;
                const rows = Array.isArray(res.data) ? res.data : [];
                // map เป็นรูปแบบ options สำหรับตัวเลือกและการ์ด
                const mapped = rows.map((c) => {
                    const displayName = [c.prefix, c.name, c.surname].filter(Boolean).join(' ').trim();
                    return {
                        id: c.customer_code || c.id || displayName, // ใช้ customer_code เป็นหลัก
                        displayName,
                        name: displayName,
                        pendingCount: Number(c.pendingCount) || 0,
                        pendingAmount: Number(c.pendingAmount) || 0,
                        overdueCount: Number(c.overdueCount) || 0,
                        overdueAmount: Number(c.overdueAmount) || 0,
                        // เก็บข้อมูลดิบเผื่อใช้ต่อ
                        raw: c,
                    };
                });
                setApiOptions(mapped);
            } catch (e) {
                // ถ้าเรียก API ไม่ได้ ให้คง demo ไว้
                setApiOptions([]);
            }
        };
        fetchCustomers();
        return () => { ignore = true; };
    }, [options]);

    const catalog = useMemo(() => {
        if (Array.isArray(options) && options.length) return options;
        if (apiOptions.length) return apiOptions;
        return demo;
    }, [options, apiOptions]);

    // จัดการรายการที่แสดง (เริ่มต้นจาก props.items หรือว่าง)
    const [chosen, setChosen] = useState(() => {
        // ถ้ามี items จากภายนอก ให้ใช้งานก่อน
        if (Array.isArray(items) && items.length) return items.slice(0, maxSelect);

        // พยายามกู้ค่าที่เคยเลือกไว้จาก localStorage
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.items)) {
                return parsed.items
                    .map((it) => ({
                        id: it.id,
                        name: it.name,
                        pendingCount: Number(it.pendingCount) || 0,
                        pendingAmount: Number(it.pendingAmount) || 0,
                        overdueCount: Number(it.overdueCount) || 0,
                        overdueAmount: Number(it.overdueAmount) || 0,
                    }))
                    .slice(0, maxSelect);
            }
        } catch (_) {
            // ignore
        }
        return [];
    });

    const persistSelection = (arr) => {
        try {
            const compact = (Array.isArray(arr) ? arr : []).slice(0, maxSelect).map((it) => ({
                id: it.id,
                name: it.name,
                pendingCount: Number(it.pendingCount) || 0,
                pendingAmount: Number(it.pendingAmount) || 0,
                overdueCount: Number(it.overdueCount) || 0,
                overdueAmount: Number(it.overdueAmount) || 0,
            }));
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: compact }));
        } catch (_) {
            // ignore storage errors (quota/disabled)
        }
    };

    // เปิด/ปิดตัวเลือก
    const [showPicker, setShowPicker] = useState(false);

    // แผนที่ id -> object สำหรับแปลง selectedIds -> object จริง
    const byId = useMemo(() => {
        const m = new Map();
        catalog.forEach((it) => m.set(it.id, it));
        return m;
    }, [catalog]);

    const list = chosen.length ? chosen.slice(0, maxSelect) : (Array.isArray(items) && items.length ? items.slice(0, maxSelect) : []);

    return (
        <div className="container-fluid p-0">
            <div className="d-flex align-items-center gap-2 mb-3">
                <h6 className="m-0 fw-bold">{title}</h6>
                <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => { onSelect?.(); setShowPicker(true); }}
                >
                    {actionText}
                </button>
            </div>

            {/* พื้นที่การ์ด 4 ใบสูงสุด */}
            <div className="row">
                {list.slice(0, maxSelect).map((it) => (
                    <DebtorCard key={it.id} item={it} onClick={onOpenItem} />
                ))}
            </div>

            {/* Modal เลือกบริษัท */}
            <DebtorsPicker
                show={showPicker}
                options={catalog}
                maxSelect={maxSelect}
                initialSelectedIds={(list || []).map((x) => x.id)}
                onClose={() => setShowPicker(false)}
                onConfirm={(ids) => {
                    const next = ids.map((id) => byId.get(id)).filter(Boolean).slice(0, maxSelect);
                    setChosen(next);
                    setShowPicker(false);
                    onChange?.(next);
                    // บันทึกค่าที่เลือกล่าสุดไว้
                    persistSelection(next);
                }}
            />
        </div>
    );
}

