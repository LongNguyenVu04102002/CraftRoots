import RichTextEditor from "../../components/richtext/RichTextEditor";
import { richTextError } from "../../components/richtext/richText";
import useModalExit from "../../components/motion/useModalExit";
import AdminStatCard from "../../components/admin/AdminStatCard";
import { Package, Eye, EyeOff } from "lucide-react";
import { useToast } from "../../contexts/ToastContext";
// QUẢN LÝ HIỆN VẬT - ADMIN
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  RotateCcw,
  ArrowLeft,
  ImagePlus,
  Star,
  ImageOff,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  artifactService,
  artifactImageUrl,
} from "../../services/artifactService";
import Loading from "../../components/Loading";
// CSS riêng theo cách tổ chức của CraftList/CraftDetail; không sửa index.css.
const artifactStyles = `
.ar-page { --ar-accent: var(--primary, #a84b2b); --ar-border: var(--border, #e5d5c5); --ar-muted: var(--text-muted, #786557); color: var(--text-dark, #261810); }
.ar-page *, .ar-page *::before, .ar-page *::after { box-sizing: border-box; }
.ar-page h1, .ar-page h2, .ar-page h3, .ar-page h4 { margin: 0; }
.ar-page p { overflow-wrap: anywhere; }
.ar-page .ar-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 22px; }
.ar-page .ar-muted { color: var(--ar-muted); font-size: 14px; }
.ar-page .ar-heading p { margin: 7px 0 0; }
.ar-page .ar-panel { display: block; background: var(--card-bg, #fff); border: 1px solid var(--ar-border); border-radius: 16px; padding: 18px; margin-bottom: 18px; min-width: 0; }
.ar-page .ar-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.ar-page .ar-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px),1fr)); gap: 14px; align-items: start; }
.ar-page .ar-field { display: grid; gap: 6px; min-width: 0; font-weight: 600; font-size: 14px; }
.ar-page .ar-field input:not([type=checkbox]), .ar-page .ar-field select, .ar-page .ar-field textarea, .ar-page .ar-page-size select, .ar-page .ar-search input { width: 100%; min-width: 0; max-width: 100%; padding: 10px 13px; border: 1px solid var(--ar-border); background: var(--card-bg, #fff); border-radius: 9px; color: inherit; font: inherit; font-weight: 400; }
.ar-page .ar-field input, .ar-page .ar-field select { min-height: 44px; }
.ar-page .ar-field textarea { resize: vertical; line-height: 1.55; }
.ar-page .ar-search { display: flex; gap: 9px; align-items: center; background: var(--card-bg, #fff); border: 1px solid var(--ar-border); border-radius: 999px; padding: 3px 15px; margin: 12px 0 18px; min-width: 0; }
.ar-page .ar-search input { flex: 1 1 0; width: 0; min-width: 0; border: 0; background: transparent; outline: none; }
.ar-page .ar-search > svg, .ar-page .ar-search > button { flex-shrink: 0; }
.ar-page .ar-search:focus-within { outline: 2px solid var(--ar-accent); outline-offset: 2px; }
.ar-page .ar-error { border: 1px solid var(--cr-danger-border); border-radius: 10px; color: var(--cr-danger-a1261c); background: var(--cr-danger-bg-fff4f2); padding: 12px 14px; margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.ar-page .ar-success { border: 1px solid var(--cr-success-border-a7d8b5); background: var(--cr-success-bg-effaf1); color: var(--cr-success-166534); padding: 12px; border-radius: 10px; margin-bottom: 14px; }
.ar-page .ar-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px),1fr)); gap: 12px; }
.ar-page .ar-stat strong { display: block; font-size: 27px; margin-top: 5px; }
.ar-page .ar-image { position: relative; aspect-ratio: 4/3; border-radius: 9px; overflow: hidden; display: grid; place-items: center; background: var(--image-bg); }
.ar-page .ar-image img { width: 100%; height: 100%; position: absolute; inset: 0; object-fit: cover; display: block; }
.ar-page .ar-no-image { display: grid; justify-items: center; gap: 4px; font-size: 12px; color: var(--text-muted-92765e); padding: 6px; text-align: center; }
.ar-page .ar-table-wrap { overflow-x: auto; padding: 0; }
.ar-page table { width: 100%; border-collapse: collapse; text-align: left; min-width: 740px; }
.ar-page th, .ar-page td { padding: 12px 14px; border-bottom: 1px solid var(--ar-border); vertical-align: middle; }
.ar-page th { background: var(--cr-surface-soft-f5efe9); font-size: 13px; }
.ar-page .ar-table-image { width: var(--image-admin-width); }
.ar-page .ar-table-image + small { display: block; text-align: center; width: 84px; margin-top: 4px; }
.ar-page .ar-status { display: inline-block; font-size: 12px; padding: 5px 9px; border-radius: 999px; background: var(--cr-neutral-bg-f1f2f4); color: var(--cr-neutral-53616b); white-space: nowrap; }
.ar-page .ar-status.is-published { background: var(--cr-success-bg-e8f5ea); color: var(--cr-success-166534); }
.ar-page .ar-pagination { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; color: var(--ar-muted); font-size: 13px; margin: 14px 0 24px; }
.ar-page .ar-pagination nav, .ar-page .ar-page-size { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ar-page .ar-page-size select { width: 70px; padding: 6px; }
.ar-page .ar-image-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 160px), 1fr)); gap: 12px; margin: 12px 0; }
.ar-page .ar-image-tile { border: 1px solid var(--ar-border); border-radius: 10px; overflow: hidden; min-width: 0; }
.ar-page .ar-image-tile .ar-image { border-radius: 0; }
.ar-page .ar-image-actions { padding: 8px; display: flex; gap: 6px; align-items: center; justify-content: space-between; flex-wrap: wrap; font-size: 12px; }
.ar-page .ar-upload { min-height: 146px; display: grid; place-content: center; justify-items: center; gap: 6px; color: var(--ar-accent); background: var(--cr-surface-soft-faf6f0); border: 1px dashed var(--border-cbb29b); border-radius: 10px; cursor: pointer; font: inherit; }
.ar-page .ar-delete { color: var(--cr-danger-b42318); border-color: var(--cr-danger-border); }
.ar-page .ar-dialog { border: 1px solid var(--ar-border); border-radius: 14px; max-width: min(430px, calc(100vw - 28px)); padding: 24px; color: inherit; background: var(--card-bg,#fff); }
.ar-page .ar-dialog::backdrop { background: rgba(15,23,42,.55); }
.ar-page .ar-empty { text-align: center; color: var(--ar-muted); padding: 28px 12px; }
.ar-page fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.ar-page button:disabled { cursor: not-allowed; opacity: .6; }
.ar-page button:focus-visible, .ar-page a:focus-visible, .ar-page select:focus-visible { outline: 2px solid var(--ar-accent); outline-offset: 3px; }
@media (max-width: 750px) { .ar-page .ar-panel { padding: 13px; } .ar-page .ar-table-wrap { padding: 0; } }
`;
// Các hàm và component nhỏ chỉ sử dụng trong trang này.
const idOf = (value) => String(value?._id ?? value ?? "");
const errorText = (
  error,
  fallback = "Không thể tải dữ liệu. Vui lòng thử lại.",
) => error?.response?.data?.message || error?.message || fallback;
const fold = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .trim()
    .replace(/\s+/g, " ");
const splitLines = (value) => [
  ...new Set(
    value
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
function ArtifactImage({ image, alt, className = "" }) {
  const [url, setUrl] = useState("");
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
    if (typeof image === "string" || !image) {
      setUrl(artifactImageUrl(image));
      return;
    }
    const preview = URL.createObjectURL(image);
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [image]);
  return (
    <div className={`ar-image ${className}`}>
      {url && !broken ? (
        <img
          src={url}
          alt={alt || "Hiện vật thủ công"}
          onError={() => setBroken(true)}
          loading="lazy"
        />
      ) : (
        <span className="ar-no-image">
          <ImageOff size={26} aria-hidden="true" />
          Chưa có ảnh
        </span>
      )}
    </div>
  );
}
function ErrorNotice({ message, onRetry }) {
  return message ? (
    <div className="ar-error" role="alert">
      {message}
      {onRetry && (
        <button className="btn-outline" type="button" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  ) : null;
}
function Pagination({ page, pageSize, total, onPage, onSize }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.max(1, Math.min(page, pages));
  const start = Math.max(1, Math.min(current - 2, pages - 4));
  const numbers = Array.from(
    { length: Math.min(pages, 5) },
    (_, i) => start + i,
  );
  return (
    <div className="ar-pagination admin-pagination admin-heritage-pagination">
      <span aria-live="polite">
        {total
          ? `Hiển thị ${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, total)} / ${total}`
          : "Hiển thị 0 hiện vật"}
      </span>
      {onSize && (
        <label className="ar-page-size">
          Số hiện vật/trang{" "}
          <select
            value={pageSize}
            onChange={(e) => onSize(Number(e.target.value))}
          >
            {[5, 10, 20, 50].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      {pages > 1 && (
        <nav className="admin-pagination-buttons" aria-label="Phân trang hiện vật">
          <button
            type="button"
            className="btn-outline"
            disabled={current === 1}
            aria-label="Trang trước"
            onClick={() => onPage(current - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          {start > 1 && (
            <>
              <button
                type="button"
                className="btn-outline"
                onClick={() => onPage(1)}
              >
                1
              </button>
              {start > 2 && <span>…</span>}
            </>
          )}
          {numbers.map((n) => (
            <button
              key={n}
              type="button"
              className={n === current ? "btn-primary" : "btn-outline"}
              aria-current={n === current ? "page" : undefined}
              onClick={() => onPage(n)}
            >
              {n}
            </button>
          ))}
          {numbers.at(-1) < pages && (
            <>
              {numbers.at(-1) < pages - 1 && <span>…</span>}
              <button
                type="button"
                className="btn-outline"
                onClick={() => onPage(pages)}
              >
                {pages}
              </button>
            </>
          )}
          <button
            type="button"
            className="btn-outline"
            disabled={current === pages}
            aria-label="Trang sau"
            onClick={() => onPage(current + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}
const LIST = "/admin/artifacts";
const MAX_IMAGES = 8;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const empty = () => ({
  name: "",
  slug: "",
  craftId: "",
  villageId: "",
  artisanName: "",
  period: "",
  dimensions: "",
  materials: [],
  description: "",
  culturalMeaning: "",
  technique: "",
  sourceReferences: "",
  images: [],
  isPublished: false,
});
const requireArray = (data) => {
  if (!Array.isArray(data)) throw new Error("Dữ liệu danh sách không hợp lệ.");
  return data;
};
export default function ManageArtifacts({ mode = "list" }) {
  const { id } = useParams();
  return mode === "list" ? (
    <ArtifactAdminList />
  ) : (
    <ArtifactForm key={`${mode}-${id || ""}`} id={id} mode={mode} />
  );
}
function DeleteDialog({ item, busy, onClose, onConfirm, dialogRef: ref }) {
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="ar-dialog"
      aria-labelledby="ar-delete-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h3 id="ar-delete-title">Xác nhận xóa hiện vật?</h3>
      <p>
        Bạn có chắc chắn muốn xóa <strong>{item.name}</strong>? Hiện vật sẽ
        không còn hiển thị trên website.
      </p>
      <p className="ar-muted">
        Hệ thống sử dụng xóa mềm, không xóa file ảnh vật lý.
      </p>
      <div className="ar-row" style={{ justifyContent: "flex-end" }}>
        <button
          type="button"
          className="btn-outline"
          disabled={busy}
          onClick={onClose}
        >
          Hủy
        </button>
        <button
          type="button"
          className="btn-outline ar-delete"
          disabled={busy}
          onClick={onConfirm}
        >
          <Trash2 size={16} />
          {busy ? "Đang xóa…" : "Xác nhận xóa"}
        </button>
      </div>
    </dialog>
  );
}
function ArtifactAdminList() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [craft, setCraft] = useState("");
  const [village, setVillage] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [toDelete, setToDelete] = useState(null);
  const deleteDialogRef = useRef(null);
  const exitDelete = useModalExit(deleteDialogRef);
  const closeDelete = () => exitDelete(() => setToDelete(null));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setItems(requireArray(await artifactService.getAll()));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const crafts = [
    ...new Map(
      items
        .filter((x) => x.craftId?._id)
        .map((x) => [idOf(x.craftId), x.craftId]),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const villages = [
    ...new Map(
      items
        .filter((x) => x.villageId?._id)
        .map((x) => [idOf(x.villageId), x.villageId]),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const filtered = items.filter(
    (x) =>
      fold(
        [x.name, x.artisanName, x.craftName, x.villageId?.name]
          .filter(Boolean)
          .join(" "),
      ).includes(fold(search)) &&
      (!craft || idOf(x.craftId) === craft) &&
      (!village || idOf(x.villageId) === village) &&
      (!status || Boolean(x.isPublished) === (status === "published")),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);
  const change = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };
  const reset = () => {
    setSearch("");
    setCraft("");
    setVillage("");
    setStatus("");
    setPage(1);
  };
  const mutate = async (fn, message) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
      closeDelete();
      showToast({ title: message });
      await load();
    } catch (e) {
      showToast({ type: "warning", title: errorText(e) });
      closeDelete();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  if (loading && !items.length && !error) return <Loading />;
  return (
    <div className="admin-page admin-heritage-page ar-page">
      <style>{artifactStyles}</style>
      <div className="ar-heading admin-page-heading">
        <div>
          <h1>Quản lý hiện vật</h1>
          <p className="ar-muted">
            Quản lý hồ sơ, hình ảnh và tác phẩm thủ công.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={busy}
          onClick={() => navigate(`${LIST}/create`)}
        >
          <Plus size={17} /> Thêm hiện vật
        </button>
      </div>
      <ErrorNotice message={error} onRetry={load} />
      <div className="admin-stat-grid">
        <AdminStatCard label="Tổng hiện vật" value={loading ? "…" : error && !items.length ? "—" : items.length} icon={Package} selected={status === ""} onClick={() => { setStatus(""); setPage(1); }} />
        <AdminStatCard label="Đã bật công khai" value={loading ? "…" : error && !items.length ? "—" : items.filter((x) => x.isPublished).length} icon={Eye} tone="success" selected={status === "published"} onClick={() => { setStatus("published"); setPage(1); }} />
        <AdminStatCard label="Chưa công khai" value={loading ? "…" : error && !items.length ? "—" : items.filter((x) => !x.isPublished).length} icon={EyeOff} tone="neutral" selected={status === "hidden"} onClick={() => { setStatus("hidden"); setPage(1); }} />
      </div>
      <div className="admin-filter-card admin-heritage-filters">
        <label className="admin-search">
          <Search size={18} />
          <input
            value={search}
            onChange={change(setSearch)}
            placeholder="Tìm tên hiện vật, nghề, nghệ nhân…"
            aria-label="Tìm hiện vật"
          />
        </label>
        <div className="ar-grid">
          <label className="ar-field">
            Nghề thủ công
            <select value={craft} onChange={change(setCraft)}>
              <option value="">Tất cả nghề</option>
              {crafts.map((x) => (
                <option key={x._id} value={x._id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label className="ar-field">
            Làng nghề
            <select value={village} onChange={change(setVillage)}>
              <option value="">Tất cả làng nghề</option>
              {villages.map((x) => (
                <option key={x._id} value={x._id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label className="ar-field">
            Trạng thái
            <select value={status} onChange={change(setStatus)}>
              <option value="">Tất cả trạng thái</option>
              <option value="published">Đang công khai</option>
              <option value="hidden">Chưa công khai</option>
            </select>
          </label>
        </div>
        <div className="ar-row" style={{ marginTop: 12 }}>
          <button type="button" className="btn-outline" onClick={reset}>
            <RotateCcw size={15} /> Đặt lại bộ lọc
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={load}
            disabled={loading || busy}
          >
            Tải lại
          </button>
          <span className="ar-muted">
            Tìm thấy {filtered.length}/{items.length} hiện vật
          </span>
        </div>
      </div>
      <div className="admin-table-wrapper admin-heritage-table-wrapper ar-table-wrap">
        <table role="table" data-responsive-table="true" className="admin-table">
          <thead role="rowgroup">
            <tr role="row">
              {[
                "Hình ảnh",
                "Tên hiện vật",
                "Nghề thủ công",
                "Làng nghề",
                "Trạng thái",
                "Thao tác",
              ].map((x) => (
                <th role="columnheader" scope="col" key={x}>
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {filtered
              .slice((current - 1) * pageSize, current * pageSize)
              .map((x) => (
                <tr role="row" key={x._id}>
                  <td role="cell" data-label="Hình ảnh">
                    <ArtifactImage
                      image={x.images?.[0]}
                      alt={x.name}
                      className="ar-table-image"
                    />
                    <small>{x.images?.length || 0} ảnh</small>
                  </td>
                  <td role="cell" data-label="Tên hiện vật">
                    <strong>{x.name}</strong>
                    <div className="ar-muted">
                      {x.artisanName || "Chưa rõ nghệ nhân"}
                    </div>
                  </td>
                  <td role="cell" data-label="Nghề thủ công">{x.craftName || "Nghề không còn tồn tại"}</td>
                  <td role="cell" data-label="Làng nghề">{x.villageId?.name || "—"}</td>
                  <td role="cell" data-label="Trạng thái">
                    <span
                      className={`admin-publication-badge ${x.isPublished && x.isVisiblePublicly !== false ? "is-published" : ""}`}
                    >
                      {x.isPublished
                        ? x.isVisiblePublicly === false
                          ? "Liên kết đã ẩn"
                          : "Công khai"
                        : "Đã ẩn"}
                    </span>
                  </td>
                  <td role="cell" data-label="Thao tác" data-mobile-wide="true">
                    <div className="ar-row">
                      <button
                        type="button"
                        className="btn-outline"
                        disabled={busy}
                        onClick={() => navigate(`${LIST}/${x._id}/update`)}
                      >
                        <Pencil size={14} /> Sửa
                      </button>
                      <button
                        type="button"
                        className="btn-outline"
                        disabled={busy}
                        onClick={() =>
                          mutate(
                            () =>
                              artifactService.update(x._id, {
                                isPublished: !x.isPublished,
                              }),
                            "Đã cập nhật trạng thái.",
                          )
                        }
                      >
                        {x.isPublished ? "Ẩn" : "Công khai"}
                      </button>
                      <button
                        type="button"
                        className="btn-outline ar-delete"
                        disabled={busy}
                        onClick={() => setToDelete(x)}
                      >
                        <Trash2 size={14} /> Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {!filtered.length && (
          <p className="ar-empty">Không có hiện vật phù hợp.</p>
        )}
      </div>
      <Pagination
        page={current}
        pageSize={pageSize}
        total={filtered.length}
        onPage={setPage}
        onSize={(n) => {
          setPageSize(n);
          setPage(1);
        }}
      />
      {toDelete && (
        <DeleteDialog
          item={toDelete}
          busy={busy}
          dialogRef={deleteDialogRef}
          onClose={closeDelete}
          onConfirm={() =>
            mutate(
              () => artifactService.remove(toDelete._id),
              "Đã xóa hiện vật.",
            )
          }
        />
      )}
    </div>
  );
}
function ArtifactForm({ id, mode }) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const edit = mode === "update";
  const [form, setForm] = useState(empty);
  const [crafts, setCrafts] = useState([]);
  const [villages, setVillages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState("");
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState("");
  const savingRef = useRef(false);
  const inputRef = useRef(null);
  const load = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [c, v, a] = await Promise.all([
        artifactService.getCrafts(),
        artifactService.getVillages(),
        edit ? artifactService.getAdminDetail(id) : Promise.resolve(null),
      ]);
      setCrafts(requireArray(c));
      setVillages(requireArray(v));
      if (a)
        setForm({
          ...empty(),
          ...Object.fromEntries(
            [
              "name",
              "slug",
              "artisanName",
              "period",
              "dimensions",
              "description",
              "culturalMeaning",
              "technique",
            ].map((k) => [k, a[k] || ""]),
          ),
          craftId: idOf(a.craftId),
          villageId: idOf(a.villageId),
          materials: Array.isArray(a.materials)
            ? a.materials.filter((x) => typeof x === "string" && x.trim())
            : [],
          sourceReferences: (a.sourceReferences || []).join("\n"),
          images: (a.images || []).filter(
            (x) => typeof x === "string" && x.trim(),
          ),
          isPublished: Boolean(a.isPublished),
        });
    } catch (e) {
      setLoadError(errorText(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    window.scrollTo(0, 0);
  }, []);
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const back = () => {
    if (!savingRef.current) navigate(LIST, { replace: true });
  };
  const choose = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (savingRef.current) return;
    const accepted = [];
    const errors = [];
    for (const file of files) {
      if (
        !TYPES.has(file.type) ||
        file.size === 0 ||
        file.size > 5 * 1024 * 1024
      ) {
        errors.push(
          `${file.name}: chỉ nhận JPG, PNG, WEBP, GIF từ 1 byte đến 5 MB.`,
        );
        continue;
      }
      if (form.images.length + accepted.length >= MAX_IMAGES) {
        errors.push("Tối đa 8 ảnh.");
        break;
      }
      accepted.push(file);
    }
    setImageError(errors.join(" "));
    setForm((prev) => ({ ...prev, images: [...prev.images, ...accepted] }));
  };
  const save = async (e) => {
    e.preventDefault();
    if (savingRef.current || loading || loadError) return;
    const validation = richTextError(form, ["description", "culturalMeaning", "technique"]);
    if (validation) { setError(validation); return; }
    setError("");
    setImageError("");
    if (!form.name.trim() || !form.craftId) {
      setError("Vui lòng nhập tên và chọn nghề thủ công.");
      return;
    }
    if (
      !crafts.some((x) => idOf(x._id) === form.craftId) ||
      (form.villageId && !villages.some((x) => idOf(x._id) === form.villageId))
    ) {
      setError(
        "Liên kết nghề hoặc làng nghề không còn khả dụng. Hãy chọn lại.",
      );
      return;
    }
    const materials = [
      ...new Set(form.materials.map((value) => value.trim()).filter(Boolean)),
    ];
    const sourceReferences = splitLines(form.sourceReferences);
    if (
      materials.length > 50 ||
      materials.some((x) => x.length > 200) ||
      sourceReferences.length > 30 ||
      sourceReferences.some((x) => x.length > 2048) ||
      form.images.length > MAX_IMAGES
    ) {
      setError("Nguyên liệu, nguồn tư liệu hoặc số ảnh vượt giới hạn.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      const images = [...form.images];
      const pending = images.filter((x) => typeof x !== "string").length;
      let done = 0;
      for (let i = 0; i < images.length; i++) {
        if (typeof images[i] === "string") continue;
        setProgress(`Đang tải ảnh ${done + 1}/${pending}…`);
        images[i] = await artifactService.upload(images[i]);
        done++;
        setForm((prev) => ({ ...prev, images: [...images] }));
      }
      setProgress("Đang lưu hiện vật…");
      const data = {
        ...form,
        name: form.name.trim(),
        villageId: form.villageId || null,
        materials,
        sourceReferences,
        images,
      };
      if (edit) await artifactService.update(id, data);
      else await artifactService.create(data);
      showToast({ title: edit ? "Cập nhật hiện vật thành công." : "Thêm hiện vật thành công." });
      navigate(LIST, { replace: true });
    } catch (e) {
      setError(errorText(e, "Không lưu được hiện vật."));
    } finally {
      savingRef.current = false;
      setSaving(false);
      setProgress("");
    }
  };
  const input = (key, label, required = false, maxLength = 150) => (
    <label className="ar-field">
      {label}
      <input
        required={required}
        maxLength={maxLength}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  const area = (key, label, rows = 4, maxLength = 20000) => (
    <label className="ar-field">
      {label}
      <textarea
        rows={rows}
        maxLength={maxLength}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  if (loading) return <Loading />;
  return (
    <div className="admin-page admin-heritage-page ar-page">
      <style>{artifactStyles}</style>
      <div className="ar-heading admin-page-heading">
        <div>
          <h1>{edit ? "Cập nhật hiện vật" : "Thêm hiện vật"}</h1>
          <p className="ar-muted">
            Nhập thông tin, hình ảnh và giá trị văn hóa của hiện vật.
          </p>
        </div>
        <button
          type="button"
          className="btn-outline"
          disabled={saving}
          onClick={back}
        >
          <ArrowLeft size={16} /> Quay lại danh sách
        </button>
      </div>
      <ErrorNotice message={loadError} onRetry={load} />
      <ErrorNotice message={error} />
      {!loadError && (
        <form onSubmit={save}>
          <fieldset disabled={saving}>
            <section className="form-card ar-panel">
              <h3>Thông tin cơ bản</h3>
              <div className="ar-grid" style={{ marginTop: 14 }}>
                {input("name", "Tên hiện vật *", true)}
                {input("slug", "Đường dẫn (tự tạo nếu trống)", false, 200)}
                <label className="ar-field">
                  Nghề thủ công *
                  <select
                    required
                    value={form.craftId}
                    onChange={(e) => set("craftId", e.target.value)}
                  >
                    <option value="">Chọn nghề thủ công</option>
                    {form.craftId &&
                      !crafts.some((x) => idOf(x._id) === form.craftId) && (
                        <option value={form.craftId} disabled>
                          Nghề không còn khả dụng
                        </option>
                      )}
                    {crafts.map((x) => (
                      <option key={x._id} value={x._id}>
                        {x.name}
                        {!x.isPublished ? " (Đã ẩn)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ar-field">
                  Làng nghề (không bắt buộc)
                  <select
                    value={form.villageId}
                    onChange={(e) => set("villageId", e.target.value)}
                  >
                    <option value="">Chưa xác định</option>
                    {form.villageId &&
                      !villages.some((x) => idOf(x._id) === form.villageId) && (
                        <option value={form.villageId} disabled>
                          Làng nghề không còn khả dụng
                        </option>
                      )}
                    {villages.map((x) => (
                      <option key={x._id} value={x._id}>
                        {x.name}
                        {!x.isPublished ? " (Đã ẩn)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                {input("artisanName", "Tên nghệ nhân")}
                {input("period", "Niên đại / thời kỳ")}
                {input("dimensions", "Kích thước")}
              </div>
            </section>
            <section className="form-card ar-panel">
              <h3>Nội dung hồ sơ</h3>
              <div className="ar-grid" style={{ marginTop: 14 }}>
                <div className="ar-field" style={{gridColumn:"1 / -1"}}>Giới thiệu hiện vật<RichTextEditor label="Giới thiệu hiện vật" disabled={saving} value={form.description} onChange={html => set("description", html)} /></div>
                <div className="ar-field" style={{gridColumn:"1 / -1"}}>Ý nghĩa văn hóa<RichTextEditor label="Ý nghĩa văn hóa" disabled={saving} value={form.culturalMeaning} onChange={html => set("culturalMeaning", html)} /></div>
                <div className="ar-field" style={{gridColumn:"1 / -1"}}>Kỹ thuật chế tác<RichTextEditor label="Kỹ thuật chế tác" disabled={saving} value={form.technique} onChange={html => set("technique", html)} /></div>
                {area(
                  "sourceReferences",
                  "Nguồn tư liệu (mỗi dòng một mục)",
                  4,
                  61500,
                )}
              </div>
            </section>
            {/* NGUYÊN LIỆU HIỆN VẬT */}
            <section className="form-card ar-panel">
              <div className="ar-heading" style={{ marginBottom: 0 }}>
                <h3>Nguyên liệu</h3>
                <span className="ar-muted">{form.materials.length}/50 mục</span>
              </div>
              <p className="ar-muted" style={{ margin: "8px 0 14px" }}>
                Nhập từng nguyên liệu tạo nên hiện vật. Người dùng có thể nhấn
                vào nguyên liệu để tìm hiện vật cùng sử dụng.
              </p>
              <div
                style={{
                  display: "grid",
                  gap: 10,
                  maxHeight: 320,
                  overflowY: "auto",
                  padding: "3px 6px 3px 3px",
                }}
              >
                {form.materials.length === 0 && (
                  <p className="ar-muted" style={{ margin: 0 }}>
                    Chưa có nguyên liệu. Nhấn nút bên dưới để thêm.
                  </p>
                )}
                {form.materials.map((value, index) => (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      minWidth: 0,
                    }}
                  >
                    <label className="ar-field" style={{ flex: 1 }}>
                      <input
                        aria-label={`Nguyên liệu ${index + 1}`}
                        value={value}
                        maxLength={200}
                        placeholder="Ví dụ: Đất sét, men gốm..."
                        onChange={(event) => {
                          const next = event.target.value;
                          setForm((prev) => ({
                            ...prev,
                            materials: prev.materials.map((item, i) =>
                              i === index ? next : item,
                            ),
                          }));
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn-outline ar-delete"
                      aria-label={`Xóa nguyên liệu ${index + 1}`}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          materials: prev.materials.filter(
                            (_, i) => i !== index,
                          ),
                        }))
                      }
                    >
                      <Trash2 size={15} /> Xóa
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn-outline"
                style={{ marginTop: 12 }}
                disabled={saving || form.materials.length >= 50}
                onClick={() =>
                  setForm((prev) =>
                    prev.materials.length >= 50
                      ? prev
                      : { ...prev, materials: [...prev.materials, ""] },
                  )
                }
              >
                <Plus size={16} /> Thêm nguyên liệu
              </button>
            </section>
            <section className="form-card ar-panel">
              <div className="ar-heading" style={{ marginBottom: 0 }}>
                <h3>Hình ảnh hiện vật</h3>
                <span className="ar-muted">
                  {form.images.length}/{MAX_IMAGES} ảnh
                </span>
              </div>
              <p className="ar-muted">
                Ảnh đầu tiên là ảnh đại diện. JPG, PNG, WEBP, GIF, tối đa 5
                MB/ảnh.
              </p>
              <input
                type="file"
                ref={inputRef}
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                hidden
                onChange={choose}
              />
              <div className="ar-image-grid">
                {form.images.map((image, i) => (
                  <div key={i} className="ar-image-tile">
                    <ArtifactImage
                      image={image}
                      alt={`Ảnh hiện vật ${i + 1}`}
                    />
                    <div className="ar-image-actions">
                      {i === 0 ? (
                        <strong>
                          <Star size={12} /> Ảnh đại diện
                        </strong>
                      ) : (
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              images: [
                                p.images[i],
                                ...p.images.filter((_, j) => j !== i),
                              ],
                            }))
                          }
                        >
                          <Star size={13} /> Đặt đại diện
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-outline ar-delete"
                        aria-label={`Bỏ ảnh ${i + 1}`}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            images: p.images.filter((_, j) => j !== i),
                          }))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {form.images.length < MAX_IMAGES && (
                  <button
                    type="button"
                    className="ar-upload"
                    onClick={() => inputRef.current?.click()}
                  >
                    <ImagePlus size={28} />
                    <strong>Thêm hình ảnh</strong>
                    <small>Chọn ảnh từ máy</small>
                  </button>
                )}
              </div>
              <ErrorNotice message={imageError} />
              <p className="ar-muted">Ảnh mới chỉ tải lên khi nhấn lưu.</p>
            </section>
            <section className="form-card ar-panel">
              <label className="ar-row">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => set("isPublished", e.target.checked)}
                />{" "}
                Cho phép công khai hiện vật
              </label>
              <p className="ar-muted">
                Nghề, nhóm nghề và làng nghề liên quan (nếu có) phải đang hiển
                thị để công khai.
              </p>
            </section>
            <div
              className="ar-row"
              style={{ justifyContent: "flex-end", marginBottom: 24 }}
            >
              <button className="btn-outline" type="button" onClick={back}>
                Hủy
              </button>
              <button className="btn-primary" type="submit">
                {saving ? "Đang lưu…" : edit ? "Lưu cập nhật" : "Tạo hiện vật"}
              </button>
            </div>
          </fieldset>
          {saving && <p role="status">{progress}</p>}
        </form>
      )}
    </div>
  );
}
