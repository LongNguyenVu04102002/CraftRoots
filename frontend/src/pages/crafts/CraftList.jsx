import { useLocalizedHeritage, heritageSearchText, bilingualTags } from "../../i18n/heritageData";
import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import FavoriteButton from "../../components/FavoriteButton";
import { plainRichText } from "../../components/richtext/richText";
import ResponsiveFilter from "../../components/responsive/ResponsiveFilter";
// TRANG DANH SÁCH NGHỀ THỦ CÔNG CÔNG KHAI
import {
  Children,
  useEffect,
  useMemo,
  useState,
  useRef,
  useId
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  RotateCcw,
  MapPin,
  ArrowRight,
  ImageOff,
  ChevronDown,
  X,
  SlidersHorizontal,
  Layers3,
  Compass,
  LayoutGrid,
  Check,
} from "lucide-react";
import { craftService } from "../../services/craftService";
import { villageService } from "../../services/villageService";
import SkeletonCardGrid from "../../components/motion/SkeletonCardGrid";

import PublicListPagination, {
  DEFAULT_PAGE_SIZE,
  readPageSize,
} from "../../components/PublicListPagination";
const API_ORIGIN = "http://localhost:5000"; // Cùng địa chỉ backend trong services/api.js
const idOf = (value) => String(value?._id ?? value ?? "");
const listOf = (value) => (Array.isArray(value) ? value : []);
const normalize = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .trim();
// So khớp từng nguyên liệu/công cụ, không tìm theo chuỗi con.
const normalizeTag = (value) => normalize(value).replace(/\s+/g, " ");
const matchesTag = (values, selected) => {
  const target = normalizeTag(selected);
  return (
      !target ||
      listOf(values).some(
          (value) => typeof value === "string" && normalizeTag(value) === target,
      )
  );
};
const byName = (a, b) =>
    String(a.name ?? "").localeCompare(String(b.name ?? ""), "vi");
const sortDirectory = (a, b) =>
    (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || byName(a, b);

function imageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const url = value.trim();
  if (/^https?:\/\//i.test(url)) return url;
  if (/^\/uploads\//i.test(url) || /^uploads\//i.test(url)) {
    return `${API_ORIGIN}/${url.replace(/^\/+/, "")}`;
  }
  return url.startsWith("/") && !url.startsWith("//") ? url : "";
}

/* CSS riêng cho trang khám phá nghề, không ảnh hưởng CSS chung của dự án. */
const craftDiscoveryStyles = `
.cr-discovery { --cr-accent: var(--primary, #a84b2b); --cr-ink: var(--text-dark, #261810); --cr-muted: var(--text-muted, #6e5747); --cr-border: var(--border, #e7dcd1); }
.cr-discovery .cr-intro { min-width: 0; margin: 0; padding: 0; }
.cr-discovery .cr-intro h1 { margin: 0 0 8px; color: var(--cr-ink); font-family: inherit; font-weight: 700; font-size: clamp(1.65rem, 3vw, 2.25rem); line-height: 1.3; letter-spacing: normal; }
.cr-discovery .cr-intro p { margin: 0; color: var(--cr-muted); line-height: 1.6; font-size: .97rem; }
.cr-discovery .cr-search { display: flex; align-items: center; gap: 12px; width: 100%; max-width: 680px; min-width: 0; min-height: 54px; margin: 22px 0 0; padding: 5px 9px 5px 18px; border-radius: 999px; background: var(--card-bg); color: var(--cr-muted); box-shadow: 0 2px 8px #24100808; border: 1px solid var(--cr-border); box-sizing: border-box; }
.cr-discovery .cr-search:focus-within { border-color: var(--border-d8a373); }
.cr-discovery .cr-search > svg { flex-shrink: 0; color: var(--cr-accent); }
.cr-discovery .cr-search input { flex: 1 1 0; width: 0; min-width: 0; height: 42px; margin: 0; padding: 0; outline: none; border: 0; background: transparent; font: inherit; color: var(--cr-ink); }
.cr-discovery .cr-search input::placeholder { color: var(--text-muted-927e70); }
.cr-discovery .cr-search input::-webkit-search-cancel-button { display: none; }
.cr-discovery .cr-clear { display: inline-grid; place-items: center; flex-shrink: 0; width: 38px; height: 38px; padding: 0; border: 0; border-radius: 50%; background: var(--cr-surface-soft-f4ede5); color: var(--cr-muted); cursor: pointer; }
.cr-discovery .cr-clear:hover { background: var(--cr-surface-hover-e9ddcf); }
.cr-discovery .cr-filter-area { margin: 24px 0 28px; min-width: 0; }
.cr-discovery .cr-category-heading { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.cr-discovery .cr-category-heading h2 { font-size: 1rem; margin: 0; color: var(--cr-ink); font-weight: 700; }
.cr-discovery .cr-category-heading span { color: var(--cr-muted); font-size: .78rem; }
.cr-discovery .cr-categories { display: flex; flex-wrap: wrap; align-items: center; align-content: flex-start; gap: 9px; padding: 4px 4px 12px; max-height: 180px; overflow-y: auto; overflow-x: hidden; box-sizing: border-box; scrollbar-width: thin; }
.cr-discovery .cr-category { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 42px; max-width: 100%; padding: 10px 17px; border-radius: 999px; border: 1px solid var(--cr-border); background: var(--card-bg); font: inherit; font-size: .87rem; line-height: 1.35; color: var(--cr-muted); font-weight: 550; cursor: pointer; text-align: left; overflow-wrap: anywhere; transition: background .18s, color .18s, border-color .18s; }
.cr-discovery .cr-category svg { flex-shrink: 0; }
.cr-discovery .cr-category:hover:not(:disabled) { border-color: var(--cr-accent); color: var(--cr-accent); }
.cr-discovery .cr-category[aria-pressed='true'] { color: var(--on-action); background: var(--action); border-color: var(--cr-accent); }
.cr-discovery .cr-category[aria-pressed='true']:hover:not(:disabled) { color: var(--on-action); background: var(--action-hover); }
.cr-discovery .cr-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 13px 15px; border: 1px solid var(--cr-border); border-radius: 15px; background: var(--card-bg); min-width: 0; }
.cr-discovery .cr-filter-label { display: inline-flex; align-items: center; gap: 8px; font-size: .85rem; font-weight: 650; color: var(--cr-ink); padding-right: 13px; border-right: 1px solid var(--cr-border); }
.cr-discovery .cr-select { position: relative; flex: 1 1 190px; max-width: 100%; min-width: 0; display: flex; align-items: center; }
.cr-discovery .cr-select > svg { position: absolute; pointer-events: none; color: var(--cr-muted); }
.cr-discovery .cr-select .cr-select-icon { left: 12px; }
.cr-discovery .cr-select .cr-chevron { right: 11px; }
.cr-discovery .cr-select select { display: block; appearance: none; -webkit-appearance: none; width: 100%; max-width: 100%; min-width: 0; height: 43px; padding: 0 32px 0 37px; margin: 0; border: 1px solid var(--cr-border); border-radius: 9px; background: var(--cr-input-faf7f3); font: inherit; font-size: .86rem; color: var(--cr-ink); text-overflow: ellipsis; cursor: pointer; box-sizing: border-box; }
.cr-discovery .cr-select select:hover:not(:disabled) { border-color: var(--border-bc997d); }
.cr-discovery .cr-select select:disabled, .cr-discovery .cr-category:disabled { opacity: .6; cursor: not-allowed; }
.cr-discovery .cr-reset { display: inline-flex; flex-shrink: 0; align-items: center; gap: 6px; min-height: 40px; border: 0; background: transparent; color: var(--cr-accent); font: inherit; font-size: .83rem; font-weight: 600; cursor: pointer; padding: 6px 8px; border-radius: 8px; }
.cr-discovery .cr-reset:hover { background: var(--cr-surface-hover-f9f0e8); }
.cr-discovery button:focus-visible, .cr-discovery select:focus-visible { outline: 2px solid var(--cr-accent); outline-offset: 3px; }
.cr-discovery .cr-search button:focus-visible { outline-offset: 2px; }
.cr-discovery .cr-active-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; margin-top: 12px; }
.cr-discovery .cr-active-filters > span { font-size: .78rem; color: var(--cr-muted); }
.cr-discovery .cr-filter-chip { display: inline-flex; align-items: center; gap: 7px; max-width: 100%; padding: 6px 10px; border-radius: 999px; border: 1px solid var(--border-ead7c4); background: var(--cr-surface-soft-f6ede3); color: var(--primary-78452b); font: inherit; font-size: .79rem; cursor: pointer; overflow-wrap: anywhere; text-align: left; }
.cr-discovery .cr-filter-chip svg { flex-shrink: 0; }
@media (max-width: 700px) {
  .cr-discovery .cr-search { margin-top: 17px; padding-left: 13px; gap: 8px; min-height: 54px; }
  .cr-discovery .cr-search input { font-size: .88rem; }
  .cr-discovery .cr-category { max-width: 100%; padding: 9px 14px; }
  .cr-discovery .cr-toolbar { gap: 9px; padding: 12px; }
  .cr-discovery .cr-filter-label { flex: 1 1 100%; border: 0; padding: 0 0 3px; }
  .cr-discovery .cr-select { flex-basis: 150px; }
}
@media (max-width: 420px) { .cr-discovery .cr-select { flex-basis: 100%; } }
@media (prefers-reduced-motion: reduce) { .cr-discovery .cr-category { transition: none; } }

/* =========================================
   BỘ LỌC TÌM KIẾM NGHỀ THỦ CÔNG
========================================= */

.cr-discovery .cr-picker-trigger {
    width: 100%;
    min-width: 0;
    height: 43px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    gap: 9px;
    border: 1px solid var(--cr-border);
    border-radius: 9px;
    background: var(--cr-input-faf7f3);
    color: var(--cr-ink);
    font: inherit;
    font-size: .86rem;
    text-align: left;
    cursor: pointer;
    box-sizing: border-box;
}

.cr-discovery .cr-picker-trigger span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.cr-discovery .cr-picker-trigger svg {
    flex-shrink: 0;
    color: var(--cr-muted);
}

.cr-discovery .cr-picker-trigger:hover:not(:disabled) {
    border-color: var(--border-bc997d);
}

.cr-discovery .cr-picker-trigger:disabled {
    opacity: .6;
    cursor: not-allowed;
}

.cr-discovery .cr-picker-trigger[aria-expanded="true"] {
    border-color: var(--cr-accent);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--cr-accent) 22%, transparent);
}

.cr-discovery .cr-picker-trigger[aria-expanded="true"]
.cr-picker-chevron {
    transform: rotate(180deg);
}

/* Đưa dropdown lên trên danh sách nghề */
.cr-discovery .cr-filter-area:has(.cr-picker-menu) {
    position: relative;
    z-index: 20;
}

.cr-discovery .cr-filter-content:has(.cr-picker-menu),
.cr-discovery .cr-toolbar:has(.cr-picker-menu) {
    overflow: visible;
}

/* Đặt riêng bộ lọc đang mở lên trên các ô chọn bên cạnh. */
.cr-discovery .cr-select:has(.cr-picker-menu) {
    z-index: 30;
}

/* Khung dropdown */
.cr-discovery .cr-picker-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    right: 0;
    z-index: 50;
    padding: 8px;
    border: 1px solid var(--cr-border);
    border-radius: 10px;
    background: var(--card-bg-fffdf9);
    box-shadow: 0 8px 24px rgba(50, 30, 10, .12);
    box-sizing: border-box;
}

/* Ô tìm kiếm */
.cr-discovery .cr-picker-search {
    width: 100%;
    min-width: 0;
    height: 38px;
    padding: 8px 10px;
    margin-bottom: 6px;
    border: 1px solid var(--cr-border);
    border-radius: 7px;
    background: var(--card-bg);
    font: inherit;
    font-size: .86rem;
    color: var(--cr-ink);
    box-sizing: border-box;
}

.cr-discovery .cr-picker-search:focus {
    outline: 2px solid var(--cr-accent);
    border-color: var(--cr-accent);
}

/* Danh sách có thanh cuộn riêng */
.cr-discovery .cr-picker-options {
    max-height: min(180px, 35vh);
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--border-bc997d) transparent;
}

/* Từng lựa chọn */
.cr-discovery .cr-picker-option {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 9px 10px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--cr-ink);
    font: inherit;
    font-size: .86rem;
    text-align: left;
    cursor: pointer;
}

.cr-discovery .cr-picker-option span {
    min-width: 0;
    overflow-wrap: anywhere;
}

.cr-discovery .cr-picker-option svg {
    flex-shrink: 0;
}

.cr-discovery .cr-picker-option:disabled {
    opacity: .55;
    cursor: not-allowed;
}

.cr-discovery .cr-picker-option:hover:not(:disabled),
.cr-discovery .cr-picker-option:focus-visible {
    background: var(--cr-surface-hover-f7ede0);
}

.cr-discovery .cr-picker-option[aria-pressed="true"] {
    background: var(--cr-surface-hover-f1e2cf);
    color: var(--cr-accent);
    font-weight: 600;
}

.cr-discovery .cr-picker-empty {
    padding: 15px 8px;
    text-align: center;
    color: var(--cr-muted);
    font-size: 13px;
}

/* Nhóm nghề: nút bo tròn tự xuống hàng, giới hạn mặc định. */
.cr-discovery .cr-category-heading { margin-bottom: 8px; }
.cr-discovery .cr-category-row {
  display: flex; flex-wrap: wrap; align-items: center;
  gap: 6px 10px; min-width: 0; margin-bottom: 8px;
}
.cr-discovery .cr-categories {
  flex: 0 0 100%; min-width: 0; flex-wrap: wrap; gap: 9px;
  max-height: none; overflow: visible;
  padding: 4px; scrollbar-width: thin;
}
.cr-discovery .cr-category {
  flex: 0 1 auto; min-width: 0; min-height: 42px;
  padding: 10px 17px; max-width: 100%; white-space: normal;
}
.cr-discovery .cr-category > span {
  min-width: 0; overflow-wrap: anywhere;
}
.cr-discovery .cr-category-row.is-expanded .cr-categories {
  flex-basis: 100%; max-height: 180px;
  overflow-y: auto; overflow-x: hidden;
  overscroll-behavior: contain;
}
.cr-discovery .cr-category-toggle {
  display: inline-flex; align-items: center; justify-content: center;
  gap: 5px; flex: 0 0 auto; min-height: 38px;
  max-width: 100%; padding: 6px 10px; border: 0;
  border-radius: 8px; background: transparent;
  color: var(--cr-accent); font: inherit; font-size: .83rem;
  font-weight: 600; cursor: pointer; box-sizing: border-box;
}
.cr-discovery .cr-category-toggle:hover:not(:disabled) { background: var(--cr-surface-hover-f9f0e8); }
.cr-discovery .cr-category-toggle:disabled { opacity: .6; cursor: not-allowed; }
.cr-discovery .cr-category-toggle svg { flex-shrink: 0; }
.cr-discovery .cr-category-toggle[aria-expanded="true"] svg { transform: rotate(180deg); }
.cr-discovery .cr-category-row .cr-category-toggle {
  margin-inline: auto;
}
.cr-discovery .cr-group-overview {
  display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px;
  min-width: 0; margin: 0 0 8px; padding: 6px 2px;
}
.cr-discovery .cr-group-summary {
  display: flex; flex: 1 1 220px; flex-wrap: wrap; align-items: baseline;
  gap: 3px 9px; min-width: 0; overflow-wrap: anywhere;
}
.cr-discovery .cr-group-summary strong { color: var(--cr-accent); font-size: .9rem; }
.cr-discovery .cr-group-summary span { color: var(--cr-muted); font-size: .78rem; }
.cr-discovery .cr-group-description { min-width: 0; font-size: .8rem; color: var(--cr-muted); }
.cr-discovery .cr-group-description summary { cursor: pointer; color: var(--cr-accent); }
.cr-discovery .cr-group-description[open] { flex: 1 1 100%; }
.cr-discovery .cr-group-description p { margin: 5px 0 0; line-height: 1.6; overflow-wrap: anywhere; }
.cr-discovery .cr-toolbar { padding: 8px 10px; gap: 8px; }
.cr-discovery .cr-filter-area { margin-bottom: 18px; }
.cr-discovery .cr-active-filters { margin-top: 7px; }
@media (max-width: 700px) {
  .cr-discovery .cr-categories { flex-basis: 100%; }
  .cr-discovery .cr-category-toggle { margin-inline: auto; }
  .cr-discovery .cr-category { padding: 7px 10px; }
  .cr-discovery .cr-group-overview { padding: 4px 2px; }
}
`;

function FilterSelect({
                        icon: Icon,
                        label,
                        value,
                        onChange,
                        disabled,
                        children,
                      }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const pickerRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();

  // Tận dụng các option từ bộ lọc cũ
  const options = Children.toArray(children)
      .filter((child) => child?.type === "option")
      .map((child) => ({
        value: String(child.props.value ?? ""),
        label: String(child.props.children ?? ""),
        disabled: Boolean(child.props.disabled),
      }));

  // Lựa chọn hiện tại
  const selected = options.find(
      (item) => item.value === String(value ?? "")
  );

  // Tìm kiếm tiếng Việt không dấu
  const filteredOptions = options.filter(
      (item) =>
          item.value === "" ||
          normalize(item.label).includes(normalize(search))
  );

  // Đóng dropdown
  const closePicker = () => {
    setOpen(false);
    setSearch("");
  };

  // Tự đóng khi nhấn ra bên ngoài
  useEffect(() => {
    if (!open) return;

    const handleOutside = (event) => {
      if (!pickerRef.current?.contains(event.target)) {
        setOpen(false);
        setSearch("");
      }
    };

    document.addEventListener(
        "pointerdown",
        handleOutside
    );

    return () => {
      document.removeEventListener(
          "pointerdown",
          handleOutside
      );
    };
  }, [open]);

  // Đóng khi bộ lọc bị vô hiệu hóa
  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setSearch("");
    }
  }, [disabled]);

  // Chọn một giá trị
  const selectOption = (newValue) => {
    // Giữ tương thích với cách gọi e.target.value cũ
    onChange({
      target: {
        value: newValue
      }
    });

    closePicker();
    buttonRef.current?.focus();
  };

  return (
      <div
          ref={pickerRef}
          className="cr-select"
          onBlur={(event) => {
            if (
                event.relatedTarget &&
                !event.currentTarget.contains(
                    event.relatedTarget
                )
            ) {
              closePicker();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && open) {
              event.preventDefault();
              event.stopPropagation();

              closePicker();
              buttonRef.current?.focus();
            }
          }}
      >
        {/* Ô lựa chọn */}
        <button
            ref={buttonRef}
            type="button"
            className="cr-picker-trigger"
            disabled={disabled}
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            aria-label={`${label}: ${
                selected?.label || label
            }`}
            onClick={() => {
              setOpen((prev) => !prev);
              setSearch("");
            }}
        >
          <Icon
              size={16}
              aria-hidden="true"
          />

          <span>
                    {selected?.label || label}
                </span>

          <ChevronDown
              className="cr-picker-chevron"
              size={15}
              aria-hidden="true"
          />
        </button>

        {/* Dropdown tìm kiếm */}
        {open && !disabled && (
            <div
                id={menuId}
                className="cr-picker-menu"
            >
              <input
                  autoFocus
                  type="search"
                  className="cr-picker-search"
                  placeholder={tUI("public:artifactList.search")}
                  aria-label={tUI("public:craftList.searchV1", { v1: label })}
                  value={search}
                  onChange={(event) =>
                      setSearch(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                    }
                  }}
              />

              <div
                  className="cr-picker-options"
                  role="group"
                  aria-label={label}
              >
                {filteredOptions.map((item) => {
                  const active =
                      item.value === String(value ?? "");

                  return (
                      <button
                          key={item.value}
                          type="button"
                          className="cr-picker-option"
                          aria-pressed={active}
                          disabled={item.disabled}
                          onClick={() =>
                              selectOption(item.value)
                          }
                      >
                                    <span>
                                        {item.label}
                                    </span>

                        {active && (
                            <Check
                                size={15}
                                aria-hidden="true"
                            />
                        )}
                      </button>
                  );
                })}

                {!filteredOptions.some(
                    (item) => item.value !== ""
                ) && (
                    <div
                        className="cr-picker-empty"
                        role="status"
                    >
                      {tUI("public:artifactList.noResultsFound")}
                    </div>
                )}
              </div>
            </div>
        )}
      </div>
  );
}

function CraftCard({ craft, directoryName, villages, craftPath }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const source = listOf(craft.images).map(imageUrl).find(Boolean) || "";
  const [brokenImage, setBrokenImage] = useState(false);
  useEffect(() => setBrokenImage(false), [source]);
  const locations = [
    ...new Set(villages.map((v) => v.province).filter(Boolean)),
  ];

  return (
      <div className="favorite-card-wrap">
        <Link
          to={`${craftPath}/${encodeURIComponent(
              craft.slug || idOf(craft)
          )}`}
          className="heritage-card"
          style={{ display: "flex", flexDirection: "column", minWidth: 0 }}
      >
        <div className="card-thumb" style={{ background: "var(--cr-surface-hover-f0e7db)" }}>
          {source && !brokenImage ? (
              <img
                  src={source}
                  alt={craft.name}
                  loading="lazy"
                  onError={() => setBrokenImage(true)}
              />
          ) : (
              <div
                  style={{
                    height: "100%",
                    display: "grid",
                    placeContent: "center",
                    justifyItems: "center",
                    gap: 8,
                    color: "var(--text-muted-92765e)",
                  }}
              >
                <ImageOff size={30} aria-hidden="true" />
                <span>{tUI("public:craftDetail.noImageAvailable")}</span>
              </div>
          )}
          <span
              className="card-badge"
              style={{
                maxWidth: "calc(100% - 24px)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
          >
          {directoryName}
        </span>
        </div>
        <div
            className="card-body"
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              overflowWrap: "anywhere",
            }}
        >
          {locations.length > 0 && (
              <span
                  className="card-meta"
                  style={{ display: "flex", alignItems: "center", gap: 5 }}
              >
            <MapPin size={14} /> {locations.join(" · ")}
          </span>
          )}
          <h3>{craft.name}</h3>
          <p>
            {plainRichText(craft.description) ||
                plainRichText(craft.history) ||
                tUI("public:craftList.exploreTraditionalCraftsmanship")}
          </p>
          <div style={{ marginTop: "auto", paddingTop: 16 }}>
            {villages.length > 0 && (
                <div
                    style={{
                      fontSize: ".8rem",
                      color: "var(--text-muted)",
                      marginBottom: 12,
                    }}
                >
                  {villages
                      .slice(0, 2)
                      .map((v) => v.name)
                      .join(" · ")}
                  {villages.length > 2
                      ? tUI("public:craftList.andV1MoreVillages", { v1: villages.length - 2 })
                      : ""}
                </div>
            )}
            <span
                style={{
                  color: "var(--primary)",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                }}
            >
            {tUI("public:artifactList.learnMore")}{" "}<ArrowRight size={16} />
          </span>
          </div>
        </div>
      </Link>
        <FavoriteButton type="CRAFT" id={craft._id} />
      </div>
  );
}

export default function CraftList({ craftPath = "/crafts" }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const [params, setParams] = useSearchParams();
  const [rawCrafts, setCrafts] = useState([]);
  const crafts = useLocalizedHeritage(rawCrafts);
  const [rawDirectories, setDirectories] = useState([]);
  const directories = useLocalizedHeritage(rawDirectories);
  const [rawVillages, setVillages] = useState([]);
  const villages = useLocalizedHeritage(rawVillages);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useApiErrorState("");
  const [villageError, setVillageError] = useState(false);
  const [reload, setReload] = useState(0);
  const [showAllGroups, setShowAllGroups] = useState(false);
  const categoryListId = useId();
  const q = params.get("q") || "";
  const [searchInput, setSearchInput] = useState(q);
  const [isComposing, setIsComposing] = useState(false);

  // Đồng bộ khi URL thay đổi
  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  // Chờ người dùng nhập xong rồi cập nhật URL
  useEffect(() => {
    if (isComposing || searchInput === q) return;

    const timer = setTimeout(() => {
      const next = new URLSearchParams(params);

      if (searchInput) {
        next.set("q", searchInput);
      } else {
        next.delete("q");
      }

      next.delete("page");
      setParams(next, { replace: true });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, q, isComposing, params, setParams]);
  const category = params.get("category") || "";
  const regionId = params.get("regionId") || "";
  const villageId = params.get("villageId") || "";
  const material = (params.get("material") || "").trim();
  const tool = (params.get("tool") || "").trim();
  const pageSize = readPageSize(params.get("pageSize"));
  const rawPage = Number(params.get("page"));
  const requestedPage =
      Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  // Khi mở danh sách từ thẻ nguyên liệu/công cụ, đưa người dùng về đầu trang.
  useEffect(() => {
    if (material || tool) window.scrollTo({ top: 0, behavior: "instant" });
  }, [material, tool]);

  // URL giữ lại bộ lọc khi quay lại từ trang chi tiết.
  const changeFilters = (changes) => {
    setShowAllGroups(false);
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) =>
        value ? next.set(key, value) : next.delete(key),
    );
    next.delete("page");
    setParams(next, { replace: true });
  };
  const changePage = (page) => {
    const next = new URLSearchParams(params);
    if (page > 1) next.set("page", String(page));
    else next.delete("page");
    setParams(next);
  };
  const changePageSize = (size) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (size === DEFAULT_PAGE_SIZE) next.delete("pageSize");
    else next.set("pageSize", String(size));
    setParams(next, { replace: true });
  };
  const clearFilters = () => {
    setShowAllGroups(false);
    setSearchInput("");

    setParams(
        pageSize === DEFAULT_PAGE_SIZE ? {} : { pageSize: String(pageSize) },
    );
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setVillageError(false);
    async function load() {
      try {
        // Danh mục là dữ liệu bắt buộc để lọc các nghề thuộc nhóm đã ẩn.
        const [craftData, directoryData, villageResult] = await Promise.all([
          craftService.getPublic(),
          craftService.getPublicDirectories(),
          villageService
              .getAll()
              .then((data) => ({ data }))
              .catch(() => ({ failed: true })),
        ]);
        if (cancelled) return;
        setCrafts(listOf(craftData));
        setDirectories(listOf(directoryData));
        setVillages(listOf(villageResult.data));
        setVillageError(Boolean(villageResult.failed));
      } catch (err) {
        if (!cancelled)
          setError(
              apiErrorInfo(err, "", "public:craftList.unableToLoadTheCraftList"),
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const activeDirectories = useMemo(() => {
    const active = directories.filter((d) => d.isActive !== false && idOf(d));
    const rootIds = new Set(active.filter((d) => !idOf(d.parentId)).map(idOf));
    return active.filter(
        (d) => !idOf(d.parentId) || rootIds.has(idOf(d.parentId)),
    );
  }, [directories]);
  const directoryMap = useMemo(
      () => new Map(activeDirectories.map((d) => [idOf(d), d])),
      [activeDirectories],
  );
  const villageMap = useMemo(
      () => new Map(villages.map((v) => [idOf(v), v])),
      [villages],
  );
  const directoryOptions = useMemo(
      () =>
          activeDirectories
              .filter((d) => !idOf(d.parentId))
              .sort(sortDirectory)
              .flatMap((root) => [
                root,
                ...activeDirectories
                    .filter((d) => idOf(d.parentId) === idOf(root))
                    .sort(sortDirectory),
              ]),
      [activeDirectories],
  );
  const directoryName = (id) => {
    const d = directoryMap.get(id);
    const parent = directoryMap.get(idOf(d?.parentId));
    return d ? [parent?.name, d.name].filter(Boolean).join(" › ") : "";
  };
  // Hỗ trợ cả ID và query category theo tên/slug từ trang Home cũ.
  const selectedDirectory =
      directoryMap.get(category) ||
      activeDirectories.find(
          (d) => (normalize(d.name) === normalize(category) || normalize(d._original?.name) === normalize(category) || normalize(d.translations?.en?.name) === normalize(category)) || d.slug === category,
      );
  const selectedDirectoryId = idOf(selectedDirectory);

  const publicCrafts = useMemo(
      () =>
          crafts.filter(
              (c) =>
                  c.isPublished === true &&
                  c.isDeleted !== true &&
                  directoryMap.has(idOf(c.directoryId)) &&
                  idOf(c),
          ),
      [crafts, directoryMap],
  );
  const craftVillages = (craft) =>
      listOf(craft.villageIds)
          .map((v) => villageMap.get(idOf(v)))
          .filter(Boolean);
  const relatedVillageIds = useMemo(
      () => new Set(publicCrafts.flatMap((c) => listOf(c.villageIds).map(idOf))),
      [publicCrafts],
  );
  const relatedVillages = useMemo(
      () => villages.filter((v) => relatedVillageIds.has(idOf(v))).sort(byName),
      [villages, relatedVillageIds],
  );
  const regionOptions = useMemo(() => {
    const map = new Map();
    relatedVillages.forEach((v) => {
      if (idOf(v.regionId) && (v.regionId?.name || v.regionName))
        map.set(idOf(v.regionId), {
          _id: idOf(v.regionId),
          name: v.regionId?.name || v.regionName,
        });
    });
    return [...map.values()].sort(byName);
  }, [relatedVillages]);
  const villageOptions = relatedVillages.filter(
      (v) => !regionId || idOf(v.regionId) === regionId,
  );
  const needle = normalize(q);
  const filtered = publicCrafts.filter((craft) => {
    if (
        !matchesTag(bilingualTags(craft, "materials"), material) ||
        !matchesTag(bilingualTags(craft, "tools"), tool)
    )
      return false;
    const directoryId = idOf(craft.directoryId);
    const linked = craftVillages(craft);
    if (
        category &&
        (!selectedDirectoryId ||
            (directoryId !== selectedDirectoryId &&
                idOf(directoryMap.get(directoryId)?.parentId) !==
                selectedDirectoryId))
    )
      return false;
    if (regionId || villageId) {
      if (
          !linked.some(
              (v) =>
                  (!regionId || idOf(v.regionId) === regionId) &&
                  (!villageId || idOf(v) === villageId),
          )
      )
        return false;
    }
    return (
        !needle ||
        normalize(
            [
              heritageSearchText(craft),
              plainRichText(craft.description),
              directoryName(directoryId),
              ...linked.flatMap((v) => [heritageSearchText(v), v.province, v.commune]),
            ]
                .filter(Boolean)
                .join(" "),
        ).includes(needle)
    );
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const hasFilters = Boolean(
      q || category || regionId || villageId || material || tool,
  );
  const roots = directoryOptions.filter((d) => !idOf(d.parentId));
  const GROUP_LIMIT = 9;
  const selectedRootId =
      idOf(selectedDirectory?.parentId) || selectedDirectoryId;
  const selectedRoot = roots.find((root) => idOf(root) === selectedRootId);
  const initialRoots = roots.slice(0, GROUP_LIMIT);
  // Khi thu gọn, giữ nhóm đang chọn trong 5 nút và giữ thứ tự tương đối.
  const compactRoots =
      selectedRoot && !initialRoots.some((root) => idOf(root) === selectedRootId)
          ? [...initialRoots.slice(0, GROUP_LIMIT - 1), selectedRoot]
          : initialRoots;
  const visibleRoots = showAllGroups ? roots : compactRoots;
  const remainingGroups = Math.max(0, roots.length - GROUP_LIMIT);
  const childOptions = selectedRootId
      ? directoryOptions.filter((d) => idOf(d.parentId) === selectedRootId)
      : [];

  // Các nhóm nghề trực thuộc nhóm đang chọn
  const selectedChildren = selectedDirectoryId
      ? directoryOptions.filter(
          (d) => idOf(d.parentId) === selectedDirectoryId
      )
      : [];

// Số nghề công khai thuộc nhóm đang chọn
// Bao gồm cả nghề trong các nhóm con
  const selectedCraftCount = selectedDirectoryId
      ? publicCrafts.filter((craft) => {
        const directoryId = idOf(craft.directoryId);

        return (
            directoryId === selectedDirectoryId ||
            idOf(directoryMap.get(directoryId)?.parentId) ===
            selectedDirectoryId
        );
      }).length
      : 0;

  const filterChips = [
    material && {
      key: "material",
      label: tUI("public:craftList.materialV1", { v1: material }),
      changes: { material: "" },
    },
    tool && { key: "tool", label: tUI("public:craftList.toolV1", { v1: tool }), changes: { tool: "" } },
    q && { key: "q", label: tUI("public:craftList.keywordV1", { v1: q }), changes: { q: "" } },
    category && !selectedDirectory && {
      key: "category",
      label: selectedDirectory
          ? directoryName(selectedDirectoryId)
          : tUI("public:craftList.craftGroupUnavailable"),
      changes: { category: "" },
    },
    regionId && {
      key: "regionId",
      label:
          regionOptions.find((r) => idOf(r) === regionId)?.name ||
          tUI("public:craftList.regionUnavailable"),
      changes: { regionId: "", villageId: "" },
    },
    villageId && {
      key: "villageId",
      label: villageMap.get(villageId)?.name || tUI("public:craftList.villageUnavailable"),
      changes: { villageId: "" },
    },
  ].filter(Boolean);

  return (
      <div className="heritage-list-page cr-discovery">
        <style>{craftDiscoveryStyles}</style>
        <div className="heritage-list-hero">
          <div className="container heritage-list-hero-inner">
            <section
                className="cr-intro"
                aria-labelledby="craft-discovery-heading"
            >
              <span className="heritage-eyebrow">{tUI("public:craftList.theEssenceOfVietnameseCraftsmanship")}</span>
              <h1 id="craft-discovery-heading">
                {tUI("public:artifactList.explore")}{" "}
                <span className="heritage-title-accent">{tUI("public:craftList.crafts")}</span>{" "}
                {tUI("public:craftList.ofVietnam")}
              </h1>
              <p>
                {tUI("public:craftList.discoverTheHistoryTechniquesAndArtistryOfVietnamSTraditional")}
              </p>
              <div
                  className="cr-search"
                  role="search"
                  aria-label={tUI("public:craftList.findCrafts")}
              >
                <Search size={23} aria-hidden="true" />
                <input
                    type="search"
                    aria-label={tUI("public:craftList.searchTraditionalCrafts")}
                    placeholder={tUI("public:craftList.whichCraftWouldYouLikeToExplore")}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onCompositionStart={() => setIsComposing(true)}
                    onCompositionEnd={(e) => {
                      setSearchInput(e.currentTarget.value);
                      setIsComposing(false);
                    }}
                />
                {searchInput && (
                    <button
                        type="button"
                        className="cr-clear"
                        aria-label={tUI("public:artifactList.clearSearch")}
                        onClick={() => setSearchInput("")}
                    >
                      <X size={19} />
                    </button>
                )}
              </div>
            </section>
          </div>
        </div>
        <div className="container heritage-list-content">
          <section className="cr-filter-area" aria-label={tUI("public:craftList.craftFilters")}>
            <div className="cr-category-heading">
              <h2>{tUI("public:craftList.exploreByCraftGroup")}</h2>
              <span className="heritage-result-count">
              {!loading && !error ? tUI("public:craftList.craftGroupsV1", { v1: roots.length }) : ""}
            </span>
            </div>
            <div className={`cr-category-row${showAllGroups ? " is-expanded" : ""}`}>
              <div
                  id={categoryListId}
                  className="cr-categories"
                  role="group"
                  aria-label={tUI("public:craftList.mainCraftGroups")}
              >
                <button
                    type="button"
                    className="cr-category"
                    aria-pressed={!category}
                    disabled={loading || !!error}
                    onClick={() => changeFilters({ category: "" })}
                >
                  <LayoutGrid size={16} aria-hidden="true" />{" "}{tUI("public:craftList.all")}
                </button>
                {visibleRoots.map((root) => (
                    <button
                        key={idOf(root)}
                        type="button"
                        className="cr-category"
                        aria-pressed={selectedRootId === idOf(root)}
                        disabled={loading || !!error}
                        title={root.name}
                        onClick={() => changeFilters({ category: idOf(root) })}
                    >
                      <span>{root.name}</span>
                    </button>
                ))}
              </div>
              {remainingGroups > 0 && (
                  <button
                      type="button"
                      className="cr-category-toggle"
                      aria-expanded={showAllGroups}
                      aria-controls={categoryListId}
                      disabled={loading || !!error}
                      onClick={() => setShowAllGroups((prev) => !prev)}
                  >
                    {showAllGroups
                        ? tUI("public:craftList.showLess")
                        : tUI("public:craftList.showV1MoreGroups", { v1: remainingGroups })}
                    <ChevronDown size={15} aria-hidden="true" />
                  </button>
              )}
            </div>

            {/* Tóm tắt nhóm nghề: chỉ mở mô tả khi người dùng muốn đọc. */}
            {!loading && !error && selectedDirectory && (
                <div className="cr-group-overview" key={selectedDirectoryId}>
                  <div className="cr-group-summary">
                    <strong>{selectedDirectory.name}</strong>
                    <span>
                  {selectedChildren.length > 0 &&
                      tUI("public:craftList.v1Subgroups", { v1: selectedChildren.length })}
                      {selectedCraftCount}{" "}{tUI("public:craftList.crafts")}
                </span>
                  </div>
                  {String(selectedDirectory.description ?? "").trim() && (
                      <details className="cr-group-description">
                        <summary>{tUI("public:craftList.aboutThisCraftGroup")}</summary>
                        <p>{selectedDirectory.description}</p>
                      </details>
                  )}
                </div>
            )}

            <ResponsiveFilter active={hasFilters}>
              <div className="cr-toolbar">
            <span className="cr-filter-label">
              <SlidersHorizontal size={18} aria-hidden="true" />{" "}{tUI("public:craftList.filters")}
            </span>
                {childOptions.length > 0 && (
                    <FilterSelect
                        icon={Layers3}
                        label={tUI("public:craftList.filterSubgroups")}
                        value={
                          idOf(selectedDirectory?.parentId) ? selectedDirectoryId : ""
                        }
                        onChange={(e) =>
                            changeFilters({ category: e.target.value || selectedRootId })
                        }
                        disabled={loading || !!error}
                    >
                      <option value="">{tUI("public:craftList.allSubgroups")}</option>
                      {childOptions.map((d) => (
                          <option key={idOf(d)} value={idOf(d)}>
                            {d.name}
                          </option>
                      ))}
                    </FilterSelect>
                )}
                <FilterSelect
                    icon={MapPin}
                    label={tUI("public:craftList.filterByRegion")}
                    value={regionId}
                    onChange={(e) =>
                        changeFilters({ regionId: e.target.value, villageId: "" })
                    }
                    disabled={loading || villageError || !!error}
                >
                  <option value="">{tUI("public:craftList.allRegions")}</option>
                  {regionId && !regionOptions.some((r) => idOf(r) === regionId) && (
                      <option value={regionId}>{tUI("public:craftList.regionUnavailable")}</option>
                  )}
                  {regionOptions.map((r) => (
                      <option key={idOf(r)} value={idOf(r)}>
                        {r.name}
                      </option>
                  ))}
                </FilterSelect>
                <FilterSelect
                    icon={Compass}
                    label={tUI("public:craftList.filterByVillage")}
                    value={villageId}
                    onChange={(e) => changeFilters({ villageId: e.target.value })}
                    disabled={loading || villageError || !!error}
                >
                  <option value="">{tUI("public:artifactList.allCraftVillages")}</option>
                  {villageId &&
                      !villageOptions.some((v) => idOf(v) === villageId) && (
                          <option value={villageId}>{tUI("public:craftList.villageUnavailable")}</option>
                      )}
                  {villageOptions.map((v) => (
                      <option key={idOf(v)} value={idOf(v)}>
                        {v.name}
                      </option>
                  ))}
                </FilterSelect>
                {hasFilters && (
                    <button type="button" className="cr-reset" onClick={clearFilters}>
                      <RotateCcw size={15} aria-hidden="true" />{" "}{tUI("public:artifactList.clearFilters")}
                    </button>
                )}
              </div>
            </ResponsiveFilter>
            {filterChips.length > 0 && (
                <div className="cr-active-filters" aria-label={tUI("public:craftList.activeFilters")}>
                  <span>{tUI("public:craftList.filteringBy")}</span>
                  {filterChips.map((item) => (
                      <button
                          type="button"
                          key={item.key}
                          className="cr-filter-chip"
                          aria-label={uiI18n.t("public:craftList.removeFilterV1", { v1: item.label })}
                          onClick={() => changeFilters(item.changes)}
                      >
                        {item.label}
                        <X size={13} aria-hidden="true" />
                      </button>
                  ))}
                </div>
            )}
          </section>
          {villageError && !loading && !error && (
              <p
                  role="status"
                  style={{ color: "var(--text-muted)", marginBottom: 18 }}
              >
                {tUI("public:craftList.unableToLoadVillageAndRegionData")}{" "}
                <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setReload((n) => n + 1)}
                >
                  {tUI("common:retry")}
                </button>
              </p>
          )}
          {loading ? (
              <SkeletonCardGrid
                  count={6}
                  labelKey="loadingList.craft"
                  minColumnWidth={280}
              />
          ) : error ? (
              <div
                  className="form-card"
                  role="alert"
                  style={{ textAlign: "center", alignItems: "center" }}
              >
                <h3>{tUI("public:craftList.unableToLoadData")}</h3>
                <p>{error}</p>
                <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setReload((n) => n + 1)}
                >
                  <RotateCcw size={16} />{" "}{tUI("common:retry")}
                </button>
              </div>
          ) : (
              <>
                <div
                    className="heritage-result-heading"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 16,
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                >
                  <h2 style={{ margin: 0, fontSize: "1.3rem" }}>
                    {tUI("public:craftList.craftList")}
                  </h2>
                  <span role="status" className="heritage-result-count">
                {tUI("public:craftList.found")}{" "}{filtered.length}{" "}{tUI("common:items.craft")}
              </span>
                </div>
                {visible.length ? (
                    <div
                        key={`${page}-${pageSize}`}
                        className="cards-grid public-page-grid"
                        style={{
                          gridTemplateColumns:
                              "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
                        }}
                    >
                      {visible.map((craft) => (
                          <CraftCard
                              key={idOf(craft)}
                              craft={craft}
                              craftPath={craftPath}
                              directoryName={directoryName(idOf(craft.directoryId))}
                              villages={craftVillages(craft)}
                          />
                      ))}
                    </div>
                ) : (
                    <div
                        className="form-card"
                        style={{
                          textAlign: "center",
                          padding: "44px 20px",
                          alignItems: "center",
                        }}
                    >
                      <Search size={30} aria-hidden="true" />
                      <h3>
                        {selectedDirectory && selectedCraftCount === 0
                            ? tUI("public:craftList.noCraftsHaveBeenPublishedInTheGroupV1Yet", { v1: selectedDirectory.name })
                            : hasFilters
                                ? tUI("public:craftList.noMatchingCraftsFound")
                                : tUI("public:craftList.noPublishedCraftsYet")}
                      </h3>

                      <p style={{ color: "var(--text-muted)" }}>
                        {selectedDirectory && selectedCraftCount === 0
                            ? tUI("public:craftList.informationIsBeingAddedAndUpdated")
                            : hasFilters
                                ? tUI("public:craftList.tryAnotherKeywordOrFilter")
                                : tUI("public:craftList.pleaseCheckBackLater")}
                      </p>
                      {hasFilters && (
                          <button
                              type="button"
                              className="btn-outline"
                              onClick={clearFilters}
                          >
                            {tUI("public:artifactList.clearFilters")}
                          </button>
                      )}
                    </div>
                )}
                <PublicListPagination
                    page={page}
                    pageSize={pageSize}
                    total={filtered.length}
                    itemLabelKey="items.craft"
                    onPageChange={changePage}
                    onPageSizeChange={changePageSize}
                />
              </>
          )}
        </div>
      </div>
  );
}
