import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";

export default function Registration() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedType, setSelectedType] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [lineItems, setLineItems] = useState([]);
  const [itemCatalog, setItemCatalog] = useState([]);

  // Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerWidth, setDrawerWidth] = useState(520);
  const isResizingRef = useRef(false);

  // Save / validate state
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState([]);

  const computeDrawerWidth = useCallback(() => {
    if (typeof window === "undefined") return 520;
    if (window.innerWidth < 640) return window.innerWidth; // mobile เต็มจอ
    const target = window.innerWidth * 0.6;
    const maxAllowed = Math.min(window.innerWidth - 48, 1200);
    return Math.min(Math.max(target, 560), maxAllowed);
  }, []);

  useEffect(() => {
    setDrawerWidth(computeDrawerWidth());
  }, [computeDrawerWidth]);

  useEffect(() => {
    if (isDrawerOpen) {
      setDrawerWidth(computeDrawerWidth());
    }
  }, [isDrawerOpen, computeDrawerWidth]);

  const handleResizeMouseDown = (e) => {
    if (window.innerWidth < 640) return;
    isResizingRef.current = true;
    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizingRef.current) return;

      const viewportWidth = window.innerWidth;
      const newWidth = viewportWidth - e.clientX;
      const clamped = Math.min(Math.max(newWidth, 360), 900);
      setDrawerWidth(clamped);
    };

    const handleMouseUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const [manualForm, setManualForm] = useState({
    orderNo: "",
    customer: "",
    purpose: "",
    dueDate: "",
    smeCompanyId: "",
    customerId: "",
    customerTaxId: "",
    customerAddress: "",
  });

  // ---- โครงสร้างรายการแบบเดียวกับ Invoice (แบบย่อ) ----
  const regisBlankItem = {
    product_code: "",
    description: "",
    quantity: 1,
    unit_price: 0,
    item_discount: 0,
    item_wht_mode: "none", // 'none' | 'percent' | 'amount'
    item_wht_value: 0,
    item_vat_percent: 7,
    remark: "",
  };

  // ---- ฟังก์ชันคำนวณ Subtotal / VAT / WHT / Total ----
  const calcSummary = (items) => {
    let subtotal = 0;
    let vat = 0;
    let wht = 0;

    for (const it of items || []) {
      const qty = Number(it.quantity) || 0;
      const price = Number(it.unit_price) || 0;
      const discount = Number(it.item_discount) || 0;

      const base = qty * price - discount; // ยอดหลังหักส่วนลดของแถว
      if (!base || base <= 0) continue;

      subtotal += base;

      // VAT
      const vatPercent = Number(it.item_vat_percent || 0) / 100;
      if (vatPercent > 0) {
        vat += base * vatPercent;
      }

      // WHT
      const mode = it.item_wht_mode || "none";
      const whtVal = Number(it.item_wht_value || 0);
      if (mode === "percent" && whtVal > 0) {
        wht += base * (whtVal / 100);
      } else if (mode === "amount" && whtVal > 0) {
        wht += whtVal;
      }
    }

    const total = subtotal + vat - wht;

    return {
      subtotal,
      vat,
      wht,
      total,
    };
  };

  const SELECTED_TYPE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const LINE_ITEMS_CACHE_KEY = "regis_lineitems_draft";
  const apiBase = useMemo(
    () => (process.env.REACT_APP_API_URL || "").replace(/\/$/, ""),
    []
  );
  const token = localStorage.getItem("token") || "";

  const mockPrefill = useMemo(
    () => ({
      orderNo: "",
      customer: "",
      purpose: "",
      dueDate: new Date().toISOString().slice(0, 10),
      smeCompanyId: "",
      customerId: "",
      customerTaxId: "",
      customerAddress: "",
    }),
    []
  );

  const initializedTypeRef = useRef(false);

  const cacheHelpers = useMemo(() => {
    const load = (key) => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.expires || !parsed?.data) return null;
        if (Date.now() > parsed.expires) return null;
        return parsed.data;
      } catch {
        return null;
      }
    };
    const save = (key, data, ttlMs = 24 * 60 * 60 * 1000) => {
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ data, expires: Date.now() + ttlMs })
        );
      } catch {
        /* ignore */
      }
    };
    return { load, save };
  }, []);

  const storedSelectedTypeRef = useRef(
    cacheHelpers.load("regis_selected_type")
  );

  // แค่ placeholder ถ้า preview จาก backend ใช้ไม่ได้
  const formatOrderNo = useCallback((typeItem) => {
    const prefix = (
      typeItem?.type_name ||
      typeItem?.type_code ||
      "REG"
    ).toUpperCase();
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const suffix = "0001";
    return `${prefix}-${yy}${mm}-${suffix}`;
  }, []);

  // เรียก backend ไปดูเลขถัดไป เช่น VISA-2511-0006
  const fetchOrderPreview = useCallback(
    async (typeItem) => {
      if (!apiBase || !typeItem?.id) return;

      try {
        const res = await axios.get(`${apiBase}/api/regis/next-order-id`, {
          params: { regis_type: typeItem.id },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        const nextId =
          res.data?.data?.regis_order_id || res.data?.regis_order_id || "";

        setManualForm((prev) => ({
          ...prev,
          orderNo: nextId || prev.orderNo,
        }));
      } catch (err) {
        console.error("Failed to fetch regis_order_id preview:", err);
        // ถ้า error ก็ปล่อยใช้ placeholder ต่อไป
      }
    },
    [apiBase, token]
  );

  const bootstrapTypeSelection = useCallback(
    (list) => {
      if (initializedTypeRef.current) return;
      if (!Array.isArray(list) || list.length === 0) return;

      const stored = storedSelectedTypeRef.current;
      const matched = stored
        ? list.find(
          (t) =>
            String(t.id || t.type_code) ===
            String(stored.id || stored.type_code)
        )
        : null;
      const chosen = matched || list[0];

      const placeholder = formatOrderNo(chosen);

      setSelectedType(chosen);
      setManualForm((prev) => ({
        ...prev,
        ...mockPrefill,
        orderNo: placeholder,
      }));

      storedSelectedTypeRef.current = chosen;
      cacheHelpers.save("regis_selected_type", chosen, SELECTED_TYPE_TTL_MS);
      setDrawerWidth(computeDrawerWidth());
      setIsDrawerOpen(true);
      initializedTypeRef.current = true;

      // ดึงเลขจริงจาก backend
      fetchOrderPreview(chosen);
    },
    [
      cacheHelpers,
      computeDrawerWidth,
      formatOrderNo,
      mockPrefill,
      fetchOrderPreview,
    ]
  );

  // --- fetch types ---
  useEffect(() => {
    const fetchTypes = async () => {
      if (!apiBase) {
        setError("API URL is missing. Please set REACT_APP_API_URL.");
        setLoading(false);
        return;
      }

      const cached = cacheHelpers.load("regis_types_cache");
      const hasCached = Array.isArray(cached) && cached.length > 0;
      if (hasCached) {
        setTypes(cached);
        bootstrapTypeSelection(cached);
      }

      setLoading(!hasCached);
      setError("");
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
        cacheHelpers.save("regis_types_cache", list);
        bootstrapTypeSelection(list);
      } catch (err) {
        const message =
          err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Failed to load registration types.";
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    fetchTypes();
  }, [apiBase, token, cacheHelpers, bootstrapTypeSelection]);

  // --- fetch companies ---
  useEffect(() => {
    const fetchCompanies = async () => {
      if (!apiBase) return;
      const cached = cacheHelpers.load("regis_companies_cache");
      if (cached) setCompanies(cached);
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
        cacheHelpers.save("regis_companies_cache", list);
      } catch (err) {
        console.error("Failed to load companies", err);
      }
    };
    fetchCompanies();
  }, [apiBase, token, cacheHelpers]);

  // --- fetch customers ---
  useEffect(() => {
    const fetchCustomers = async () => {
      if (!apiBase) return;
      const cached = cacheHelpers.load("regis_customers_cache");
      if (cached) setCustomers(cached);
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
        cacheHelpers.save("regis_customers_cache", list);
      } catch (err) {
        console.error("Failed to load customers", err);
      }
    };
    fetchCustomers();
  }, [apiBase, token, cacheHelpers]);

  // --- fetch item catalog (chart-of-accounts-sub) ---
  useEffect(() => {
    const fetchItemCatalog = async () => {
      if (!apiBase) return;
      try {
        const res = await axios.get(`${apiBase}/api/chart-of-accounts-sub`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const list = Array.isArray(res.data?.data)
          ? res.data.data
          : Array.isArray(res.data)
            ? res.data
            : [];
        const normalized = list
          .map((row) => ({
            code:
              row.product_code ||
              row.code ||
              row.sub_account_id ||
              row.sub_account_code ||
              "",
            name:
              row.description ||
              row.product_name ||
              row.product_label ||
              row.name ||
              "",
            default_price:
              Number(
                row.amount || row.unit_price || row.price || row.default_price || 0
              ) || 0,
          }))
          .filter((r) => r.code || r.name);
        setItemCatalog(normalized);
      } catch (err) {
        console.error("Failed to load item catalog", err);
      }
    };
    fetchItemCatalog();
  }, [apiBase, token]);

  // --- fetch regis items (fallback catalog / initial) ---
  useEffect(() => {
    const fetchItems = async () => {
      if (!apiBase) return;
      const draft = cacheHelpers.load(LINE_ITEMS_CACHE_KEY);
      const hasDraft = Array.isArray(draft) && draft.length > 0;
      if (hasDraft) {
        setLineItems(draft);
      }
      try {
        const res = await axios.get(`${apiBase}/api/regis-items`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
            ? payload
            : [];
        const normalized = list.map((row) => ({
          id: row.id,
          product_code: row.product_code || "",
          description: row.description || "",
          unit_price: Number(row.amount || row.unit_price || 0) || 0,
          quantity: Number(row.quantity || 1) || 1,

          // ฟิลด์ใหม่ (ถ้า backend ยังไม่มี ก็จะเป็น 0/none)
          item_discount: Number(row.item_discount || 0) || 0,
          item_wht_mode: row.item_wht_mode || "none",
          item_wht_value: Number(row.item_wht_value || 0) || 0,
          item_vat_percent: Number(row.item_vat_percent || 7) || 7,
          remark: row.remark || "",
        }));

        if (!hasDraft) {
          setLineItems(normalized);
        }
        setItemCatalog((prev) => {
          if (prev.length > 0) return prev;
          const fallbackCatalog = normalized
            .filter((r) => r.product_code || r.description)
            .map((r) => ({
              code: r.product_code,
              name: r.description,
              default_price: r.unit_price || 0,
            }));
          return fallbackCatalog.length > 0 ? fallbackCatalog : prev;
        });
      } catch (err) {
        console.error("Failed to load regis items", err);
        setLineItems([]);
      }
    };
    fetchItems();
  }, [apiBase, token, cacheHelpers]);

  // --- handlers ---
  const handleSelectType = (item) => {
    setSelectedType(item);

    const placeholder = formatOrderNo(item);

    setManualForm((prev) => ({
      ...prev,
      ...mockPrefill,
      orderNo: placeholder,
      smeCompanyId: prev.smeCompanyId,
      customerId: prev.customerId,
      customerTaxId: prev.customerTaxId,
      customerAddress: prev.customerAddress,
    }));

    storedSelectedTypeRef.current = item;
    cacheHelpers.save("regis_selected_type", item, SELECTED_TYPE_TTL_MS);
    setDrawerWidth(computeDrawerWidth());
    setIsDrawerOpen(true);

    // ดึงเลขจริงจาก backend
    fetchOrderPreview(item);
  };

  const handleFormChange = (field, value) => {
    setManualForm((prev) => ({ ...prev, [field]: value }));
  };

  const buildCustomerAddress = (cust) =>
    [
      cust?.address || "",
      cust?.subdistrict ? `แขวง/ตำบล ${cust.subdistrict}` : "",
      cust?.district ? `เขต/อำเภอ ${cust.district}` : "",
      cust?.province ? `จังหวัด ${cust.province}` : "",
      cust?.zipcode || "",
    ]
      .filter(Boolean)
      .join(" ");

  const handleCustomerSelect = (customerId) => {
    const selected = customers.find((c) => String(c.id) === String(customerId));
    if (!selected) {
      setManualForm((prev) => ({
        ...prev,
        customerId: "",
        customerTaxId: "",
        customerAddress: "",
        customer: "",
      }));
      return;
    }
    const fullAddress = buildCustomerAddress(selected);

    setManualForm((prev) => ({
      ...prev,
      customerId: selected.id,
      customer: selected.name || "",
      customerTaxId: selected.tax_id || "",
      customerAddress: fullAddress,
    }));
  };

  useEffect(() => {
    if (!manualForm.customerId || customers.length === 0) return;
    const selected = customers.find(
      (c) => String(c.id) === String(manualForm.customerId)
    );
    if (!selected) return;
    const fullAddress = buildCustomerAddress(selected);
    const nextTax = selected.tax_id || "";
    const nextName = selected.name || "";

    // เติมอัตโนมัติเฉพาะตอนช่องยังว่าง ไม่ทับค่าที่ผู้ใช้แก้เองแล้ว
    const shouldFillName = !manualForm.customer;
    const shouldFillTax = !manualForm.customerTaxId;
    const shouldFillAddr = !manualForm.customerAddress;
    if (!shouldFillName && !shouldFillTax && !shouldFillAddr) return;

    setManualForm((prev) => ({
      ...prev,
      customer: shouldFillName ? nextName : prev.customer,
      customerTaxId: shouldFillTax ? nextTax : prev.customerTaxId,
      customerAddress: shouldFillAddr ? fullAddress : prev.customerAddress,
    }));
  }, [
    manualForm.customerId,
    manualForm.customer,
    manualForm.customerTaxId,
    manualForm.customerAddress,
    customers,
  ]);

  const handleLineChange = (idx, field, value) => {
    setLineItems((prev) => {
      const list =
        prev && prev.length > 0 ? [...prev] : [{ ...regisBlankItem }];
      list[idx] = { ...list[idx], [field]: value };
      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
      return list;
    });
  };

  const handleSelectCatalog = (idx, code) => {
    const catalogItem = itemCatalog.find((it) => it.code === code);
    setLineItems((prev) => {
      const list =
        prev && prev.length > 0 ? [...prev] : [{ ...regisBlankItem }];

      if (!catalogItem) {
        list[idx] = { ...list[idx], product_code: code };
        cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
        return list;
      }

      list[idx] = {
        ...list[idx],
        product_code: catalogItem.code,
        description: catalogItem.name,
        unit_price:
          list[idx].unit_price && list[idx].unit_price > 0
            ? list[idx].unit_price
            : catalogItem.default_price || 0,
      };
      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
      return list;
    });
  };

  const handleAddRow = () => {
    setLineItems((prev) => {
      const next = [...(prev || []), { ...regisBlankItem }];
      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, next);
      return next;
    });
  };

  const confirmDelete = async () => {
    try {
      const Swal = (await import("sweetalert2")).default;
      const result = await Swal.fire({
        title: "ลบรายการ?",
        text: "ยืนยันลบรายการสินค้า/บริการนี้",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "ลบ",
        cancelButtonText: "ยกเลิก",
        confirmButtonColor: "#dc2626",
      });
      return result.isConfirmed;
    } catch (e) {
      return window.confirm("ยืนยันลบรายการนี้?");
    }
  };

  const handleRemoveRow = (idx) => {
    setLineItems((prev) => {
      if (!prev || prev.length <= 1) return prev;
      const next = prev.filter((_, i) => i !== idx);
      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, next);
      return next;
    });
  };

  const handleFormClear = () => {
    setManualForm({
      orderNo: "",
      customer: "",
      purpose: "",
      dueDate: "",
      smeCompanyId: "",
      customerId: "",
      customerTaxId: "",
      customerAddress: "",
    });
    setLineItems([]);
    setFormErrors([]);
  };

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
  };

  // --- Validation ---
  const validateForm = () => {
    const errors = [];
    if (!selectedType) {
      errors.push("กรุณาเลือกประเภทงานทะเบียน");
    }
    if (!manualForm.smeCompanyId) {
      errors.push("กรุณาเลือกบริษัทเจ้าของงาน");
    }
    if (!manualForm.customerId) {
      errors.push("กรุณาเลือกลูกค้า");
    }
    if (!manualForm.purpose) {
      errors.push("กรุณากรอก Purpose / งาน");
    }

    const rawItems = (lineItems || []).map((it) => ({
      ...it,
      quantity: Number(it.quantity || 0),
      unit_price: Number(it.unit_price || 0),
    }));

    const cleanedItems = rawItems.filter(
      (it) =>
        it &&
        (it.product_code ||
          (it.quantity && it.quantity > 0) ||
          (it.unit_price && it.unit_price > 0))
    );

    if (cleanedItems.length === 0) {
      errors.push("กรุณาเลือกรายการสินค้า/บริการอย่างน้อย 1 รายการ");
    } else {
      cleanedItems.forEach((it, idx) => {
        if (!it.product_code) {
          errors.push(`แถวที่ ${idx + 1}: กรุณาเลือกรหัสสินค้า/บัญชี`);
        }
        if (!it.quantity || it.quantity <= 0) {
          errors.push(`แถวที่ ${idx + 1}: จำนวนต้องมากกว่า 0`);
        }
      });
    }

    return { errors, cleanedItems };
  };

  // --- Save จริงไป backend ---
  const handleFormSave = async () => {
    try {
      const { errors, cleanedItems } = validateForm();
      if (errors.length > 0) {
        setFormErrors(errors);
        alert(errors[0]);
        return;
      }

      setFormErrors([]);
      setSaving(true);

      // NOTE: payload ยังส่งเหมือนเดิม (ไม่ส่ง VAT/WHT ออกไป)
      const payload = {
        sme_company_id: Number(manualForm.smeCompanyId),
        regis_type: selectedType.id,
        customer_id: Number(manualForm.customerId),
        project_name: manualForm.purpose || null,
        invoice_status: "no_invoice",
        prepared_by: null,
        date_finish: manualForm.dueDate || null,
        items: cleanedItems.map((it) => ({
          product_code: it.product_code,
          quantity: Number(it.quantity) || 1,
          amount: Number(it.unit_price) || 0,
          description: it.description || "",
          // ถ้า backend รองรับในอนาคต ค่อยเพิ่ม field VAT/WHT/discount ตรงนี้ได้
        })),
      };

      const res = await axios.post(`${apiBase}/api/regis`, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      console.log("SAVE RESULT =>", res.data);
      alert("บันทึกงานทะเบียนสำเร็จ");

      setManualForm((prev) => ({
        ...prev,
        purpose: "",
        dueDate: "",
      }));
      setLineItems([]);
      setIsDrawerOpen(false);
    } catch (err) {
      console.error("Save error:", err);
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "เกิดข้อผิดพลาดระหว่างบันทึก";
      alert(msg);
      setFormErrors([msg]);
    } finally {
      setSaving(false);
    }
  };

  // สรุปยอดจาก lineItems ใช้ใน UI
  const summary = useMemo(() => calcSummary(lineItems || []), [lineItems]);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #f9fafb 0%, #eef2ff 100%)",
        padding: "24px",
      }}
    >
      <style>{`
        .regis-container { max-width: 1080px; margin: 0 auto; }
        .regis-header { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; color: #111827; }
        .regis-title { font-size: 28px; font-weight: 700; letter-spacing: -0.02em; }
        .regis-subtitle { color: #4b5563; }

        .regis-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 18px; }
        .regis-card {
          position: relative;
          overflow: hidden;
          background: linear-gradient(140deg, #ffffff 0%, #f7f8ff 60%, #f0f4ff 100%);
          border-radius: 16px;
          padding: 16px 18px;
          min-height: 110px;
          display: flex;
          align-items: flex-end;
          box-shadow: 0 12px 30px rgba(15, 23, 42, 0.12);
          border: 1px solid rgba(79, 70, 229, 0.08);
          transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
          cursor: pointer;
        }
        .regis-card::before {
          content: "";
          position: absolute;
          inset: -40% auto auto -40%;
          width: 90px;
          height: 90px;
          background: radial-gradient(circle, rgba(79, 70, 229, 0.08), transparent 60%);
          transform: rotate(8deg);
          pointer-events: none;
        }
        .regis-card:hover {
          transform: translateY(-3px) scale(1.003);
          box-shadow: 0 12px 30px rgba(79, 70, 229, 0.12);
          border-color: rgba(99, 102, 241, 0.16);
        }
        .regis-card.selected {
          border-color: #7c3aed;
          box-shadow: 0 14px 40px rgba(124, 58, 237, 0.16);
        }
        .regis-name { margin-top: 4px; font-size: 18px; font-weight: 800; color: #0f172a; letter-spacing: -0.01em; }
        .regis-empty, .regis-error, .regis-loading { background: #fff; border: 1px dashed #d1d5db; padding: 24px; border-radius: 12px; text-align: center; color: #4b5563; }
        .regis-spinner { width: 28px; height: 28px; border: 3px solid #e5e7eb; border-top-color: #4f46e5; border-radius: 50%; margin: 0 auto 12px; animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        .regis-drawer-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15,23,42,0.35);
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.2s ease;
          z-index: 40;
        }
        .regis-drawer-backdrop.open {
          opacity: 1;
          pointer-events: auto;
        }

        .regis-drawer {
          position: fixed;
          top: 0;
          right: 0;
          height: 100vh;
          width: 100%;
          max-width: 1200px;
          background: #f9fafb;
          box-shadow: -12px 0 40px rgba(15,23,42,0.20);
          transform: translateX(100%);
          transition: transform 0.25s ease-out;
          z-index: 50;
          display: flex;
          flex-direction: column;
          padding: 20px;
          box-sizing: border-box;
        }
        .regis-drawer.open {
          transform: translateX(0);
        }

        .regis-drawer-resizer {
          position: absolute;
          top: 0;
          bottom: 0;
          left: -6px;
          width: 12px;
          cursor: ew-resize;
          z-index: 60;
        }

        @media (max-width: 640px) {
          .regis-drawer {
            max-width: 100%;
            height: 100vh;
          }
        }

        .manual-panel { background: #ffffff; border-radius: 16px; padding: 18px; border: 1px solid #e5e7eb; box-shadow: 0 10px 30px rgba(15,23,42,0.08); height: 100%; overflow-y: auto; }
        .manual-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
        .manual-title { font-weight: 700; font-size: 18px; color: #111827; }

        .manual-chip { padding: 6px 12px; border-radius: 999px; background: #eef2ff; color: #4338ca; font-weight: 700; }
        .manual-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }

        .manual-grid.three-cols { grid-template-columns: repeat(3, minmax(220px, 1fr)); gap: 16px; }
        .manual-grid.tax-row { grid-template-columns: 1fr 2fr; gap: 16px; align-items: start; }
        .manual-row { margin-bottom: 12px; }
        .manual-field { display: flex; flex-direction: column; gap: 6px; }
        .manual-label { font-weight: 600; color: #374151; }
        .manual-input { padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 10px; background: #f9fafb; transition: border-color 0.2s ease, background 0.2s ease; }
        .manual-input:focus { outline: none; border-color: #4338ca; background: #ffffff; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .manual-select { padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 10px; background: #ffffff; }
        .manual-actions { margin-top: 14px; display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
        .btn-primary { background: #4338ca; color: #ffffff; border: none; border-radius: 10px; padding: 10px 14px; font-weight: 700; cursor: pointer; transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.2s ease; }
        .btn-primary:hover { background: #3730a3; transform: translateY(-1px); box-shadow: 0 10px 20px rgba(55,48,163,0.18); }
        .btn-primary:disabled { opacity: 0.6; cursor: default; box-shadow: none; transform: none; }
        .btn-secondary { background: #e5e7eb; color: #111827; border: none; border-radius: 10px; padding: 10px 14px; font-weight: 700; cursor: pointer; transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.2s ease; }
        .btn-secondary:hover { background: #d1d5db; transform: translateY(-1px); box-shadow: 0 8px 18px rgba(15,23,42,0.12); }

        .items-table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        .items-table th, .items-table td { border: 1px solid #e5e7eb; padding: 10px; }
        .items-table th { background: #f3f4f6; text-align: left; font-weight: 700; }

        /* กล่องสรุปยอดรวมใต้ตาราง (เหมือน style Invoice) */
        .items-summary {
          margin-top: 10px;
          display: flex;
          justify-content: flex-end;
        }
        .items-summary-box {
          min-width: 260px;
          max-width: 320px;
          background: #f9fafb;
          border-radius: 12px;
          border: 1px solid #e5e7eb;
          padding: 10px 14px;
          font-size: 13px;
          color: #111827;
          box-shadow: 0 6px 18px rgba(15,23,42,0.04);
        }
        .items-summary-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 4px;
        }
        .items-summary-row span:last-child {
          font-variant-numeric: tabular-nums;
        }
        .items-summary-row.net {
          margin-top: 4px;
          padding-top: 4px;
          border-top: 1px dashed #e5e7eb;
          font-weight: 700;
          color: #047857;
        }

        .drawer-close-btn {
          border: none;
          background: transparent;
          cursor: pointer;
          font-size: 18px;
          padding: 4px 8px;
          border-radius: 999px;
        }

        .error-list {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
          padding: 10px 12px;
          border-radius: 10px;
          margin-bottom: 10px;
          font-size: 13px;
        }
        .error-list ul { padding-left: 18px; margin: 4px 0 0; }
        .error-list li { margin-bottom: 2px; }

        .items-actions-row {
          margin-top: 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .btn-link {
          border: none;
          background: transparent;
          color: #4f46e5;
          padding: 4px 0;
          cursor: pointer;
          font-size: 13px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .btn-link .icon-trash {
          width: 22px;
          height: 22px;
          stroke: #dc2626; /* red */
          stroke-width: 2;
          fill: none;
        }
        .btn-link:hover .icon-trash { stroke: #b91c1c; }

        @media (max-width: 600px) { .regis-title { font-size: 24px; } }
      `}</style>

      <div className="regis-container">
        <header className="regis-header">
          <div className="regis-title">งานทะเบียน</div>
          <div className="regis-subtitle">เลือกหมวดหมู่งานทะเบียน</div>
        </header>

        {loading && (
          <div className="regis-loading">
            <div className="regis-spinner" />
            กำลังโหลดข้อมูล...
          </div>
        )}

        {!loading && error && (
          <div className="regis-error">ไม่สามารถโหลดข้อมูลได้: {error}</div>
        )}

        {!loading && !error && types.length === 0 && (
          <div className="regis-empty">ไม่พบข้อมูลประเภทรายการ</div>
        )}

        {!loading && !error && types.length > 0 && (
          <div className="regis-grid">
            {types.map((item) => (
              <div
                className={`regis-card ${selectedType?.id === item.id ? "selected" : ""
                  }`}
                key={item.id || item.type_code}
                onClick={() => handleSelectType(item)}
              >
                <div className="regis-name">{item.type_name || "Untitled"}</div>
              </div>
            ))}
          </div>
        )}

        {selectedType && (
          <>
            <div
              className={`regis-drawer-backdrop ${isDrawerOpen ? "open" : ""
                }`}
              onClick={handleCloseDrawer}
            />
            <aside
              className={`regis-drawer ${isDrawerOpen ? "open" : ""}`}
              style={{ maxWidth: `${drawerWidth}px` }}
            >
              <div
                className="regis-drawer-resizer"
                onMouseDown={handleResizeMouseDown}
              />

              <div className="manual-panel">
                <div className="manual-header">
                  <div>
                    <div className="manual-title">กรอกข้อมูลงานทะเบียน</div>
                    <div
                      style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}
                    >
                      เลือก:{" "}
                      {selectedType.type_name || selectedType.type_code}
                    </div>
                  </div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <span className="manual-chip">
                      {selectedType?.type_name ||
                        selectedType?.type_code ||
                        ""}
                    </span>
                    <button
                      type="button"
                      className="drawer-close-btn"
                      onClick={handleCloseDrawer}
                      aria-label="Close"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {formErrors.length > 0 && (
                  <div className="error-list">
                    <div>กรุณาตรวจสอบข้อมูลต่อไปนี้:</div>
                    <ul>
                      {formErrors.slice(0, 5).map((msg, idx) => (
                        <li key={idx}>{msg}</li>
                      ))}
                      {formErrors.length > 5 && (
                        <li>...และข้อผิดพลาดอื่นๆ อีก</li>
                      )}
                    </ul>
                  </div>
                )}

                {/* Row 1 */}
                <div className="manual-grid manual-row">
                  <label className="manual-field">
                    <span className="manual-label">Order No.</span>
                    <input
                      className="manual-input"
                      value={manualForm.orderNo}
                      onChange={(e) =>
                        handleFormChange("orderNo", e.target.value)
                      }
                      placeholder="RD-YYMM-xxxx (ระบบจริง gen อัตโนมัติ)"
                      disabled
                    />
                  </label>
                  <label className="manual-field">
                    <span className="manual-label">บริษัท SME</span>
                    <select
                      className="manual-select"
                      value={manualForm.smeCompanyId}
                      onChange={(e) =>
                        handleFormChange("smeCompanyId", e.target.value)
                      }
                    >
                      <option value="">เลือกบริษัท</option>
                      {companies.map((c) => {
                        const label = [
                          c.name || c.company_name || c.sme_company_name || "-",
                          c.taxId || c.tax_id ? `| ${c.taxId || c.tax_id}` : "",
                          c.branch ? `(${c.branch})` : "",
                        ]
                          .join(" ")
                          .trim();
                        return (
                          <option
                            key={c.id || c.company_id}
                            value={`${c.id || c.company_id || ""}`}
                          >
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label className="manual-field">
                    <span className="manual-label">ชื่อโปรเจ็ค</span>
                    <input
                      className="manual-input"
                      value={manualForm.purpose}
                      onChange={(e) =>
                        handleFormChange("purpose", e.target.value)
                      }
                      placeholder="เช่น ต่ออายุ / ยื่นขอใหม่"
                    />
                  </label>
                </div>

                {/* Row 2 */}
                <div className="manual-grid three-cols manual-row">
                  <label className="manual-field">
                    <span className="manual-label">ลูกค้า</span>
                    <select
                      className="manual-select"
                      value={manualForm.customerId}
                      onChange={(e) => handleCustomerSelect(e.target.value)}
                    >
                      <option value="">เลือกจากรายชื่อลูกค้า</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.code ? `(${c.code})` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="manual-field">
                    <span className="manual-label">ระหว่างวัน</span>
                    <input
                      type="date"
                      className="manual-input"
                      value={manualForm.dueDate}
                      onChange={(e) =>
                        handleFormChange("dueDate", e.target.value)
                      }
                    />
                  </label>
                  <div />
                </div>

                {/* Row 3 */}
                <div className="manual-grid tax-row manual-row">
                  <label className="manual-field">
                    <span className="manual-label">เลขผู้เสียภาษี</span>
                    <input
                      className="manual-input"
                      value={manualForm.customerTaxId}
                      onChange={(e) =>
                        handleFormChange("customerTaxId", e.target.value)
                      }
                      placeholder="เช่น 0105556789012"
                    />
                  </label>
                  <label className="manual-field">
                    <span className="manual-label">ที่อยู่ลูกค้า</span>
                    <textarea
                      rows={2}
                      className="manual-input"
                      value={manualForm.customerAddress}
                      onChange={(e) =>
                        handleFormChange("customerAddress", e.target.value)
                      }
                      placeholder="เลขที่... แขวง/ตำบล... เขต/อำเภอ... จังหวัด... รหัสไปรษณีย์..."
                    />
                  </label>
                </div>

                {/* Items */}
                <div style={{ marginTop: "8px" }}>
                  <div className="manual-title" style={{ fontSize: "16px" }}>
                    รายการสินค้า/บริการ
                  </div>
                  <table className="items-table">
                    <thead>
                      <tr>
                        <th style={{ width: "4rem" }}>#</th>
                        <th style={{ width: "26%" }}>สินค้า/บัญชี</th>
                        <th style={{ width: "10%" }}>จำนวน</th>
                        <th style={{ width: "12%" }}>ราคา/หน่วย</th>
                        <th style={{ width: "10%" }}>ส่วนลด</th>
                        <th style={{ width: "10%" }}>WHT</th>
                        <th style={{ width: "10%" }}>WHT ค่า</th>
                        <th style={{ width: "10%" }}>VAT (%)</th>
                        <th style={{ width: "18%" }}>หมายเหตุ</th>
                        <th style={{ width: "8%" }}>ลบ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(lineItems.length > 0
                        ? lineItems
                        : [{ ...regisBlankItem }]
                      ).map((row, idx, arr) => (
                        <tr key={idx}>
                          {/* ลำดับ */}
                          <td style={{ textAlign: "center" }}>{idx + 1}</td>

                          {/* สินค้า/บัญชี + รายละเอียด */}
                          <td>
                            <select
                              value={row.product_code}
                              onChange={(e) =>
                                handleSelectCatalog(idx, e.target.value)
                              }
                            >
                              <option value="">เลือกสินค้า/บริการ</option>
                              {itemCatalog.map((it) => (
                                <option key={it.code} value={it.code}>
                                  {it.code} {it.name ? `- ${it.name}` : ""}
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              style={{ marginTop: 4, width: "100%" }}
                              placeholder="รายละเอียด..."
                              value={row.description || ""}
                              onChange={(e) =>
                                handleLineChange(
                                  idx,
                                  "description",
                                  e.target.value
                                )
                              }
                            />
                          </td>

                          {/* จำนวน */}
                          <td>
                            <input
                              type="number"
                              min="0"
                              value={row.quantity}
                              onChange={(e) =>
                                handleLineChange(
                                  idx,
                                  "quantity",
                                  Number(e.target.value) || 0
                                )
                              }
                            />
                          </td>

                          {/* ราคา/หน่วย */}
                          <td>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={row.unit_price}
                              onChange={(e) =>
                                handleLineChange(
                                  idx,
                                  "unit_price",
                                  Number(e.target.value) || 0
                                )
                              }
                            />
                          </td>

                          {/* ส่วนลด */}
                          <td>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={row.item_discount}
                              onChange={(e) =>
                                handleLineChange(
                                  idx,
                                  "item_discount",
                                  Number(e.target.value) || 0
                                )
                              }
                            />
                          </td>

                          {/* WHT mode */}
                          <td>
                            <select
                              value={row.item_wht_mode}
                              onChange={(e) =>
                                handleLineChange(
                                  idx,
                                  "item_wht_mode",
                                  e.target.value
                                )
                              }
                            >
                              <option value="none">ไม่มี</option>
                              <option value="percent">%</option>
                              <option value="amount">จำนวนเงิน</option>
                            </select>
                          </td>

                          {/* WHT value */}
                          <td>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={row.item_wht_value}
                              onChange={(e) =>
                                handleLineChange(
                                  idx,
                                  "item_wht_value",
                                  Number(e.target.value) || 0
                                )
                              }
                              disabled={row.item_wht_mode === "none"}
                            />
                          </td>

                          {/* VAT percent */}
                          <td>
                            <select
                              value={row.item_vat_percent}
                              onChange={(e) =>
                                handleLineChange(
                                  idx,
                                  "item_vat_percent",
                                  Number(e.target.value) || 0
                                )
                              }
                            >
                              <option value={0}>0</option>
                              <option value={7}>7</option>
                              {/* ถ้ามี rate อื่นก็เพิ่มได้ */}
                            </select>
                          </td>

                          {/* หมายเหตุ */}
                          <td>
                            <input
                              type="text"
                              value={row.remark || ""}
                              onChange={(e) =>
                                handleLineChange(
                                  idx,
                                  "remark",
                                  e.target.value
                                )
                              }
                            />
                          </td>

                          {/* ปุ่มลบ */}
                          <td style={{ textAlign: "center" }}>
                            {arr.length > 1 && (
                              <button
                                type="button"
                                className="btn-link"
                                onClick={() =>
                                  confirmDelete().then(
                                    (ok) => ok && handleRemoveRow(idx)
                                  )
                                }
                              >
                                ลบ
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* กล่องสรุปยอดรวมเหมือน Invoice */}
                  <div className="items-summary">
                    <div className="items-summary-box">
                      <div className="items-summary-row">
                        <span>รวมเป็นเงิน</span>
                        <span>
                          {summary.subtotal.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="items-summary-row">
                        <span>VAT</span>
                        <span>
                          {summary.vat.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="items-summary-row">
                        <span>หัก ณ ที่จ่าย</span>
                        <span>
                          {summary.wht.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="items-summary-row net">
                        <span>ยอดสุทธิ</span>
                        <span>
                          {summary.total.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="items-actions-row">
                    <button
                      type="button"
                      className="btn-link"
                      onClick={handleAddRow}
                    >
                      + เพิ่มแถวสินค้า/บริการ
                    </button>
                    <div />
                  </div>
                </div>

                <div className="manual-actions">
                  <button
                    className="btn-secondary"
                    type="button"
                    onClick={handleFormClear}
                    disabled={saving}
                  >
                    เคลียร์ฟอร์ม
                  </button>
                  <button
                    className="btn-primary"
                    type="button"
                    onClick={handleFormSave}
                    disabled={saving}
                  >
                    {saving ? "กำลังบันทึก..." : "บันทึก"}
                  </button>
                </div>
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
