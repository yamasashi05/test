import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";

const SELECTED_TYPE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LINE_ITEMS_CACHE_KEY = "regis_lineitems_draft";

const whtModes = [
  { value: "none", label: "ไม่มี" },
  { value: "percent", label: "%" },
  { value: "amount", label: "จำนวนเงิน" },
];

const baseVatRates = ["0", "7"];

const BLANK_LINE_ITEM = {
  id: null,
  product_code: "",
  description: "",
  quantity: 1,
  unit_price: 0,
  item_discount: 0,
  item_wht_mode: "none",
  item_wht_value: 0,
  item_vat_percent: 7,
  remark: "",
};

const normalizeLineItem = (item = {}) => {
  const qty = Number(item.quantity ?? 1) || 1;
  const unit = Number(item.unit_price ?? item.amount ?? 0) || 0;
  const disc = Number(item.item_discount ?? 0) || 0;
  const whtVal = Number(item.item_wht_value ?? 0) || 0;
  const vatPercent =
    item.item_vat_percent !== undefined && item.item_vat_percent !== null
      ? Number(item.item_vat_percent)
      : 7;

  return {
    ...BLANK_LINE_ITEM,
    ...item,
    quantity: qty,
    unit_price: unit,
    item_discount: disc,
    item_wht_value: whtVal,
    item_vat_percent: vatPercent,
  };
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

const buildAddressFromRegisRow = (row) =>
  [
    row.address || "",
    row.subdistrict ? `แขวง/ตำบล ${row.subdistrict}` : "",
    row.district ? `เขต/อำเภอ ${row.district}` : "",
    row.province ? `จังหวัด ${row.province}` : "",
    row.zipcode || "",
  ]
    .filter(Boolean)
    .join(" ");

export default function Registration() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedType, setSelectedType] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [itemCatalog, setItemCatalog] = useState([]);
  const [lineItems, setLineItems] = useState([]);
  const [billDiscount, setBillDiscount] = useState(0);
  const [isItemsModalOpen, setItemsModalOpen] = useState(false);
  const [activePreviewIndex, setActivePreviewIndex] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerWidth, setDrawerWidth] = useState(520);
  const isResizingRef = useRef(false);
  const [, setLoadingPreview] = useState(false);
  const [, setSelectedRegisId] = useState(null);
  const [regisList, setRegisList] = useState([]);
  const [allRegis, setAllRegis] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState([]);
  // ✅ Filter state
  const [filterType, setFilterType] = useState(""); // เลือกประเภทงาน
  const [filterCustomer, setFilterCustomer] = useState(""); // ค้นหาชื่อลูกค้า
  const [filterOrderNo, setFilterOrderNo] = useState(""); // ค้นหา Order No.
  const [filterCompany, setFilterCompany] = useState(""); // ค้นหา SME Company
  const [showCustomerList, setShowCustomerList] = useState(false);
  const [showCompanyList, setShowCompanyList] = useState(false);
  const [filterPurpose, setFilterPurpose] = useState(""); // ค้นหาโปรเจ็กต์/งาน
  const [filterDateFrom, setFilterDateFrom] = useState(""); // วันที่เริ่มต้น
  const [filterDateTo, setFilterDateTo] = useState(""); // วันที่สิ้นสุด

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
        // ignore
      }
    };
    return { load, save };
  }, []);

  const storedSelectedTypeRef = useRef(
    cacheHelpers.load("regis_selected_type")
  );

  const computeDrawerWidth = useCallback(() => {
    if (typeof window === "undefined") return 520;
    if (window.innerWidth < 640) return window.innerWidth;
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
      }
    },
    [apiBase, token]
  );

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
  }, [apiBase, token, cacheHelpers]);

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
                row.amount ||
                  row.unit_price ||
                  row.price ||
                  row.default_price ||
                  0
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

  useEffect(() => {
    const fetchItems = async () => {
      if (!apiBase) return;
      const draft = cacheHelpers.load(LINE_ITEMS_CACHE_KEY);
      const hasDraft = Array.isArray(draft) && draft.length > 0;
      if (hasDraft) {
        setLineItems(draft.map((it) => normalizeLineItem(it)));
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
        const normalizedItems = list.map((row) =>
          normalizeLineItem({
            id: row.id,
            product_code: row.product_code || "",
            description: row.description || "",
            unit_price: Number(row.amount || row.unit_price || 0) || 0,
            quantity: Number(row.quantity || 1) || 1,
          })
        );

        if (!hasDraft) {
          setLineItems(normalizedItems);
        }

        setItemCatalog((prev) => {
          if (prev.length > 0) return prev;
          const fallbackCatalog = normalizedItems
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
        if (!hasDraft) setLineItems([]);
      }
    };
    fetchItems();
  }, [apiBase, token, cacheHelpers]);

  const handleSelectType = (item) => {
    setSelectedType(item);

    const placeholder = formatOrderNo(item);
    const nextForm = {
      orderNo: placeholder,
      customer: "",
      purpose: "",
      dueDate: "",
      smeCompanyId: "",
      customerId: "",
      customerTaxId: "",
      customerAddress: "",
    };

    setManualForm(nextForm);

    const freshItems = [normalizeLineItem()];
    setLineItems(freshItems);
    cacheHelpers.save(LINE_ITEMS_CACHE_KEY, freshItems);

    setBillDiscount(0);
    setFormErrors([]);

    storedSelectedTypeRef.current = item;
    cacheHelpers.save("regis_selected_type", item, SELECTED_TYPE_TTL_MS);

    setDrawerWidth(computeDrawerWidth());
    setIsDrawerOpen(true);
    fetchOrderPreview(item);
  };

  const handlePickRegisFromPreview = (entry) => {
    setSelectedRegisId(entry.id || null);

    setManualForm((prev) => ({
      ...prev,
      ...entry.form,
    }));

    if (entry.items && entry.items.length > 0) {
      setLineItems(entry.items.map((it) => normalizeLineItem(it)));
    }
  };

  const handleFormChange = (field, value) => {
    setManualForm((prev) => ({ ...prev, [field]: value }));
  };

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

  useEffect(() => {
    const fetchAllRegis = async () => {
      if (!apiBase) return;
      try {
        const res = await axios.get(`${apiBase}/api/regis`, {
          params: { include_items: 1 },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
          ? payload
          : [];

        setAllRegis(list);
      } catch (err) {
        console.error("Failed to load all regis:", err);
        setAllRegis([]);
      }
    };

    fetchAllRegis();
  }, [apiBase, token]);

  const handleLineChange = (idx, field, value) => {
    setLineItems((prev) => {
      const list =
        prev && prev.length > 0
          ? prev.map((it) => normalizeLineItem(it))
          : [normalizeLineItem()];
      list[idx] = normalizeLineItem({ ...list[idx], [field]: value });
      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
      return list;
    });
  };

  const handleSelectCatalog = (idx, code) => {
    const catalogItem = itemCatalog.find((it) => it.code === code);
    setLineItems((prev) => {
      const list =
        prev && prev.length > 0
          ? prev.map((it) => normalizeLineItem(it))
          : [normalizeLineItem()];

      if (!catalogItem) {
        list[idx] = normalizeLineItem({ ...list[idx], product_code: code });
        cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
        return list;
      }

      list[idx] = normalizeLineItem({
        ...list[idx],
        product_code: catalogItem.code,
        description: catalogItem.name,
        unit_price:
          list[idx].unit_price && list[idx].unit_price > 0
            ? list[idx].unit_price
            : catalogItem.default_price || 0,
      });

      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
      return list;
    });
  };

  const handleAddRow = () => {
    setLineItems((prev) => {
      const next = [...(prev || []), normalizeLineItem()];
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
    setBillDiscount(0);
    setFormErrors([]);
  };

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
  };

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

    const rawItems = (lineItems || []).map((it) => normalizeLineItem(it));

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

  const summary = useMemo(() => {
    const items = (lineItems || []).map((it) => normalizeLineItem(it));

    let subtotal = 0;
    let vat = 0;
    let wht = 0;

    for (const it of items) {
      const qty = Number(it.quantity) || 0;
      const price = Number(it.unit_price) || 0;
      const disc = Number(it.item_discount) || 0;

      const base = qty * price - disc;
      subtotal += base;

      const vatPct = Number(it.item_vat_percent || 0);
      vat += base * (vatPct / 100);

      if (it.item_wht_mode === "percent") {
        wht += base * (Number(it.item_wht_value || 0) / 100);
      }
      if (it.item_wht_mode === "amount") {
        wht += Number(it.item_wht_value || 0);
      }
    }

    subtotal = subtotal || 0;
    vat = vat || 0;
    wht = wht || 0;
    const billDisc = Number(billDiscount || 0);
    const afterDiscount = subtotal - billDisc;
    const total = afterDiscount + vat - wht;

    return {
      subtotal,
      vat,
      wht,
      billDiscount: billDisc,
      total,
    };
  }, [lineItems, billDiscount]);

  const previewEntries = useMemo(() => {
    if (!Array.isArray(allRegis) || allRegis.length === 0) return [];

    const baseList = allRegis;

    return baseList.map((row) => {
      const typeObj =
        types.find(
          (t) =>
            String(t.id) === String(row.regis_type) ||
            String(t.id) === String(row.regis_type_id)
        ) ||
        selectedType ||
        null;

      return {
        id: row.regis_id || row.id,
        type: typeObj,
        form: {
          orderNo: row.regis_order_id || row.order_no || "",
          smeCompanyId: String(row.sme_company_id || ""),
          smeCompanyName: row.sme_company_name || "",
          customerId: String(row.customer_id || ""),
          customer: row.customer_name || "",
          customerTaxId: row.tax_id || row.customer_tax_id || "",
          customerAddress: buildAddressFromRegisRow(row),
          purpose: row.project_name || row.project || "",
          dueDate: (row.date_finish || row.due_date || "").slice(0, 10),
        },
        summary: {
          subtotal: Number(row.subtotal || 0),
          billDiscount: Number(row.discount || 0),
          vat: Number(row.vat || 0),
          wht: Number(row.wht || 0),
          total: Number(row.total || 0),
        },
        items: Array.isArray(row.items || row.regis_items)
          ? (row.items || row.regis_items).map((it) =>
              normalizeLineItem({
                id: it.id,
                product_code: it.product_code || "",
                description: it.description || "",
                unit_price: Number(it.amount || it.unit_price || 0) || 0,
                quantity: Number(it.quantity || 1) || 1,
                item_discount: Number(it.item_discount || 0) || 0,
                item_wht_mode: it.item_wht_mode || "none",
                item_wht_value: Number(it.item_wht_value || 0) || 0,
                item_vat_percent: Number(it.item_vat_percent ?? 7),
                remark: it.remark || "",
              })
            )
          : [],
      };
    });
  }, [allRegis, selectedType, types]);

  // ✅ Filter entries ตามประเภท + ชื่อลูกค้า + ข้อมูลอื่นๆ
  const filteredEntries = useMemo(() => {
    return previewEntries.filter((entry) => {
      // Filter ตามประเภท
      if (filterType && String(entry.type?.id) !== String(filterType)) {
        return false;
      }

      // Filter ตามชื่อลูกค้า (case-insensitive)
      if (filterCustomer) {
        const customerName = entry.form.customer || "";
        if (
          !customerName.toLowerCase().includes(filterCustomer.toLowerCase())
        ) {
          return false;
        }
      }

      // Filter ตาม Order No.
      if (filterOrderNo) {
        const orderNo = entry.form.orderNo || "";
        if (!orderNo.toLowerCase().includes(filterOrderNo.toLowerCase())) {
          return false;
        }
      }

      // Filter ตาม SME Company
      if (filterCompany) {
        const company = entry.form.smeCompanyName || "";
        if (!company.toLowerCase().includes(filterCompany.toLowerCase())) {
          return false;
        }
      }

      // Filter ตาม Purpose/Project
      if (filterPurpose) {
        const purpose = entry.form.purpose || "";
        if (!purpose.toLowerCase().includes(filterPurpose.toLowerCase())) {
          return false;
        }
      }

      // Filter ตามวันที่เริ่มต้น
      if (filterDateFrom) {
        const dueDate = entry.form.dueDate || "";
        if (dueDate < filterDateFrom) {
          return false;
        }
      }

      // Filter ตามวันที่สิ้นสุด
      if (filterDateTo) {
        const dueDate = entry.form.dueDate || "";
        if (dueDate > filterDateTo) {
          return false;
        }
      }

      return true;
    });
  }, [
    previewEntries,
    filterType,
    filterCustomer,
    filterOrderNo,
    filterCompany,
    filterPurpose,
    filterDateFrom,
    filterDateTo,
  ]);

  const modalEntry =
    activePreviewIndex !== null && previewEntries[activePreviewIndex]
      ? previewEntries[activePreviewIndex]
      : null;

  const modalSummary = modalEntry?.summary || summary;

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

      const payload = {
        sme_company_id: Number(manualForm.smeCompanyId),
        regis_type: selectedType.id,
        customer_id: Number(manualForm.customerId),
        project_name: manualForm.purpose || null,
        invoice_status: "no_invoice",
        prepared_by: null,
        date_finish: manualForm.dueDate || null,

        subtotal: Number(summary.subtotal.toFixed(2)),
        discount: Number(summary.billDiscount.toFixed(2)),
        vat: Number(summary.vat.toFixed(2)),
        wht: Number(summary.wht.toFixed(2)),
        total: Number(summary.total.toFixed(2)),

        items: cleanedItems.map((it) => ({
          product_code: it.product_code,
          quantity: Number(it.quantity) || 1,
          amount: Number(it.unit_price) || 0,
          description: it.description || "",
          item_discount: Number(it.item_discount) || 0,
          item_wht_mode: it.item_wht_mode || "none",
          item_wht_value: Number(it.item_wht_value) || 0,
          item_vat_percent: Number(it.item_vat_percent) || 0,
          remark: it.remark || "",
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
      setBillDiscount(0);
      setIsDrawerOpen(false);

      try {
        const refreshRes = await axios.get(`${apiBase}/api/regis`, {
          params: { include_items: 1 },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        const refreshPayload = refreshRes.data;
        const refreshList = Array.isArray(refreshPayload?.data)
          ? refreshPayload.data
          : Array.isArray(refreshPayload)
          ? refreshPayload
          : [];

        setAllRegis(refreshList);
      } catch (refreshErr) {
        console.error("Failed to refresh regis list:", refreshErr);
      }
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

  const vatRateOptions = useMemo(() => {
    const set = new Set(baseVatRates);
    (lineItems || []).forEach((it) => {
      if (
        it &&
        it.item_vat_percent !== undefined &&
        it.item_vat_percent !== null
      ) {
        set.add(String(it.item_vat_percent));
      }
    });
    return Array.from(set);
  }, [lineItems]);

  const filteredCustomerOptions = useMemo(() => {
    const keyword = (filterCustomer || "").toLowerCase().trim();
    const list = customers || [];
    if (!keyword) return list;
    return list.filter(
      (c) =>
        (c.name || "").toLowerCase().includes(keyword) ||
        (c.code || "").toLowerCase().includes(keyword)
    );
  }, [customers, filterCustomer]);

  const filteredCompanyOptions = useMemo(() => {
    const keyword = (filterCompany || "").toLowerCase().trim();
    const list = companies || [];
    if (!keyword) return list;
    return list.filter(
      (c) =>
        (c.company_name || c.name || "").toLowerCase().includes(keyword) ||
        (c.code || "").toLowerCase().includes(keyword)
    );
  }, [companies, filterCompany]);

  const handleCustomerSuggestPick = (label) => {
    setFilterCustomer(label);
    setShowCustomerList(false);
  };

  const handleCompanySuggestPick = (label) => {
    setFilterCompany(label);
    setShowCompanyList(false);
  };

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
          transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s.ease;
          cursor: pointer;
        }
        .regis-card:hover {
          transform: translateY(-3px) scale(1.003);
          box-shadow: 0 12px 30px rgba(79, 70, 241, 0.12);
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
          transition: opacity 0.2s.ease;
          z-index: 40;
        }
        .regis-drawer-backdrop.open { opacity: 1; pointer-events: auto; }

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
        .regis-drawer.open { transform: translateX(0); }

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
        .btn-primary { background: #4338ca; color: #ffffff; border: none; border-radius: 10px; padding: 10px 14px; font-weight: 700; cursor: pointer; transition: transform 0.15s.ease, box-shadow 0.15s.ease, background 0.2s.ease; }
        .btn-primary:hover { background: #3730a3; transform: translateY(-1px); box-shadow: 0 10px 20px rgba(55,48,163,0.18); }
        .btn-primary:disabled { opacity: 0.6; cursor: default; box-shadow: none; transform: none; }
        .btn-secondary { background: #e5e7eb; color: #111827; border: none; border-radius: 10px; padding: 10px 14px; font-weight: 700; cursor: pointer; transition: transform 0.15s.ease, box-shadow 0.15s.ease, background 0.2s.ease; }
        .btn-secondary:hover { background: #d1d5db; transform: translateY(-1px); box-shadow: 0 8px 18px rgba(15,23,42,0.12); }

        .items-table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        .items-table th, .items-table td { border: 1px solid #e5e7eb; padding: 8px; font-size: 13px; }
        .items-table th { background: #f3f4f6; text-align: left; font-weight: 700; }
        .items-table input, .items-table select, .items-table textarea {
          width: 100%;
          box-sizing: border-box;
          font-size: 13px;
          padding: 6px 8px;
        }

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

        /* Autocomplete dropdowns */
        .regis-autocomplete { position: relative; display: block; }
        .regis-autocomplete-menu {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          width: 100%;
          max-width: 480px;
          min-width: 240px;
          max-width: min(480px, calc(100vw - 48px));
          z-index: 15;
          background: #0f172a;
          color: #f8fafc;
          border-radius: 12px;
          box-shadow: 0 18px 30px rgba(15, 23, 42, 0.28);
          border: 1px solid rgba(255, 255, 255, 0.06);
          padding: 8px;
          max-height: 260px;
          overflow-y: auto;
        }
        .regis-autocomplete-item {
          width: 100%;
          text-align: left;
          background: transparent;
          border: none;
          color: inherit;
          padding: 10px 12px;
          border-radius: 8px;
          cursor: pointer;
          font-size: 13px;
          transition: background 0.15s ease, color 0.15s ease, transform 0.12s ease;
        }
        .regis-autocomplete-item:hover {
          background: rgba(255, 255, 255, 0.08);
          transform: translateX(2px);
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
          stroke: #dc2626;
          stroke-width: 2;
          fill: none;
        }
        .btn-link:hover .icon-trash { stroke: #b91c1c; }

        .summary-row {
          margin-top: 16px;
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 12px;
        }
        .summary-box {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 10px;
          border-radius: 10px;
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          font-size: 14px;
        }
        .summary-label { color: #4b5563; }
        .summary-value { font-weight: 700; text-align: right; }
        .summary-highlight {
          background: #eef2ff;
          border-color: #c7d2fe;
          color: #4338ca;
        }

        .regis-summary-section { margin-top: 28px; }
        .regis-summary-title { font-weight: 800; color: #111827; font-size: 18px; margin-bottom: 10px; }
        .regis-summary-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(460px, 1fr));
          gap: 18px;
          width: 100%;
          max-width: 100%;
          margin: 0 auto;
          justify-items: start;
          justify-content: start;
        }
        .regis-summary-card {
          background: linear-gradient(135deg, #ffffff 0%, #eef2ff 60%, #e0e7ff 100%);
          border: 1px solid #c7d2fe;
          border-radius: 18px;
          padding: 18px;
          box-shadow: 0 18px 36px rgba(79, 70, 229, 0.18);
          display: flex;
          flex-direction: column;
          gap: 12px;
          cursor: pointer;
          transition: transform 0.15s.ease, box-shadow 0.15s.ease, border-color 0.15s.ease;
          width: 100%;
          max-width: 680px;
        }
        .regis-summary-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 22px 44px rgba(79, 70, 229, 0.24);
          border-color: #8b5cf6;
        }
        .regis-summary-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 12px;
          background: linear-gradient(135deg, #c7d2fe, #a5b4fc);
          color: #312e81;
          font-weight: 700;
          font-size: 12px;
          box-shadow: 0 6px 14px rgba(79,70,229,0.18);
        }
        .regis-summary-block {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px 16px;
          background: #f7f8ff;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 12px;
        }
        @media (max-width: 640px) {
          .regis-summary-block { grid-template-columns: 1fr; }
          .regis-summary-grid { grid-template-columns: 1fr; }
        }
        .regis-summary-row { display: flex; flex-direction: column; gap: 4px; font-size: 13px; }
        .regis-summary-label { color: #6b7280; font-weight: 600; }
        .regis-summary-value { color: #111827; font-weight: 700; }
        .regis-summary-footer {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
          gap: 8px;
        }
        .regis-summary-chip {
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          padding: 8px 10px;
          background: #f9fafb;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 13px;
        }
        .regis-summary-chip strong { color: #111827; }
        .regis-summary-chip.total {
          background: #eef2ff;
          border-color: #c7d2fe;
          color: #4338ca;
          font-weight: 800;
        }

        .regis-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(17, 24, 39, 0.55);
          z-index: 999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .regis-modal {
          width: min(1100px, 100%);
          max-height: 90vh;
          background: #ffffff;
          border-radius: 16px;
          box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .regis-modal-header {
          padding: 14px 16px;
          border-bottom: 1px solid #e5e7eb;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .regis-modal-body {
          padding: 14px 16px;
          overflow: auto;
        }
        .regis-modal-close {
          border: none;
          background: #f3f4f6;
          border-radius: 999px;
          padding: 6px 10px;
          cursor: pointer;
          font-weight: 700;
          color: #111827;
        }
        .regis-modal-close:hover { background: #e5e7eb; }
        .regis-summary-table { width: 100%; border-collapse: collapse; }
        .regis-summary-table th,
        .regis-summary-table td { border: 1px solid #e5e7eb; padding: 6px 8px; font-size: 12px; }
        .regis-summary-table th { background: #f3f4f6; font-weight: 700; color: #374151; }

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
                className={`regis-card ${
                  selectedType?.id === item.id ? "selected" : ""
                }`}
                key={item.id || item.type_code}
                onClick={() => handleSelectType(item)}
              >
                <div className="regis-name">{item.type_name || "Untitled"}</div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-2 d-flex justify-content-end">
          <a
            href={`/registration-paper/1`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-success btn-sm"
          >
            {/* ⭐ เปลี่ยนเป็น id ที่ต้องการดู */}
            ดูเอกสาร (Paper)
          </a>
        </div>

        {/* === สรุปงานทะเบียนทั้งหมด / ตามหมวดที่เลือก === */}
        {previewEntries.length > 0 && (
          <section className="regis-summary-section">
            <h6 className="regis-summary-title">
              {selectedType
                ? "งานทะเบียนของหมวดนี้"
                : "งานทะเบียนทั้งหมดในระบบ"}
            </h6>

            {/* ✅ Filter Section - Advanced */}
              <div
                style={{
                  width: "100%",
                  marginBottom: "20px",
                  padding: "20px",
                  background: "linear-gradient(135deg, #eef2ff 0%, #e0e7ff 60%, #dbeafe 100%)",
                  borderRadius: "14px",
                  border: "1px solid #c7d2fe",
                  boxShadow: "0 10px 30px rgba(79, 70, 229, 0.16)",
                }}
              >
              {/* Row 1: Type + Customer + OrderNo */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1.5fr 1.5fr",
                  gap: "14px",
                  marginBottom: "14px",
                }}
              >
                <div className="regis-autocomplete">
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    ประเภทงาน
                  </label>
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  >
                    <option value="">-- ทั้งหมด --</option>
                    {types.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.type_name || t.type_code}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="regis-autocomplete">
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    🔍 ชื่อลูกค้า
                  </label>
                  <input
                    type="text"
                    placeholder="ค้นหาลูกค้า..."
                    value={filterCustomer}
                    onChange={(e) => {
                      setFilterCustomer(e.target.value);
                      setShowCustomerList(true);
                    }}
                    onFocus={() => setShowCustomerList(true)}
                    onBlur={() => setTimeout(() => setShowCustomerList(false), 120)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                  {showCustomerList && filteredCustomerOptions.length > 0 && (
                    <div className="regis-autocomplete-menu">
                      {filteredCustomerOptions.slice(0, 20).map((c) => {
                        const label = `${c.name || ""}${c.code ? ` (${c.code})` : ""}`.trim();
                        return (
                          <button
                            type="button"
                            key={c.id || label}
                            className="regis-autocomplete-item"
                            onMouseDown={() => handleCustomerSuggestPick(label || c.name || "")}
                          >
                            {label || c.name || "-"}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="regis-autocomplete">
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    🔍 Order No.
                  </label>
                  <input
                    type="text"
                    placeholder="ค้นหา Order No..."
                    value={filterOrderNo}
                    onChange={(e) => setFilterOrderNo(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                </div>
              </div>

              {/* Row 2: Company + Purpose + Date Range */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.5fr 1.5fr 1fr 1fr 0.8fr",
                  gap: "14px",
                }}
              >
                <div className="regis-autocomplete">
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    🔍 บริษัท SME
                  </label>
                  <input
                    type="text"
                    placeholder="ค้นหาบริษัท..."
                    value={filterCompany}
                    onChange={(e) => {
                      setFilterCompany(e.target.value);
                      setShowCompanyList(true);
                    }}
                    onFocus={() => setShowCompanyList(true)}
                    onBlur={() => setTimeout(() => setShowCompanyList(false), 120)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                  {showCompanyList && filteredCompanyOptions.length > 0 && (
                    <div className="regis-autocomplete-menu">
                      {filteredCompanyOptions.slice(0, 20).map((c) => {
                        const label = `${c.company_name || c.name || ""}${c.code ? ` (${c.code})` : ""}`.trim();
                        return (
                          <button
                            type="button"
                            key={c.id || label}
                            className="regis-autocomplete-item"
                            onMouseDown={() => handleCompanySuggestPick(label || c.company_name || c.name || "")}
                          >
                            {label || c.company_name || c.name || "-"}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    🔍 โปรเจ็กต์/งาน
                  </label>
                  <input
                    type="text"
                    placeholder="ค้นหาโปรเจ็กต์..."
                    value={filterPurpose}
                    onChange={(e) => setFilterPurpose(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                </div>
                <div>
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    📅 ตั้งแต่
                  </label>
                  <input
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                </div>
                <div>
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    📅 ถึง
                  </label>
                  <input
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                </div>
                <div style={{ display: "flex", alignItems: "center" }}>
                  <button
                    onClick={() => {
                      setFilterType("");
                      setFilterCustomer("");
                      setFilterOrderNo("");
                      setFilterCompany("");
                      setFilterPurpose("");
                      setFilterDateFrom("");
                      setFilterDateTo("");
                    }}
                    disabled={
                      filterType ||
                      filterCustomer ||
                      filterOrderNo ||
                      filterCompany ||
                      filterPurpose ||
                      filterDateFrom ||
                      filterDateTo
                        ? false
                        : true
                    }
                    style={{
                      padding: "10px 14px",
                      background:
                        filterType ||
                        filterCustomer ||
                        filterOrderNo ||
                        filterCompany ||
                        filterPurpose ||
                        filterDateFrom ||
                        filterDateTo
                          ? "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)"
                          : "#e5e7eb",
                      color:
                        filterType ||
                        filterCustomer ||
                        filterOrderNo ||
                        filterCompany ||
                        filterPurpose ||
                        filterDateFrom ||
                        filterDateTo
                          ? "#ffffff"
                          : "#9ca3af",
                      border: "none",
                      borderRadius: "8px",
                      cursor:
                        filterType ||
                        filterCustomer ||
                        filterOrderNo ||
                        filterCompany ||
                        filterPurpose ||
                        filterDateFrom ||
                        filterDateTo
                          ? "pointer"
                          : "default",
                      fontSize: "13px",
                      fontWeight: 600,
                      width: "100%",
                      boxShadow:
                        filterType ||
                        filterCustomer ||
                        filterOrderNo ||
                        filterCompany ||
                        filterPurpose ||
                        filterDateFrom ||
                        filterDateTo
                          ? "0 2px 6px rgba(239, 68, 68, 0.2)"
                          : "none",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => {
                      if (!e.target.disabled) {
                        e.target.style.transform = "translateY(-2px)";
                        e.target.style.boxShadow =
                          "0 4px 12px rgba(239, 68, 68, 0.3)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!e.target.disabled) {
                        e.target.style.transform = "translateY(0)";
                        e.target.style.boxShadow =
                          "0 2px 6px rgba(239, 68, 68, 0.2)";
                      }
                    }}
                  >
                    🔄 ล้าง
                  </button>
                </div>
              </div>
            </div>

            <div className="regis-summary-grid">
              {filteredEntries.map((entry, idx) => (
                <div
                  className="regis-summary-card"
                  role="button"
                  key={entry.id || idx}
                  onClick={() => {
                    handlePickRegisFromPreview(entry);
                    setActivePreviewIndex(idx);
                    setItemsModalOpen(true);
                  }}
                >
                  {/* === Badge + จำนวนรายการ === */}
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <span className="regis-summary-badge">
                      คลิกเพื่อดูรายการสินค้า/บริการ
                    </span>
                    <span className="badge text-bg-light">
                      {entry.items.length || 1} รายการ
                    </span>
                  </div>

                  {/* === Block รายละเอียดเอกสาร === */}
                  <div className="regis-summary-block">
                    <div className="regis-summary-row">
                      <span className="regis-summary-label">ประเภทงาน</span>
                      <span className="regis-summary-value">
                        {entry.type?.type_name || entry.type?.type_code || "-"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">Order No.</span>
                      <span className="regis-summary-value">
                        {entry.form.orderNo || "-"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">บริษัท SME</span>
                      <span className="regis-summary-value">
                        {entry.form.smeCompanyName ||
                          companies.find(
                            (c) =>
                              String(c.id) === String(entry.form.smeCompanyId)
                          )?.company_name ||
                          entry.form.smeCompanyId ||
                          "-"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">ชื่อลูกค้า</span>
                      <span className="regis-summary-value">
                        {entry.form.customer ||
                          customers.find(
                            (c) =>
                              String(c.id) === String(entry.form.customerId)
                          )?.name ||
                          "-"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">กำหนดวัน</span>
                      <span className="regis-summary-value">
                        {entry.form.dueDate || "-"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">
                        เลขผู้เสียภาษี
                      </span>
                      <span className="regis-summary-value">
                        {entry.form.customerTaxId || "ไม่ระบุ"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">ที่อยู่ลูกค้า</span>
                      <span className="regis-summary-value">
                        {entry.form.customerAddress || "ไม่ระบุ"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">
                        ชื่อโปรเจ็กต์ / งาน
                      </span>
                      <span className="regis-summary-value">
                        {entry.form.purpose || "-"}
                      </span>
                    </div>
                  </div>

                  {/* === Footer Summary ใช้ entry.summary ของแต่ละเอกสาร === */}
                  <div className="regis-summary-footer">
                    {(() => {
                      const s = entry.summary || {
                        subtotal: 0,
                        billDiscount: 0,
                        vat: 0,
                        wht: 0,
                        total: 0,
                      };

                      return (
                        <>
                          <div className="regis-summary-chip">
                            <span>ยอดรวม</span>
                            <strong>{s.subtotal.toFixed(2)}</strong>
                          </div>
                          <div className="regis-summary-chip">
                            <span>ส่วนลดท้ายบิล</span>
                            <strong>{s.billDiscount.toFixed(2)}</strong>
                          </div>
                          <div className="regis-summary-chip">
                            <span>VAT</span>
                            <strong>{s.vat.toFixed(2)}</strong>
                          </div>
                          <div className="regis-summary-chip">
                            <span>หัก WHT</span>
                            <strong>{s.wht.toFixed(2)}</strong>
                          </div>
                          <div className="regis-summary-chip total">
                            <span>ยอดสุทธิ</span>
                            <strong>{s.total.toFixed(2)}</strong>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              ))}

              {/* ✅ แสดง "ไม่พบข้อมูล" เมื่อ filtered ว่าง */}
              {filteredEntries.length === 0 && (
                <div
                  style={{
                    gridColumn: "1 / -1",
                    textAlign: "center",
                    padding: "24px",
                    color: "#9ca3af",
                    fontSize: "14px",
                  }}
                >
                  ไม่พบข้อมูลที่ตรงกับเงื่อนไขการค้นหา
                </div>
              )}
            </div>
          </section>
        )}

        {/* === Modal แสดงรายละเอียดรายการสินค้า/บริการ === */}
        {isItemsModalOpen && (
          <div
            className="regis-modal-backdrop"
            onClick={() => setItemsModalOpen(false)}
            role="presentation"
          >
            <div
              className="regis-modal"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
            >
              <div className="regis-modal-header">
                <div>
                  <div className="fw-bold">รายละเอียดรายการสินค้า/บริการ</div>
                  <div className="small text-muted">
                    {modalEntry?.type?.type_name ||
                      modalEntry?.type?.type_code ||
                      "-"}{" "}
                    • {modalEntry?.items?.length || 1} รายการ
                  </div>
                </div>
                <button
                  className="regis-modal-close"
                  type="button"
                  onClick={() => setItemsModalOpen(false)}
                >
                  ปิด
                </button>
              </div>
              <div className="regis-modal-body">
                {/* ตารางรายการสินค้าใน Modal */}
                <div className="table-responsive mb-3">
                  <table className="regis-summary-table">
                    <thead>
                      <tr>
                        <th style={{ width: "12%" }}>รหัส</th>
                        <th>รายละเอียด</th>
                        <th style={{ width: "9%" }} className="text-end">
                          จำนวน
                        </th>
                        <th style={{ width: "12%" }} className="text-end">
                          ราคา/หน่วย
                        </th>
                        <th style={{ width: "10%" }} className="text-end">
                          ส่วนลด
                        </th>
                        <th style={{ width: "9%" }} className="text-end">
                          WHT
                        </th>
                        <th style={{ width: "9%" }} className="text-end">
                          VAT
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(modalEntry?.items && modalEntry.items.length > 0
                        ? modalEntry.items
                        : [normalizeLineItem()]
                      ).map((item, idx) => (
                        <tr key={idx}>
                          <td>{item.product_code || "-"}</td>
                          <td>{item.description || "ไม่ระบุ"}</td>
                          <td className="text-end">{item.quantity || 0}</td>
                          <td className="text-end">
                            {Number(
                              item.unit_price ?? item.amount ?? 0
                            ).toFixed(2)}
                          </td>
                          <td className="text-end">
                            {Number(item.item_discount || 0).toFixed(2)}
                          </td>
                          <td className="text-end">
                            {item.item_wht_mode === "percent"
                              ? `${item.item_wht_value || 0}%`
                              : item.item_wht_mode === "amount"
                              ? Number(item.item_wht_value || 0).toFixed(2)
                              : "-"}
                          </td>
                          <td className="text-end">
                            {item.item_vat_percent !== undefined &&
                            item.item_vat_percent !== null
                              ? `${item.item_vat_percent}%`
                              : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Summary ยอดท้ายบิลใน Modal ใช้ modalSummary */}
                <div className="regis-summary-footer">
                  <div className="regis-summary-chip">
                    <span>ยอดรวม</span>
                    <strong>{modalSummary.subtotal.toFixed(2)}</strong>
                  </div>
                  <div className="regis-summary-chip">
                    <span>ส่วนลดท้ายบิล</span>
                    <strong>{modalSummary.billDiscount.toFixed(2)}</strong>
                  </div>
                  <div className="regis-summary-chip">
                    <span>VAT</span>
                    <strong>{modalSummary.vat.toFixed(2)}</strong>
                  </div>
                  <div className="regis-summary-chip">
                    <span>หัก WHT</span>
                    <strong>{modalSummary.wht.toFixed(2)}</strong>
                  </div>
                  <div className="regis-summary-chip total">
                    <span>ยอดสุทธิ</span>
                    <strong>{modalSummary.total.toFixed(2)}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {selectedType && (
          <>
            <div
              className={`regis-drawer-backdrop ${isDrawerOpen ? "open" : ""}`}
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
                {/* Header ด้านบน */}
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                  <div>
                    <h5 className="mb-1 fw-bold">กรอกข้อมูลงานทะเบียน</h5>
                    <small className="text-muted">
                      เลือก: {selectedType.type_name || selectedType.type_code}
                    </small>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge rounded-pill text-bg-primary-subtle text-primary fw-semibold px-3 py-2">
                      {selectedType?.type_name || selectedType?.type_code || ""}
                    </span>
                    <button
                      type="button"
                      className="btn btn-light btn-sm rounded-circle border"
                      onClick={handleCloseDrawer}
                      aria-label="Close"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Error list */}
                {formErrors.length > 0 && (
                  <div className="alert alert-danger small" role="alert">
                    <div className="fw-semibold mb-1">
                      กรุณาตรวจสอบข้อมูลต่อไปนี้:
                    </div>
                    <ul className="mb-0 ps-3">
                      {formErrors.slice(0, 5).map((msg, idx) => (
                        <li key={idx}>{msg}</li>
                      ))}
                      {formErrors.length > 5 && (
                        <li>...และข้อผิดพลาดอื่นๆ อีก</li>
                      )}
                    </ul>
                  </div>
                )}

                {/* ข้อมูลคำขอ */}
                <div className="card shadow-sm border-0 mb-3">
                  <div className="card-header bg-light d-flex align-items-center py-2">
                    <span className="fw-semibold small text-secondary">
                      ข้อมูลคำขอ / โปรเจ็ค
                    </span>
                  </div>
                  <div className="card-body">
                    <div className="row g-3">
                      <div className="col-md-4">
                        <label className="form-label fw-semibold small">
                          Order No.
                        </label>
                        <input
                          className="form-control form-control-sm"
                          value={manualForm.orderNo}
                          onChange={(e) =>
                            handleFormChange("orderNo", e.target.value)
                          }
                          placeholder="RD-YYMM-xxxx (ระบบจริง gen อัตโนมัติ)"
                          disabled
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label fw-semibold small">
                          บริษัท SME
                        </label>
                        <select
                          className="form-select form-select-sm"
                          value={manualForm.smeCompanyId}
                          onChange={(e) =>
                            handleFormChange("smeCompanyId", e.target.value)
                          }
                        >
                          <option value="">เลือกบริษัท</option>
                          {companies.map((c) => {
                            const label = [
                              c.name ||
                                c.company_name ||
                                c.sme_company_name ||
                                "-",
                              c.taxId || c.tax_id
                                ? `| ${c.taxId || c.tax_id}`
                                : "",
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
                      </div>
                      <div className="col-md-4">
                        <label className="form-label fw-semibold small">
                          ชื่อโปรเจ็ค / งาน
                        </label>
                        <input
                          className="form-control form-control-sm"
                          value={manualForm.purpose}
                          onChange={(e) =>
                            handleFormChange("purpose", e.target.value)
                          }
                          placeholder="เช่น ต่ออายุ / ยื่นขอใหม่"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* ข้อมูลลูกค้า */}
                <div className="card shadow-sm border-0 mb-3">
                  <div className="card-header bg-light d-flex align-items-center py-2">
                    <span className="fw-semibold small text-secondary">
                      ข้อมูลลูกค้า
                    </span>
                  </div>
                  <div className="card-body">
                    <div className="row g-3">
                      <div className="col-md-5">
                        <label className="form-label fw-semibold small">
                          ลูกค้า
                        </label>
                        <select
                          className="form-select form-select-sm"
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
                      </div>
                      <div className="col-md-3">
                        <label className="form-label fw-semibold small">
                          ระหว่างวัน
                        </label>
                        <input
                          type="date"
                          className="form-control form-control-sm"
                          value={manualForm.dueDate}
                          onChange={(e) =>
                            handleFormChange("dueDate", e.target.value)
                          }
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label fw-semibold small">
                          เลขผู้เสียภาษี
                        </label>
                        <input
                          className="form-control form-control-sm"
                          value={manualForm.customerTaxId}
                          onChange={(e) =>
                            handleFormChange("customerTaxId", e.target.value)
                          }
                          placeholder="เช่น 0105556789012"
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <label className="form-label fw-semibold small">
                        ที่อยู่ลูกค้า
                      </label>
                      <textarea
                        rows={2}
                        className="form-control form-control-sm"
                        value={manualForm.customerAddress}
                        onChange={(e) =>
                          handleFormChange("customerAddress", e.target.value)
                        }
                        placeholder="เลขที่... แขวง/ตำบล... เขต/อำเภอ... จังหวัด... รหัสไปรษณีย์..."
                      />
                    </div>
                  </div>
                </div>

                {/* รายการสินค้า/บริการ */}
                <div className="card shadow-sm border-0 mb-3">
                  <div className="card-header bg-light d-flex justify-content-between align-items-center py-2">
                    <span className="fw-semibold small text-secondary">
                      รายการสินค้า/บริการ
                    </span>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0"
                      onClick={handleAddRow}
                    >
                      + เพิ่มแถวสินค้า/บริการ
                    </button>
                  </div>
                  <div className="card-body p-2 p-md-3">
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered align-middle mb-2">
                        <thead className="table-light text-center align-middle">
                          <tr>
                            <th style={{ width: "40px" }}>#</th>
                            <th style={{ width: "30%" }}>รหัสสินค้า/บัญชี</th>
                            <th style={{ width: "10%" }}>จำนวน</th>
                            <th style={{ width: "12%" }}>ราคา/หน่วย</th>
                            <th style={{ width: "12%" }}>ส่วนลด</th>
                            <th style={{ width: "8%" }}>WHT</th>
                            <th style={{ width: "10%" }}>WHT ค่า</th>
                            <th style={{ width: "8%" }}>VAT (%)</th>
                            <th style={{ width: "15%" }}>หมายเหตุ</th>
                            <th style={{ width: "40px" }}>ลบ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(lineItems.length > 0
                            ? lineItems
                            : [normalizeLineItem()]
                          ).map((row, idx, arr) => (
                            <tr key={idx}>
                              <td className="text-center small">{idx + 1}</td>
                              <td>
                                <select
                                  className="form-select form-select-sm mb-1"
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
                                <textarea
                                  rows={2}
                                  className="form-control form-control-sm"
                                  value={row.description || ""}
                                  onChange={(e) =>
                                    handleLineChange(
                                      idx,
                                      "description",
                                      e.target.value
                                    )
                                  }
                                  placeholder="รายละเอียด..."
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="1"
                                  min="0"
                                  className="form-control form-control-sm text-end"
                                  value={row.quantity}
                                  onChange={(e) =>
                                    handleLineChange(
                                      idx,
                                      "quantity",
                                      Number(e.target.value)
                                    )
                                  }
                                  placeholder="1"
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  className="form-control form-control-sm text-end"
                                  value={row.unit_price}
                                  onChange={(e) =>
                                    handleLineChange(
                                      idx,
                                      "unit_price",
                                      Number(e.target.value)
                                    )
                                  }
                                  placeholder="0.00"
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  className="form-control form-control-sm text-end"
                                  value={row.item_discount}
                                  onChange={(e) =>
                                    handleLineChange(
                                      idx,
                                      "item_discount",
                                      Number(e.target.value)
                                    )
                                  }
                                  placeholder="0.00"
                                />
                              </td>
                              <td>
                                <select
                                  className="form-select form-select-sm"
                                  value={row.item_wht_mode}
                                  onChange={(e) =>
                                    handleLineChange(
                                      idx,
                                      "item_wht_mode",
                                      e.target.value
                                    )
                                  }
                                >
                                  {whtModes.map((m) => (
                                    <option key={m.value} value={m.value}>
                                      {m.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  className="form-control form-control-sm text-end"
                                  value={row.item_wht_value}
                                  onChange={(e) =>
                                    handleLineChange(
                                      idx,
                                      "item_wht_value",
                                      Number(e.target.value)
                                    )
                                  }
                                  disabled={row.item_wht_mode === "none"}
                                  placeholder="0.00"
                                />
                              </td>
                              <td>
                                <select
                                  className="form-select form-select-sm"
                                  value={row.item_vat_percent}
                                  onChange={(e) =>
                                    handleLineChange(
                                      idx,
                                      "item_vat_percent",
                                      Number(e.target.value)
                                    )
                                  }
                                >
                                  {vatRateOptions.map((v) => (
                                    <option key={v} value={v}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={row.remark || ""}
                                  onChange={(e) =>
                                    handleLineChange(
                                      idx,
                                      "remark",
                                      e.target.value
                                    )
                                  }
                                  placeholder="หมายเหตุ"
                                />
                              </td>
                              <td className="text-center">
                                {arr.length > 1 && (
                                  <button
                                    type="button"
                                    className="btn btn-outline-danger btn-sm"
                                    onClick={() =>
                                      confirmDelete().then(
                                        (ok) => ok && handleRemoveRow(idx)
                                      )
                                    }
                                    aria-label="ลบรายการ"
                                  >
                                    <i className="bi bi-trash" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Summary เหมือน Invoice แต่ใช้ Bootstrap */}
                    <div className="row g-2 mt-2">
                      <div className="col-md-3">
                        <div className="input-group input-group-sm">
                          <span className="input-group-text">
                            ส่วนลดทั้งบิล
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="form-control text-end"
                            value={billDiscount}
                            onChange={(e) =>
                              setBillDiscount(Number(e.target.value) || 0)
                            }
                          />
                        </div>
                      </div>
                      <div className="col-md-2">
                        <div className="border rounded-3 px-2 py-1 small bg-light d-flex justify-content-between">
                          <span className="text-muted">รวมเงิน</span>
                          <span className="fw-semibold">
                            {summary.subtotal.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <div className="col-md-2">
                        <div className="border rounded-3 px-2 py-1 small bg-light d-flex justify-content-between">
                          <span className="text-muted">VAT</span>
                          <span className="fw-semibold">
                            {summary.vat.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <div className="col-md-2">
                        <div className="border rounded-3 px-2 py-1 small bg-light d-flex justify-content-between">
                          <span className="text-muted">หัก WHT</span>
                          <span className="fw-semibold">
                            {summary.wht.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <div className="col-md-3">
                        <div className="border rounded-3 px-2 py-1 small bg-primary-subtle d-flex justify-content-between">
                          <span className="fw-semibold text-primary">
                            ยอดสุทธิ
                          </span>
                          <span className="fw-bold text-primary">
                            {summary.total.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ปุ่ม action */}
                <div className="d-flex justify-content-end gap-2 mt-3">
                  <button
                    className="btn btn-outline-secondary btn-sm"
                    type="button"
                    onClick={handleFormClear}
                    disabled={saving}
                  >
                    เคลียร์ฟอร์ม
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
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
