import RichTextEditor from "../../components/richtext/RichTextEditor";
import { richTextError } from "../../components/richtext/richText";
import useDebounce from "../../hooks/useDebounce";
import useModalExit from "../../components/motion/useModalExit";
import AdminStatCard from "../../components/admin/AdminStatCard";
import { MapPin, Eye, EyeOff } from "lucide-react";
import { useToast } from "../../contexts/ToastContext";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Search,
  X,
  RotateCcw,
} from "lucide-react";
import { villageService } from "../../services/villageService";
import { regionService } from "../../services/regionService";
import { locationService } from "../../services/locationService";
import { userService } from "../../services/userService";
import Loading from "../../components/Loading";

const emptyVillage = {
  name: "",
  slug: "",
  regionId: "",
  province: "",
  commune: "",
  address: "",
  description: "",
  history: "",
  mainImage: "",
  isPublished: false,
};

export default function ManageVillages() {
  const { showToast } = useToast();
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(false);
  const statsRequest = useRef(0);
  const loadStats = async () => {
    const request = ++statsRequest.current;
    setStatsError(false);
    try {
      const data = await villageService.getPublicationStats();
      if (request === statsRequest.current) setStats(data);
    } catch {
      if (request !== statsRequest.current) return;
      setStats(null);
      setStatsError(true);
    }
  };
  useEffect(() => {
    void loadStats();
    return () => { statsRequest.current += 1; };
  }, []);
  const location = useLocation();
  const navigate = useNavigate();
  const isCreateRoute = location.pathname === "/admin/villages/create";
  const [villages, setVillages] = useState([]);
  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const createOverlayRef = useRef(null);
  const exitCreate = useModalExit(createOverlayRef);
  const saveBusyRef = useRef(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const formIsOpen = showForm || isCreateRoute;
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyVillage);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [refreshKey, setRefreshKey] = useState(0);
  const [regionFilter, setRegionFilter] = useState("");
  const [provinceFilter, setProvinceFilter] = useState("");
  const [communeFilter, setCommuneFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pageSizeInput, setPageSizeInput] = useState("10");
  const [error, setError] = useState("");

  // Dữ liệu địa giới cho bộ lọc bảng
  const [filterProvinces, setFilterProvinces] = useState([]);
  const [filterWards, setFilterWards] = useState([]);
  // Dữ liệu địa giới cho biểu mẫu thêm/sửa
  const [formProvinces, setFormProvinces] = useState([]);
  const [formWards, setFormWards] = useState([]);
  const [loadingFormProvinces, setLoadingFormProvinces] = useState(false);
  const [loadingFormWards, setLoadingFormWards] = useState(false);

  const totalPages = Math.max(1, Math.ceil(villages.length / pageSize));
  const visibleVillages = villages.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const handlePageSizeChange = (value) => {
    setPageSizeInput(value);
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      setPageSize(parsed);
      setCurrentPage(1);
    }
  };

  const normalizePageSizeInput = () => {
    if (
      !Number.isSafeInteger(Number(pageSizeInput)) ||
      Number(pageSizeInput) < 1
    ) {
      setPageSizeInput(String(pageSize));
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [search, regionFilter, provinceFilter, communeFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  useEffect(() => {
    setLoading(true);
    if (search !== debouncedSearch) return;
    const controller = new AbortController();
    const loadData = async () => {
      setError("");
      try {
        const data = await villageService.getAll({
          includeInactive: "true",
          search: debouncedSearch,
          regionId: regionFilter,
          province: provinceFilter,
          commune: communeFilter,
          isPublished: statusFilter,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setVillages(Array.isArray(data) ? data : []);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err.response?.data?.message || "Không tải được danh sách. Hãy kiểm tra backend.");
        setVillages([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setInitialLoadDone(true);
        }
      }
    };
    void loadData();
    return () => controller.abort();
  }, [search, debouncedSearch, regionFilter, provinceFilter, communeFilter, statusFilter, refreshKey]);

  useEffect(() => {
    regionService
      .getAll()
      .then(setRegions)
      .catch(() => setRegions([]));
  }, []);

  // Load tỉnh theo vùng cho thanh bộ lọc
  useEffect(() => {
    if (!regionFilter) {
      setFilterProvinces([]);
      return;
    }
    const controller = new AbortController();
    locationService
      .getProvinces({ regionId: regionFilter }, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setFilterProvinces(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFilterProvinces([]);
      });
    return () => {
      controller.abort();
    };
  }, [regionFilter]);

  // Load xã/phường theo tỉnh cho thanh bộ lọc
  useEffect(() => {
    if (!provinceFilter) {
      setFilterWards([]);
      return;
    }
    const controller = new AbortController();
    locationService
      .getWards({ province: provinceFilter }, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setFilterWards(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFilterWards([]);
      });
    return () => {
      controller.abort();
    };
  }, [provinceFilter]);

  // Load tỉnh theo vùng cho form thêm/sửa
  useEffect(() => {
    if (!formIsOpen || !form.regionId) {
      setFormProvinces([]);
      setLoadingFormProvinces(false);
      return;
    }
    const controller = new AbortController();
    setLoadingFormProvinces(true);
    locationService
      .getProvinces({ regionId: form.regionId }, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setFormProvinces(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFormProvinces([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingFormProvinces(false);
      });
    return () => {
      controller.abort();
    };
  }, [formIsOpen, form.regionId]);

  // Load xã/phường theo tỉnh cho form thêm/sửa
  useEffect(() => {
    if (!formIsOpen || !form.province) {
      setFormWards([]);
      setLoadingFormWards(false);
      return;
    }
    const controller = new AbortController();
    setLoadingFormWards(true);
    locationService
      .getWards({ province: form.province }, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setFormWards(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFormWards([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingFormWards(false);
      });
    return () => {
      controller.abort();
    };
  }, [formIsOpen, form.province]);

  const hasLegacyProvince = Boolean(
    form.province && !formProvinces.some((p) => p.name === form.province),
  );
  const hasLegacyCommune = Boolean(
    form.commune && !formWards.some((w) => w.name === form.commune),
  );

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyVillage);
    setShowForm(false);
    setError("");
  };

  const finishForm = () => {
    resetForm();
    if (isCreateRoute) navigate("/admin/villages", { replace: true });
  };
  const closeForm = () => {
    if (saveBusyRef.current) return;
    if (isCreateRoute) exitCreate(finishForm);
    else finishForm();
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm({ ...emptyVillage, regionId: regions[0]?._id || "" });
    setShowForm(false);
    setError("");
    navigate("/admin/villages/create");
  };

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const result = await userService.uploadFile(file);
      setForm((current) => ({ ...current, mainImage: result.url }));
    } catch (err) {
      setError(err.response?.data?.message || "Tải ảnh lên thất bại.");
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (saveBusyRef.current) return;
    const validation = richTextError(form, ["description", "history"], ["description"]);
    if (validation) { setError(validation); return; }
    saveBusyRef.current = true;
    setSaveBusy(true);
    setError("");
    const isCreating = !editingId;
    try {
      if (editingId) await villageService.update(editingId, form);
      else await villageService.create(form);
      showToast({ title: editingId ? "Cập nhật làng nghề thành công" : "Thêm làng nghề thành công" });
      if (isCreateRoute) exitCreate(finishForm);
      else {
        resetForm();
        if (isCreating) navigate("/admin/villages", { replace: true });
      }
      setRefreshKey(key => key + 1);
      await loadStats();
    } catch (err) {
      setError(err.response?.data?.message || "Lưu làng nghề thất bại.");
    } finally {
      saveBusyRef.current = false;
      setSaveBusy(false);
    }
  };

  const handleEdit = (village) => {
    setEditingId(village._id);

    setForm({
      name: village.name || "",
      slug: village.slug || "",
      regionId: village.regionId?._id || village.regionId || "",
      province: village.province || "",
      commune: village.commune || "",
      address: village.address || "",
      description: village.description || "",
      history: village.history || "",
      mainImage: village.mainImage || "",

      // Giữ nguyên trạng thái công khai hiện tại
      isPublished: village.isPublished === true,
    });

    setShowForm(true);
    setError("");
  };

  const handleToggleStatus = async (village) => {
    try {
      await villageService.setPublished(village._id, !village.isPublished);
      showToast({ title: village.isPublished ? "Đã ẩn làng nghề" : "Đã công khai làng nghề" });
      setRefreshKey(key => key + 1);
      await loadStats();
    } catch (err) {
      showToast({ type: "warning", title: err.response?.data?.message || "Không đổi được trạng thái công khai." });
    }
  };

  const handleDelete = async (village) => {
    if (!window.confirm(`Ẩn/xóa mềm làng nghề “${village.name}”?`)) return;
    try {
      await villageService.remove(village._id);
      showToast({ title: "Đã xóa làng nghề" });
      setRefreshKey(key => key + 1);
      await loadStats();
    } catch (err) {
      showToast({ type: "warning", title: err.response?.data?.message || "Xóa làng nghề thất bại." });
    }
  };

  const fieldLabelStyle = {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    color: "var(--text-dark)",
    fontWeight: 600,
    fontSize: ".92rem",
  };

  const villageForm = (
    <form onSubmit={handleSave} className="form-card" style={{ margin: 0 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
        }}
      >
        <h2 id="village-form-title" style={{ margin: 0 }}>
          {editingId ? "Cập nhật làng nghề" : "Thêm mới làng nghề"}
        </h2>
        <button
          type="button"
          className="btn-icon"
          aria-label="Đóng biểu mẫu"
          disabled={saveBusy}
          onClick={closeForm}
        >
          <X size={17} />
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 380px), 1fr))",
          gap: 14,
          marginTop: 18,
        }}
      >
        <label style={fieldLabelStyle}>
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            Tên làng nghề{" "}
            <span aria-hidden="true" style={{ color: "var(--cr-danger-c62828)" }}>
              *
            </span>
          </span>
          <input
            required
            maxLength={160}
            placeholder="Nhập tên làng nghề"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label style={fieldLabelStyle}>
          Slug
          <input
            maxLength={200}
            placeholder="Tự tạo nếu để trống"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
          />
        </label>
        <label style={fieldLabelStyle}>
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            Vùng miền{" "}
            <span aria-hidden="true" style={{ color: "var(--cr-danger-c62828)" }}>
              *
            </span>
          </span>
          <select
            required
            value={form.regionId}
            onChange={(e) =>
              setForm({
                ...form,
                regionId: e.target.value,
                province: "",
                commune: "",
              })
            }
          >
            <option value="">Chọn vùng miền</option>
            {regions.map((region) => (
              <option key={region._id} value={region._id}>
                {region.name}
              </option>
            ))}
          </select>
        </label>
        <label style={fieldLabelStyle}>
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            Tỉnh / Thành phố{" "}
            <span aria-hidden="true" style={{ color: "var(--cr-danger-c62828)" }}>
              *
            </span>
          </span>
          <select
            required
            value={form.province}
            disabled={!form.regionId || loadingFormProvinces}
            onChange={(e) =>
              setForm({ ...form, province: e.target.value, commune: "" })
            }
          >
            <option value="">
              {!form.regionId
                ? "Chọn vùng miền trước"
                : loadingFormProvinces
                  ? "Đang tải tỉnh/thành..."
                  : "Chọn tỉnh/thành phố"}
            </option>
            {hasLegacyProvince && (
              <option value={form.province}>
                {form.province} (dữ liệu cũ)
              </option>
            )}
            {formProvinces.map((p) => (
              <option key={p.code ?? p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label style={fieldLabelStyle}>
          Xã / Phường
          <select
            value={form.commune}
            disabled={!form.province || loadingFormWards}
            onChange={(e) => setForm({ ...form, commune: e.target.value })}
          >
            <option value="">
              {!form.province
                ? "Chọn tỉnh/thành phố trước"
                : loadingFormWards
                  ? "Đang tải xã/phường..."
                  : "Chọn xã/phường"}
            </option>
            {hasLegacyCommune && (
              <option value={form.commune}>{form.commune} (dữ liệu cũ)</option>
            )}
            {formWards.map((w) => (
              <option key={w.code ?? w.name} value={w.name}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label style={fieldLabelStyle}>
          Địa chỉ cụ thể
          <input
            placeholder="Nhập địa chỉ cụ thể"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </label>
      </div>

      <div style={{ ...fieldLabelStyle, marginTop: 14 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          Mô tả tổng quan làng nghề{" "}
          <span aria-hidden="true" style={{ color: "var(--cr-danger-c62828)" }}>
            *
          </span>
        </span>
        <RichTextEditor label="Mô tả" value={form.description} disabled={saveBusy} onChange={html => setForm(prev => ({ ...prev, description: html }))} />
      </div>
      <div style={{ ...fieldLabelStyle, marginTop: 14 }}>
        Lịch sử hình thành
        <RichTextEditor label="Lịch sử hình thành" value={form.history} disabled={saveBusy} onChange={html => setForm(prev => ({ ...prev, history: html }))} />
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: 10,
          marginTop: 14,
        }}
      >
        <label style={{ ...fieldLabelStyle, flex: 1, minWidth: 0 }}>
          URL ảnh đại diện
          <input
            placeholder="Dán URL ảnh hoặc tải ảnh lên"
            value={form.mainImage}
            onChange={(e) => setForm({ ...form, mainImage: e.target.value })}
          />
        </label>
        <label
          className="btn-outline"
          style={{ cursor: "pointer", whiteSpace: "nowrap", minHeight: 44 }}
        >
          <Upload size={15} /> Tải ảnh
          <input
            type="file"
            accept="image/*"
            aria-label="Chọn ảnh từ máy tính"
            onChange={handleUpload}
            style={{ display: "none" }}
          />
        </label>
      </div>
      {/* Trạng thái công khai làng nghề */}
      <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: "1px solid var(--border, #e5e7eb)",
          }}
      >
        <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 14,
              fontWeight: 600,
              cursor: saveBusy ? "not-allowed" : "pointer",
            }}
        >
          <input
              type="checkbox"
              checked={form.isPublished === true}
              disabled={saveBusy}
              onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    isPublished: e.target.checked,
                  }))
              }
              style={{
                width: 17,
                height: 17,
                margin: 0,
                flexShrink: 0,
                accentColor: "#a64b2a",
                cursor: saveBusy ? "not-allowed" : "pointer",
              }}
          />

          Công khai làng nghề
        </label>

        <p
            style={{
              margin: "6px 0 0 27px",
              fontSize: 13,
              lineHeight: 1.5,
              color: "var(--text-muted, #786557)",
            }}
        >
          {form.isPublished
              ? "Làng nghề sẽ được hiển thị cho người dùng sau khi lưu."
              : "Làng nghề chỉ hiển thị trong trang quản trị."}
        </p>
      </div>
      {error && (
        <div role="alert" className="alert-error" style={{ marginTop: 14 }}>
          {error}
        </div>
      )}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 8,
          marginTop: 18,
        }}
      >
        <button type="button" className="btn-outline" disabled={saveBusy} onClick={closeForm}>
          Hủy
        </button>
        <button type="submit" className="btn-primary" disabled={saveBusy}>
          {saveBusy ? "Đang lưu..." : editingId ? "Lưu cập nhật" : "Tạo mới"}
        </button>
      </div>
    </form>
  );

  if (loading && !initialLoadDone && !showForm && !isCreateRoute)
    return <Loading />;

  return (
    <div className="admin-page admin-heritage-page">
      <div className="admin-page-heading">
        <div>
          <h1>Quản lý Làng nghề Truyền thống</h1>
          <p>
            Tìm kiếm và lọc làng nghề theo vùng, tỉnh và trạng thái.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreateForm}>
          <Plus size={17} /> Thêm làng nghề
        </button>
      </div>

      <div className="admin-stat-grid">
        <AdminStatCard label="Tổng số làng nghề" value={stats?.total} icon={MapPin} selected={statusFilter === ""} onClick={() => { setStatusFilter(""); setCurrentPage(1); }} />
        <AdminStatCard label="Đang công khai" value={stats?.published} icon={Eye} tone="success" selected={statusFilter === "true"} onClick={() => { setStatusFilter("true"); setCurrentPage(1); }} />
        <AdminStatCard label="Chưa công khai" value={stats?.hidden} icon={EyeOff} tone="neutral" selected={statusFilter === "false"} onClick={() => { setStatusFilter("false"); setCurrentPage(1); }} />
      </div>
      {statsError && <p className="admin-filter-meta" role="status">Không tải được thống kê. <button type="button" className="btn-outline" onClick={loadStats}>Thử lại</button></p>}
      <div className="admin-filter-card admin-heritage-filters admin-village-filters">
        <label className="admin-search">
          <Search size={17} color="var(--text-muted)" />
          <input
            aria-label="Tìm làng nghề"
            placeholder="Tìm tên hoặc mô tả..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}

          />
        </label>
        <select
          aria-label="Lọc vùng miền"
          value={regionFilter}
          onChange={(event) => {
            setRegionFilter(event.target.value);
            setProvinceFilter("");
            setCommuneFilter("");
            setCurrentPage(1);
          }}
        >
          <option value="">Tất cả vùng miền</option>
          {regions.map((region) => (
            <option key={region._id} value={region._id}>
              {region.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc tỉnh thành"
          value={provinceFilter}
          disabled={!regionFilter}
          onChange={(event) => {
            setProvinceFilter(event.target.value);
            setCommuneFilter("");
            setCurrentPage(1);
          }}
        >
          <option value="">
            {regionFilter ? "Tất cả tỉnh/thành" : "Chọn vùng trước"}
          </option>
          {filterProvinces.map((p) => (
            <option key={p.code ?? p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc xã phường"
          value={communeFilter}
          disabled={!provinceFilter}
          onChange={(event) => {
            setCommuneFilter(event.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="">
            {provinceFilter ? "Tất cả xã/phường" : "Chọn tỉnh trước"}
          </option>
          {filterWards.map((w) => (
            <option key={w.code ?? w.name} value={w.name}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc trạng thái"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="">Mọi trạng thái</option>
          <option value="true">Đang công khai</option>
          <option value="false">Đang ẩn</option>
        </select>
      </div>

      {error && !isCreateRoute && (
        <div role="alert" className="alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}
      {showForm && editingId && villageForm}
      {isCreateRoute && (
        <div
          ref={createOverlayRef}
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            display: "grid",
            placeItems: "center",
            padding: 20,
            background: "rgba(25, 16, 10, .58)",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="village-form-title"
            style={{
              width: "min(900px, 100%)",
              maxHeight: "calc(100vh - 40px)",
              overflowY: "auto",
              borderRadius: 16,
            }}
          >
            {villageForm}
          </div>
        </div>
      )}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          margin: "0 2px 10px",
          color: "var(--text-muted)",
          fontSize: ".9rem",
        }}
      >
        <span>
          {loading
            ? "Đang cập nhật..."
            : `Tìm thấy ${villages.length} làng nghề`}
        </span>
        <button
          type="button"
          className="btn-outline"
          onClick={() => {
            setSearch("");
            setRegionFilter("");
            setProvinceFilter("");
            setCommuneFilter("");
            setStatusFilter("");
            setCurrentPage(1);
          }}
        >
          <RotateCcw size={14} /> Xóa bộ lọc
        </button>
      </div>
      <div className="admin-table-wrapper admin-heritage-table-wrapper">
        <table role="table" data-responsive-table="true" className="admin-table"
        >
          <thead role="rowgroup">
            <tr role="row"
            >
              <th role="columnheader" scope="col">Ảnh</th>
              <th role="columnheader" scope="col">Tên làng nghề</th>
              <th role="columnheader" scope="col">Tỉnh/Thành - Xã/Phường</th>
              <th role="columnheader" scope="col">Vùng miền</th>
              <th role="columnheader" scope="col">Trạng thái</th>
              <th role="columnheader" scope="col">Thao tác</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {visibleVillages.map((village) => (
              <tr role="row"
                key={village._id}
              >
                <td role="cell" data-label="Ảnh">
                  {village.mainImage ? (
                    <img
                      src={village.thumbnail}
                      alt={village.name}
                      style={{
                        width: "var(--image-admin-width)",
                        height: "var(--image-admin-height)",
                        objectFit: "cover",
                        objectPosition: "center",
                        borderRadius: 8,
                        background: "var(--image-bg)",
                      }}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                <td role="cell" data-label="Tên làng nghề" style={{ fontWeight: 600 }}>
                  {village.name}
                </td>
                <td role="cell" data-label="Tỉnh/Thành - Xã/Phường">
                  {[village.province, village.commune]
                    .filter(Boolean)
                    .join(" — ") || "—"}
                </td>
                <td role="cell" data-label="Vùng miền">
                  {village.regionId?.name || "—"}
                </td>
                <td role="cell" data-label="Trạng thái">
                  <span className={`admin-publication-badge ${village.isPublished ? "is-published" : ""}` }>{village.isPublished ? "Đang công khai" : "Đang ẩn"}</span>
                </td>
                <td role="cell" data-label="Thao tác" data-mobile-wide="true">
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => handleEdit(village)}
                    >
                      <Pencil size={14} /> Sửa
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => handleToggleStatus(village)}
                    >
                      {village.isPublished ? "Ẩn" : "Công khai"}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ color: "var(--cr-danger-c62828)", borderColor: "var(--cr-danger-border-f5c2c7)" }}
                      onClick={() => handleDelete(village)}
                    >
                      <Trash2 size={14} /> Xóa
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && villages.length === 0 && (
          <p
            style={{
              padding: 24,
              textAlign: "center",
              color: "var(--text-muted)",
            }}
          >
            Không tìm thấy làng nghề phù hợp với bộ lọc.
          </p>
        )}
      </div>
      {villages.length > 0 && (
        <div className="admin-pagination admin-heritage-pagination">
          <span style={{ color: "var(--text-muted)", fontSize: ".9rem" }}>
            Hiển thị{" "}
            <strong style={{ color: "var(--text-dark)" }}>
              {(currentPage - 1) * pageSize + 1}–
              {Math.min(currentPage * pageSize, villages.length)}
            </strong>{" "}
            / {villages.length} làng nghề
          </span>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "5px 8px 5px 13px",
              border: "1px solid var(--border)",
              borderRadius: 11,
              background: "var(--card-bg-faf7f3)",
              color: "var(--text-muted)",
              fontSize: ".88rem",
            }}
          >
            Số mục mỗi trang
            <input
              type="number"
              min="1"
              step="1"
              value={pageSizeInput}
              onChange={(event) => handlePageSizeChange(event.target.value)}
              onBlur={normalizePageSizeInput}
              aria-label="Số làng nghề mỗi trang"
              style={{
                width: 68,
                height: 34,
                padding: "0 8px",
                border: "1px solid var(--border-dccabb)",
                borderRadius: 8,
                background: "var(--card-bg)",
                textAlign: "center",
                fontWeight: 600,
                color: "var(--text-dark)",
              }}
            />
          </label>
          <div className="admin-pagination-buttons">
            <button
              type="button"
              className="btn-outline"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              style={{
                minWidth: 74,
                height: 34,
                justifyContent: "center",
                padding: "0 10px",
                borderRadius: 8,
                opacity: currentPage <= 1 ? 0.5 : 1,
              }}
            >
              Trước
            </button>
            <span
              style={{
                minWidth: 88,
                textAlign: "center",
                color: "var(--text-dark)",
                fontSize: ".88rem",
                fontWeight: 600,
              }}
            >
              Trang {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              className="btn-outline"
              disabled={currentPage >= totalPages}
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
              style={{
                minWidth: 74,
                height: 34,
                justifyContent: "center",
                padding: "0 10px",
                borderRadius: 8,
                opacity: currentPage >= totalPages ? 0.5 : 1,
              }}
            >
              Sau
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
