import ResponsiveFilter from "../../components/responsive/ResponsiveFilter";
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
import "./ArtifactList.css";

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
          item.description,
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
      <div className="heritage-list-page ar-page ar-list-page">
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
            <label className="ar-search">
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
                className="ar-row ar-filter-summary"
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
                <div className="ar-row ar-active-filters">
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
              <SkeletonCardGrid count={6} label="Đang tải danh sách hiện vật..." />
          ) : (
              <>
                <div
                    key={`${current}-${pageSize}`}
                    className="cards-grid ar-gallery public-page-grid"
                >
                  {filtered
                      .slice((current - 1) * pageSize, current * pageSize)
                      .map((x) => (
                          <Link
                              className="heritage-card ar-card"
                              key={x._id}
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
                                {x.description ||
                                    x.culturalMeaning ||
                                    "Khám phá thông tin về hiện vật."}
                              </p>
                              <span className="ar-row ar-link">
                        Tìm hiểu thêm <ArrowRight size={15} />
                      </span>
                            </div>
                          </Link>
                      ))}
                </div>
                {!filtered.length && !error && (
                    <div
                        className="form-card ar-panel ar-empty ar-empty-state"
                        role="status"
                    >
                      <Search
                          size={42}
                          strokeWidth={1.4}
                          color="#b59a7b"
                      />

                      <h3 className="ar-empty-title">
                        {emptyMessage}
                      </h3>

                      <p className="ar-empty-description">
                        Bạn có thể thay đổi bộ lọc để khám phá
                        những hiện vật khác trong hệ thống.
                      </p>

                      {(q || craftId || villageId || material) && (
                          <button
                              type="button"
                              className="btn-outline ar-empty-reset"
                              onClick={reset}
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
                    itemLabel="hiện vật"
                    onPageChange={changePage}
                    onPageSizeChange={changePageSize}
                />
              </>
          )}
        </div>
      </div>
  );
}
