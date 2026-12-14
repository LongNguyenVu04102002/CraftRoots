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
  // URL ưu tiên slug; vẫn đọc được URL cũ chứa ID hoặc tên Việt/Anh.
  // So khớp slug trước tên để tránh chọn nhầm khi tên trùng slug nhóm khác.
  const selectedDirectory = category
      ? activeDirectories.find((d) => d.slug === category) ||
      directoryMap.get(category) ||
      activeDirectories.find((d) =>
          [d.name, d._original?.name, d.translations?.en?.name].some(
              (name) => name && normalize(name) === normalize(category),
          ),
      )
      : undefined;
  const selectedDirectoryId = idOf(selectedDirectory);
  const selectedDirectorySlug = selectedDirectory?.slug || "";

  // Chuyển URL cũ sang slug sau khi danh mục tải xong.
  // Giữ nguyên các bộ lọc khác và số trang; không thêm lịch sử trình duyệt.
  useEffect(() => {
    if (loading || error || !category || !selectedDirectorySlug ||
        category === selectedDirectorySlug) return;

    const next = new URLSearchParams(params);
    next.set("category", selectedDirectorySlug);
    setParams(next, { replace: true });
  }, [loading, error, category, selectedDirectorySlug, params, setParams]);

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
  // Khôi phục bộ lọc nguyên liệu từ nhánh thành viên, sử dụng dữ liệu đã bản địa hóa.
  const materialOptions = useMemo(() => {
    const names = new Map();
    publicCrafts.forEach((craft) => {
      listOf(craft.materials).forEach((value) => {
        if (typeof value !== "string") return;
        const name = value.trim().replace(/\s+/g, " ");
        const key = normalizeTag(name);
        if (key && !names.has(key)) names.set(key, name);
      });
    });
    return [...names.values()].sort((a, b) => a.localeCompare(b, uiI18n.language));
  }, [publicCrafts, uiI18n.language]);
  const selectedMaterial = materialOptions.find(
      (name) => normalizeTag(name) === normalizeTag(material),
  ) || material;
  // URL từ trang chi tiết hoặc ngôn ngữ khác vẫn có thể chứa nguyên liệu hợp lệ.
  const materialAvailable = !material || publicCrafts.some(
      (craft) => matchesTag(bilingualTags(craft, "materials"), material),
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
  const selectedRootSlug = selectedRoot?.slug || "";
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
                        onClick={() => changeFilters({ category: root.slug })}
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
                          idOf(selectedDirectory?.parentId) ? selectedDirectorySlug : ""
                        }
                        onChange={(e) =>
                            changeFilters({ category: e.target.value || selectedRootSlug })
                        }
                        disabled={loading || !!error}
                    >
                      <option value="">{tUI("public:craftList.allSubgroups")}</option>
                      {childOptions.map((d) => (
                          <option key={idOf(d)} value={d.slug}>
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
                <FilterSelect
                    icon={Layers3}
                    label={tUI("public:craftList.filterByMaterial")}
                    value={selectedMaterial}
                    onChange={(e) => changeFilters({ material: e.target.value })}
                    disabled={loading || !!error}
                >
                  <option value="">{tUI("public:artifactList.allMaterials")}</option>
                  {material && !materialOptions.includes(selectedMaterial) && (
                      <option value={selectedMaterial}>
                        {materialAvailable ? selectedMaterial : tUI("public:craftList.materialUnavailable", { v1: selectedMaterial })}
                      </option>
                  )}
                  {materialOptions.map((name) => (
                      <option key={name} value={name}>{name}</option>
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
