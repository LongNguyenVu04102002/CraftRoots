import TranslationFields from "../../components/heritage/TranslationFields";
import { translationFormData, prepareTranslationForm, heritageSearchText } from "../../i18n/heritageData";
import { translateApiError, apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import useModalExit from "../../components/motion/useModalExit";
import AdminStatCard from "../../components/admin/AdminStatCard";
import { useToast } from "../../contexts/ToastContext";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  RotateCcw,
  Folder,
  FolderTree,
  ChevronRight,
  ChevronDown,
  Eye,
  EyeOff,
  CornerDownRight,
} from "lucide-react";
import { craftDirectoryService } from "../../services/craftDirectoryService";
import Loading from "../../components/Loading";
import "./ManageCraftDirectories.css";

// Các trường vẫn sử dụng đúng cấu trúc dữ liệu Backend hiện tại.
const emptyForm = {
  name: "",
  slug: "",
  description: "",
  imageUrl: "",
  parentId: "",
  position: "main",
  sortOrder: 0,
};
const getId = (value) =>
    String(typeof value === "object" ? value?._id || "" : value || "");
const normalize = (value) =>
    String(value ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");
const makeSlug = (value) =>
    normalize(value)
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
const getError = (err, fallback) => translateApiError(err, fallback, "");
const sorted = (items) =>
    [...items].sort(
        (a, b) =>
            (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
            a.name.localeCompare(b.name, "vi"),
    );

// Component độc lập. Cha render khi mở và bỏ render khi đóng.
// onClose: đóng Modal; onChanged (tùy chọn): thông báo đã thay đổi dữ liệu.
export default function ManageCraftDirectories({ onClose, onChanged }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const { showToast } = useToast();
  const dialogRef = useRef(null);
  const exitModal = useModalExit(dialogRef);
  const editorRef = useRef(null);
  const confirmRef = useRef(null);
  const busyRef = useRef(false);
  const [directories, setDirectories] = useState([]);
  const [expanded, setExpanded] = useState(new Set());
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useApiErrorState("");
  const [form, setForm] = useState(null);
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [pending, setPending] = useState(null);
  const [dialogError, setDialogError] = useApiErrorState("");

  // Sử dụng dialog gốc của trình duyệt để khóa tương tác với nền.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  const loadDirectories = async () => {
    setLoading(true);
    try {
      const data = await craftDirectoryService.getAll();
      if (!Array.isArray(data)) throw new Error(uiI18n.t("admin:manageCraftDirectories.invalidData"));
      setDirectories(data);
    } catch (err) {
      setError(
          apiErrorInfo(err, "", "admin:manageCraftDirectories.unableToLoadCraftGroupsTryReloading"),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectories();
  }, []);
  useEffect(() => {
    if (form) editorRef.current?.scrollIntoView({ block: "nearest" });
  }, [editingId, Boolean(form)]);
  // Mở hộp thoại xác nhận giữa màn hình
  useEffect(() => {
    const dialog = confirmRef.current;

    if (!pending || !dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [pending]);

  const clearMessages = () => {
    setError("");
  };
  const begin = () => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    return true;
  };
  const finish = () => {
    busyRef.current = false;
    setBusy(false);
  };
  const requestClose = () => {
    if (!busyRef.current) exitModal(() => onClose?.());
  };
  const byId = new Map(directories.map((item) => [getId(item._id), item]));
  const roots = sorted(directories.filter((item) => !getId(item.parentId)));
  const childrenOf = (id) =>
      sorted(directories.filter((item) => getId(item.parentId) === getId(id)));
  // Phân loại nhóm nghề chính và nhóm nghề con
  const mainDirectories = directories.filter((item) => !getId(item.parentId));

  const subDirectories = directories.filter((item) => getId(item.parentId));

  // Tổng số nhóm
  const mainCount = mainDirectories.length;
  const subCount = subDirectories.length;

  // Số nhóm đang hiển thị
  const activeMainCount = mainDirectories.filter(
      (item) => item.isActive,
  ).length;

  const activeSubCount = subDirectories.filter((item) => item.isActive).length;

  const activeCount = activeMainCount + activeSubCount;

  // Số nhóm đã ẩn
  const hiddenMainCount = mainCount - activeMainCount;
  const hiddenSubCount = subCount - activeSubCount;

  const hiddenCount = hiddenMainCount + hiddenSubCount;

  const renderStatValue = (total, main, sub) => {
    if (loading) return "…";

    return (
        <>
          <span>{total}</span>

          <span className="cdm-stat-breakdown">
          <span className="cdm-stat-line">
            <span>{uiI18n.t("admin:manageCraftDirectories.mainGroup")}</span>

            <span className="cdm-stat-number">{main}</span>
          </span>

          <span className="cdm-stat-line">
            <span>{uiI18n.t("admin:manageCraftDirectories.subgroup")}</span>

            <span className="cdm-stat-number">{sub}</span>
          </span>
        </span>
        </>
    );
  };

  const searching = Boolean(search.trim()) || status !== "all";
  const matches = (item) => {
    const parentName = byId.get(getId(item.parentId))?.name || "";
    return (
        normalize(`${heritageSearchText(item)} ${item.slug} ${parentName}`).includes(
            normalize(search.trim()),
        ) &&
        (status === "all" ||
            (status === "active" ? item.isActive : !item.isActive))
    );
  };
  // Dữ liệu cũ sai phân cấp không bị biến mất khỏi giao diện.
  const rootIds = new Set(roots.map((item) => getId(item._id)));
  const misplaced = directories.filter((item) => {
    const parent = getId(item.parentId);
    return parent && !rootIds.has(parent);
  });
  const visibleRoots = roots.filter(
      (item) => matches(item) || childrenOf(item._id).some(matches),
  );
  const current = byId.get(editingId);
  const hasChildren = Boolean(editingId && childrenOf(editingId).length);
  const parentOptions = roots.filter(
      (item) => getId(item._id) !== editingId && item.isActive && !hasChildren,
  );
  // Cho phép sửa thông tin nhóm đã ẩn mà không buộc đổi nhóm cấp trên.
  if (!hasChildren && current && !current.isActive && getId(current.parentId)) {
    const oldParent = byId.get(getId(current.parentId));
    if (
        oldParent &&
        !getId(oldParent.parentId) &&
        getId(oldParent._id) !== editingId &&
        !parentOptions.some((item) => getId(item._id) === getId(oldParent._id))
    ) {
      parentOptions.push(oldParent);
    }
  }

  const toggle = (id) =>
      setExpanded((old) => {
        const next = new Set(old);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
  const openCreate = (parentId = "") => {
    setShowFieldErrors(false);
    clearMessages();
    setPending(null);
    setEditingId(null);
    setForm({ ...emptyForm, parentId, position: parentId ? "sub" : "main" });
  };
  const openEdit = (item) => {
    setShowFieldErrors(false);
    clearMessages();
    setPending(null);
    setEditingId(getId(item._id));
    setForm({
      ...translationFormData("CraftDirectory", item),
      name: item.name || "",
      slug: item.slug || "",
      description: item.description || "",
      imageUrl: item.imageUrl || "",
      parentId: getId(item.parentId),
      position: getId(item.parentId) ? "sub" : "main",
      sortOrder: item.sortOrder ?? 0,
    });
  };
  const closeEditor = () => {
    setShowFieldErrors(false);
    setForm(null);
    setEditingId(null);
  };
  const change = (key, value) => setForm((old) => ({ ...old, [key]: value }));

  // Vị trí chỉ là lựa chọn trên giao diện; Backend vẫn nhận parentId.
  const changePosition = (position) => {
    setForm((old) => ({
      ...old,
      position,
      parentId: position === "main" ? "" : old.parentId,
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!form || busyRef.current) return;
    clearMessages();
    const name = form.name.trim();
    // Giữ nguyên đường dẫn cũ khi đổi tên để không làm hỏng liên kết.
    const slug = editingId ? form.slug || makeSlug(name) : makeSlug(name);
    const sortOrder = Number(form.sortOrder);
    setShowFieldErrors(true);
    const invalidName = !name || !makeSlug(name) || !slug || name.length > 100;
    const invalidSortOrder =
        String(form.sortOrder).trim() === "" ||
        !Number.isInteger(sortOrder) || sortOrder < 0;
    const invalidParent =
        form.position === "sub" &&
        (!form.parentId || !parentOptions.some((item) => getId(item._id) === form.parentId));
    const invalidDescription = !form.description.trim() || form.description.length > 20000;
    if (invalidName || invalidSortOrder || invalidParent || invalidDescription) return;
    const translated = prepareTranslationForm("CraftDirectory", form, tUI);
    if (!translated || !begin()) return;
    try {
      const payload = {
        translations: translated.translations,
        name,
        slug,
        description: form.description.trim(),
        imageUrl: form.imageUrl.trim(),
        parentId: form.position === "main" ? null : form.parentId,
        sortOrder,
      };
      if (editingId) await craftDirectoryService.update(editingId, payload);
      else await craftDirectoryService.create(payload);
      if (payload.parentId)
        setExpanded((old) => new Set([...old, payload.parentId]));
      showToast(
          {
            title: editingId
                ? uiI18n.t("admin:manageCraftDirectories.craftGroupChangesSaved")
                : uiI18n.t("admin:manageCraftDirectories.newCraftGroupAdded"),
          },
          dialogRef.current,
      );
      closeEditor();
      await loadDirectories();
      // Callback báo cho component cha biết dữ liệu đã thay đổi.
      onChanged?.();
    } catch (err) {
      setError(apiErrorInfo(err, "", "admin:manageCraftDirectories.unableToSaveCraftGroup"));
    } finally {
      finish();
    }
  };

  const openConfirm = (item, action) => {
    clearMessages();
    setDialogError("");
    setPending({ item, action });
  };
  const confirmAction = async () => {
    if (!pending || busyRef.current) return;
    setDialogError("");
    const { item, action } = pending;
    const id = getId(item._id);
    if (!begin()) return;
    try {
      if (action === "delete") await craftDirectoryService.permanentDelete(id);
      else if (action === "hide") await craftDirectoryService.remove(id);
      else await craftDirectoryService.toggleActive(id, true);
      const messages = {
        delete: uiI18n.t("admin:manageCraftDirectories.craftGroupPermanentlyDeleted"),
        hide: uiI18n.t("admin:manageCraftDirectories.craftGroupHidden"),
        restore: uiI18n.t("admin:manageCraftDirectories.craftGroupRestored"),
      };
      showToast({ title: messages[action] }, dialogRef.current);
      setPending(null);
      if (editingId === id) closeEditor();
      await loadDirectories();
      onChanged?.();
    } catch (err) {
      // Backend là nơi kiểm tra liên kết thực tế, kể cả nghề đã ẩn.
      setDialogError(apiErrorInfo(err, "", "admin:manageCraftDirectories.unableToPerformThisAction"));
    } finally {
      finish();
    }
  };

  const renderItem = (item, isRoot = false) => {
    const id = getId(item._id);
    const children = isRoot ? childrenOf(id) : [];
    const open = searching || expanded.has(id);
    return (
        <div key={id} className={`cdm-item${isRoot ? " is-root" : ""}`}>
          <div className="cdm-item-main">
            {isRoot ? (
                <button
                    type="button"
                    className="btn-icon"
                    onClick={() => toggle(id)}
                    disabled={searching || !children.length}
                    aria-expanded={open}
                    aria-label={`${open ? uiI18n.t("admin:manageCraftDirectories.showLess") : uiI18n.t("admin:manageCraftDirectories.expand")} ${item.name}`}
                >
                  {open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </button>
            ) : (
                <CornerDownRight size={17} color="var(--text-muted)" />
            )}
            <Folder size={isRoot ? 21 : 18} color="var(--cr-warning)" />
            <div className="cdm-item-text">
              <strong>{item.name}</strong>
              <div className="cdm-muted">
                {isRoot
                    ? uiI18n.t("admin:manageCraftDirectories.v1Subgroups", { v1: children.length })
                    : uiI18n.t("admin:manageCraftDirectories.subgroups")}{" "}
                {uiI18n.t("admin:manageCraftDirectories.order")}{" "}{item.sortOrder ?? 0}
              </div>
              {item.description && (
                  <div className="cdm-item-description">{item.description}</div>
              )}
            </div>
            <span className={`cdm-status${item.isActive ? " is-active" : ""}`}>
            {item.isActive ? uiI18n.t("admin:manageCraftDirectories.visible") : uiI18n.t("admin:manageArtifacts.hidden")}
          </span>
          </div>
          <div className="cdm-item-actions">
            {isRoot && item.isActive && (
                <button
                    type="button"
                    className="btn-outline cdm-action-button"
                    disabled={busy || loading || !!pending}
                    onClick={() => openCreate(id)}
                >
                  <Plus size={15} />{" "}{uiI18n.t("admin:manageCraftDirectories.addSubgroup")}
                </button>
            )}
            <button
                type="button"
                className="btn-outline cdm-action-button"
                disabled={busy || loading || !!pending}
                onClick={() => openEdit(item)}
            >
              <Pencil size={15} />{" "}{uiI18n.t("admin:manageArtifacts.edit")}
            </button>
            <button
                type="button"
                className="btn-outline cdm-action-button"
                disabled={busy || loading || !!pending}
                onClick={() =>
                    openConfirm(item, item.isActive ? "hide" : "restore")
                }
            >
              {item.isActive ? <EyeOff size={15} /> : <RotateCcw size={15} />}
              {item.isActive ? uiI18n.t("admin:manageArtifacts.hide") : uiI18n.t("admin:manageCraftDirectories.restore")}
            </button>
            <button
                type="button"
                className="btn-outline cdm-action-danger"
                disabled={busy || loading || !!pending}
                onClick={() => openConfirm(item, "delete")}
            >
              <Trash2 size={15} />{" "}{uiI18n.t("common:delete")}
            </button>
          </div>
        </div>
    );
  };

  return createPortal(
      <dialog
          ref={dialogRef}
          className="craft-directory-dialog admin-card-scope"
          aria-labelledby="craft-directory-title"
          onCancel={(event) => {
            event.preventDefault();
            if (busyRef.current) return;
            if (pending) setPending(null);
            else if (form) closeEditor();
            else requestClose();
          }}
      >
        <header className="cdm-header">
          <div className="cdm-header-main">
            <FolderTree size={26} color="var(--cr-success)" />
            <div>
              <h2 id="craft-directory-title" className="cdm-title">
                {tUI("admin:manageCraftDirectories.manageCraftCategories")}
              </h2>
              <p className="cdm-subtitle">
                {tUI("admin:manageCraftDirectories.organizeCraftGroupsForEasierBrowsingAndManagement")}
              </p>
            </div>
          </div>
          <button
              type="button"
              className="btn-outline"
              onClick={requestClose}
              disabled={busy}
              aria-label={tUI("admin:manageCraftDirectories.closeCategoryManagement")}
          >
            <X size={18} />{" "}{tUI("admin:manageArtisanApplications.close")}
          </button>
        </header>
        <div className="cdm-body">
          <div className="admin-stat-grid">
            {/* TỔNG DANH MỤC NGHỀ */}
            <AdminStatCard
                label={tUI("admin:manageCraftDirectories.totalCraftCategories")}
                value={renderStatValue(directories.length, mainCount, subCount)}
                icon={FolderTree}
                selected={status === "all"}
                onClick={() => setStatus("all")}
            />

            {/* NHÓM NGHỀ ĐANG HIỂN THỊ */}
            <AdminStatCard
                label={tUI("admin:manageCraftDirectories.visible")}
                value={renderStatValue(
                    activeCount,
                    activeMainCount,
                    activeSubCount,
                )}
                icon={Eye}
                tone="success"
                selected={status === "active"}
                onClick={() => setStatus("active")}
            />

            {/* NHÓM NGHỀ ĐÃ ẨN */}
            <AdminStatCard
                label={tUI("admin:manageArtifacts.hidden")}
                value={renderStatValue(
                    hiddenCount,
                    hiddenMainCount,
                    hiddenSubCount,
                )}
                icon={EyeOff}
                tone="neutral"
                selected={status === "inactive"}
                onClick={() => setStatus("inactive")}
            />
          </div>
          {/* Thanh tìm kiếm và bộ lọc đồng bộ, tự xuống dòng khi hẹp. */}
          <div className="admin-directory-toolbar cdm-toolbar">
            <label className="cdm-search">
              <Search size={17} color="var(--text-muted)" className="cdm-no-shrink" />
              <input
                  aria-label={tUI("admin:manageCraftDirectories.findCraftGroups")}
                  placeholder={tUI("admin:manageCraftDirectories.searchCraftGroups")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="cdm-search-input"
              />
            </label>
            <div className="cdm-status-filter">
              <select
                  aria-label={tUI("admin:manageCraftDirectories.filterStatus")}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="cdm-select"
              >
                <option value="all">{tUI("admin:manageArtifacts.allStatuses")}</option>
                <option value="active">{tUI("admin:manageCraftDirectories.visible")}</option>
                <option value="inactive">{tUI("admin:manageArtifacts.hidden")}</option>
              </select>
            </div>
            <button
                type="button"
                className="btn-outline cdm-toolbar-button"
                disabled={busy || loading}
                onClick={() => {
                  clearMessages();
                  loadDirectories();
                }}
            >
              <RotateCcw size={15} />{" "}{tUI("admin:manageArtifacts.reload")}
            </button>
            <button
                type="button"
                className="btn-primary cdm-toolbar-button"
                disabled={busy || loading || !!pending}
                onClick={() => openCreate()}
            >
              <Plus size={17} />{" "}{tUI("admin:manageCraftDirectories.addCraftGroup")}
            </button>
          </div>
          {error && (
              <div className="alert-error cdm-page-error" role="alert">
                {error}
              </div>
          )}
          {form && (
              <form
                  ref={editorRef}
                  className="craft-directory-form cdm-form"
                  onSubmit={handleSave}
                  noValidate
              >
                <div className="cdm-form-header">
                  <h3 className="cdm-form-title">
                    {editingId ? tUI("admin:manageCraftDirectories.editCraftGroup") : tUI("admin:manageCraftDirectories.addNewCraftGroup")}
                  </h3>
                  <button
                      type="button"
                      className="btn-icon"
                      onClick={closeEditor}
                      disabled={busy}
                      aria-label={tUI("admin:manageCraftDirectories.closeForm")}
                  >
                    <X size={18} />
                  </button>
                </div>
                <fieldset disabled={busy || !!pending} className="cdm-fieldset">
                  <div className="cdm-field-grid">
                    <label className="cdm-field">
                      {tUI("admin:manageCraftDirectories.craftGroupName")}
                      <input
                          required
                          maxLength={100}
                          aria-invalid={showFieldErrors && (!makeSlug(form.name) || form.name.trim().length > 100)}
                          value={form.name}
                          onChange={(e) => change("name", e.target.value)}
                          placeholder={tUI("admin:manageCraftDirectories.eGDecorativeCeramics")}
                      />
                      {showFieldErrors && (!makeSlug(form.name) || form.name.trim().length > 100) && <small className="cr-inline-field-error" role="alert">{tUI("admin:manageCraftDirectories.invalidGroupName")}</small>}
                    </label>
                    <label className="cdm-field">
                      {tUI("admin:manageCraftDirectories.displayOrder")}
                      <input
                          required
                          type="number"
                          aria-invalid={showFieldErrors && (String(form.sortOrder).trim() === "" || !Number.isInteger(Number(form.sortOrder)) || Number(form.sortOrder) < 0)}
                          min="0"
                          step="1"
                          value={form.sortOrder}
                          onChange={(e) => change("sortOrder", e.target.value)}
                      />
                      {showFieldErrors && (String(form.sortOrder).trim() === "" || !Number.isInteger(Number(form.sortOrder)) || Number(form.sortOrder) < 0) && <small className="cr-inline-field-error" role="alert">{tUI("admin:manageCraftDirectories.invalidSortOrder")}</small>}
                      <small className="cdm-muted">
                        {tUI("admin:manageCraftDirectories.lowerNumbersAppearFirstDefaultIs0")}
                      </small>
                    </label>
                  </div>
                  {/* Chọn cách phân loại bằng ngôn ngữ thân thiện. */}
                  <fieldset className="cdm-position-fieldset">
                    <legend className="cdm-position-legend">
                      {tUI("admin:manageCraftDirectories.howWouldYouLikeToOrganizeThisCraftGroup")}
                    </legend>
                    <div className="cdm-position-grid">
                      {[
                        {
                          value: "main",
                          title: tUI("admin:manageCraftDirectories.createMainGroup"),
                          editTitle: tUI("admin:manageCraftDirectories.makeAMainGroup"),
                          description:
                              tUI("admin:manageCraftDirectories.anIndependentGroupEGCeramicsOrTextiles"),
                          Icon: Folder,
                        },
                        {
                          value: "sub",
                          title: tUI("admin:manageCraftDirectories.addToAnExistingGroup"),
                          editTitle: tUI("admin:manageCraftDirectories.placeWithinAnExistingGroup"),
                          description:
                              tUI("admin:manageCraftDirectories.aSubgroupEGDecorativeCeramicsWithinCeramics"),
                          Icon: FolderTree,
                        },
                      ].map(({ value, title, editTitle, description, Icon }) => {
                        const checked = form.position === value;
                        const disabled =
                            value === "sub" &&
                            (hasChildren || (!parentOptions.length && !checked));
                        return (
                            <label
                                key={value}
                                className={`cdm-position-option${checked ? " is-selected" : ""}${disabled ? " is-disabled" : ""}`}
                            >
                              <input
                                  type="radio"
                                  name="directory-position"
                                  value={value}
                                  checked={checked}
                                  disabled={disabled}
                                  onChange={() => changePosition(value)}
                                  className="cdm-position-radio"
                              />
                              <div className="cdm-position-text">
                                <strong>{editingId ? editTitle : title}</strong>
                                <div className="cdm-position-description">
                                  {description}
                                </div>
                              </div>
                              <Icon
                                  size={21}
                                  color="var(--cr-warning)"
                                  className="cdm-no-shrink"
                              />
                            </label>
                        );
                      })}
                    </div>
                    {hasChildren && (
                        <p className="cdm-position-note">
                          {tUI("admin:manageCraftDirectories.thisGroupContainsSubgroupsAndCannotBeMovedIntoAnother")}
                        </p>
                    )}
                    {!hasChildren && !parentOptions.length && (
                        <p className="cdm-position-note">
                          {tUI("admin:manageCraftDirectories.noSuitableMainGroupCreateOrRestoreAMainGroup")}
                        </p>
                    )}
                    {form.position === "sub" && (
                        <div className="cdm-parent-field">
                          <label className="cdm-field">
                            {tUI("admin:manageCraftDirectories.parentCraftGroup")}
                            <select
                                required
                                aria-invalid={showFieldErrors && (!form.parentId || !parentOptions.some(item => getId(item._id) === form.parentId))}
                                value={form.parentId}
                                onChange={(e) => change("parentId", e.target.value)}
                                className="cdm-select"
                            >
                              <option value="">{tUI("admin:manageCraftDirectories.selectCraftGroup")}</option>
                              {form.parentId &&
                                  !parentOptions.some(
                                      (item) => getId(item._id) === form.parentId,
                                  ) && (
                                      <option value={form.parentId} disabled>
                                        {byId.get(form.parentId)?.name || tUI("admin:manageCraftDirectories.previousGroup")}{" "}{tUI("admin:manageCraftDirectories.selectAgain")}
                                      </option>
                                  )}
                              {parentOptions.map((item) => (
                                  <option key={getId(item._id)} value={getId(item._id)}>
                                    {item.name}
                                    {item.isActive ? "" : uiI18n.t("admin:manageCraftDirectories.hiddenRetainingExistingLink")}
                                  </option>
                              ))}
                            </select>
                            {showFieldErrors && (!form.parentId || !parentOptions.some(item => getId(item._id) === form.parentId)) && <small className="cr-inline-field-error" role="alert">{tUI("admin:manageCraftDirectories.selectAValidMainGroupOrMakeThisAMain")}</small>}
                            <small className="cdm-muted">
                              {tUI("admin:manageCraftDirectories.theListIsPopulatedFromTheMainCraftGroupsIn")}
                            </small>
                          </label>
                        </div>
                    )}
                    <div className="cdm-preview">
                      <div className="cdm-preview-title">
                        {tUI("admin:manageCraftDirectories.previewHierarchy")}
                      </div>
                      {form.position === "main" ? (
                          <div className="cdm-preview-row">
                            <Folder size={20} color="var(--cr-warning)" />
                            <strong>{form.name.trim() || tUI("admin:manageCraftDirectories.newCraftGroup")}</strong>
                          </div>
                      ) : (
                          <>
                            <div className="cdm-preview-row">
                              <Folder size={20} color="var(--cr-warning)" />
                              <strong>
                                {byId.get(form.parentId)?.name ||
                                    tUI("admin:manageCraftDirectories.noCraftGroupSelected")}
                              </strong>
                            </div>
                            <div className="cdm-preview-child">
                              <CornerDownRight size={17} color="var(--text-muted)" />
                              <Folder size={18} color="var(--cr-warning)" />
                              {form.name.trim() || tUI("admin:manageCraftDirectories.newCraftGroup")}
                            </div>
                          </>
                      )}
                    </div>
                  </fieldset>
                  <label className="cdm-description-field">
                    {tUI("admin:manageContributions.description")}
                    <textarea
                        rows={3}
                        aria-invalid={showFieldErrors && (!form.description.trim() || form.description.length > 20000)}
                        maxLength={20000}
                        value={form.description}
                        onChange={(e) => change("description", e.target.value)}
                        placeholder={tUI("admin:manageCraftDirectories.describeTheCraftGroup")}
                    />
                    {showFieldErrors && (!form.description.trim() || form.description.length > 20000) && <small className="cr-inline-field-error" role="alert">{tUI("admin:craftRequired.richText")}</small>}
                  </label>
                  <small className="cdm-slug-note">
                    {tUI("admin:manageCraftDirectories.theSystemGeneratesTheCraftGroupSlugAutomatically")}
                  </small>
                </fieldset>
                <TranslationFields kind="CraftDirectory" form={form} setForm={setForm} disabled={busy}/>
                <div className="cdm-form-actions">
                  <button
                      type="button"
                      className="btn-outline"
                      disabled={busy}
                      onClick={closeEditor}
                  >
                    {tUI("common:cancel")}
                  </button>
                  <button
                      type="submit"
                      className="btn-primary"
                      disabled={
                          busy ||
                          loading ||
                          !!pending
                      }
                  >
                    {busy ? tUI("admin:manageCraftDirectories.saving") : tUI("admin:manageCraftDirectories.saveCraftGroup")}
                  </button>
                </div>
              </form>
          )}
          {/* HỘP THOẠI XÁC NHẬN THAO TÁC */}
          {pending && (
              <dialog
                  ref={confirmRef}
                  className="craft-directory-confirm"
                  aria-labelledby="confirm-directory-action"
                  aria-describedby="confirm-directory-description"
                  onCancel={(event) => {
                    event.preventDefault();
                    event.stopPropagation();

                    if (!busyRef.current) {
                      setPending(null);
                    }
                  }}
              >
                {/* Biểu tượng thao tác */}
                <div
                    className={`cdm-confirm-icon${pending.action === "hide" ? "" : ` is-${pending.action}`}`}
                >
                  {pending.action === "delete" ? (
                      <Trash2 size={29} />
                  ) : pending.action === "restore" ? (
                      <Eye size={29} />
                  ) : (
                      <EyeOff size={29} />
                  )}
                </div>

                {/* Tiêu đề */}
                <h3 id="confirm-directory-action">
                  {pending.action === "delete"
                      ? tUI("admin:manageCraftDirectories.deleteCraftGroup")
                      : pending.action === "hide"
                          ? tUI("admin:manageCraftDirectories.hideCraftGroup")
                          : tUI("admin:manageCraftDirectories.restoreCraftGroup")}
                </h3>

                {/* Tên nhóm nghề */}
                <p className="cdm-confirm-question">
                  {tUI("admin:manageCraftDirectories.areYouSureYouWantTo")}{" "}
                  {pending.action === "delete"
                      ? tUI("admin:manageCraftDirectories.delete")
                      : pending.action === "hide"
                          ? tUI("admin:manageCraftDirectories.hide")
                          : tUI("admin:manageCraftDirectories.restore_aec4c")}{" "}
                  {tUI("admin:manageCraftDirectories.craftGroup")}{" "}<strong>{pending.item.name}</strong>{" "}{tUI("admin:manageCraftDirectories.label")}
                </p>

                {/* Giải thích thao tác */}
                <p
                    id="confirm-directory-description"
                    className="cdm-confirm-description"
                >
                  {pending.action === "delete"
                      ? tUI("admin:manageCraftDirectories.dataWillBePermanentlyDeletedAndCannotBeRecoveredOnly")
                      : pending.action === "hide"
                          ? tUI("admin:manageCraftDirectories.theGroupWillNoLongerAppearInThePublicList")
                          : tUI("admin:manageCraftDirectories.theGroupWillAppearInThePublicListAgain")}
                </p>

                {/* Hiển thị lỗi từ Backend */}
                {dialogError && (
                    <div className="alert-error cdm-confirm-error" role="alert">
                      {dialogError}
                    </div>
                )}

                {/* Nút thao tác */}
                <div className="craft-directory-confirm-actions">
                  <button
                      autoFocus
                      type="button"
                      className="btn-outline"
                      disabled={busy}
                      onClick={() => setPending(null)}
                  >
                    {tUI("common:cancel")}
                  </button>

                  <button
                      type="button"
                      className={`btn-primary${pending.action === "delete" ? " cdm-confirm-delete" : ""}`}
                      disabled={busy}
                      onClick={confirmAction}
                  >
                    {busy
                        ? tUI("admin:manageArtisanApplications.processing")
                        : pending.action === "delete"
                            ? tUI("admin:manageArtifacts.confirmDeletion")
                            : pending.action === "hide"
                                ? tUI("admin:manageCraftDirectories.confirmHide")
                                : tUI("admin:manageCraftDirectories.restore")}
                  </button>
                </div>
              </dialog>
          )}
          <div className="cdm-list-note">
            {tUI("admin:manageCraftDirectories.useTheArrowToExpandOrCollapseAGroupEach")}
          </div>
          {loading ? (
              <Loading />
          ) : (
              <div className="cdm-list">
                {visibleRoots.map((root) => {
                  const id = getId(root._id);
                  const children = childrenOf(id);
                  const shownChildren = searching
                      ? children.filter(matches)
                      : children;
                  return (
                      <div key={id} className="cdm-group">
                        {renderItem(root, true)}
                        {(searching || expanded.has(id)) &&
                            shownChildren.map((child) => (
                                <div key={child._id} className="cdm-child">
                                  {renderItem(child)}
                                </div>
                            ))}
                      </div>
                  );
                })}
                {misplaced.filter(matches).length > 0 && (
                    <div className="cdm-group">
                      <p className="cdm-misplaced-warning">
                        {tUI("admin:manageCraftDirectories.groupsRequiringReorganizationLegacyHierarchy")}
                      </p>
                      {misplaced.filter(matches).map((item) => renderItem(item))}
                    </div>
                )}
                {!visibleRoots.length && !misplaced.filter(matches).length && (
                    <p className="cdm-empty">{tUI("admin:manageCraftDirectories.noMatchingCraftGroups")}</p>
                )}
              </div>
          )}
        </div>
        <footer className="cdm-footer">
          <button
              type="button"
              className="btn-outline"
              disabled={busy}
              onClick={requestClose}
          >
            {tUI("admin:manageCraftDirectories.backToCraftManagement")}
          </button>
        </footer>
      </dialog>,
      document.body,
  );
}
