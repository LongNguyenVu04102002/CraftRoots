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
import {Link, useSearchParams} from "react-router-dom";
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
import {craftService} from "../../services/craftService";
import {villageService} from "../../services/villageService";
import SkeletonCardGrid from "../../components/motion/SkeletonCardGrid";

import PublicListPagination, {
    DEFAULT_PAGE_SIZE,
    readPageSize,
} from "../../components/PublicListPagination";
import "./CraftList.css";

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


function FilterSelect({
                          icon: Icon,
                          label,
                          value,
                          onChange,
                          disabled,
                          children,
                      }) {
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
                        placeholder="Tìm kiếm..."
                        aria-label={`Tìm kiếm ${label}`}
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
                                Không tìm thấy kết quả.
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

function CraftCard({ craft, directoryName, villages, craftPath }) {
    const source =
        listOf(craft.images).map(imageUrl).find(Boolean) || "";

    const [brokenImage, setBrokenImage] = useState(false);

    useEffect(() => {
        setBrokenImage(false);
    }, [source]);

    const locations = [
        ...new Set(
            villages.map((v) => v.province).filter(Boolean)
        ),
    ];

    return (
        <Link
            to={`${craftPath}/${encodeURIComponent(
                craft.slug || idOf(craft)
            )}`}
            className="heritage-card cr-craft-card"
        >
            {/* Hình ảnh nghề thủ công */}
            <div className="card-thumb cr-card-thumb">
                {source && !brokenImage ? (
                    <img
                        src={source}
                        alt={craft.name}
                        loading="lazy"
                        onError={() => setBrokenImage(true)}
                    />
                ) : (
                    <div className="cr-card-placeholder">
                        <ImageOff
                            size={30}
                            aria-hidden="true"
                        />

                        <span>Chưa có hình ảnh</span>
                    </div>
                )}

                {/* Nhóm nghề */}
                <span className="card-badge cr-card-badge">
                    {directoryName}
                </span>
            </div>

            {/* Nội dung nghề thủ công */}
            <div className="card-body cr-card-body">

                {/* Địa điểm */}
                {locations.length > 0 && (
                    <span className="card-meta cr-card-location">
                        <MapPin size={14} />

                        {locations.join(" · ")}
                    </span>
                )}

                {/* Tên nghề */}
                <h3>{craft.name}</h3>

                {/* Mô tả ngắn */}
                <p>
                    {craft.description ||
                        craft.history ||
                        "Khám phá thông tin về nghề thủ công truyền thống."}
                </p>

                {/* Làng nghề và liên kết chi tiết */}
                <div className="cr-card-footer">

                    {villages.length > 0 && (
                        <div className="cr-card-villages">
                            {villages
                                .slice(0, 2)
                                .map((v) => v.name)
                                .join(" · ")}

                            {villages.length > 2
                                ? ` và ${villages.length - 2} làng khác`
                                : ""}
                        </div>
                    )}

                    <span className="cr-card-link">
                        Tìm hiểu thêm
                        <ArrowRight size={16} />
                    </span>

                </div>
            </div>
        </Link>
    );
}

export default function CraftList({craftPath = "/crafts"}) {
    const [params, setParams] = useSearchParams();
    const [crafts, setCrafts] = useState([]);
    const [directories, setDirectories] = useState([]);
    const [villages, setVillages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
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
            setParams(next, {replace: true});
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

    // Chỉ cuộn lên đầu khi mở trang từ liên kết nguyên liệu
    const initialTagFilter = useRef(
        Boolean(material || tool)
    );

    useEffect(() => {
        if (initialTagFilter.current) {
            window.scrollTo({
                top: 0,
                behavior: "instant"
            });
        }
    }, []);

    // URL giữ lại bộ lọc khi quay lại từ trang chi tiết.
    const changeFilters = (changes) => {
        setShowAllGroups(false);
        const next = new URLSearchParams(params);
        Object.entries(changes).forEach(([key, value]) =>
            value ? next.set(key, value) : next.delete(key),
        );
        next.delete("page");
        setParams(next, {replace: true});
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
        setParams(next, {replace: true});
    };
    const clearFilters = () => {
        setShowAllGroups(false);
        setSearchInput("");

        setParams(
            pageSize === DEFAULT_PAGE_SIZE ? {} : {pageSize: String(pageSize)},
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
                        .then((data) => ({data}))
                        .catch(() => ({failed: true})),
                ]);
                if (cancelled) return;
                setCrafts(listOf(craftData));
                setDirectories(listOf(directoryData));
                setVillages(listOf(villageResult.data));
                setVillageError(Boolean(villageResult.failed));
            } catch (err) {
                if (!cancelled)
                    setError(
                        err?.response?.data?.message ||
                        err?.message ||
                        "Không thể tải danh sách nghề.",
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
            (d) => normalize(d.name) === normalize(category) || d.slug === category,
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

    // Danh sách nguyên liệu từ các nghề đang công khai
    const materialOptions = useMemo(() => {
        const map = new Map();

        publicCrafts.forEach((craft) => {
            listOf(craft.materials).forEach((value) => {
                if (typeof value !== "string") return;

                const name = value.trim().replace(/\s+/g, " ");
                const key = normalizeTag(name);

                if (key && !map.has(key)) {
                    map.set(key, name);
                }
            });
        });

        return [...map.values()].sort(
            (a, b) => a.localeCompare(b, "vi")
        );
    }, [publicCrafts]);

// Đồng bộ nguyên liệu đang chọn với URL
    const selectedMaterial = materialOptions.find(
        (name) => normalizeTag(name) === normalizeTag(material)
    ) || material;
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
            !matchesTag(craft.materials, material) ||
            !matchesTag(craft.tools, tool)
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
                    craft.name,
                    craft.description,
                    directoryName(directoryId),
                    ...linked.flatMap((v) => [v.name, v.province, v.commune]),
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
            label: `Nguyên liệu: ${material}`,
            changes: {material: ""},
        },
        tool && {key: "tool", label: `Công cụ: ${tool}`, changes: {tool: ""}},
        q && {key: "q", label: `Từ khóa: ${q}`, changes: {q: ""}},
        category && !selectedDirectory && {
            key: "category",
            label: selectedDirectory
                ? directoryName(selectedDirectoryId)
                : "Nhóm nghề không khả dụng",
            changes: {category: ""},
        },
        regionId && {
            key: "regionId",
            label:
                regionOptions.find((r) => idOf(r) === regionId)?.name ||
                "Vùng miền không khả dụng",
            changes: {regionId: "", villageId: ""},
        },
        villageId && {
            key: "villageId",
            label: villageMap.get(villageId)?.name || "Làng nghề không khả dụng",
            changes: {villageId: ""},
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
                        <span className="heritage-eyebrow">Tinh hoa nghề Việt</span>
                        <h1 id="craft-discovery-heading">
                            Khám phá{" "}
                            <span className="heritage-title-accent">nghề thủ công</span>{" "}
                            truyền thống
                        </h1>
                        <p>
                            Tìm hiểu lịch sử, kỹ thuật chế tác và tinh hoa của các nghề thủ
                            công truyền thống Việt Nam.
                        </p>
                        <div
                            className="cr-search"
                            role="search"
                            aria-label="Tìm nghề thủ công"
                        >
                            <Search size={23} aria-hidden="true"/>
                            <input
                                type="search"
                                aria-label="Tìm kiếm nghề thủ công"
                                placeholder="Bạn muốn khám phá nghề gì?"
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
                                    aria-label="Xóa từ khóa"
                                    onClick={() => setSearchInput("")}
                                >
                                    <X size={19}/>
                                </button>
                            )}
                        </div>
                    </section>
                </div>
            </div>
            <div className="container heritage-list-content">
                <section className="cr-filter-area" aria-label="Bộ lọc nghề thủ công">
                    <div className="cr-category-heading">
                        <h2>Khám phá theo nhóm nghề</h2>
                        <span className="heritage-result-count">
              {!loading && !error ? `${roots.length} nhóm nghề` : ""}
            </span>
                    </div>
                    <div className={`cr-category-row${showAllGroups ? " is-expanded" : ""}`}>
                        <div
                            id={categoryListId}
                            className="cr-categories"
                            role="group"
                            aria-label="Nhóm nghề chính"
                        >
                            <button
                                type="button"
                                className="cr-category"
                                aria-pressed={!category}
                                disabled={loading || !!error}
                                onClick={() => changeFilters({category: ""})}
                            >
                                <LayoutGrid size={16} aria-hidden="true"/> Tất cả
                            </button>
                            {visibleRoots.map((root) => (
                                <button
                                    key={idOf(root)}
                                    type="button"
                                    className="cr-category"
                                    aria-pressed={selectedRootId === idOf(root)}
                                    disabled={loading || !!error}
                                    title={root.name}
                                    onClick={() => changeFilters({category: idOf(root)})}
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
                                    ? "Thu gọn"
                                    : `Xem thêm ${remainingGroups} nhóm nghề`}
                                <ChevronDown size={15} aria-hidden="true"/>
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
                      `${selectedChildren.length} nhóm trực thuộc · `}
                                    {selectedCraftCount} nghề thủ công
                </span>
                            </div>
                            {String(selectedDirectory.description ?? "").trim() && (
                                <details className="cr-group-description">
                                    <summary>Giới thiệu nhóm nghề</summary>
                                    <p>{selectedDirectory.description}</p>
                                </details>
                            )}
                        </div>
                    )}

                    <ResponsiveFilter active={hasFilters}>
                        <div className="cr-toolbar">
            <span className="cr-filter-label">
              <SlidersHorizontal size={18} aria-hidden="true"/> Bộ lọc
            </span>
                            {childOptions.length > 0 && (
                                <FilterSelect
                                    icon={Layers3}
                                    label="Lọc nhóm nghề trực thuộc"
                                    value={
                                        idOf(selectedDirectory?.parentId) ? selectedDirectoryId : ""
                                    }
                                    onChange={(e) =>
                                        changeFilters({category: e.target.value || selectedRootId})
                                    }
                                    disabled={loading || !!error}
                                >
                                    <option value="">Tất cả nhóm trực thuộc</option>
                                    {childOptions.map((d) => (
                                        <option key={idOf(d)} value={idOf(d)}>
                                            {d.name}
                                        </option>
                                    ))}
                                </FilterSelect>
                            )}
                            <FilterSelect
                                icon={MapPin}
                                label="Lọc theo vùng miền"
                                value={regionId}
                                onChange={(e) =>
                                    changeFilters({regionId: e.target.value, villageId: ""})
                                }
                                disabled={loading || villageError || !!error}
                            >
                                <option value="">Tất cả vùng miền</option>
                                {regionId && !regionOptions.some((r) => idOf(r) === regionId) && (
                                    <option value={regionId}>Vùng miền không khả dụng</option>
                                )}
                                {regionOptions.map((r) => (
                                    <option key={idOf(r)} value={idOf(r)}>
                                        {r.name}
                                    </option>
                                ))}
                            </FilterSelect>
                            <FilterSelect
                                icon={Compass}
                                label="Lọc theo làng nghề"
                                value={villageId}
                                onChange={(e) => changeFilters({villageId: e.target.value})}
                                disabled={loading || villageError || !!error}
                            >
                                <option value="">Tất cả làng nghề</option>
                                {villageId &&
                                    !villageOptions.some((v) => idOf(v) === villageId) && (
                                        <option value={villageId}>Làng nghề không khả dụng</option>
                                    )}
                                {villageOptions.map((v) => (
                                    <option key={idOf(v)} value={idOf(v)}>
                                        {v.name}
                                    </option>
                                ))}
                            </FilterSelect>

                            {/* Bộ lọc nguyên liệu */}
                            <FilterSelect
                                icon={Layers3}
                                label="Lọc theo nguyên liệu"
                                value={selectedMaterial}
                                onChange={(e) =>
                                    changeFilters({
                                        material: e.target.value
                                    })
                                }
                                disabled={loading || !!error}
                            >
                                <option value="">
                                    Tất cả nguyên liệu
                                </option>

                                {material &&
                                    !materialOptions.includes(selectedMaterial) && (
                                        <option value={selectedMaterial}>
                                            {selectedMaterial} (không khả dụng)
                                        </option>
                                    )}

                                {materialOptions.map((name) => (
                                    <option key={name} value={name}>
                                        {name}
                                    </option>
                                ))}
                            </FilterSelect>
                            {hasFilters && (
                                <button type="button" className="cr-reset" onClick={clearFilters}>
                                    <RotateCcw size={15} aria-hidden="true"/> Xóa bộ lọc
                                </button>
                            )}
                        </div>
                    </ResponsiveFilter>
                    {filterChips.length > 0 && (
                        <div className="cr-active-filters" aria-label="Bộ lọc đang áp dụng">
                            <span>Đang lọc:</span>
                            {filterChips.map((item) => (
                                <button
                                    type="button"
                                    key={item.key}
                                    className="cr-filter-chip"
                                    aria-label={`Bỏ lọc ${item.label}`}
                                    onClick={() => changeFilters(item.changes)}
                                >
                                    {item.label}
                                    <X size={13} aria-hidden="true"/>
                                </button>
                            ))}
                        </div>
                    )}
                </section>
                {villageError && !loading && !error && (
                    <p
                        role="status"
                        className="cr-village-warning"
                    >
                        Chưa tải được dữ liệu làng nghề và vùng miền.{" "}
                        <button
                            type="button"
                            className="btn-outline"
                            onClick={() => setReload((n) => n + 1)}
                        >
                            Thử lại
                        </button>
                    </p>
                )}
                {loading ? (
                    <SkeletonCardGrid
                        count={6}
                        label="Đang tải nghề thủ công..."
                        minColumnWidth={280}
                    />
                ) : error ? (
                    <div
                        className="form-card cr-error-state"
                        role="alert"
                    >
                        <h3>Không thể tải dữ liệu</h3>
                        <p>{error}</p>
                        <button
                            type="button"
                            className="btn-outline"
                            onClick={() => setReload((n) => n + 1)}
                        >
                            <RotateCcw size={16}/> Thử lại
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="heritage-result-heading cr-result-heading">
                            <h2>Danh sách nghề thủ công</h2>

                            <span
                                role="status"
                                className="heritage-result-count"
                            >
        Tìm thấy {filtered.length} nghề
    </span>
                        </div>
                        {visible.length ? (
                            <div
                                key={`${page}-${pageSize}`}
                                className="cards-grid public-page-grid cr-result-grid"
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
                            <div className="form-card cr-empty-state">
                                <Search size={30} aria-hidden="true"/>
                                <h3>
                                    {selectedDirectory && selectedCraftCount === 0
                                        ? `Hiện tại nhóm nghề "${selectedDirectory.name}" chưa có nghề thủ công nào được công khai.`
                                        : hasFilters
                                            ? "Không tìm thấy nghề phù hợp"
                                            : "Chưa có nghề thủ công được công khai"}
                                </h3>

                                <p>
                                    {selectedDirectory && selectedCraftCount === 0
                                        ? "Thông tin đang được bổ sung và cập nhật."
                                        : hasFilters
                                            ? "Hãy thử từ khóa hoặc bộ lọc khác."
                                            : "Vui lòng quay lại sau."}
                                </p>
                                {hasFilters && (
                                    <button
                                        type="button"
                                        className="btn-outline"
                                        onClick={clearFilters}
                                    >
                                        Xóa bộ lọc
                                    </button>
                                )}
                            </div>
                        )}
                        <PublicListPagination
                            page={page}
                            pageSize={pageSize}
                            total={filtered.length}
                            itemLabel="nghề"
                            onPageChange={changePage}
                            onPageSizeChange={changePageSize}
                        />
                    </>
                )}
            </div>
        </div>
    );
}
