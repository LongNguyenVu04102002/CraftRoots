import { useLocalizedHeritage, heritageSearchText, bilingualTags } from "../../i18n/heritageData";
import { translateApiError, apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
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
// Các hàm và component nhỏ chỉ sử dụng trong trang này.
const idOf = (value) => String(value?._id ?? value ?? "");
const errorText = (
  error,
  fallback = uiI18n.t("public:artifactDetail.unableToLoadDataPleaseTryAgain"),
) => translateApiError(error, fallback, "");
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
      heritageSearchText(item),
      item.craftName,
      item.artisanName,
      heritageSearchText(item.villageId),
      heritageSearchText(item.craftId),
      plainRichText(item.description),
      ...(Array.isArray(item.materials) ? item.materials : []),
    ]
      .filter(Boolean)
      .join(" "),
  ).includes(fold(q)) &&
  (!craftId || idOf(item.craftId) === craftId) &&
  (!villageId || idOf(item.villageId) === villageId) &&
  matchesMaterial(bilingualTags(item, "materials"), material);
function ArtifactImage({ image, alt, className = "" }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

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
          alt={alt || tUI("public:artifactDetail.handcraftedArtifact")}
          onError={() => setBroken(true)}
          loading="lazy"
        />
      ) : (
        <span className="ar-no-image">
          <ImageOff size={26} aria-hidden="true" />
          {tUI("public:artifactDetail.noImageAvailable")}
        </span>
      )}
    </div>
  );
}
function ErrorNotice({ message, onRetry }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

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
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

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
                    placeholder={tUI("public:artifactList.search")}
                    aria-label={tUI("public:artifactList.findV1", { v1: label })}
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
                        {tUI("public:artifactList.noResultsFound")}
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
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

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
  const [rawItems, setItems] = useState([]);
  const items = useLocalizedHeritage(rawItems);

// Danh sách nghề thủ công dùng cho bộ lọc
  const [rawCraftOptions, setCraftOptions] = useState([]);
  const craftOptions = useLocalizedHeritage(rawCraftOptions);

// Danh sách làng nghề dùng cho bộ lọc
  const [rawVillageOptions, setVillageOptions] = useState([]);
  const villageOptions = useLocalizedHeritage(rawVillageOptions);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useApiErrorState("");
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
      setError(apiErrorInfo(e, "", ""));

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
      tUI("public:artifactList.noMatchingArtifactsTryChangingTheFilters");

// Kiểm tra nghề thủ công chưa có hiện vật
  if (
      craftId &&
      selectedCraft &&
      !items.some((x) => idOf(x.craftId) === craftId)
  ) {
    emptyMessage =
        tUI("public:artifactList.noArtifactsAreAvailableForTheCraftV1Yet", { v1: selectedCraft.name });
  }

// Kiểm tra làng nghề chưa có hiện vật
  else if (
      villageId &&
      selectedVillage &&
      !items.some((x) => idOf(x.villageId) === villageId)
  ) {
    emptyMessage =
        tUI("public:artifactList.noArtifactsAreAvailableForTheVillageV1Yet", { v1: selectedVillage.name });
  }

// Kiểm tra nguyên liệu chưa có hiện vật
  else if (
      material &&
      !items.some((x) =>
          matchesMaterial(bilingualTags(x, "materials"), material)
      )
  ) {
    emptyMessage =
        tUI("public:artifactList.noArtifactsUseTheMaterialV1Yet", { v1: materialOption });
  }

// Hệ thống chưa có hiện vật công khai
  else if (!q && !craftId && !villageId && !material) {
    emptyMessage =
        tUI("public:artifactList.noArtifactsHaveBeenPublishedYet");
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
                {tUI("public:artifactList.heritageGallery")}
              </span>
              <h1>
                {tUI("public:artifactList.explore")}{" "}<span className="heritage-title-accent">{tUI("common:items.artifact")}</span>{" "}
                {tUI("public:artifactList.handcraftedWorks")}
              </h1>
              <p className="ar-muted">
                {tUI("public:artifactList.discoverTheStoriesMaterialsAndCulturalSignificanceBehindEachArtifact")}
              </p>
            </div>
          </div>
          <label className="ar-search" style={{ maxWidth: 680 }}>
            <Search size={20} color="var(--primary)" />
            <input
              aria-label={tUI("public:artifactList.findArtifacts")}
              disabled={loading}
              placeholder={tUI("public:artifactList.whichArtifactsWouldYouLikeToExplore")}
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
                aria-label={tUI("public:artifactList.clearSearch")}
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
                  label={tUI("navbar:crafts")}
                  placeholder={tUI("public:artifactList.allCrafts")}
                  value={craftId}
                  disabled={loading}
                  fallbackLabel={tUI("public:artifactList.selectedCraft")}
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
                  label={tUI("navbar:villages")}
                  placeholder={tUI("public:artifactList.allCraftVillages")}
                  value={villageId}
                  disabled={loading}
                  fallbackLabel={tUI("public:artifactList.selectedVillage")}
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
                  label={tUI("public:artifactDetail.materials")}
                  placeholder={tUI("public:artifactList.allMaterials")}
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
                ? tUI("public:artifactList.loadingData")
                : tUI("public:artifactList.artifactsFoundV1", { v1: filtered.length })}
            </span>
            <button
              type="button"
              className="btn-outline"
              disabled={loading || (!q && !craftId && !villageId && !material)}
              onClick={reset}
            >
              <RotateCcw size={14} />{" "}{tUI("public:artifactList.clearFilters")}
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
                {tUI("public:artifactList.materials")}{" "}{material} <X size={14} />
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
                        {x.craftName || uiI18n.t("public:artifactDetail.handcraftedArtifact")}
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
                          {uiI18n.t("public:artifactList.artisan")}{" "}{x.artisanName}
                        </span>
                      )}
                      <p>
                        {plainRichText(x.description) ||
                          plainRichText(x.culturalMeaning) ||
                          uiI18n.t("public:artifactList.exploreInformationAboutThisArtifact")}
                      </p>
                      <span className="ar-row ar-link">
                        {uiI18n.t("public:artifactList.learnMore")}{" "}<ArrowRight size={15} />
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
                      color="var(--text-muted-b59a7b)"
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
                    {tUI("public:artifactList.changeTheFiltersToDiscoverOtherArtifacts")}
                  </p>

                  {(q || craftId || villageId || material) && (
                      <button
                          type="button"
                          className="btn-outline"
                          onClick={reset}
                          style={{ marginTop: 8 }}
                      >
                        <RotateCcw size={16} />
                        {tUI("public:artifactList.viewAllArtifacts")}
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
