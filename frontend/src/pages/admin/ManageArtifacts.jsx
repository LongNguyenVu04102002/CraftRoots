import TranslationFields from "../../components/heritage/TranslationFields";
import { translationFormData, prepareTranslationForm, heritageSearchText } from "../../i18n/heritageData";
import { translateApiError, apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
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
  ChevronDown,
  Check,
} from "lucide-react";
import {
  artifactService,
  artifactImageUrl,
} from "../../services/artifactService";
import Loading from "../../components/Loading";
import "./ManageArtifacts.css";
// Các hàm và component nhỏ chỉ sử dụng trong trang này.
const idOf = (value) => String(value?._id ?? value ?? "");
const errorText = (
  error,
  fallback = uiI18n.t("admin:manageArtifacts.unableToLoadDataPleaseTryAgain"),
) => translateApiError(error, fallback, "");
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
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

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
          alt={alt || tUI("admin:manageArtifacts.handcraftedArtifact")}
          onError={() => setBroken(true)}
          loading="lazy"
        />
      ) : (
        <span className="ar-no-image">
          <ImageOff size={26} aria-hidden="true" />
          {tUI("admin:manageArtifacts.noImageAvailable")}
        </span>
      )}
    </div>
  );
}
function ErrorNotice({ message, onRetry }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  return message ? (
    <div className="ar-error" role="alert">
      {message}
      {onRetry && (
        <button className="btn-outline" type="button" onClick={onRetry}>
          {tUI("common:retry")}
        </button>
      )}
    </div>
  ) : null;
}
function Pagination({ page, pageSize, total, onPage, onSize }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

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
          ? tUI("admin:manageArtifacts.showingV1V2V3", { v1: (current - 1) * pageSize + 1, v2: Math.min(current * pageSize, total), v3: total })
          : tUI("admin:manageArtifacts.showing0Artifacts")}
      </span>
      {onSize && (
        <label className="ar-page-size">
          {tUI("admin:manageArtifacts.artifactsPerPage")}{" "}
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
        <nav
          className="admin-pagination-buttons"
          aria-label={tUI("admin:manageArtifacts.artifactPagination")}
        >
          <button
            type="button"
            className="btn-outline"
            disabled={current === 1}
            aria-label={tUI("common:pagination.previousPage")}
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
  if (!Array.isArray(data)) throw new Error(uiI18n.t("admin:manageArtifacts.invalidListData"));
  return data;
};
export default function ManageArtifacts({ mode = "list" }) {
  useTranslation(["admin", "common", "auth", "navbar"]);

  const { id } = useParams();
  return mode === "list" ? (
    <ArtifactAdminList />
  ) : (
    <ArtifactForm key={`${mode}-${id || ""}`} id={id} mode={mode} />
  );
}
function DeleteDialog({ item, busy, onClose, onConfirm, dialogRef: ref }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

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
      <h3 id="ar-delete-title">{tUI("admin:manageArtifacts.confirmArtifactDeletion")}</h3>
      <p>
        {tUI("admin:manageArtifacts.areYouSureYouWantToDelete")}{" "}<strong>{item.name}</strong>{tUI("admin:manageArtifacts.theArtifactWillNoLongerAppearOnTheWebsite")}
      </p>
      <p className="ar-muted">
        {tUI("admin:manageArtifacts.theSystemUsesSoftDeletionAndRetainsPhysicalImageFiles")}
      </p>
      <div className="ar-row ar-delete-actions">
        <button
          type="button"
          className="btn-outline"
          disabled={busy}
          onClick={onClose}
        >
          {tUI("common:cancel")}
        </button>
        <button
          type="button"
          className="btn-outline ar-delete"
          disabled={busy}
          onClick={onConfirm}
        >
          <Trash2 size={16} />
          {busy ? tUI("admin:manageArtifacts.deleting") : tUI("admin:manageArtifacts.confirmDeletion")}
        </button>
      </div>
    </dialog>
  );
}
function ArtifactFilterPicker({
  id,
  label,
  value,
  options,
  allLabel,
  onChange,
  disabled = false,
}) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const isOpen = open && !disabled;
  const selected = options.find((item) => item.value === value);
  const selectedLabel =
    selected?.label || (value ? tUI("admin:manageArtifacts.selectionUnavailable") : allLabel);
  const filtered = options.filter((item) =>
    fold(item.label).includes(fold(query)),
  );

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setQuery("");
    }
  }, [disabled]);

  useEffect(() => {
    if (!isOpen) return;
    searchRef.current?.focus({ preventScroll: true });
    const onOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", onOutside);
    return () => document.removeEventListener("pointerdown", onOutside);
  }, [isOpen]);

  const select = (nextValue) => {
    // Giữ nguyên handler change(setter) và việc trở về trang 1.
    onChange({ target: { value: nextValue } });
    close();
    triggerRef.current?.focus({ preventScroll: true });
  };

  const renderOption = (item) => (
    <button
      key={item.value}
      type="button"
      className="ar-filter-option"
      aria-pressed={value === item.value}
      onClick={() => select(item.value)}
    >
      <span className="ar-filter-option-label">{item.label}</span>
      {value === item.value && <Check size={16} aria-hidden="true" />}
    </button>
  );

  return (
    <div
      ref={rootRef}
      className="ar-filter-picker"
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          close();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.preventDefault();
          event.stopPropagation();
          close();
          triggerRef.current?.focus({ preventScroll: true });
        }
      }}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="ar-filter-trigger"
        disabled={disabled}
        aria-label={`${label}: ${selectedLabel}`}
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-menu` : undefined}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
      >
        <span className="ar-filter-label">{selectedLabel}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="ar-filter-chevron"
        />
      </button>

      {isOpen && (
        <div id={`${id}-menu`} className="ar-filter-menu">
          <div className="ar-filter-search-wrap">
            <Search size={15} aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              className="ar-filter-search"
              aria-label={tUI("admin:manageArtifacts.findV1", { v1: label.toLowerCase() })}
              placeholder={tUI("admin:manageArtifacts.searchV1", { v1: label.toLowerCase() })}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                }
              }}
            />
          </div>
          {renderOption({ value: "", label: allLabel })}
          <div
            className="ar-filter-options"
            role="group"
            aria-label={tUI("admin:manageArtifacts.v1List", { v1: label.toLowerCase() })}
          >
            {filtered.length ? (
              filtered.map(renderOption)
            ) : (
              <p className="ar-filter-empty" role="status">
                {tUI("admin:manageArtifacts.notFound")}{" "}{label.toLowerCase()}.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ArtifactAdminList() {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const { showToast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useApiErrorState("");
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
      setError(apiErrorInfo(e, "", ""));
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
        [heritageSearchText(x), x.artisanName, x.craftName, x.villageId?.name, heritageSearchText(x.craftId), heritageSearchText(x.villageId)]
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
    <div className="admin-page admin-heritage-page ar-page ar-admin-page">
      <div className="ar-heading admin-page-heading">
        <div>
          <h1>{tUI("admin:manageArtifacts.manageArtifacts")}</h1>
          <p className="ar-muted">
            {tUI("admin:manageArtifacts.manageArtifactProfilesImagesAndHandcraftedWorks")}
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={busy}
          onClick={() => navigate(`${LIST}/create`)}
        >
          <Plus size={17} />{" "}{tUI("admin:manageArtifacts.addArtifact")}
        </button>
      </div>
      <ErrorNotice message={error} onRetry={load} />
      <div className="admin-stat-grid">
        <AdminStatCard
          label={tUI("admin:manageArtifacts.totalArtifacts")}
          value={loading ? "…" : error && !items.length ? "—" : items.length}
          icon={Package}
          selected={status === ""}
          onClick={() => {
            setStatus("");
            setPage(1);
          }}
        />
        <AdminStatCard
          label={tUI("admin:manageArtifacts.published")}
          value={
            loading
              ? "…"
              : error && !items.length
                ? "—"
                : items.filter((x) => x.isPublished).length
          }
          icon={Eye}
          tone="success"
          selected={status === "published"}
          onClick={() => {
            setStatus("published");
            setPage(1);
          }}
        />
        <AdminStatCard
          label={tUI("admin:manageArtifacts.unpublished")}
          value={
            loading
              ? "…"
              : error && !items.length
                ? "—"
                : items.filter((x) => !x.isPublished).length
          }
          icon={EyeOff}
          tone="neutral"
          selected={status === "hidden"}
          onClick={() => {
            setStatus("hidden");
            setPage(1);
          }}
        />
      </div>
      <div className="admin-filter-card admin-heritage-filters">
        <label className="admin-search">
          <Search size={18} />
          <input
            value={search}
            onChange={change(setSearch)}
            placeholder={tUI("admin:manageArtifacts.searchArtifactsCraftsOrArtisans")}
            aria-label={tUI("admin:manageArtifacts.findArtifacts")}
          />
        </label>
        <div className="ar-grid">
          <div className="ar-field">
            <label htmlFor="ar-admin-filter-craft">{tUI("navbar:crafts")}</label>
            <ArtifactFilterPicker
              id="ar-admin-filter-craft"
              label={tUI("navbar:crafts")}
              value={craft}
              options={crafts.map((x) => ({ value: idOf(x), label: x.name }))}
              allLabel={tUI("admin:manageArtifacts.allCrafts")}
              onChange={change(setCraft)}
              disabled={loading || busy}
            />
          </div>
          <div className="ar-field">
            <label htmlFor="ar-admin-filter-village">{tUI("navbar:villages")}</label>
            <ArtifactFilterPicker
              id="ar-admin-filter-village"
              label={tUI("navbar:villages")}
              value={village}
              options={villages.map((x) => ({ value: idOf(x), label: x.name }))}
              allLabel={tUI("admin:manageArtifacts.allCraftVillages")}
              onChange={change(setVillage)}
              disabled={loading || busy}
            />
          </div>
          <label className="ar-field">
            {tUI("admin:manageArtifacts.status")}
            <select value={status} onChange={change(setStatus)}>
              <option value="">{tUI("admin:manageArtifacts.allStatuses")}</option>
              <option value="published">{tUI("admin:manageArtifacts.published_f9887")}</option>
              <option value="hidden">{tUI("admin:manageArtifacts.unpublished")}</option>
            </select>
          </label>
        </div>
        <div className="ar-row ar-filter-actions">
          <button type="button" className="btn-outline" onClick={reset}>
            <RotateCcw size={15} />{" "}{tUI("admin:manageArtifacts.resetFilters")}
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={load}
            disabled={loading || busy}
          >
            {tUI("admin:manageArtifacts.reload")}
          </button>
          <span className="ar-muted">
            {tUI("admin:manageArtifacts.found")}{" "}{filtered.length}/{items.length}{" "}{tUI("common:items.artifact")}
          </span>
        </div>
      </div>
      <div className="admin-table-wrapper admin-heritage-table-wrapper ar-table-wrap">
        <table
          role="table"
          data-responsive-table="true"
          className="admin-table"
        >
          <thead role="rowgroup">
            <tr role="row">
              {[
                tUI("admin:manageArtifacts.images"),
                tUI("admin:manageArtifacts.artifactName"),
                tUI("navbar:crafts"),
                tUI("navbar:villages"),
                tUI("admin:manageArtifacts.status"),
                tUI("admin:manageArtifacts.actions"),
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
                  <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.images")}>
                    <ArtifactImage
                      image={x.images?.[0]}
                      alt={x.name}
                      className="ar-table-image"
                    />
                    <small>{x.images?.length || 0}{" "}{uiI18n.t("admin:manageArtifacts.images_df5b4")}</small>
                  </td>
                  <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.artifactName")}>
                    <strong>{x.name}</strong>
                    <div className="ar-muted">
                      {x.artisanName || uiI18n.t("admin:manageArtifacts.unknownArtisan")}
                    </div>
                  </td>
                  <td role="cell" data-label={uiI18n.t("navbar:crafts")}>
                    {x.craftName || uiI18n.t("admin:manageArtifacts.craftNoLongerExists")}
                  </td>
                  <td role="cell" data-label={uiI18n.t("navbar:villages")}>
                    {x.villageId?.name || "—"}
                  </td>
                  <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.status")}>
                    <span
                      className={`admin-publication-badge ${x.isPublished && x.isVisiblePublicly !== false ? "is-published" : ""}`}
                    >
                      {x.isPublished
                        ? x.isVisiblePublicly === false
                          ? uiI18n.t("admin:manageArtifacts.linkedItemIsHidden")
                          : uiI18n.t("admin:manageArtifacts.published_cde25")
                        : uiI18n.t("admin:manageArtifacts.hidden")}
                    </span>
                  </td>
                  <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.actions")} data-mobile-wide="true">
                    <div className="ar-row">
                      <button
                        type="button"
                        className="btn-outline"
                        disabled={busy}
                        onClick={() => navigate(`${LIST}/${x._id}/update`)}
                      >
                        <Pencil size={14} />{" "}{uiI18n.t("admin:manageArtifacts.edit")}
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
                            uiI18n.t("admin:manageArtifacts.statusUpdated"),
                          )
                        }
                      >
                        {x.isPublished ? uiI18n.t("admin:manageArtifacts.hide") : uiI18n.t("admin:manageArtifacts.published_cde25")}
                      </button>
                      <button
                        type="button"
                        className="btn-outline ar-delete"
                        disabled={busy}
                        onClick={() => setToDelete(x)}
                      >
                        <Trash2 size={14} />{" "}{uiI18n.t("common:delete")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {!filtered.length && (
          <p className="ar-empty">{tUI("admin:manageArtifacts.noMatchingArtifacts")}</p>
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
              uiI18n.t("admin:manageArtifacts.artifactDeleted"),
            )
          }
        />
      )}
    </div>
  );
}
function ArtifactForm({ id, mode }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const { showToast } = useToast();
  const navigate = useNavigate();
  const edit = mode === "update";
  const [form, setForm] = useState(empty);
  const [crafts, setCrafts] = useState([]);
  const [villages, setVillages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useApiErrorState("");
  const [error, setError] = useApiErrorState("");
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
          ...translationFormData("Artifact", a),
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
      setLoadError(apiErrorInfo(e, "", ""));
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
          uiI18n.t("admin:manageArtifacts.v1OnlyJpgPngWebpOrGifFilesFrom1", { v1: file.name }),
        );
        continue;
      }
      if (form.images.length + accepted.length >= MAX_IMAGES) {
        errors.push(uiI18n.t("admin:manageArtifacts.maximum8Images"));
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
    const validation = richTextError(form, [
      "description",
      "culturalMeaning",
      "technique",
    ]);
    if (validation) {
      setError(validation);
      return;
    }
    setError("");
    setImageError("");
    if (!form.name.trim() || !form.craftId) {
      setError(uiI18n.t("admin:manageArtifacts.enterANameAndSelectACraft"));
      return;
    }
    if (
      !crafts.some((x) => idOf(x._id) === form.craftId) ||
      (form.villageId && !villages.some((x) => idOf(x._id) === form.villageId))
    ) {
      setError(
        uiI18n.t("admin:manageArtifacts.theLinkedCraftOrVillageIsNoLongerAvailablePlease"),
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
      setError(uiI18n.t("admin:manageArtifacts.materialsReferencesOrImageCountExceedTheLimit"));
      return;
    }
    const payload = prepareTranslationForm("Artifact", form, tUI);
    if (!payload) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const images = [...form.images];
      const pending = images.filter((x) => typeof x !== "string").length;
      let done = 0;
      for (let i = 0; i < images.length; i++) {
        if (typeof images[i] === "string") continue;
        setProgress(uiI18n.t("admin:manageArtifacts.uploadingImageV1V2", { v1: done + 1, v2: pending }));
        images[i] = await artifactService.upload(images[i]);
        done++;
        setForm((prev) => ({ ...prev, images: [...images] }));
      }
      setProgress(uiI18n.t("admin:manageArtifacts.savingArtifact"));
      const data = {
        ...payload,
        name: form.name.trim(),
        villageId: form.villageId || null,
        materials,
        sourceReferences,
        images,
      };
      if (edit) await artifactService.update(id, data);
      else await artifactService.create(data);
      showToast({
        title: edit
          ? uiI18n.t("admin:manageArtifacts.artifactUpdatedSuccessfully")
          : uiI18n.t("admin:manageArtifacts.artifactAddedSuccessfully"),
      });
      navigate(LIST, { replace: true });
    } catch (e) {
      setError(apiErrorInfo(e, "", "admin:manageArtifacts.unableToSaveArtifact"));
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
    <div className="admin-page admin-heritage-page ar-page ar-admin-page">
      <div className="ar-heading admin-page-heading">
        <div>
          <h1>{edit ? tUI("admin:manageArtifacts.updateArtifact") : tUI("admin:manageArtifacts.addArtifact")}</h1>
          <p className="ar-muted">
            {tUI("admin:manageArtifacts.enterTheArtifactSInformationImagesAndCulturalSignificance")}
          </p>
        </div>
        <button
          type="button"
          className="btn-outline"
          disabled={saving}
          onClick={back}
        >
          <ArrowLeft size={16} />{" "}{tUI("admin:manageArtifacts.backToList")}
        </button>
      </div>
      <ErrorNotice message={loadError} onRetry={load} />
      <ErrorNotice message={error} />
      {!loadError && (
        <form onSubmit={save}>
          <fieldset disabled={saving}>
            <section className="form-card ar-panel">
              <h3>{tUI("admin:manageArtifacts.basicInformation")}</h3>
              <div className="ar-grid ar-form-grid">
                {input("name", tUI("admin:manageArtifacts.artifactName_ee08b"), true)}
                {input("slug", tUI("admin:manageArtifacts.slugGeneratedIfBlank"), false, 200)}
                <label className="ar-field">
                  {tUI("admin:manageArtifacts.craft")}
                  <select
                    required
                    value={form.craftId}
                    onChange={(e) => set("craftId", e.target.value)}
                  >
                    <option value="">{tUI("admin:manageArtifacts.selectCraft")}</option>
                    {form.craftId &&
                      !crafts.some((x) => idOf(x._id) === form.craftId) && (
                        <option value={form.craftId} disabled>
                          {tUI("admin:manageArtifacts.craftUnavailable")}
                        </option>
                      )}
                    {crafts.map((x) => (
                      <option key={x._id} value={x._id}>
                        {x.name}
                        {!x.isPublished ? uiI18n.t("admin:manageArtifacts.hidden_b0341") : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ar-field">
                  {tUI("admin:manageArtifacts.craftVillageOptional")}
                  <select
                    value={form.villageId}
                    onChange={(e) => set("villageId", e.target.value)}
                  >
                    <option value="">{tUI("admin:dashboardSections.unknown")}</option>
                    {form.villageId &&
                      !villages.some((x) => idOf(x._id) === form.villageId) && (
                        <option value={form.villageId} disabled>
                          {tUI("admin:manageArtifacts.craftVillageUnavailable")}
                        </option>
                      )}
                    {villages.map((x) => (
                      <option key={x._id} value={x._id}>
                        {x.name}
                        {!x.isPublished ? uiI18n.t("admin:manageArtifacts.hidden_b0341") : ""}
                      </option>
                    ))}
                  </select>
                </label>
                {input("artisanName", tUI("admin:manageArtifacts.artisanName"))}
                {input("period", tUI("admin:manageArtifacts.datePeriod"))}
                {input("dimensions", tUI("admin:manageArtifacts.dimensions"))}
              </div>
            </section>
            <section className="form-card ar-panel">
              <h3>{tUI("admin:manageArtifacts.profileContent")}</h3>
              <div className="ar-grid ar-form-grid">
                <div className="ar-field" style={{gridColumn:"1 / -1"}}><strong>{tUI("admin:manageArtifacts.aboutTheArtifact")}</strong><RichTextEditor label={tUI("admin:manageArtifacts.aboutTheArtifact")} disabled={saving} value={form.description} onChange={html => set("description", html)}/></div>
                <div className="ar-field" style={{gridColumn:"1 / -1"}}><strong>{tUI("admin:manageArtifacts.culturalSignificance")}</strong><RichTextEditor label={tUI("admin:manageArtifacts.culturalSignificance")} disabled={saving} value={form.culturalMeaning} onChange={html => set("culturalMeaning", html)}/></div>
                <div className="ar-field" style={{gridColumn:"1 / -1"}}><strong>{tUI("admin:manageArtifacts.craftingTechniques")}</strong><RichTextEditor label={tUI("admin:manageArtifacts.craftingTechniques")} disabled={saving} value={form.technique} onChange={html => set("technique", html)}/></div>
                {area(
                  "sourceReferences",
                  tUI("admin:manageArtifacts.referencesOnePerLine"),
                  4,
                  61500,
                )}
              </div>
            </section>
            {/* NGUYÊN LIỆU HIỆN VẬT */}
            <section className="form-card ar-panel">
              <div className="ar-heading ar-section-heading">
                <h3>{tUI("admin:manageArtifacts.materials")}</h3>
                <span className="ar-muted">{form.materials.length}{tUI("common:limits.entries", { max: 50 })}</span>
              </div>
              <p className="ar-muted ar-material-help">
                {tUI("admin:manageArtifacts.enterEachMaterialUsedToMakeTheArtifactUsersCan")}
              </p>
              <div className="ar-material-list">
                {form.materials.length === 0 && (
                  <p className="ar-muted ar-material-empty">
                    {tUI("admin:manageArtifacts.noMaterialsYetUseTheButtonBelowToAddOne")}
                  </p>
                )}
                {form.materials.map((value, index) => (
                  <div key={index} className="ar-material-row">
                    <label className="ar-field ar-material-field">
                      <input
                        aria-label={uiI18n.t("admin:manageArtifacts.materialV1", { v1: index + 1 })}
                        value={value}
                        maxLength={200}
                        placeholder={uiI18n.t("admin:manageArtifacts.eGClayCeramicGlaze")}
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
                      aria-label={uiI18n.t("admin:manageArtifacts.removeMaterialV1", { v1: index + 1 })}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          materials: prev.materials.filter(
                            (_, i) => i !== index,
                          ),
                        }))
                      }
                    >
                      <Trash2 size={15} />{" "}{uiI18n.t("common:delete")}
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn-outline ar-material-add"
                disabled={saving || form.materials.length >= 50}
                onClick={() =>
                  setForm((prev) =>
                    prev.materials.length >= 50
                      ? prev
                      : { ...prev, materials: [...prev.materials, ""] },
                  )
                }
              >
                <Plus size={16} />{" "}{tUI("admin:manageArtifacts.addMaterial")}
              </button>
            </section>
            <section className="form-card ar-panel">
              <div className="ar-heading ar-section-heading">
                <h3>{tUI("admin:manageArtifacts.artifactImages")}</h3>
                <span className="ar-muted">
                  {form.images.length}/{MAX_IMAGES}{" "}{tUI("admin:manageArtifacts.images_df5b4")}
                </span>
              </div>
              <p className="ar-muted">
                {tUI("admin:manageArtifacts.theFirstImageIsTheCoverImageJpgPngWebp")}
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
                      alt={uiI18n.t("admin:manageArtifacts.artifactImageV1", { v1: i + 1 })}
                    />
                    <div className="ar-image-actions">
                      {i === 0 ? (
                        <strong>
                          <Star size={12} />{" "}{uiI18n.t("common:avatar")}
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
                          <Star size={13} />{" "}{uiI18n.t("admin:manageArtifacts.setAsCover")}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-outline ar-delete"
                        aria-label={uiI18n.t("admin:manageArtifacts.removeImageV1", { v1: i + 1 })}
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
                    <strong>{tUI("admin:manageArtifacts.addImages")}</strong>
                    <small>{tUI("admin:manageArtifacts.chooseImagesFromDevice")}</small>
                  </button>
                )}
              </div>
              <ErrorNotice message={imageError} />
              <p className="ar-muted">{tUI("admin:manageArtifacts.newImagesAreUploadedWhenYouSave")}</p>
            </section>
            <section className="form-card ar-panel">
              <label className="ar-row">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => set("isPublished", e.target.checked)}
                />{" "}
                {tUI("admin:manageArtifacts.publishArtifact")}
              </label>
              <p className="ar-muted">
                {tUI("admin:manageArtifacts.theLinkedCraftCraftGroupAndVillageIfAnyMust")}
              </p>
            </section>
      <TranslationFields kind="Artifact" form={form} setForm={setForm} disabled={saving}/>
            <div className="ar-row ar-form-actions">
              <button className="btn-outline" type="button" onClick={back}>
                {tUI("common:cancel")}
              </button>
              <button className="btn-primary" type="submit">
                {saving ? tUI("admin:manageArtifacts.saving") : edit ? tUI("admin:manageArtifacts.saveUpdates") : tUI("admin:manageArtifacts.createArtifact")}
              </button>
            </div>
          </fieldset>
          {saving && <p role="status">{progress}</p>}
        </form>
      )}
    </div>
  );
}
