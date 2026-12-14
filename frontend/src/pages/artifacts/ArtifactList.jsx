import FavoriteButton from "../../components/FavoriteButton";
import { plainRichText } from "../../components/richtext/richText";
import ResponsiveFilter from "../../components/responsive/ResponsiveFilter";
// DANH SÁCH HIỆN VẬT
// Chức năng này do thành viên khác phụ trách. Chưa có code.

// DANH SÁCH HIỆN VẬT CÔNG KHAI
import {
  useEffect,
  useState,
  useRef,
  useId
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  ArrowRight,
  RotateCcw,
  MapPin,
  X,
  ImageOff,
  ChevronDown,
  Check,
} from "lucide-react";
import SkeletonCardGrid from "../../components/motion/SkeletonCardGrid";
import PublicListPagination, {
  DEFAULT_PAGE_SIZE,
  readPageSize,
} from "../../components/PublicListPagination";
import {
  artifactService,
  artifactImageUrl,
} from "../../services/artifactService";
import { craftService } from "../../services/craftService";
import { villageService } from "../../services/villageService";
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
.ar-page .ar-field select { width: 100%; min-width: 0; max-width: 100%; min-height: 43px; padding: 0 32px 0 13px; border: 1px solid var(--ar-border); border-radius: 9px; background: var(--cr-input-faf7f3); color: inherit; font: inherit; font-weight: 400; text-overflow: ellipsis; }
.ar-page .ar-field textarea { resize: vertical; line-height: 1.55; }
.ar-page .ar-search { display: flex; gap: 9px; align-items: center; background: var(--card-bg, #fff); border: 1px solid var(--ar-border); border-radius: 999px; padding: 3px 15px; margin: 12px 0 18px; min-width: 0; }
.ar-page .ar-search input { flex: 1 1 0; width: 0; min-width: 0; height: 44px; padding: 0; border: 0; background: transparent; outline: none; font: inherit; color: inherit; }
.ar-page .ar-search > svg, .ar-page .ar-search > button { flex-shrink: 0; }
.ar-page .ar-search:focus-within { outline: 2px solid var(--ar-accent); outline-offset: 2px; }
.ar-page .ar-error { border: 1px solid var(--cr-danger-border); border-radius: 10px; color: var(--cr-danger-a1261c); background: var(--cr-danger-bg-fff4f2); padding: 12px 14px; margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.ar-page .ar-image { position: relative; aspect-ratio: 4/3; border-radius: 9px; overflow: hidden; display: grid; place-items: center; background: var(--image-bg); }
.ar-page .ar-image img { width: 100%; height: 100%; position: absolute; inset: 0; object-fit: cover; display: block; object-position: center; }
.ar-page .ar-no-image { display: grid; justify-items: center; gap: 4px; font-size: 12px; color: var(--text-muted-92765e); padding: 6px; text-align: center; }
.ar-page .ar-empty { text-align: center; color: var(--ar-muted); padding: 28px 12px; }
.ar-page .ar-gallery { grid-template-columns: repeat(auto-fill,minmax(min(100%,310px),1fr)); }
.ar-page .ar-card { display: flex; flex-direction: column; color: inherit; text-decoration: none; min-width: 0; }
.ar-page .ar-card .ar-image {
  border-radius: 0;
  width: 100%;
  height: auto;
  aspect-ratio: var(--image-ratio-card);
  background: var(--image-bg);
}
.ar-page .ar-card-body { display: flex; flex-direction: column; gap: 8px; flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ar-page .ar-card-body > .ar-link:last-child { margin-top:auto; padding-top: 10px; }
.ar-page .ar-card-body p { margin: 0; line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ar-page .ar-link { color: var(--ar-accent); font-size: 14px; font-weight: 600; text-decoration: none; }
.ar-page fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.ar-page button:disabled { cursor: not-allowed; opacity: .6; }
.ar-page button:focus-visible, .ar-page a:focus-visible, .ar-page select:focus-visible { outline: 2px solid var(--ar-accent); outline-offset: 3px; }
@media(prefers-reduced-motion:reduce){ .ar-page .ar-card { transition:none; } }
.ar-page .ar-tag {display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border:1px solid var(--border-e5d5c5);border-radius:999px;background:var(--cr-surface-soft-f7f1ea);color:var(--primary-78452b);font:inherit;font-size:13px;text-decoration:none;cursor:pointer;max-width:100%;overflow-wrap:anywhere;}
.ar-page .ar-tag:hover,.ar-page .ar-tag:focus-visible {background:var(--cr-surface-hover-eadbc9);border-color:#a64b2a;color:var(--text-dark-633c27);}

/* DROPDOWN BỘ LỌC CÓ TÌM KIẾM */

.ar-page .ar-picker {
    position: relative;
    width: 100%;
    min-width: 0;
}

.ar-page .ar-picker-trigger {
    width: 100%;
    min-width: 0;
    height: 43px;
    padding: 0 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    border: 1px solid var(--border-e0c9ac);
    border-radius: 9px;
    background: var(--card-bg-faf7f3);
    color: inherit;
    font: inherit;
    font-size: 14px;
    font-weight: 400;
    text-align: left;
    cursor: pointer;
}

.ar-page .ar-picker-trigger span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ar-page .ar-picker-trigger svg {
    flex-shrink: 0;
    transition: transform .2s ease;
}

.ar-page .ar-picker-trigger[aria-expanded="true"] {
    border-color: var(--ar-accent);
    box-shadow: 0 0 0 2px #a64b2a15;
}

.ar-page .ar-picker-trigger[aria-expanded="true"] svg {
    transform: rotate(180deg);
}

/* Đảm bảo dropdown nằm trên danh sách hiện vật */
.ar-page .ar-panel:has(.ar-picker-menu) {
    position: relative;
    z-index: 20;
    overflow: visible;
}

.ar-page .ar-picker-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    right: 0;
    z-index: 50;
    padding: 8px;
    border: 1px solid var(--border-e0c9ac);
    border-radius: 10px;
    background: var(--card-bg-fffdf9);
    box-shadow: 0 8px 24px rgba(50, 30, 10, .12);
}

/* Ô tìm kiếm bên trong dropdown */
.ar-page .ar-picker-search {
    width: 100%;
    min-width: 0;
    height: 38px;
    padding: 8px 12px;
    margin-bottom: 6px;
    border: 1px solid var(--ar-border);
    border-radius: 7px;
    background: var(--card-bg);
    font: inherit;
    font-size: 14px;
    font-weight: 400;
    color: inherit;
}

.ar-page .ar-picker-search:focus {
    outline: 2px solid #a64b2a25;
    border-color: var(--ar-accent);
}

/* Giới hạn chiều cao danh sách */
.ar-page .ar-picker-options {
    max-height: 180px;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: #d4bfa5 transparent;
}

/* Từng lựa chọn */
.ar-page .ar-picker-option {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 9px 10px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 14px;
    font-weight: 400;
    text-align: left;
    cursor: pointer;
}

.ar-page .ar-picker-option span {
    min-width: 0;
    overflow-wrap: anywhere;
}

.ar-page .ar-picker-option svg {
    flex-shrink: 0;
}

.ar-page .ar-picker-option:hover,
.ar-page .ar-picker-option:focus-visible {
    background: var(--cr-surface-hover-f7ede0);
}

.ar-page .ar-picker-option[aria-pressed="true"] {
    background: var(--cr-surface-hover-f1e2cf);
    color: var(--ar-accent);
    font-weight: 600;
}

.ar-page .ar-picker-empty {
    padding: 15px 8px;
    text-align: center;
    color: var(--ar-muted);
    font-size: 13px;
    font-weight: 400;
}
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
const matchesMaterial = (values, selected) =>
  !fold(selected) ||
  (Array.isArray(values) &&
    values.some(
      (value) => typeof value === "string" && fold(value) === fold(selected),
    ));
const matchesArtifact = (
  item,
  { q = "", craftId = "", villageId = "", material = "" } = {},
) =>
  fold(
    [
      item.name,
      item.craftName,
      item.artisanName,
      item.villageId?.name,
      plainRichText(item.description),
      ...(Array.isArray(item.materials) ? item.materials : []),
    ]
      .filter(Boolean)
      .join(" "),
  ).includes(fold(q)) &&
  (!craftId || idOf(item.craftId) === craftId) &&
  (!villageId || idOf(item.villageId) === villageId) &&
  matchesMaterial(item.materials, material);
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

// Bộ lọc có tìm kiếm, sử dụng chung cho cả 3 dropdown
function SearchableFilter({
                            label,
                            placeholder,
                            options,
                            value,
                            onChange,
                            fallbackLabel,
                            disabled = false,
                          }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const pickerRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();
  const labelId = useId();
  const valueId = useId();

  // Tìm lựa chọn hiện tại
  const selected = options.find(
      (item) => item.value === value
  );

  // Giữ lựa chọn từ URL nếu chưa có trong danh sách
  const allOptions = value && !selected
      ? [
        {
          value,
          label: fallbackLabel || value
        },
        ...options
      ]
      : options;

  // Tìm kiếm tiếng Việt không dấu
  const filteredOptions = allOptions.filter((item) =>
      fold(item.label).includes(fold(search))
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

  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setSearch("");
    }
  }, [disabled]);

  // Chọn một giá trị
  const selectOption = (newValue) => {
    onChange(newValue);
    closePicker();
    buttonRef.current?.focus();
  };

  return (
      <div className="ar-field">
        <span id={labelId}>{label}</span>

        <div
            ref={pickerRef}
            className="ar-picker"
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
                closePicker();
                buttonRef.current?.focus();
              }
            }}
        >
          {/* Ô lựa chọn */}
          <button
              ref={buttonRef}
              type="button"
              className="ar-picker-trigger"
              disabled={disabled}
              aria-expanded={open}
              aria-controls={open ? menuId : undefined}
              aria-labelledby={`${labelId} ${valueId}`}
              onClick={() => {
                setOpen((prev) => !prev);
                setSearch("");
              }}
          >
                    <span id={valueId}>
                        {selected?.label ||
                            (value
                                ? fallbackLabel || value
                                : placeholder)}
                    </span>

            <ChevronDown size={16} />
          </button>

          {/* Dropdown */}
          {open && !disabled && (
              <div
                  id={menuId}
                  className="ar-picker-menu"
              >
                <input
                    autoFocus
                    type="search"
                    className="ar-picker-search"
                    placeholder="Tìm kiếm..."
                    aria-label={`Tìm ${label}`}
                    value={search}
                    onChange={(event) =>
                        setSearch(event.target.value)
                    }
                />

                <div
                    className="ar-picker-options"
                    role="group"
                    aria-labelledby={labelId}
                >
                  {/* Lựa chọn tất cả */}
                  <button
                      type="button"
                      className="ar-picker-option"
                      aria-pressed={!value}
                      onClick={() =>
                          selectOption("")
                      }
                  >
                    <span>{placeholder}</span>

                    {!value && (
                        <Check size={15} />
                    )}
                  </button>

                  {/* Danh sách kết quả */}
                  {filteredOptions.map((item) => (
                      <button
                          key={item.value}
                          type="button"
                          className="ar-picker-option"
                          aria-pressed={
                              value === item.value
                          }
                          onClick={() =>
                              selectOption(item.value)
                          }
                      >
                        <span>{item.label}</span>

                        {value === item.value && (
                            <Check size={15} />
                        )}
                      </button>
                  ))}

                  {filteredOptions.length === 0 && (
                      <div
                          className="ar-picker-empty"
                          role="status"
                      >
                        Không tìm thấy kết quả.
                      </div>
                  )}
                </div>
              </div>
          )}
        </div>
      </div>
  );
}
export default function ArtifactList({ artifactPath = "/artifacts" }) {
  const [params, setParams] = useSearchParams();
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
  const craftId = params.get("craftId") || "";
  const villageId = params.get("villageId") || "";
  const material = params.get("material") || "";
  const [items, setItems] = useState([]);

// Danh sách nghề thủ công dùng cho bộ lọc
  const [craftOptions, setCraftOptions] = useState([]);

// Danh sách làng nghề dùng cho bộ lọc
  const [villageOptions, setVillageOptions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const rawPage = Number(params.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize = readPageSize(params.get("pageSize"));
  const load = async () => {
    setLoading(true);
    setError("");

    try {
      // Lấy đồng thời hiện vật, nghề và làng nghề
      const [artifactRows, craftRows, villageRows] =
          await Promise.all([
            artifactService.getPublic(),
            craftService.getPublic(),
            villageService.getAll(),
          ]);

      // Dữ liệu hiển thị hiện vật
      setItems(artifactRows);

      // Dữ liệu dành riêng cho bộ lọc
      setCraftOptions(craftRows);
      setVillageOptions(villageRows);

    } catch (e) {
      setItems([]);
      setCraftOptions([]);
      setVillageOptions([]);
      setError(errorText(e));

    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  // URL là nguồn dữ liệu bộ lọc: giữ điều kiện khi F5, quay lại hoặc chia sẻ.
  const change = (key, value, replace = false) => {
    const next = new URLSearchParams(params);

    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }

    // Quay về trang đầu khi thay đổi bộ lọc
    next.delete("page");

    setParams(next, { replace });
  };
  const changePage = (n) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set("page", String(n));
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
  const reset = () => {
    setSearchInput("");
    const next = new URLSearchParams(params);
    ["q", "craftId", "villageId", "material", "page"].forEach((key) =>
      next.delete(key),
    );
    setParams(next);
  };
// Sắp xếp danh sách theo tên tiếng Việt
  const sortByName = (rows) =>
      [...rows].sort((a, b) =>
          a.name.localeCompare(b.name, "vi")
      );

// Hiển thị tất cả nghề thủ công công khai
// Kể cả nghề chưa có hiện vật
  const crafts = sortByName(craftOptions);

// Hiển thị tất cả làng nghề công khai
// Không phụ thuộc vào số lượng hiện vật
  const villages = sortByName(villageOptions);

// Lấy nguyên liệu từ cả hiện vật và nghề thủ công
  const materials = [
    ...new Map(
        [...items, ...craftOptions]
            .flatMap((x) =>
                Array.isArray(x.materials) ? x.materials : []
            )
            .filter(
                (x) => typeof x === "string" && x.trim()
            )
            .map((x) => [fold(x), x.trim()])
    ).values(),
  ].sort((a, b) => a.localeCompare(b, "vi"));
  const materialOption =
    materials.find((x) => fold(x) === fold(material)) || material;
  const filtered = items.filter((x) =>
    matchesArtifact(x, { q, craftId, villageId, material }),
  );

  // Lấy thông tin nghề đang được chọn
  const selectedCraft = crafts.find(
      (x) => idOf(x) === craftId
  );

// Lấy thông tin làng nghề đang được chọn
  const selectedVillage = villages.find(
      (x) => idOf(x) === villageId
  );

// Thông báo mặc định
  let emptyMessage =
      "Chưa có hiện vật phù hợp. Hãy thử thay đổi bộ lọc.";

// Kiểm tra nghề thủ công chưa có hiện vật
  if (
      craftId &&
      selectedCraft &&
      !items.some((x) => idOf(x.craftId) === craftId)
  ) {
    emptyMessage =
        `Hiện tại nghề "${selectedCraft.name}" chưa có hiện vật nào.`;
  }

// Kiểm tra làng nghề chưa có hiện vật
  else if (
      villageId &&
      selectedVillage &&
      !items.some((x) => idOf(x.villageId) === villageId)
  ) {
    emptyMessage =
        `Hiện tại làng nghề "${selectedVillage.name}" chưa có hiện vật nào.`;
  }

// Kiểm tra nguyên liệu chưa có hiện vật
  else if (
      material &&
      !items.some((x) =>
          matchesMaterial(x.materials, material)
      )
  ) {
    emptyMessage =
        `Hiện tại chưa có hiện vật nào sử dụng nguyên liệu "${materialOption}".`;
  }

// Hệ thống chưa có hiện vật công khai
  else if (!q && !craftId && !villageId && !material) {
    emptyMessage =
        "Hiện tại hệ thống chưa có hiện vật nào được công khai.";
  }
  const current = Math.min(
    page,
    Math.max(1, Math.ceil(filtered.length / pageSize)),
  );
  return (
    <div className="heritage-list-page ar-page">
      <style>{artifactStyles}</style>
      <div className="heritage-list-hero">
        <div className="container heritage-list-hero-inner">
          <div className="ar-heading">
            <div>
              <span className="heritage-eyebrow">
                Không gian trưng bày di sản
              </span>
              <h1>
                Khám phá <span className="heritage-title-accent">hiện vật</span>{" "}
                & tác phẩm thủ công
              </h1>
              <p className="ar-muted">
                Tìm hiểu câu chuyện, chất liệu và giá trị văn hóa đằng sau từng
                hiện vật.
              </p>
            </div>
          </div>
          <label className="ar-search" style={{ maxWidth: 680 }}>
            <Search size={20} color="#a64b2a" />
            <input
              aria-label="Tìm hiện vật"
              disabled={loading}
              placeholder="Bạn muốn khám phá hiện vật gì?"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={(e) => {
                setSearchInput(e.currentTarget.value);
                setIsComposing(false);
              }}
            />
            {q && (
              <button
                type="button"
                className="btn-outline"
                aria-label="Xóa từ khóa"
                disabled={loading}
                onClick={() => setSearchInput("")}
              >
                <X size={16} />
              </button>
            )}
          </label>
        </div>
      </div>
      <div className="container heritage-list-content">
        <ErrorNotice message={error} onRetry={load} />
        <div className="form-card ar-panel">
          <ResponsiveFilter
              active={Boolean(craftId || villageId || material)}
          >
            <div className="ar-grid">

              {/* BỘ LỌC NGHỀ THỦ CÔNG */}
              <SearchableFilter
                  label="Nghề thủ công"
                  placeholder="Tất cả nghề"
                  value={craftId}
                  disabled={loading}
                  fallbackLabel="Nghề đã chọn"
                  options={crafts.map((item) => ({
                    value: idOf(item._id),
                    label: item.name
                  }))}
                  onChange={(value) =>
                      change("craftId", value)
                  }
              />

              {/* BỘ LỌC LÀNG NGHỀ */}
              <SearchableFilter
                  label="Làng nghề"
                  placeholder="Tất cả làng nghề"
                  value={villageId}
                  disabled={loading}
                  fallbackLabel="Làng nghề đã chọn"
                  options={villages.map((item) => ({
                    value: idOf(item._id),
                    label: item.name
                  }))}
                  onChange={(value) =>
                      change("villageId", value)
                  }
              />

              {/* BỘ LỌC NGUYÊN LIỆU */}
              <SearchableFilter
                  label="Nguyên liệu"
                  placeholder="Tất cả nguyên liệu"
                  value={materialOption}
                  disabled={loading}
                  fallbackLabel={material}
                  options={materials.map((item) => ({
                    value: item,
                    label: item
                  }))}
                  onChange={(value) =>
                      change("material", value)
                  }
              />

            </div>
          </ResponsiveFilter>
          <div
            className="ar-row"
            style={{ marginTop: 12, justifyContent: "space-between" }}
          >
            <span className="ar-muted heritage-result-count" aria-live="polite">
              {loading
                ? "Đang tải dữ liệu..."
                : `Tìm thấy ${filtered.length} hiện vật`}
            </span>
            <button
              type="button"
              className="btn-outline"
              disabled={loading || (!q && !craftId && !villageId && !material)}
              onClick={reset}
            >
              <RotateCcw size={14} /> Xóa bộ lọc
            </button>
          </div>
          {material && (
            <div className="ar-row" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="ar-tag"
                disabled={loading}
                onClick={() => change("material", "")}
              >
                Nguyên liệu: {material} <X size={14} />
              </button>
            </div>
          )}
        </div>
        {loading ? (
          <SkeletonCardGrid count={6} labelKey="loadingList.artifact" />
        ) : (
          <>
            <div
              key={`${current}-${pageSize}`}
              className="cards-grid ar-gallery public-page-grid"
            >
              {filtered
                .slice((current - 1) * pageSize, current * pageSize)
                .map((x) => (
                  <div className="favorite-card-wrap" key={x._id}>
                    <Link
                    className="heritage-card ar-card"
                    to={`${artifactPath}/${encodeURIComponent(x.slug || x._id)}`}
                  >
                    <ArtifactImage
                      image={x.images?.[0]}
                      alt={x.name}
                      className="card-thumb"
                    />
                    <div className="card-body ar-card-body">
                      <span className="card-meta">
                        {x.craftName || "Hiện vật thủ công"}
                      </span>
                      <h3>{x.name}</h3>
                      {x.villageId?.name && (
                        <span className="ar-row ar-muted">
                          <MapPin size={14} />
                          {x.villageId.name}
                        </span>
                      )}
                      {x.artisanName && (
                        <span className="ar-muted">
                          Nghệ nhân: {x.artisanName}
                        </span>
                      )}
                      <p>
                        {plainRichText(x.description) ||
                          plainRichText(x.culturalMeaning) ||
                          "Khám phá thông tin về hiện vật."}
                      </p>
                      <span className="ar-row ar-link">
                        Tìm hiểu thêm <ArrowRight size={15} />
                      </span>
                    </div>
                  </Link>
                    <FavoriteButton type="ARTIFACT" id={x._id} />
                  </div>
                ))}
            </div>
            {!filtered.length && !error && (
                <div
                    className="form-card ar-panel ar-empty"
                    role="status"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 12,
                      minHeight: 230,
                      padding: "32px 20px",
                    }}
                >
                  <Search
                      size={42}
                      strokeWidth={1.4}
                      color="#b59a7b"
                  />

                  <h3
                      style={{
                        fontSize: 20,
                        color: "var(--text-dark, #261810)",
                        lineHeight: 1.5,
                      }}
                  >
                    {emptyMessage}
                  </h3>

                  <p
                      style={{
                        margin: 0,
                        color: "var(--text-muted, #786557)",
                        lineHeight: 1.6,
                      }}
                  >
                    Bạn có thể thay đổi bộ lọc để khám phá
                    những hiện vật khác trong hệ thống.
                  </p>

                  {(q || craftId || villageId || material) && (
                      <button
                          type="button"
                          className="btn-outline"
                          onClick={reset}
                          style={{ marginTop: 8 }}
                      >
                        <RotateCcw size={16} />
                        Xem tất cả hiện vật
                      </button>
                  )}
                </div>
            )}
            <PublicListPagination
              page={current}
              pageSize={pageSize}
              total={filtered.length}
              itemLabelKey="items.artifact"
              onPageChange={changePage}
              onPageSizeChange={changePageSize}
            />
          </>
        )}
      </div>
    </div>
  );
}
