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
const getError = (err, fallback) => err.response?.data?.message || fallback;
const sorted = (items) =>
  [...items].sort(
    (a, b) =>
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
      a.name.localeCompare(b.name, "vi"),
  );

// Component độc lập. Cha render khi mở và bỏ render khi đóng.
// onClose: đóng Modal; onChanged (tùy chọn): thông báo đã thay đổi dữ liệu.
export default function ManageCraftDirectories({ onClose, onChanged }) {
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
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [pending, setPending] = useState(null);
  const [dialogError, setDialogError] = useState("");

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
      if (!Array.isArray(data)) throw new Error("Dữ liệu không hợp lệ");
      setDirectories(data);
    } catch (err) {
      setError(
        getError(err, "Không tải được danh sách nhóm nghề. Hãy thử tải lại."),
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
            <span>Nhóm chính</span>

            <span className="cdm-stat-number">{main}</span>
          </span>

          <span className="cdm-stat-line">
            <span>Nhóm con</span>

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
      normalize(`${item.name} ${item.slug} ${parentName}`).includes(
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
    clearMessages();
    setPending(null);
    setEditingId(null);
    setForm({ ...emptyForm, parentId, position: parentId ? "sub" : "main" });
  };
  const openEdit = (item) => {
    clearMessages();
    setPending(null);
    setEditingId(getId(item._id));
    setForm({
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
    if (!name || !slug || !Number.isInteger(sortOrder) || sortOrder < 0) {
      setError("Hãy nhập tên hợp lệ và thứ tự hiển thị là số nguyên không âm.");
      return;
    }
    if (
      form.position === "sub" &&
      (!form.parentId ||
        !parentOptions.some((item) => getId(item._id) === form.parentId))
    ) {
      setError(
        "Hãy chọn một nhóm nghề chính hợp lệ, hoặc chuyển thành nhóm nghề chính.",
      );
      return;
    }
    if (!begin()) return;
    try {
      const payload = {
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
            ? "Đã lưu thay đổi nhóm nghề."
            : "Đã thêm nhóm nghề mới.",
        },
        dialogRef.current,
      );
      closeEditor();
      await loadDirectories();
      // Callback báo cho component cha biết dữ liệu đã thay đổi.
      onChanged?.();
    } catch (err) {
      setError(getError(err, "Không thể lưu nhóm nghề."));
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
        delete: "Đã xóa vĩnh viễn nhóm nghề.",
        hide: "Đã ẩn nhóm nghề.",
        restore: "Đã khôi phục nhóm nghề.",
      };
      showToast({ title: messages[action] }, dialogRef.current);
      setPending(null);
      if (editingId === id) closeEditor();
      await loadDirectories();
      onChanged?.();
    } catch (err) {
      // Backend là nơi kiểm tra liên kết thực tế, kể cả nghề đã ẩn.
      setDialogError(getError(err, "Không thể thực hiện thao tác này."));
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
              aria-label={`${open ? "Thu gọn" : "Mở rộng"} ${item.name}`}
            >
              {open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
            </button>
          ) : (
            <CornerDownRight size={17} color="#94a3b8" />
          )}
          <Folder size={isRoot ? 21 : 18} color="#b7791f" />
          <div className="cdm-item-text">
            <strong>{item.name}</strong>
            <div className="cdm-muted">
              {isRoot
                ? `${children.length} nhóm trực thuộc`
                : "Nhóm trực thuộc"}{" "}
              · Thứ tự: {item.sortOrder ?? 0}
            </div>
            {item.description && (
              <div className="cdm-item-description">{item.description}</div>
            )}
          </div>
          <span className={`cdm-status${item.isActive ? " is-active" : ""}`}>
            {item.isActive ? "Đang hiển thị" : "Đã ẩn"}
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
              <Plus size={15} /> Thêm nhóm nhỏ
            </button>
          )}
          <button
            type="button"
            className="btn-outline cdm-action-button"
            disabled={busy || loading || !!pending}
            onClick={() => openEdit(item)}
          >
            <Pencil size={15} /> Sửa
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
            {item.isActive ? "Ẩn" : "Khôi phục"}
          </button>
          <button
            type="button"
            className="btn-outline cdm-action-danger"
            disabled={busy || loading || !!pending}
            onClick={() => openConfirm(item, "delete")}
          >
            <Trash2 size={15} /> Xóa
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
          <FolderTree size={26} color="#386344" />
          <div>
            <h2 id="craft-directory-title" className="cdm-title">
              Quản lý danh mục nghề
            </h2>
            <p className="cdm-subtitle">
              Sắp xếp nhóm nghề để dễ dàng tra cứu và quản lý.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn-outline"
          onClick={requestClose}
          disabled={busy}
          aria-label="Đóng quản lý danh mục"
        >
          <X size={18} /> Đóng
        </button>
      </header>
      <div className="cdm-body">
        <div className="admin-stat-grid">
          {/* TỔNG DANH MỤC NGHỀ */}
          <AdminStatCard
            label="Tổng danh mục nghề"
            value={renderStatValue(directories.length, mainCount, subCount)}
            icon={FolderTree}
            selected={status === "all"}
            onClick={() => setStatus("all")}
          />

          {/* NHÓM NGHỀ ĐANG HIỂN THỊ */}
          <AdminStatCard
            label="Đang hiển thị"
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
            label="Đã ẩn"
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
            <Search size={17} color="#64748b" className="cdm-no-shrink" />
            <input
              aria-label="Tìm nhóm nghề"
              placeholder="Tìm kiếm nhóm nghề..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="cdm-search-input"
            />
          </label>
          <div className="cdm-status-filter">
            <select
              aria-label="Lọc trạng thái"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="cdm-select"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hiển thị</option>
              <option value="inactive">Đã ẩn</option>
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
            <RotateCcw size={15} /> Tải lại
          </button>
          <button
            type="button"
            className="btn-primary cdm-toolbar-button"
            disabled={busy || loading || !!pending}
            onClick={() => openCreate()}
          >
            <Plus size={17} /> Thêm nhóm nghề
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
          >
            <div className="cdm-form-header">
              <h3 className="cdm-form-title">
                {editingId ? "Chỉnh sửa nhóm nghề" : "Thêm nhóm nghề mới"}
              </h3>
              <button
                type="button"
                className="btn-icon"
                onClick={closeEditor}
                disabled={busy}
                aria-label="Đóng biểu mẫu"
              >
                <X size={18} />
              </button>
            </div>
            <fieldset disabled={busy || !!pending} className="cdm-fieldset">
              <div className="cdm-field-grid">
                <label className="cdm-field">
                  Tên nhóm nghề *
                  <input
                    required
                    value={form.name}
                    onChange={(e) => change("name", e.target.value)}
                    placeholder="Ví dụ: Gốm mỹ nghệ"
                  />
                </label>
                <label className="cdm-field">
                  Thứ tự hiển thị
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={form.sortOrder}
                    onChange={(e) => change("sortOrder", e.target.value)}
                  />
                  <small className="cdm-muted">
                    Số nhỏ hiển thị trước. Mặc định là 0.
                  </small>
                </label>
              </div>
              {/* Chọn cách phân loại bằng ngôn ngữ thân thiện. */}
              <fieldset className="cdm-position-fieldset">
                <legend className="cdm-position-legend">
                  Bạn muốn sắp xếp nhóm nghề như thế nào?
                </legend>
                <div className="cdm-position-grid">
                  {[
                    {
                      value: "main",
                      title: "Tạo nhóm nghề chính",
                      editTitle: "Đặt làm nhóm nghề chính",
                      description:
                        "Một nhóm độc lập, ví dụ Gốm sứ hoặc Dệt may.",
                      Icon: Folder,
                    },
                    {
                      value: "sub",
                      title: "Thêm vào nhóm nghề có sẵn",
                      editTitle: "Đặt trong một nhóm nghề có sẵn",
                      description:
                        "Một nhóm nhỏ, ví dụ Gốm mỹ nghệ thuộc Gốm sứ.",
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
                          color="#b7791f"
                          className="cdm-no-shrink"
                        />
                      </label>
                    );
                  })}
                </div>
                {hasChildren && (
                  <p className="cdm-position-note">
                    Nhóm này đang chứa nhóm nhỏ nên không thể chuyển vào một
                    nhóm khác.
                  </p>
                )}
                {!hasChildren && !parentOptions.length && (
                  <p className="cdm-position-note">
                    Chưa có nhóm chính phù hợp. Hãy tạo hoặc khôi phục một nhóm
                    chính trước.
                  </p>
                )}
                {form.position === "sub" && (
                  <div className="cdm-parent-field">
                    <label className="cdm-field">
                      Thuộc nhóm nghề *
                      <select
                        required
                        value={form.parentId}
                        onChange={(e) => change("parentId", e.target.value)}
                        className="cdm-select"
                      >
                        <option value="">-- Chọn nhóm nghề --</option>
                        {form.parentId &&
                          !parentOptions.some(
                            (item) => getId(item._id) === form.parentId,
                          ) && (
                            <option value={form.parentId} disabled>
                              {byId.get(form.parentId)?.name || "Nhóm cũ"} — cần
                              chọn lại
                            </option>
                          )}
                        {parentOptions.map((item) => (
                          <option key={getId(item._id)} value={getId(item._id)}>
                            {item.name}
                            {item.isActive ? "" : " (đã ẩn, giữ liên kết cũ)"}
                          </option>
                        ))}
                      </select>
                      <small className="cdm-muted">
                        Danh sách được cập nhật từ các nhóm nghề chính trong hệ
                        thống.
                      </small>
                    </label>
                  </div>
                )}
                <div className="cdm-preview">
                  <div className="cdm-preview-title">
                    Xem trước cách sắp xếp
                  </div>
                  {form.position === "main" ? (
                    <div className="cdm-preview-row">
                      <Folder size={20} color="#b7791f" />
                      <strong>{form.name.trim() || "Nhóm nghề mới"}</strong>
                    </div>
                  ) : (
                    <>
                      <div className="cdm-preview-row">
                        <Folder size={20} color="#b7791f" />
                        <strong>
                          {byId.get(form.parentId)?.name ||
                            "Chưa chọn nhóm nghề"}
                        </strong>
                      </div>
                      <div className="cdm-preview-child">
                        <CornerDownRight size={17} color="#94a3b8" />
                        <Folder size={18} color="#b7791f" />
                        {form.name.trim() || "Nhóm nghề mới"}
                      </div>
                    </>
                  )}
                </div>
              </fieldset>
              <label className="cdm-description-field">
                Mô tả
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => change("description", e.target.value)}
                  placeholder="Giới thiệu nhóm nghề..."
                />
              </label>
              <small className="cdm-slug-note">
                Hệ thống tự xử lý đường dẫn nhóm nghề, bạn không cần nhập.
              </small>
            </fieldset>
            <div className="cdm-form-actions">
              <button
                type="button"
                className="btn-outline"
                disabled={busy}
                onClick={closeEditor}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={
                  busy ||
                  loading ||
                  !!pending ||
                  (form.position === "sub" &&
                    (!form.parentId ||
                      !parentOptions.some(
                        (item) => getId(item._id) === form.parentId,
                      )))
                }
              >
                {busy ? "Đang lưu..." : "Lưu nhóm nghề"}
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
                ? "Xóa nhóm nghề?"
                : pending.action === "hide"
                  ? "Ẩn nhóm nghề?"
                  : "Khôi phục nhóm nghề?"}
            </h3>

            {/* Tên nhóm nghề */}
            <p className="cdm-confirm-question">
              Bạn có chắc chắn muốn{" "}
              {pending.action === "delete"
                ? "xóa"
                : pending.action === "hide"
                  ? "ẩn"
                  : "khôi phục"}{" "}
              nhóm nghề <strong>{pending.item.name}</strong> không?
            </p>

            {/* Giải thích thao tác */}
            <p
              id="confirm-directory-description"
              className="cdm-confirm-description"
            >
              {pending.action === "delete"
                ? "Dữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục. Chỉ xóa được nhóm không còn nghề hoặc nhóm trực thuộc liên quan."
                : pending.action === "hide"
                  ? "Nhóm nghề sẽ không còn xuất hiện trong danh sách công khai. Dữ liệu vẫn được giữ nguyên."
                  : "Nhóm nghề sẽ xuất hiện trở lại trong danh sách công khai."}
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
                Hủy
              </button>

              <button
                type="button"
                className={`btn-primary${pending.action === "delete" ? " cdm-confirm-delete" : ""}`}
                disabled={busy}
                onClick={confirmAction}
              >
                {busy
                  ? "Đang xử lý..."
                  : pending.action === "delete"
                    ? "Xác nhận xóa"
                    : pending.action === "hide"
                      ? "Xác nhận ẩn"
                      : "Khôi phục"}
              </button>
            </div>
          </dialog>
        )}
        <div className="cdm-list-note">
          Nhấn mũi tên để mở hoặc thu gọn nhóm nghề. Mỗi nhóm chính có thể chứa
          các nhóm nhỏ.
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
                  Nhóm cần sắp xếp lại (dữ liệu phân cấp cũ).
                </p>
                {misplaced.filter(matches).map((item) => renderItem(item))}
              </div>
            )}
            {!visibleRoots.length && !misplaced.filter(matches).length && (
              <p className="cdm-empty">Không tìm thấy nhóm nghề phù hợp.</p>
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
          Quay lại quản lý nghề
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
