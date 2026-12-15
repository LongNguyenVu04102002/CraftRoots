import TranslationFields from "../../components/heritage/TranslationFields";
import { translationFormData, prepareTranslationForm } from "../../i18n/heritageData";
import { apiErrorInfo, translateApiError, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import RichTextEditor from "../../components/richtext/RichTextEditor";
import { plainRichText, MAX_RICH_TEXT } from "../../components/richtext/richText";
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

const villageErrorColor = "#dc2626";
const villageHasText = value => String(value ?? "").replace(/[\u200B-\u200D\uFEFF]/g, "").trim().length > 0;
const villageImageValid = value => /^\/uploads\/[a-z0-9._-]+$/i.test(String(value ?? "").trim()) || /^https?:\/\/[^\s]+$/i.test(String(value ?? "").trim());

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
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar", "artisan"]);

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
  const [submitted, setSubmitted] = useState(false);
  const [imageIssue, setImageIssue] = useState("");
  const [uploading, setUploading] = useState(false);
  const uploadLock = useRef(false);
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
  const [error, setError] = useApiErrorState("");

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
        setError(apiErrorInfo(err, "", "admin:manageVillages.unableToLoadTheListCheckTheBackend"));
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

  // Kiểm tra riêng từng trường để hiển thị lỗi ngay bên dưới.
  const validationMessage = (key, max) => {
    const en = String(uiI18n.resolvedLanguage || uiI18n.language).startsWith("en");
    const fallback = {
      validationRequired: en ? "Please enter this information." : "Vui lòng nhập thông tin này.",
      validationSelect: en ? "Please select a valid option." : "Vui lòng chọn một mục hợp lệ.",
      validationMaxLength: en ? `Maximum ${max} characters.` : `Nội dung không được vượt quá ${max} ký tự.`,
    };
    return tUI(`artisan:contributionForm.${key}`, { max, defaultValue: fallback[key] });
  };
  const validateVillage = () => {
    const errors = {};
    for (const [key, max] of [["name", 160], ["province", 120], ["commune", 120], ["address", 500]]) {
      if (!villageHasText(form[key])) errors[key] = validationMessage(key === "province" || key === "commune" ? "validationSelect" : "validationRequired");
      else if (form[key].trim().length > max) errors[key] = validationMessage("validationMaxLength", max);
    }
    if (!regions.some(region => String(region._id) === String(form.regionId))) errors.regionId = validationMessage("validationSelect");
    // Vẫn hỗ trợ địa giới cũ đã lưu, giống lựa chọn legacy của form hiện có.
    for (const key of ["description", "history"]) {
      if (!villageHasText(plainRichText(form[key]))) errors[key] = validationMessage("validationRequired");
      else if (form[key].length > MAX_RICH_TEXT) errors[key] = validationMessage("validationMaxLength", MAX_RICH_TEXT);
    }
    if (!villageHasText(form.mainImage)) errors.mainImage = validationMessage("validationRequired");
    else if (!villageImageValid(form.mainImage)) errors.mainImage = String(uiI18n.resolvedLanguage || uiI18n.language).startsWith("en") ? "Enter a valid image URL or upload an image." : "Vui lòng nhập đường dẫn ảnh hợp lệ hoặc tải ảnh lên.";
    return errors;
  };
  const fieldErrors = submitted ? validateVillage() : {};
  const fieldProps = key => ({
    "aria-invalid": Boolean(fieldErrors[key] || (key === "mainImage" && imageIssue)),
    style: fieldErrors[key] || (key === "mainImage" && imageIssue) ? { borderColor: villageErrorColor, outline: `1px solid ${villageErrorColor}` } : undefined,
  });
  const fieldError = key => {
    const message = (key === "mainImage" && imageIssue) || fieldErrors[key];
    return message ? <small role="alert" style={{ color: villageErrorColor, fontSize: 13, fontWeight: 500, lineHeight: 1.4 }}>{message}</small> : null;
  };

  const resetForm = () => {
    setSubmitted(false);
    setImageIssue("");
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
    if (saveBusyRef.current || uploadLock.current) return;
    if (isCreateRoute) exitCreate(finishForm);
    else finishForm();
  };

  const openCreateForm = () => {
    setSubmitted(false);
    setImageIssue("");
    setEditingId(null);
    setForm({ ...emptyVillage, regionId: regions[0]?._id || "" });
    setShowForm(false);
    setError("");
    navigate("/admin/villages/create");
  };

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || uploadLock.current || saveBusyRef.current) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024) {
      setImageIssue(tUI("artisan:contributionForm.invalidImageMaximum5Mb"));
      return;
    }
    setImageIssue("");
    uploadLock.current = true;
    setUploading(true);
    try {
      const result = await userService.uploadFile(file);
      setForm((current) => ({ ...current, mainImage: result.url }));
    } catch (err) {
      setImageIssue(translateApiError(err, "", "admin:manageVillages.imageUploadFailed"));
    } finally {
      uploadLock.current = false;
      setUploading(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (saveBusyRef.current || uploadLock.current) return;
    setSubmitted(true);
    setError("");
    if (Object.keys(validateVillage()).length || imageIssue) return;
    const payload = prepareTranslationForm("Village", form, tUI);
    if (!payload) return;
    saveBusyRef.current = true;
    setSaveBusy(true);
    setError("");
    const isCreating = !editingId;
    try {
      if (editingId) await villageService.update(editingId, payload);
      else await villageService.create(payload);
      showToast({ title: editingId ? uiI18n.t("admin:manageVillages.craftVillageUpdatedSuccessfully") : uiI18n.t("admin:manageVillages.craftVillageAddedSuccessfully") });
      if (isCreateRoute) exitCreate(finishForm);
      else {
        resetForm();
        if (isCreating) navigate("/admin/villages", { replace: true });
      }
      setRefreshKey(key => key + 1);
      await loadStats();
    } catch (err) {
      setError(apiErrorInfo(err, "", "admin:manageVillages.unableToSaveCraftVillage"));
    } finally {
      saveBusyRef.current = false;
      setSaveBusy(false);
    }
  };

  const handleEdit = (village) => {
    setSubmitted(false);
    setImageIssue("");
    setEditingId(village._id);

    setForm({
      ...translationFormData("Village", village),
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
      showToast({ title: village.isPublished ? uiI18n.t("admin:manageVillages.craftVillageHidden") : uiI18n.t("admin:manageVillages.craftVillagePublished") });
      setRefreshKey(key => key + 1);
      await loadStats();
    } catch (err) {
      showToast({ type: "warning", title: translateApiError(err, "", "admin:manageVillages.unableToChangePublicationStatus") });
    }
  };

  const handleDelete = async (village) => {
    if (!window.confirm(uiI18n.t("admin:manageVillages.hideSoftDeleteCraftVillageV1", { v1: village.name }))) return;
    try {
      await villageService.remove(village._id);
      showToast({ title: uiI18n.t("admin:manageVillages.craftVillageDeleted") });
      setRefreshKey(key => key + 1);
      await loadStats();
    } catch (err) {
      showToast({ type: "warning", title: translateApiError(err, "", "admin:manageVillages.unableToDeleteCraftVillage") });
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
      <form onSubmit={handleSave} noValidate className="form-card" style={{ margin: 0 }}>
        <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
            }}
        >
          <h2 id="village-form-title" style={{ margin: 0 }}>
            {editingId ? tUI("admin:manageVillages.updateCraftVillage") : tUI("admin:manageVillages.addNewCraftVillage")}
          </h2>
          <button
              type="button"
              className="btn-icon"
              aria-label={tUI("admin:manageCraftDirectories.closeForm")}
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
            {tUI("admin:manageVillages.craftVillageName")}{" "}
            <span aria-hidden="true" style={{ color: "var(--cr-danger-c62828)" }}>
              *
            </span>
          </span>
            <input
                {...fieldProps("name")}
                required
                maxLength={160}
                placeholder={tUI("admin:manageVillages.enterCraftVillageName")}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            {fieldError("name")}
          </label>
          <label style={fieldLabelStyle}>
            Slug
            <input
                maxLength={200}
                placeholder={tUI("admin:manageVillages.generatedIfBlank")}
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
          </label>
          <label style={fieldLabelStyle}>
          <span
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            {tUI("admin:dashboardSections.regions")}{" "}
            <span aria-hidden="true" style={{ color: "var(--cr-danger-c62828)" }}>
              *
            </span>
          </span>
            <select
                {...fieldProps("regionId")}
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
              <option value="">{tUI("admin:manageVillages.selectRegion")}</option>
              {regions.map((region) => (
                  <option key={region._id} value={region._id}>
                    {region.name}
                  </option>
              ))}
            </select>
            {fieldError("regionId")}
          </label>
          <label style={fieldLabelStyle}>
          <span
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            {tUI("admin:manageVillages.provinceCity")}{" "}
            <span aria-hidden="true" style={{ color: "var(--cr-danger-c62828)" }}>
              *
            </span>
          </span>
            <select
                {...fieldProps("province")}
                required
                value={form.province}
                disabled={!form.regionId || loadingFormProvinces}
                onChange={(e) =>
                    setForm({ ...form, province: e.target.value, commune: "" })
                }
            >
              <option value="">
                {!form.regionId
                    ? tUI("admin:manageVillages.selectARegionFirst")
                    : loadingFormProvinces
                        ? tUI("admin:manageVillages.loadingProvincesCities")
                        : tUI("admin:manageVillages.selectProvinceCity")}
              </option>
              {hasLegacyProvince && (
                  <option value={form.province}>
                    {form.province}{" "}{tUI("admin:manageVillages.legacyData")}
                  </option>
              )}
              {formProvinces.map((p) => (
                  <option key={p.code ?? p.name} value={p.name}>
                    {p.name}
                  </option>
              ))}
            </select>
            {fieldError("province")}
          </label>
          <label style={fieldLabelStyle}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            {tUI("admin:manageVillages.communeWard")}
            <span aria-hidden="true" style={{ color: villageErrorColor }}>*</span>
          </span>
            <select
                {...fieldProps("commune")}
                required
                value={form.commune}
                disabled={!form.province || loadingFormWards}
                onChange={(e) => setForm({ ...form, commune: e.target.value })}
            >
              <option value="">
                {!form.province
                    ? tUI("admin:manageVillages.selectAProvinceCityFirst")
                    : loadingFormWards
                        ? tUI("admin:manageVillages.loadingCommunesWards")
                        : tUI("admin:manageVillages.selectCommuneWard")}
              </option>
              {hasLegacyCommune && (
                  <option value={form.commune}>{form.commune}{" "}{tUI("admin:manageVillages.legacyData")}</option>
              )}
              {formWards.map((w) => (
                  <option key={w.code ?? w.name} value={w.name}>
                    {w.name}
                  </option>
              ))}
            </select>
            {fieldError("commune")}
          </label>
          <label style={fieldLabelStyle}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            {tUI("admin:manageVillages.streetAddress")}
            <span aria-hidden="true" style={{ color: villageErrorColor }}>*</span>
          </span>
            <input
                {...fieldProps("address")}
                required
                maxLength={500}
                placeholder={tUI("admin:manageVillages.enterStreetAddress")}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            {fieldError("address")}
          </label>
        </div>

        <div style={{ ...fieldLabelStyle, marginTop: 14 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          {tUI("admin:manageVillages.villageOverview")}{" "}
          <span aria-hidden="true" style={{ color: "var(--cr-danger-c62828)" }}>
            *
          </span>
        </span>
          <div {...fieldProps("description")}><RichTextEditor label={tUI("admin:manageContributions.description")} value={form.description} disabled={saveBusy} onChange={html => setForm(prev => ({ ...prev, description: html }))} /></div>
          {fieldError("description")}
        </div>
        <div style={{ ...fieldLabelStyle, marginTop: 14 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          {tUI("admin:manageVillages.originsAndHistory")}
          <span aria-hidden="true" style={{ color: villageErrorColor }}>*</span>
        </span>
          <div {...fieldProps("history")}><RichTextEditor label={tUI("admin:manageVillages.originsAndHistory")} value={form.history} disabled={saveBusy} onChange={html => setForm(prev => ({ ...prev, history: html }))} /></div>
          {fieldError("history")}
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
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            {tUI("admin:manageVillages.coverImageUrl")}
            <span aria-hidden="true" style={{ color: villageErrorColor }}>*</span>
          </span>
            <input
                {...fieldProps("mainImage")}
                required
                placeholder={tUI("admin:manageVillages.pasteAnImageUrlOrUploadAnImage")}
                value={form.mainImage}
                onChange={(e) => { setImageIssue(""); setForm({ ...form, mainImage: e.target.value }); }}
            />
            {fieldError("mainImage")}
          </label>
          <label
              className="btn-outline"
              style={{ cursor: "pointer", whiteSpace: "nowrap", minHeight: 44 }}
          >
            <Upload size={15} />{" "}{tUI("admin:manageVillages.uploadImage")}
            <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={uploading || saveBusy}
                aria-label={tUI("admin:manageVillages.chooseImageFromComputer")}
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

            {tUI("admin:manageVillages.publishCraftVillage")}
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
                ? tUI("admin:manageVillages.theVillageWillBeVisibleToUsersAfterSaving")
                : tUI("admin:manageVillages.theVillageIsOnlyVisibleInTheAdminPortal")}
          </p>
        </div>
        <TranslationFields kind="Village" form={form} setForm={setForm} disabled={saveBusy}/>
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
            {tUI("common:cancel")}
          </button>
          <button type="submit" className="btn-primary" disabled={saveBusy || uploading || loadingFormProvinces || loadingFormWards}>
            {saveBusy ? tUI("admin:manageCraftDirectories.saving") : editingId ? tUI("admin:manageArtifacts.saveUpdates") : tUI("admin:manageVillages.create")}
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
            <h1>{tUI("admin:manageVillages.manageTraditionalCraftVillages")}</h1>
            <p>
              {tUI("admin:manageVillages.searchAndFilterVillagesByRegionProvinceAndStatus")}
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={openCreateForm}>
            <Plus size={17} />{" "}{tUI("admin:manageVillages.addCraftVillage")}
          </button>
        </div>

        <div className="admin-stat-grid">
          <AdminStatCard label={tUI("admin:manageVillages.totalCraftVillages")} value={stats?.total} icon={MapPin} selected={statusFilter === ""} onClick={() => { setStatusFilter(""); setCurrentPage(1); }} />
          <AdminStatCard label={tUI("admin:manageArtifacts.published_f9887")} value={stats?.published} icon={Eye} tone="success" selected={statusFilter === "true"} onClick={() => { setStatusFilter("true"); setCurrentPage(1); }} />
          <AdminStatCard label={tUI("admin:manageArtifacts.unpublished")} value={stats?.hidden} icon={EyeOff} tone="neutral" selected={statusFilter === "false"} onClick={() => { setStatusFilter("false"); setCurrentPage(1); }} />
        </div>
        {statsError && <p className="admin-filter-meta" role="status">{tUI("admin:manageRegions.unableToLoadStatistics")}{" "}<button type="button" className="btn-outline" onClick={loadStats}>{tUI("common:retry")}</button></p>}
        <div className="admin-filter-card admin-heritage-filters admin-village-filters">
          <label className="admin-search">
            <Search size={17} color="var(--text-muted)" />
            <input
                aria-label={tUI("admin:manageVillages.findCraftVillages")}
                placeholder={tUI("admin:manageVillages.searchNameOrDescription")}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}

            />
          </label>
          <select
              aria-label={tUI("admin:manageVillages.filterRegions")}
              value={regionFilter}
              onChange={(event) => {
                setRegionFilter(event.target.value);
                setProvinceFilter("");
                setCommuneFilter("");
                setCurrentPage(1);
              }}
          >
            <option value="">{tUI("admin:manageVillages.allRegions")}</option>
            {regions.map((region) => (
                <option key={region._id} value={region._id}>
                  {region.name}
                </option>
            ))}
          </select>
          <select
              aria-label={tUI("admin:manageVillages.filterProvincesCities")}
              value={provinceFilter}
              disabled={!regionFilter}
              onChange={(event) => {
                setProvinceFilter(event.target.value);
                setCommuneFilter("");
                setCurrentPage(1);
              }}
          >
            <option value="">
              {regionFilter ? tUI("admin:manageVillages.allProvincesCities") : tUI("admin:manageVillages.selectARegionFirst_5e3f6")}
            </option>
            {filterProvinces.map((p) => (
                <option key={p.code ?? p.name} value={p.name}>
                  {p.name}
                </option>
            ))}
          </select>
          <select
              aria-label={tUI("admin:manageVillages.filterCommunesWards")}
              value={communeFilter}
              disabled={!provinceFilter}
              onChange={(event) => {
                setCommuneFilter(event.target.value);
                setCurrentPage(1);
              }}
          >
            <option value="">
              {provinceFilter ? tUI("admin:manageVillages.allCommunesWards") : tUI("admin:manageVillages.selectAProvinceFirst")}
            </option>
            {filterWards.map((w) => (
                <option key={w.code ?? w.name} value={w.name}>
                  {w.name}
                </option>
            ))}
          </select>
          <select
              aria-label={tUI("admin:manageCraftDirectories.filterStatus")}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
          >
            <option value="">{tUI("admin:manageVillages.allStatuses")}</option>
            <option value="true">{tUI("admin:manageArtifacts.published_f9887")}</option>
            <option value="false">{tUI("admin:manageCrafts.hidden")}</option>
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
              ? tUI("admin:manageCrafts.updating")
              : tUI("admin:manageVillages.craftVillagesFoundV1", { v1: villages.length })}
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
            <RotateCcw size={14} />{" "}{tUI("admin:manageVillages.clearFilters")}
          </button>
        </div>
        <div className="admin-table-wrapper admin-heritage-table-wrapper">
          <table role="table" data-responsive-table="true" className="admin-table"
          >
            <thead role="rowgroup">
            <tr role="row"
            >
              <th role="columnheader" scope="col">{tUI("admin:manageCrafts.images")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageVillages.craftVillageName")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageVillages.provinceCityCommuneWard")}</th>
              <th role="columnheader" scope="col">{tUI("admin:dashboardSections.regions")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.status")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.actions")}</th>
            </tr>
            </thead>
            <tbody role="rowgroup">
            {visibleVillages.map((village) => (
                <tr role="row"
                    key={village._id}
                >
                  <td role="cell" data-label={uiI18n.t("admin:manageCrafts.images")}>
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
                  <td role="cell" data-label={uiI18n.t("admin:manageVillages.craftVillageName")} style={{ fontWeight: 600 }}>
                    {village.name}
                  </td>
                  <td role="cell" data-label={uiI18n.t("admin:manageVillages.provinceCityCommuneWard")}>
                    {[village.province, village.commune]
                        .filter(Boolean)
                        .join(" — ") || "—"}
                  </td>
                  <td role="cell" data-label={uiI18n.t("admin:dashboardSections.regions")}>
                    {village.regionId?.name || "—"}
                  </td>
                  <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.status")}>
                    <span className={`admin-publication-badge ${village.isPublished ? "is-published" : ""}` }>{village.isPublished ? uiI18n.t("admin:manageArtifacts.published_f9887") : uiI18n.t("admin:manageCrafts.hidden")}</span>
                  </td>
                  <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.actions")} data-mobile-wide="true">
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                          type="button"
                          className="btn-outline"
                          onClick={() => handleEdit(village)}
                      >
                        <Pencil size={14} />{" "}{uiI18n.t("admin:manageArtifacts.edit")}
                      </button>
                      <button
                          type="button"
                          className="btn-outline"
                          onClick={() => handleToggleStatus(village)}
                      >
                        {village.isPublished ? uiI18n.t("admin:manageArtifacts.hide") : uiI18n.t("admin:manageArtifacts.published_cde25")}
                      </button>
                      <button
                          type="button"
                          className="btn-outline"
                          style={{ color: "var(--cr-danger-c62828)", borderColor: "var(--cr-danger-border-f5c2c7)" }}
                          onClick={() => handleDelete(village)}
                      >
                        <Trash2 size={14} />{" "}{uiI18n.t("common:delete")}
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
                {tUI("admin:manageVillages.noCraftVillagesMatchTheFilters")}
              </p>
          )}
        </div>
        {villages.length > 0 && (
            <div className="admin-pagination admin-heritage-pagination">
          <span style={{ color: "var(--text-muted)", fontSize: ".9rem" }}>
            {tUI("admin:manageRegions.showing")}{" "}
            <strong style={{ color: "var(--text-dark)" }}>
              {(currentPage - 1) * pageSize + 1}–
              {Math.min(currentPage * pageSize, villages.length)}
            </strong>{" "}
            / {villages.length}{" "}{tUI("common:items.village")}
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
                {tUI("common:pagination.size")}
                <input
                    type="number"
                    min="1"
                    step="1"
                    value={pageSizeInput}
                    onChange={(event) => handlePageSizeChange(event.target.value)}
                    onBlur={normalizePageSizeInput}
                    aria-label={tUI("admin:manageVillages.craftVillagesPerPage")}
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
                  {tUI("common:pagination.previous")}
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
              {tUI("admin:manageRegions.page")}{" "}{currentPage} / {totalPages}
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
                  {tUI("common:pagination.next")}
                </button>
              </div>
            </div>
        )}
      </div>
  );
}
