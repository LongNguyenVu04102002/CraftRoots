import RichTextEditor from "../../components/richtext/RichTextEditor";
import { richTextError } from "../../components/richtext/richText";
import useModalExit from "../../components/motion/useModalExit";
import AdminStatCard from "../../components/admin/AdminStatCard";
import { Hammer, Eye, EyeOff } from "lucide-react";
import { useToast } from "../../contexts/ToastContext";
import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  RotateCcw,
  FolderTree,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  ImagePlus,
  ImageOff,
  Star,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { craftService } from "../../services/craftService";
import api from "../../services/api";
import Loading from "../../components/Loading";
import CraftDirectoryModal from "./ManageCraftDirectories";
import { craftDirectoryService } from "../../services/craftDirectoryService";

import "./ManageCrafts.css";

// API có thể trả về ID hoặc đối tượng đã populate.
const getDirectoryId = (value) => String(value?._id ?? value ?? "");

// Tìm kiếm tên tiếng Việt có hoặc không có dấu.
const normalizeSearch = (value) =>
    String(value ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .trim();

// Giữ URL ảnh đã lưu và File mới trong bản nháp; chỉ upload khi lưu nghề.
const MAX_CRAFT_IMAGES = 8;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function craftImageUrl(value) {
  if (typeof value !== "string") return "";
  const url = value.trim();
  if (/^https?:\/\//i.test(url)) return url;
  if (/^\/?uploads\//i.test(url)) {
    const origin = new URL(api.defaults.baseURL, window.location.origin).origin;
    return `${origin}/${url.replace(/^\/+/, "")}`;
  }
  return url.startsWith("/") && !url.startsWith("//") ? url : "";
}

async function uploadCraftImage(file) {
  const body = new FormData();
  body.append("file", file);
  // Dùng API upload ADMIN hiện có; Axios tự tạo multipart boundary.
  const { data } = await api.post("/upload", body, { requiresAuth: true });
  if (typeof data?.url !== "string" || !data.url.trim()) {
    throw new Error("Máy chủ không trả về đường dẫn ảnh.");
  }
  const url = new URL(
      data.url,
      new URL(api.defaults.baseURL, window.location.origin),
  );
  if (!url.pathname.startsWith("/uploads/")) {
    throw new Error("Đường dẫn ảnh trả về không hợp lệ.");
  }
  // Lưu đường dẫn tương đối để không gắn cứng localhost vào dữ liệu MongoDB.
  return url.pathname;
}

function CraftImagePreview({ image, index }) {
  const [preview, setPreview] = useState("");
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
    if (typeof image === "string") {
      setPreview(craftImageUrl(image));
      return;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  return (
      <div
          className="mc-image-preview"
      >
        {preview && !broken ? (
            <img
                src={preview}
                alt={`Ảnh nghề ${index + 1}`}
                onError={() => setBroken(true)}
                className="mc-image-preview-img"
            />
        ) : (
            <ImageOff
                size={28}
                color="#92765e"
                aria-label="Không có ảnh xem trước"
            />
        )}
      </div>
  );
}

// Danh sách nguyên liệu, công cụ và nguồn tư liệu: thêm, sửa hoặc bỏ từng mục.
function CraftTextListEditor({
                               field,
                               title,
                               placeholder,
                               singular,
                               values,
                               onChange,
                               description,
                               max = Infinity,
                               maxLength,
                             }) {
  const items = Array.isArray(values) ? values : [];
  const addItem = () => {
    if (items.length < max) onChange([...items, ""]);
  };
  const updateItem = (index, value) =>
      onChange(items.map((item, i) => (i === index ? value : item)));
  const removeItem = (index) => onChange(items.filter((_, i) => i !== index));

  return (
      <section
          aria-labelledby={`craft-${field}-heading`}
          className="mc-repeat-section"
      >
        <div
            className="mc-section-heading"
        >
          <h4 id={`craft-${field}-heading`} className="mc-heading-reset">
            {title}
          </h4>
          <span className="mc-count-small">
          {Number.isFinite(max)
              ? `${items.length}/${max}`
              : items.filter((item) => typeof item === "string" && item.trim())
                  .length}{" "}
            mục
        </span>
        </div>
        <p
            className="mc-repeat-help"
        >
          {description ||
              `Nhập từng ${singular} được sử dụng trong nghề thủ công.`}
        </p>
        <div
            className="mc-repeat-list"
        >
          {items.map((item, index) => (
              <div
                  key={index}
                  className="mc-repeat-row"
              >
                <input
                    type="text"
                    aria-label={`${title} ${index + 1}`}
                    placeholder={placeholder}
                    maxLength={maxLength}
                    value={item}
                    onChange={(event) => updateItem(index, event.target.value)}
                    className="mc-control mc-repeat-input"
                />
                <button
                    type="button"
                    className="btn-outline mc-remove-item"
                    aria-label={`Bỏ ${singular} ${index + 1}`}
                    title={`Bỏ ${singular}`}
                    onClick={() => removeItem(index)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
          ))}
          {items.length === 0 && (
              <p
                  className="mc-repeat-empty"
              >
                Chưa có {singular} nào.
              </p>
          )}
        </div>
        <button
            type="button"
            className="btn-outline mc-add-item"
            onClick={addItem}
            disabled={items.length >= max}
        >
          <Plus size={15} /> Thêm {singular}
        </button>
      </section>
  );
}

// Loại bỏ mục trống và mục trùng nhau sau khi cắt khoảng trắng.
const cleanCraftTextList = (values) =>
    Array.from(
        new Set(
            (Array.isArray(values) ? values : [])
                .filter((value) => typeof value === "string")
                .map((value) => value.trim())
                .filter(Boolean),
        ),
    );

// Quy trình chế tác: cùng cấu trúc dữ liệu với biểu mẫu đề xuất của nghệ nhân.
const MAX_PROCESS_STEPS = 30;

function readCraftSteps(values) {
  return (Array.isArray(values) ? values : [])
      .filter((step) => step && typeof step === "object")
      .map((step, index) => ({ step, index }))
      .sort(
          (a, b) =>
              (Number(a.step.order) || 0) - (Number(b.step.order) || 0) ||
              a.index - b.index,
      )
      .map(({ step }, index) => ({
        ...(step._id ? { _id: step._id } : {}),
        title: typeof step.title === "string" ? step.title : "",
        description: typeof step.description === "string" ? step.description : "",
        imageUrl: typeof step.imageUrl === "string" ? step.imageUrl : "",
        order: index + 1,
      }));
}

// Mỗi bước có tên, mô tả, ảnh tùy chọn; thứ tự lấy theo vị trí trong form.
function CraftProcessEditor({ values, onChange }) {
  const steps = Array.isArray(values) ? values : [];
  const [stepImageError, setStepImageError] = useState("");
  const update = (index, patch) =>
      onChange(
          steps.map((step, i) => (i === index ? { ...step, ...patch } : step)),
      );
  const move = (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= steps.length) return;
    const next = [...steps];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange(next);
    setStepImageError("");
  };
  const chooseImage = (index, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (
        !IMAGE_TYPES.has(file.type) ||
        file.size === 0 ||
        file.size > MAX_IMAGE_BYTES
    ) {
      setStepImageError(
          `Bước ${index + 1}: chỉ chọn JPG, PNG, WEBP hoặc GIF, tối đa 5 MB/ảnh.`,
      );
      return;
    }
    setStepImageError("");
    update(index, { imageUrl: file });
  };

  return (
      <section
          aria-labelledby="craft-process-heading"
          className="mc-process-section"
      >
        <div
            className="mc-section-heading"
        >
          <h4 id="craft-process-heading" className="mc-heading-reset">
            Quy trình chế tác
          </h4>
          <span className="mc-count-text">
          {steps.length}/{MAX_PROCESS_STEPS} bước
        </span>
        </div>
        <p
            className="mc-process-help"
        >
          Thêm từng bước theo thứ tự thực hiện. Mỗi bước có thể kèm một ảnh minh
          họa (tối đa 5 MB).
        </p>
        {steps.length === 0 && (
            <p className="mc-muted-text">
              Chưa có bước chế tác nào.
            </p>
        )}
        <div className="mc-process-list">
          {steps.map((step, index) => (
              <div
                  key={step._id || index}
                  className="mc-process-card"
              >
                <div
                    className="mc-section-heading"
                >
                  <strong>Bước {index + 1}</strong>
                  <div className="mc-process-actions">
                    <button
                        type="button"
                        className="btn-outline"
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                        aria-label={`Đưa bước ${index + 1} lên`}
                    >
                      ↑ Lên
                    </button>
                    <button
                        type="button"
                        className="btn-outline"
                        disabled={index === steps.length - 1}
                        onClick={() => move(index, 1)}
                        aria-label={`Đưa bước ${index + 1} xuống`}
                    >
                      ↓ Xuống
                    </button>
                    <button
                        type="button"
                        className="btn-outline mc-danger-text"
                        onClick={() => {
                          onChange(steps.filter((_, i) => i !== index));
                          setStepImageError("");
                        }}
                    >
                      <Trash2 size={15} /> Xóa bước
                    </button>
                  </div>
                </div>
                <label
                    className="mc-field"
                >
                  Tên bước *
                  <input
                      className="mc-control"
                      required
                      maxLength={150}
                      value={step.title}
                      placeholder="Ví dụ: Chuẩn bị nguyên liệu"
                      onChange={(event) =>
                          update(index, { title: event.target.value })
                      }
                  />
                </label>
                <label
                    className="mc-field"
                >
                  Mô tả bước
                  <textarea
                      rows={3}
                      maxLength={20000}
                      value={step.description}
                      placeholder="Mô tả cách thực hiện bước này..."
                      onChange={(event) =>
                          update(index, { description: event.target.value })
                      }
                      className="mc-control mc-process-textarea"
                  />
                </label>
                <label
                    className="mc-field"
                >
                  Ảnh minh họa (không bắt buộc)
                  <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(event) => chooseImage(index, event)}
                      className="mc-file-input"
                  />
                </label>
                {step.imageUrl && (
                    <div className="mc-process-preview-wrap">
                      <div
                          className="mc-process-preview-border"
                      >
                        <CraftImagePreview image={step.imageUrl} index={index} />
                      </div>
                      <button
                          type="button"
                          className="btn-outline mc-remove-process-image"
                          onClick={() => {
                            update(index, { imageUrl: "" });
                            setStepImageError("");
                          }}
                      >
                        <Trash2 size={15} /> Bỏ ảnh
                      </button>
                    </div>
                )}
              </div>
          ))}
        </div>
        {stepImageError && (
            <p role="alert" className="mc-error-text">
              {stepImageError}
            </p>
        )}
        <button
            type="button"
            className="btn-outline mc-add-process"
            disabled={steps.length >= MAX_PROCESS_STEPS}
            onClick={() =>
                onChange([
                  ...steps,
                  {
                    title: "",
                    description: "",
                    imageUrl: "",
                    order: steps.length + 1,
                  },
                ])
            }
        >
          <Plus size={15} /> Thêm bước
        </button>
      </section>
  );
}

// Dữ liệu mặc định của biểu mẫu
const emptyCraft = {
  name: "",
  slug: "",
  directoryId: "",
  villageIds: [],
  description: "",
  history: "",
  materials: [],
  tools: [],
  processSteps: [],
  images: [],
  sourceReferences: [],
  isPublished: false,
};

function DirectoryPicker({
                           options,
                           value,
                           selectedLabel,
                           onChange,
                           getLabel,
                           disabled
                         }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const pickerRef = useRef(null);
  const buttonRef = useRef(null);

  const filtered = options.filter((item) =>
      normalizeSearch(getLabel(item)).includes(
          normalizeSearch(search)
      )
  );

  // Tự đóng khi nhấn ra bên ngoài
  useEffect(() => {
    if (!open) return;

    const handleOutside = (event) => {
      if (!pickerRef.current?.contains(event.target)) {
        setOpen(false);
        setSearch("");
      }
    };

    document.addEventListener("pointerdown", handleOutside);

    return () => {
      document.removeEventListener(
          "pointerdown",
          handleOutside
      );
    };
  }, [open]);

  const closePicker = () => {
    setOpen(false);
    setSearch("");
    buttonRef.current?.focus();
  };

  return (
      <div
          ref={pickerRef}
          className="mc-directory-picker"
          onKeyDown={(e) => {
            if (e.key === "Escape" && open) {
              e.preventDefault();
              e.stopPropagation();
              closePicker();
            }
          }}
      >
        {/* Ô chọn nhóm nghề */}
        <button
            ref={buttonRef}
            id="craft-directory-select"
            type="button"
            disabled={disabled}
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
              setSearch("");
            }}
            className="mc-control mc-directory-trigger"
        >
                <span className="mc-directory-label">
                    {selectedLabel || "Chọn nhóm nghề"}
                </span>

          <span aria-hidden="true">
                    {open ? "▴" : "▾"}
                </span>
        </button>

        {/* Dropdown tìm kiếm */}
        {open && !disabled && (
            <div className="mc-directory-menu">
              <input
                  autoFocus
                  type="search"
                  aria-label="Tìm nhóm nghề"
                  placeholder="Tìm nhóm nghề..."
                  value={search}
                  onChange={(e) =>
                      setSearch(e.target.value)
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter")
                      e.preventDefault();
                  }}
                  className="mc-control mc-directory-search"
              />

              <div className="mc-directory-options">
                {filtered.length === 0 ? (
                    <p className="mc-directory-empty">
                      Không tìm thấy nhóm nghề.
                    </p>
                ) : (
                    filtered.map((item) => {
                      const id = getDirectoryId(item._id);
                      const active = value === id;

                      return (
                          <button
                              key={id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                onChange(id);
                                closePicker();
                              }}
                              className="mc-directory-option"
                          >
                                        <span className="mc-directory-option-label">
                                            {getLabel(item)}
                                        </span>

                            {active && <span>✓</span>}
                          </button>
                      );
                    })
                )}
              </div>
            </div>
        )}
      </div>
  );
}

// Dropdown tìm kiếm dùng chung cho bộ lọc danh sách quản trị.
// Không ảnh hưởng DirectoryPicker trong biểu mẫu thêm/sửa nghề.
function AdminFilterPicker({ id, label, value, options, allLabel, onChange, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const isOpen = open && !disabled;
  const selected = options.find((item) => item.value === value);
  const selectedLabel = selected?.label || (value ? "Lựa chọn không khả dụng" : allLabel);
  const filtered = options.filter((item) =>
      normalizeSearch(item.label).includes(normalizeSearch(query)),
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
    // Giữ nguyên handler changeFilter(setter) và việc trở về trang 1.
    onChange({ target: { value: nextValue } });
    close();
    triggerRef.current?.focus({ preventScroll: true });
  };

  const renderOption = (item) => (
      <button
          key={item.value}
          type="button"
          className="mc-directory-option"
          aria-pressed={value === item.value}
          onClick={() => select(item.value)}
      >
        <span className="mc-directory-option-label">{item.label}</span>
        {value === item.value && <Check size={16} aria-hidden="true" />}
      </button>
  );

  return (
      <div
          ref={rootRef}
          className="mc-directory-picker mc-filter-picker"
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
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
            className="mc-control mc-directory-trigger"
            disabled={disabled}
            aria-label={`${label}: ${selectedLabel}`}
            aria-expanded={isOpen}
            aria-controls={isOpen ? `${id}-menu` : undefined}
            onClick={() => {
              setOpen((prev) => !prev);
              setQuery("");
            }}
        >
          <span className="mc-directory-label">{selectedLabel}</span>
          <ChevronDown size={16} aria-hidden="true" className="mc-filter-chevron" />
        </button>

        {isOpen && (
            <div id={`${id}-menu`} className="mc-directory-menu">
              <div className="mc-filter-search-wrap">
                <Search size={15} aria-hidden="true" />
                <input
                    ref={searchRef}
                    type="search"
                    className="mc-control mc-directory-search"
                    aria-label={`Tìm ${label.toLowerCase()}`}
                    placeholder={`Tìm ${label.toLowerCase()}...`}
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
              <div className="mc-directory-options" role="group" aria-label={`Danh sách ${label.toLowerCase()}`}>
                {filtered.length ? filtered.map(renderOption) : (
                    <p className="mc-directory-empty" role="status">
                      Không tìm thấy {label.toLowerCase()}.
                    </p>
                )}
              </div>
            </div>
        )}
      </div>
  );
}

export default function ManageCrafts({ mode = "list" }) {
  const { id } = useParams();

  return (
      <CraftManagement
          key={`${mode}-${id || ""}`}
          mode={mode}
          editingId={id || null}
      />
  );
}

function CraftManagement({ mode, editingId }) {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const isCreatePage = mode === "create";
  const isEditPage = mode === "update";
  const isFormPage = isCreatePage || isEditPage;

  const listPath = "/admin/crafts";
  // ==============================
  // 1. KHAI BÁO STATE
  // ==============================

  const [crafts, setCrafts] = useState([]);
  const [directories, setDirectories] = useState([]);
  const [villages, setVillages] = useState([]);

  const [form, setForm] = useState(emptyCraft);

  const [search, setSearch] = useState("");
  const [directoryFilter, setDirectoryFilter] = useState("");
  const [villageFilter, setVillageFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [villageSearch, setVillageSearch] = useState("");

  const [loading, setLoading] = useState(!isCreatePage);
  const [showForm, setShowForm] = useState(isCreatePage);
  const [error, setError] = useState("");
  const [craftToDelete, setCraftToDelete] = useState(null);
  const deleteOverlayRef = useRef(null);
  const exitDelete = useModalExit(deleteOverlayRef);
  const deleteBusyRef = useRef(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const finishDelete = () => exitDelete(() => setCraftToDelete(null));
  const closeDelete = () => { if (!deleteBusyRef.current) finishDelete(); };
  const [showDirectoryModal, setShowDirectoryModal] = useState(false);
  const [directoriesLoading, setDirectoriesLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState("");
  const [imageError, setImageError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState("");
  const savingRef = useRef(false);
  const imageInputRef = useRef(null);

  // ==============================
  // 2. TẢI DỮ LIỆU
  // ==============================

  // Tải danh sách nghề thủ công
  const loadCrafts = async () => {
    setLoading(true);
    setError("");

    if (isEditPage) {
      setShowForm(false);
    }

    try {
      const data = await craftService.getAll();

      if (!Array.isArray(data)) {
        throw new Error("Dữ liệu nghề không hợp lệ.");
      }

      setCrafts(data);

      // Nếu đang truy cập trang cập nhật
      if (isEditPage) {
        // Tìm nghề theo ID trên URL
        const craft = data.find((item) => String(item._id) === editingId);

        if (!craft) {
          setError("Không tìm thấy nghề thủ công.");
          return;
        }

        // Đưa dữ liệu lên biểu mẫu
        populateEditForm(craft);
      }
    } catch (err) {
      setError(
          err.response?.data?.message ||
          err.message ||
          "Không tải được dữ liệu nghề thủ công.",
      );

      setCrafts([]);
    } finally {
      setLoading(false);
    }
  };

  // Tải lại danh mục riêng, không đặt lại biểu mẫu nghề đang nhập.
  const loadDirectories = async () => {
    setDirectoriesLoading(true);
    setDirectoryError("");
    try {
      const data = await craftDirectoryService.getAll();
      if (!Array.isArray(data)) throw new Error("Dữ liệu không hợp lệ");
      setDirectories(data);
    } catch (err) {
      setDirectoryError(
          err.response?.data?.message ||
          "Không tải được nhóm nghề. Vui lòng thử tải lại.",
      );
    } finally {
      setDirectoriesLoading(false);
    }
  };

  // Tải danh mục và làng nghề độc lập để tránh mất dữ liệu nếu một API lỗi.
  const loadRelatedData = async () => {
    await Promise.all([
      loadDirectories(),
      (async () => {
        try {
          const data = await craftService.getVillages();
          setVillages(Array.isArray(data) ? data : []);
        } catch (err) {
          setError(
              err.response?.data?.message ||
              "Không tải được danh sách làng nghề.",
          );
        }
      })(),
    ]);
  };

  // Đóng Modal và đồng bộ danh mục. Không gọi closeForm hoặc loadCrafts.
  const closeDirectoryModal = () => {
    setShowDirectoryModal(false);
    void loadDirectories();
  };

  // Chạy khi trang được mở
  useEffect(() => {
    // Trang danh sách và trang cập nhật
    // cần lấy danh sách nghề
    if (!isCreatePage) {
      loadCrafts();
    }

    // Cả ba trang đều cần dữ liệu liên quan
    loadRelatedData();

    // Cuộn lên đầu khi vào trang thêm hoặc sửa
    if (isFormPage) {
      window.scrollTo(0, 0);
    }
  }, []);

  // ==============================
  // 3. XỬ LÝ BIỂU MẪU
  // ==============================

  // Đóng và làm mới biểu mẫu
  const closeForm = (force = false) => {
    if (savingRef.current && force !== true) return;

    navigate("/admin/crafts", {
      replace: true,
    });
  };

  // Mở biểu mẫu thêm mới
  // Chuyển sang trang thêm nghề thủ công
  const handleOpenCreate = () => {
    if (savingRef.current) return;

    navigate("/admin/crafts/create");
  };
  // Tạo slug từ tên nghề
  const createSlug = (value) => {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "d")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
  };

  // ==============================
  // 4. XỬ LÝ CHỌN LÀNG NGHỀ
  // ==============================

  // Chọn hoặc bỏ chọn một làng nghề
  const toggleVillage = (villageId) => {
    setForm((prev) => {
      const isSelected = prev.villageIds.includes(villageId);

      return {
        ...prev,
        villageIds: isSelected
            ? prev.villageIds.filter((id) => id !== villageId)
            : [...prev.villageIds, villageId],
      };
    });
  };

  // Tìm kiếm làng nghề
  const filteredVillages = villages.filter((village) =>
      village.name?.toLowerCase().includes(villageSearch.trim().toLowerCase()),
  );

  // Lấy thông tin các làng nghề đã chọn
  const selectedVillages = villages.filter((village) =>
      form.villageIds.includes(village._id),
  );

  // ==============================
  // 5. THÊM VÀ CẬP NHẬT NGHỀ
  // ==============================

  // Nhóm nghề chính / nhóm nhỏ. Chỉ cho chọn nhóm đang hoạt động.
  const directoryById = new Map(
      directories.map((item) => [getDirectoryId(item._id), item]),
  );
  const getDirectoryLabel = (item) => {
    const parent = directoryById.get(getDirectoryId(item.parentId));
    return parent ? `${parent.name} › ${item.name}` : item.name;
  };
  const directoryOptions = directories
      .filter((item) => {
        const parentId = getDirectoryId(item.parentId);
        const parent = directoryById.get(parentId);
        return (
            item.isActive && (!parentId || (parent?.isActive && !parent.parentId))
        );
      })
      .sort((a, b) => {
        const aRoot = directoryById.get(getDirectoryId(a.parentId)) || a;
        const bRoot = directoryById.get(getDirectoryId(b.parentId)) || b;
        return (
            (aRoot.sortOrder ?? 0) - (bRoot.sortOrder ?? 0) ||
            aRoot.name.localeCompare(bRoot.name, "vi") ||
            Number(Boolean(a.parentId)) - Number(Boolean(b.parentId)) ||
            (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
            a.name.localeCompare(b.name, "vi")
        );
      });
  const selectedDirectoryId = getDirectoryId(form.directoryId);
  const selectedDirectory = directoryById.get(selectedDirectoryId);
  const unavailableDirectory =
      Boolean(selectedDirectoryId) &&
      !directoryOptions.some(
          (item) => getDirectoryId(item._id) === selectedDirectoryId,
      );

  const handleChooseImages = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (savingRef.current || !files.length) return;
    const messages = [];
    const valid = [];
    let remaining = Math.max(0, MAX_CRAFT_IMAGES - form.images.length);
    for (const file of files) {
      if (!IMAGE_TYPES.has(file.type)) {
        messages.push(`${file.name}: chỉ chấp nhận JPG, PNG, WEBP hoặc GIF.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES || file.size === 0) {
        messages.push(
            `${file.name}: dung lượng phải lớn hơn 0 và không quá 5 MB.`,
        );
        continue;
      }
      if (remaining === 0) {
        messages.push(`Chỉ được chọn tối đa ${MAX_CRAFT_IMAGES} ảnh.`);
        break;
      }
      valid.push(file);
      remaining--;
    }
    setImageError(messages.join(" "));
    if (valid.length)
      setForm((prev) => ({ ...prev, images: [...prev.images, ...valid] }));
  };

  const removeImage = (index) => {
    if (savingRef.current) return;
    setImageError("");
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const makeCover = (index) => {
    if (savingRef.current || index === 0) return;
    setForm((prev) => ({
      ...prev,
      images: [
        prev.images[index],
        ...prev.images.filter((_, i) => i !== index),
      ],
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (savingRef.current) return;
    const validation = richTextError(form, ["description", "history"]);
    if (validation) { setError(validation); return; }
    setError("");
    setImageError("");

    if (!form.name.trim()) {
      setError("Vui lòng nhập tên nghề thủ công.");
      return;
    }

    if (!form.directoryId) {
      setError("Vui lòng chọn danh mục nghề.");
      return;
    }

    if (directoriesLoading || directoryError) {
      setError("Vui lòng tải lại danh sách nhóm nghề trước khi lưu.");
      return;
    }

    if (unavailableDirectory) {
      setError(
          "Nhóm nghề đã chọn không còn khả dụng. Vui lòng chọn nhóm nghề khác.",
      );
      return;
    }

    const sourceReferences = cleanCraftTextList(form.sourceReferences);
    if (
        sourceReferences.length > 30 ||
        sourceReferences.some((value) => value.length > 2048)
    ) {
      setError("Nguồn tư liệu: tối đa 30 mục, mỗi mục không quá 2048 ký tự.");
      window.scrollTo(0, 0);
      return;
    }

    const steps = form.processSteps.map((step, index) => ({
      ...(step._id ? { _id: step._id } : {}),
      title: step.title.trim(),
      description: step.description.trim(),
      imageUrl:
          typeof step.imageUrl === "string"
              ? step.imageUrl.trim()
              : step.imageUrl,
      order: index + 1,
    }));
    const invalidStep = steps.findIndex((step) => !step.title);
    if (invalidStep !== -1) {
      setError(
          `Vui lòng nhập tên bước ${invalidStep + 1} trong quy trình chế tác.`,
      );
      window.scrollTo(0, 0);
      return;
    }

    const data = {
      ...form,
      name: form.name.trim(),
      slug: form.slug.trim() || createSlug(form.name),
      materials: cleanCraftTextList(form.materials),
      tools: cleanCraftTextList(form.tools),
      processSteps: steps,
      sourceReferences,
    };

    savingRef.current = true;
    setSaving(true);
    let uploading = false;
    try {
      const images = [...form.images];
      const pending = images.filter(
          (image) => typeof image !== "string",
      ).length;
      let uploaded = 0;
      for (let index = 0; index < images.length; index++) {
        if (typeof images[index] === "string") continue;
        uploading = true;
        setSaveProgress(`Đang tải ảnh ${uploaded + 1}/${pending}...`);
        const url = await uploadCraftImage(images[index]);
        images[index] = url;
        uploaded++;
        // Khi upload một phần thành công, giữ URL để lần thử lại không upload trùng.
        const snapshot = [...images];
        setForm((prev) => ({ ...prev, images: snapshot }));
      }
      // Upload ảnh minh họa từng bước bằng API upload ADMIN hiện tại.
      // Giữ URL đã upload nếu lưu thất bại, để lần thử lại không tải trùng.
      for (let index = 0; index < steps.length; index++) {
        const image = steps[index].imageUrl;
        if (!image || typeof image === "string") continue;
        uploading = true;
        setSaveProgress(`Đang tải ảnh minh họa bước ${index + 1}...`);
        const url = await uploadCraftImage(image);
        steps[index] = { ...steps[index], imageUrl: url };
        setForm((prev) => ({
          ...prev,
          processSteps: prev.processSteps.map((step, i) =>
              i === index ? { ...step, imageUrl: url } : step,
          ),
        }));
      }
      uploading = false;
      setSaveProgress("Đang lưu nghề thủ công...");
      data.images = images;
      data.processSteps = steps;
      if (isEditPage) {
        // Cập nhật nghề thủ công
        await craftService.update(editingId, data);
      } else {
        // Thêm nghề thủ công
        await craftService.create(data);
      }

      showToast({ title: isEditPage ? "Cập nhật nghề thủ công thành công" : "Thêm nghề thủ công thành công" });
      // Quay lại trang danh sách sau khi lưu thành công
      closeForm(true);
    } catch (err) {
      const message =
          err.response?.data?.message ||
          err.message ||
          "Không thể lưu nghề thủ công.";
      if (uploading) setImageError(`Không thể tải ảnh: ${message}`);
      setError(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
      setSaveProgress("");
    }
  };

  // ==============================
  // 6. ĐƯA DỮ LIỆU LÊN FORM SỬA
  // ==============================

  // Chuyển sang trang cập nhật nghề thủ công
  const handleEdit = (craft) => {
    if (savingRef.current) return;

    navigate(`/admin/crafts/${craft._id}/update`);
  };

  // Đưa dữ liệu cũ lên biểu mẫu cập nhật
  const populateEditForm = (craft) => {
    setImageError("");

    setForm({
      name: craft.name || "",

      slug: craft.slug || "",

      directoryId: craft.directoryId?._id || craft.directoryId || "",

      villageIds: (craft.villageIds || []).map(
          (village) => village._id || village,
      ),

      description: craft.description || "",

      history: craft.history || "",

      materials: Array.isArray(craft.materials) ? craft.materials : [],

      tools: Array.isArray(craft.tools) ? craft.tools : [],

      processSteps: readCraftSteps(craft.processSteps),

      images: Array.isArray(craft.images)
          ? craft.images.filter(
              (image) => typeof image === "string" && image.trim(),
          )
          : [],

      sourceReferences: Array.isArray(craft.sourceReferences)
          ? craft.sourceReferences.filter((value) => typeof value === "string")
          : [],

      isPublished: craft.isPublished || false,
    });

    setVillageSearch("");
    setShowForm(true);
  };

  // ==============================
  // 7. XÓA NGHỀ THỦ CÔNG
  // ==============================

  // Mở hộp thoại xác nhận xóa
  const handleDelete = (craft) => {
    if (savingRef.current || deleteBusyRef.current) return;
    setCraftToDelete(craft);
  };

  // Thực hiện xóa sau khi người dùng xác nhận
  const confirmDelete = async () => {
    if (!craftToDelete || deleteBusyRef.current) return;
    deleteBusyRef.current = true;
    setDeleteBusy(true);

    try {
      await craftService.remove(craftToDelete._id);
      showToast({ title: "Đã xóa nghề thủ công" });

      // Đóng hộp thoại xác nhận sau animation
      finishDelete();

      // Tải lại danh sách sau khi xóa
      await loadCrafts();
    } catch (err) {
      showToast({ type: "warning", title: err.response?.data?.message || "Không thể xóa nghề thủ công." });
      finishDelete();
    } finally {
      deleteBusyRef.current = false;
      setDeleteBusy(false);
    }
  };

  // ==============================
  // 8. ẨN / CÔNG KHAI NGHỀ
  // ==============================

  const handleTogglePublished = async (craft) => {
    if (savingRef.current) return;
    try {
      await craftService.update(craft._id, {
        isPublished: !craft.isPublished,
      });
      showToast({ title: craft.isPublished ? "Đã ẩn nghề thủ công" : "Đã công khai nghề thủ công" });

      await loadCrafts();
    } catch (err) {
      showToast({ type: "warning", title: err.response?.data?.message || "Không thể thay đổi trạng thái nghề." });
    }
  };

  // ==============================
  // 9. THỐNG KÊ, BỘ LỌC VÀ PHÂN TRANG
  // ==============================

  const totalCrafts = crafts.length;
  const publishedCount = crafts.filter((craft) =>
      Boolean(craft.isPublished),
  ).length;
  const hiddenCount = totalCrafts - publishedCount;

  // Bộ lọc quản trị gồm cả nhóm đã ẩn; khác với danh sách nhóm dùng khi thêm nghề.
  const filterDirectories = [...directories].sort((a, b) =>
      getDirectoryLabel(a).localeCompare(getDirectoryLabel(b), "vi"),
  );
  const filterVillages = [...villages].sort((a, b) =>
      (a.name || "").localeCompare(b.name || "", "vi"),
  );

  // Nếu chọn nhóm chính, lấy cả nghề thuộc các nhóm nhỏ trực thuộc.
  const matchingDirectoryIds = new Set(
      directoryFilter ? [directoryFilter] : [],
  );
  if (directoryFilter) {
    directories.forEach((item) => {
      if (getDirectoryId(item.parentId) === directoryFilter) {
        matchingDirectoryIds.add(getDirectoryId(item._id));
      }
    });
  }

  const keyword = normalizeSearch(search);
  const filteredCrafts = crafts.filter((craft) => {
    const matchesSearch = normalizeSearch(craft.name).includes(keyword);
    const matchesDirectory =
        !directoryFilter ||
        matchingDirectoryIds.has(getDirectoryId(craft.directoryId));
    const matchesVillage =
        !villageFilter ||
        (craft.villageIds || []).some(
            (village) => getDirectoryId(village) === villageFilter,
        );
    const matchesStatus =
        !statusFilter ||
        (statusFilter === "published"
            ? Boolean(craft.isPublished)
            : !craft.isPublished);
    return matchesSearch && matchesDirectory && matchesVillage && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredCrafts.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedCrafts = filteredCrafts.slice(
      startIndex,
      startIndex + pageSize,
  );
  const hasFilters = Boolean(
      search.trim() || directoryFilter || villageFilter || statusFilter,
  );
  const visiblePageNumbers = Array.from(
      { length: Math.min(5, totalPages) },
      (_, index) =>
          Math.max(1, Math.min(currentPage - 2, totalPages - 4)) + index,
  );

  // Khi xóa nghề cuối trang, tự trở về trang hợp lệ.
  useEffect(() => {
    if (!loading && page > totalPages) setPage(totalPages);
  }, [page, totalPages, loading]);

  // Nhóm đang lọc đã bị xóa khỏi danh sách sau khi đóng Modal.
  useEffect(() => {
    if (
        !directoriesLoading &&
        !directoryError &&
        directoryFilter &&
        !directories.some((item) => getDirectoryId(item._id) === directoryFilter)
    ) {
      setDirectoryFilter("");
      setPage(1);
    }
  }, [directories, directoriesLoading, directoryError, directoryFilter]);

  const changeFilter = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  const resetFilters = () => {
    setSearch("");
    setDirectoryFilter("");
    setVillageFilter("");
    setStatusFilter("");
    setPage(1);
  };

  // Hiển thị loading
  if (loading && crafts.length === 0) {
    return <Loading />;
  }

  // ==============================
  // 10. GIAO DIỆN
  // ==============================

  return (
      <div className="admin-page admin-heritage-page mc-page">
        {/* TIÊU ĐỀ */}
        <div className="admin-page-heading">
          <div>
            <h1 className="mc-heading-reset">
              {isCreatePage
                  ? "Thêm nghề thủ công"
                  : isEditPage
                      ? "Cập nhật nghề thủ công"
                      : "Quản lý nghề thủ công"}
            </h1>

            <p
                className="mc-page-subtitle"
            >
              {isCreatePage
                  ? "Thêm thông tin về một nghề thủ công mới."
                  : isEditPage
                      ? "Chỉnh sửa thông tin và hình ảnh nghề thủ công."
                      : "Quản lý thông tin, danh mục và làng nghề liên quan."}
            </p>
          </div>

          <div
              className="mc-page-actions"
          >
            {isFormPage ? (
                <button
                    type="button"
                    className="btn-outline"
                    onClick={() => closeForm()}
                    disabled={saving}
                >
                  ← Quay lại danh sách
                </button>
            ) : (
                <>
                  <button
                      type="button"
                      className="btn-outline"
                      onClick={() => setShowDirectoryModal(true)}
                      disabled={saving}
                  >
                    <FolderTree size={17} />
                    Quản lý danh mục
                  </button>

                  <button
                      type="button"
                      className="btn-primary"
                      onClick={handleOpenCreate}
                      disabled={saving}
                  >
                    <Plus size={17} />
                    Thêm nghề
                  </button>
                </>
            )}
          </div>
        </div>

        {/* THỐNG KÊ TOÀN BỘ NGHỀ THỦ CÔNG */}
        {!isFormPage && (
            <>
              <div className="admin-stat-grid">
                <AdminStatCard label="Tổng số nghề" value={loading ? "…" : error && !crafts.length ? "—" : totalCrafts} icon={Hammer} selected={statusFilter === ""} onClick={() => { setStatusFilter(""); setPage(1); }} />
                <AdminStatCard label="Đang công khai" value={loading ? "…" : error && !crafts.length ? "—" : publishedCount} icon={Eye} tone="success" selected={statusFilter === "published"} onClick={() => { setStatusFilter("published"); setPage(1); }} />
                <AdminStatCard label="Chưa công khai" value={loading ? "…" : error && !crafts.length ? "—" : hiddenCount} icon={EyeOff} tone="neutral" selected={statusFilter === "hidden"} onClick={() => { setStatusFilter("hidden"); setPage(1); }} />
              </div>

              {/* TÌM KIẾM VÀ BỘ LỌC */}
              <div
                  className="admin-filter-card admin-heritage-filters"
              >
                <label htmlFor="craft-search" className="admin-search">
                  <Search
                      size={18}
                      color="var(--text-muted)"
                      className="mc-search-icon"
                  />
                  <input
                      id="craft-search"
                      aria-label="Tìm theo tên nghề thủ công"
                      placeholder="Tìm theo tên nghề thủ công..."
                      value={search}
                      onChange={changeFilter(setSearch)}
                  />
                </label>
                <div
                    className="mc-filter-grid"
                >
                  <div className="mc-filter-field">
                    <label
                        htmlFor="craft-filter-directory"
                        className="mc-filter-label"
                    >
                      Nhóm nghề
                    </label>
                    <AdminFilterPicker
                        id="craft-filter-directory"
                        label="Nhóm nghề"
                        value={directoryFilter}
                        allLabel="Tất cả nhóm nghề"
                        onChange={changeFilter(setDirectoryFilter)}
                        disabled={directoriesLoading || Boolean(directoryError)}
                        options={filterDirectories.map((item) => ({
                          value: getDirectoryId(item._id),
                          label: `${getDirectoryLabel(item)}${item.isActive ? "" : " (Đã ẩn)"}`,
                        }))}
                    />
                  </div>
                  <div className="mc-filter-field">
                    <label
                        htmlFor="craft-filter-village"
                        className="mc-filter-label"
                    >
                      Làng nghề
                    </label>
                    <AdminFilterPicker
                        id="craft-filter-village"
                        label="Làng nghề"
                        value={villageFilter}
                        allLabel="Tất cả làng nghề"
                        onChange={changeFilter(setVillageFilter)}
                        options={filterVillages.map((item) => ({
                          value: getDirectoryId(item._id),
                          label: item.name,
                        }))}
                    />
                  </div>
                  <div className="mc-filter-field">
                    <label
                        htmlFor="craft-filter-status"
                        className="mc-filter-label"
                    >
                      Trạng thái
                    </label>
                    <select
                        id="craft-filter-status"
                        value={statusFilter}
                        onChange={changeFilter(setStatusFilter)}
                        className="mc-control"
                    >
                      <option value="">Tất cả trạng thái</option>
                      <option value="published">Đang công khai</option>
                      <option value="hidden">Chưa công khai</option>
                    </select>
                  </div>
                  <button
                      type="button"
                      className="btn-outline mc-reset-filter"
                      onClick={resetFilters}
                      disabled={!hasFilters}
                  >
                    <RotateCcw size={15} /> Đặt lại bộ lọc
                  </button>
                </div>
              </div>
            </>
        )}
        {directoryError && (
            <div role="alert" className="alert-error mc-alert-spacing">
              {directoryError}{" "}
              <button
                  type="button"
                  className="btn-outline"
                  onClick={loadDirectories}
                  disabled={directoriesLoading}
              >
                <RotateCcw size={15} /> Tải lại nhóm nghề
              </button>
            </div>
        )}

        {/* THÔNG BÁO LỖI */}
        {error && (
            <div role="alert" className="alert-error mc-alert-spacing">
              {error}
            </div>
        )}

        {/* ==========================
                FORM THÊM / SỬA
            ========================== */}

        {isFormPage && showForm && (
            <form
                onSubmit={handleSave}
                className="form-card mc-craft-form"
            >
              <fieldset
                  disabled={saving}
                  className="mc-form-fieldset"
              >
                {/* TIÊU ĐỀ FORM */}
                <div
                    className="mc-form-heading"
                >
                  <h3 className="mc-heading-reset">
                    {editingId ? "Cập nhật nghề thủ công" : "Thêm nghề thủ công"}
                  </h3>

                  <button
                      type="button"
                      className="btn-icon"
                      onClick={closeForm}
                      aria-label="Đóng biểu mẫu"
                  >
                    <X size={17} />
                  </button>
                </div>

                {/* THÔNG TIN CƠ BẢN */}
                <div
                    className="mc-form-grid"
                >
                  {/* TÊN NGHỀ */}
                  <label
                      className="mc-field"
                  >
                    Tên nghề thủ công *
                    <input
                        className="mc-control"
                        required
                        maxLength={150}
                        placeholder="Nhập tên nghề thủ công..."
                        value={form.name}
                        onChange={(event) =>
                            setForm({
                              ...form,
                              name: event.target.value,
                            })
                        }
                    />
                  </label>

                  {/* SLUG */}
                  <label
                      className="mc-field"
                  >
                    Đường dẫn (tự động nếu để trống)
                    <input
                        className="mc-control"
                        placeholder="Tự động tạo từ tên nghề"
                        value={form.slug}
                        onChange={(event) =>
                            setForm({
                              ...form,
                              slug: event.target.value,
                            })
                        }
                    />
                  </label>

                  {/* NHÓM NGHỀ - có thể mở quản lý ngay từ biểu mẫu */}
                  <div className="mc-directory-field">
                    <label
                        htmlFor="craft-directory-select"
                        className="mc-field-label"
                    >
                      Nhóm nghề *
                    </label>
                    <DirectoryPicker
                        options={directoryOptions}
                        value={selectedDirectoryId}
                        selectedLabel={
                          directoriesLoading
                              ? "Đang tải nhóm nghề..."
                              : directoryError
                                  ? "Không thể tải nhóm nghề"
                                  : selectedDirectory
                                      ? getDirectoryLabel(selectedDirectory)
                                      : ""
                        }
                        getLabel={getDirectoryLabel}
                        disabled={
                            saving ||
                            directoriesLoading ||
                            Boolean(directoryError)
                        }
                        onChange={(id) => {
                          setForm((prev) => ({
                            ...prev,
                            directoryId: id
                          }));

                          setError("");
                        }}
                    />
                    {unavailableDirectory &&
                        !directoriesLoading &&
                        !directoryError && (
                            <small role="status" className="mc-directory-warning">
                              Nhóm đã chọn không còn khả dụng. Hãy chọn nhóm khác hoặc
                              khôi phục nhóm cũ trước khi lưu.
                            </small>
                        )}
                    <button
                        type="button"
                        className="btn-outline mc-manage-directory"
                        onClick={() => {
                          if (!savingRef.current) setShowDirectoryModal(true);
                        }}
                        disabled={saving}
                    >
                      <FolderTree size={15} /> Quản lý nhóm nghề
                    </button>
                  </div>
                </div>

                {/* ==========================
                        CHỌN NHIỀU LÀNG NGHỀ
                    ========================== */}

                <div
                    className="mc-village-section"
                >
                  <label
                      className="mc-village-title"
                  >
                    Làng nghề liên quan
                  </label>

                  {/* Ô TÌM KIẾM LÀNG NGHỀ */}
                  <div
                      className="mc-village-search"
                  >
                    <Search
                        size={17}
                        color="var(--text-muted)"
                        className="mc-village-search-icon"
                    />

                    <input
                        type="text"
                        placeholder="Tìm kiếm làng nghề..."
                        value={villageSearch}
                        onChange={(event) => setVillageSearch(event.target.value)}
                        className="mc-village-search-input"
                    />
                  </div>

                  {/* SỐ LƯỢNG ĐÃ CHỌN */}
                  <p
                      className="mc-village-count"
                  >
                    Đã chọn {form.villageIds.length} làng nghề
                  </p>

                  {/* DANH SÁCH LÀNG NGHỀ */}
                  <div
                      className="mc-village-options"
                  >
                    {filteredVillages.length > 0 ? (
                        filteredVillages.map((village) => {
                          const checked = form.villageIds.includes(village._id);

                          return (
                              <label
                                  key={village._id}
                                  className="mc-village-option"
                              >
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleVillage(village._id)}
                                />

                                <span>{village.name}</span>
                              </label>
                          );
                        })
                    ) : (
                        <p
                            className="mc-village-empty"
                        >
                          Không tìm thấy làng nghề.
                        </p>
                    )}
                  </div>

                  {/* CÁC LÀNG NGHỀ ĐÃ CHỌN */}
                  <div className="mc-village-selected">
                    <p
                        className="mc-village-selected-title"
                    >
                      Làng nghề đã chọn:
                    </p>

                    <div
                        className="mc-village-chips"
                    >
                      {selectedVillages.length > 0 ? (
                          selectedVillages.map((village) => (
                              <span
                                  key={village._id}
                                  className="mc-village-chip"
                              >
                        {village.name}

                                <button
                                    type="button"
                                    onClick={() => toggleVillage(village._id)}
                                    title="Bỏ chọn làng nghề"
                                    className="mc-village-remove"
                                >
                          <X size={14} />
                        </button>
                      </span>
                          ))
                      ) : (
                          <span
                              className="mc-village-none"
                          >
                      Chưa chọn làng nghề nào.
                    </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* MÔ TẢ NGHỀ */}
                <textarea
                    rows="3"
                    placeholder="Mô tả nghề thủ công"
                    value={form.description}
                    onChange={(event) =>
                        setForm({
                          ...form,
                          description: event.target.value,
                        })
                    }
                    className="mc-description"
                />

                {/* LỊCH SỬ NGHỀ */}
                <textarea
                    rows="3"
                    placeholder="Lịch sử hình thành và phát triển"
                    value={form.history}
                    onChange={(event) =>
                        setForm({
                          ...form,
                          history: event.target.value,
                        })
                    }
                    className="mc-history"
                />

                {/* NGUYÊN LIỆU VÀ CÔNG CỤ SỬ DỤNG */}
                <div
                    className="mc-repeat-grid"
                >
                  <CraftTextListEditor
                      field="materials"
                      title="Nguyên liệu"
                      singular="nguyên liệu"
                      placeholder="Ví dụ: Đất sét"
                      values={form.materials}
                      onChange={(materials) =>
                          setForm((prev) => ({ ...prev, materials }))
                      }
                  />
                  <CraftTextListEditor
                      field="tools"
                      title="Công cụ sử dụng"
                      singular="công cụ"
                      placeholder="Ví dụ: Bàn xoay"
                      values={form.tools}
                      onChange={(tools) => setForm((prev) => ({ ...prev, tools }))}
                  />
                </div>

                {/* QUY TRÌNH CHẾ TÁC */}
                <CraftProcessEditor
                    values={form.processSteps}
                    onChange={(processSteps) =>
                        setForm((prev) => ({ ...prev, processSteps }))
                    }
                />

                {/* NGUỒN TƯ LIỆU THAM KHẢO */}
                <div className="mc-process-wrap">
                  <CraftTextListEditor
                      field="source-references"
                      title="Nguồn tư liệu tham khảo"
                      singular="nguồn tư liệu"
                      placeholder="Ví dụ: Tên sách, bài viết hoặc https://..."
                      description="Nhập từng tên sách, bài viết, tài liệu hoặc đường dẫn website. Nếu muốn người dùng mở được liên kết, hãy nhập URL http:// hoặc https:// thành một mục riêng. Không bắt buộc."
                      max={30}
                      maxLength={2048}
                      values={form.sourceReferences}
                      onChange={(sourceReferences) =>
                          setForm((prev) => ({ ...prev, sourceReferences }))
                      }
                  />
                </div>

                {/* HÌNH ẢNH NGHỀ THỦ CÔNG */}
                <section
                    aria-labelledby="craft-image-heading"
                    className="mc-image-section"
                >
                  <div
                      className="mc-image-heading"
                  >
                    <h4 id="craft-image-heading" className="mc-heading-reset">
                      Hình ảnh nghề thủ công
                    </h4>
                    <span className="mc-count-text">
                  {form.images.length}/{MAX_CRAFT_IMAGES} ảnh
                </span>
                  </div>
                  <p
                      className="mc-image-help"
                  >
                    Ảnh đại diện sẽ hiển thị trên danh sách nghề. Chọn nhiều ảnh
                    JPG, PNG, WEBP hoặc GIF, tối đa 5 MB/ảnh.
                  </p>
                  <input
                      ref={imageInputRef}
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      aria-label="Chọn hình ảnh nghề thủ công"
                      onChange={handleChooseImages}
                      hidden
                  />
                  <div
                      className="mc-image-grid"
                  >
                    {form.images.map((image, index) => (
                        <div
                            key={index}
                            className="mc-image-card"
                        >
                          <CraftImagePreview image={image} index={index} />
                          <div
                              className="mc-image-actions"
                          >
                            {index === 0 ? (
                                <span
                                    className="mc-cover-label"
                                >
                          <Star size={14} fill="currentColor" /> Ảnh đại diện
                        </span>
                            ) : (
                                <button
                                    type="button"
                                    className="btn-outline mc-cover-button"
                                    onClick={() => makeCover(index)}
                                >
                                  <Star size={13} /> Đặt đại diện
                                </button>
                            )}
                            <button
                                type="button"
                                className="btn-icon mc-danger-text"
                                aria-label={`Bỏ ảnh ${index + 1}`}
                                title="Bỏ ảnh"
                                onClick={() => removeImage(index)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                    ))}
                    {form.images.length < MAX_CRAFT_IMAGES && (
                        <button
                            type="button"
                            onClick={() => imageInputRef.current?.click()}
                            className="mc-add-image"
                        >
                          <ImagePlus size={28} />
                          <strong className="mc-add-image-title">Thêm hình ảnh</strong>
                          <span className="mc-count-small">
                      Chọn ảnh từ máy
                    </span>
                        </button>
                    )}
                  </div>
                  {imageError && (
                      <p
                          role="alert"
                          className="mc-image-error"
                      >
                        {imageError}
                      </p>
                  )}
                  <p
                      className="mc-image-hint"
                  >
                    Ảnh mới được tải lên máy chủ khi bạn lưu biểu mẫu. Bỏ ảnh sẽ cập
                    nhật danh sách ảnh khi lưu.
                  </p>
                </section>

                {/* TRẠNG THÁI CÔNG KHAI */}
                <div
                    className="mc-publish-row"
                >
                  <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(event) =>
                          setForm({
                            ...form,
                            isPublished: event.target.checked,
                          })
                      }
                  />

                  <label>Cho phép công khai nghề thủ công</label>
                </div>

                {/* NÚT LƯU / HỦY */}
                <div
                    className="mc-form-actions"
                >
                  <button type="button" className="btn-outline" onClick={closeForm}>
                    Hủy
                  </button>

                  <button
                      type="submit"
                      className="btn-primary"
                      disabled={
                          saving ||
                          directoriesLoading ||
                          Boolean(directoryError) ||
                          unavailableDirectory
                      }
                  >
                    {saving
                        ? "Đang lưu..."
                        : isEditPage
                            ? "Lưu cập nhật"
                            : "Tạo nghề"}
                  </button>
                </div>
              </fieldset>
              {saving && (
                  <p
                      role="status"
                      className="mc-form-hint"
                  >
                    {saveProgress}
                  </p>
              )}
            </form>
        )}
        {!isFormPage && (
            <>
              {/* ==========================
                SỐ LƯỢNG VÀ XÓA BỘ LỌC
            ========================== */}

              <div
                  className="mc-table-summary"
              >
            <span>
              {loading
                  ? "Đang cập nhật..."
                  : `Tìm thấy ${filteredCrafts.length} / ${totalCrafts} nghề thủ công`}
            </span>

                <button
                    type="button"
                    className="btn-outline"
                    onClick={loadCrafts}
                    disabled={loading}
                >
                  <RotateCcw size={14} />
                  Tải lại danh sách
                </button>
              </div>

              {/* ==========================
                BẢNG DANH SÁCH NGHỀ
            ========================== */}

              <div
                  className="admin-table-wrapper admin-heritage-table-wrapper"
              >
                <table role="table" data-responsive-table="true" className="admin-table"
                >
                  <thead role="rowgroup">
                  <tr role="row"
                  >
                    <th role="columnheader" scope="col" className="mc-thumbnail-heading">
                      Hình ảnh
                    </th>

                    <th role="columnheader" scope="col">Tên nghề</th>

                    <th role="columnheader" scope="col">Danh mục</th>

                    <th role="columnheader" scope="col">Số làng nghề</th>

                    <th role="columnheader" scope="col">Trạng thái</th>

                    <th role="columnheader" scope="col">Thao tác</th>
                  </tr>
                  </thead>

                  <tbody role="rowgroup">
                  {paginatedCrafts.map((craft) => (
                      <tr role="row"
                          key={craft._id}
                      >
                        <td role="cell" data-label="Ảnh"
                            className="mc-thumbnail-cell"
                        >
                          <div className="mc-thumbnail-wrap">
                            <div
                                className="mc-thumbnail-border"
                            >
                              <CraftImagePreview
                                  image={
                                    Array.isArray(craft.images)
                                        ? craft.images.find(
                                        (image) =>
                                            typeof image === "string" && image.trim(),
                                    ) || ""
                                        : ""
                                  }
                                  index={0}
                              />
                            </div>
                            <span
                                className="mc-thumbnail-count"
                            >
                          {Array.isArray(craft.images) &&
                          craft.images.filter(
                              (image) =>
                                  typeof image === "string" && image.trim(),
                          ).length > 0
                              ? `${craft.images.filter((image) => typeof image === "string" && image.trim()).length} ảnh`
                              : "Chưa có ảnh"}
                        </span>
                          </div>
                        </td>

                        <td role="cell" data-label="Tên nghề"
                            className="mc-craft-name"
                        >
                          {craft.name}
                        </td>

                        <td role="cell" data-label="Danh mục">
                          {(() => {
                            const directory = directoryById.get(
                                getDirectoryId(craft.directoryId),
                            );
                            return directory
                                ? getDirectoryLabel(directory)
                                : craft.directoryId?.name || "—";
                          })()}
                        </td>

                        <td role="cell" data-label="Số làng nghề">
                          {craft.villageIds?.length || 0}
                        </td>

                        <td role="cell" data-label="Trạng thái">
                          <span className={`admin-publication-badge ${craft.isPublished ? "is-published" : ""}`}>{craft.isPublished ? "Đang công khai" : "Đang ẩn"}</span>
                        </td>

                        <td role="cell" data-label="Thao tác" data-mobile-wide="true">
                          <div
                              className="mc-table-actions"
                          >
                            {/* SỬA */}
                            <button
                                type="button"
                                className="btn-outline"
                                onClick={() => handleEdit(craft)}
                                disabled={saving}
                            >
                              <Pencil size={14} />
                              Sửa
                            </button>

                            {/* ẨN / CÔNG KHAI */}
                            <button
                                type="button"
                                className="btn-outline"
                                disabled={saving}
                                onClick={() => handleTogglePublished(craft)}
                            >
                              {craft.isPublished ? "Ẩn" : "Công khai"}
                            </button>

                            {/* XÓA */}
                            <button
                                type="button"
                                className="btn-outline mc-delete-button"
                                disabled={saving}
                                onClick={() => handleDelete(craft)}
                            >
                              <Trash2 size={14} />
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                  ))}
                  </tbody>
                </table>

                {/* KHÔNG CÓ DỮ LIỆU */}
                {!loading && filteredCrafts.length === 0 && (
                    <p
                        className="mc-table-empty"
                    >
                      {hasFilters
                          ? "Không tìm thấy nghề thủ công phù hợp với bộ lọc."
                          : "Chưa có nghề thủ công nào."}
                    </p>
                )}
              </div>

              {/* PHÂN TRANG DANH SÁCH NGHỀ */}
              <div className="admin-pagination admin-heritage-pagination">
                <div
                    className="mc-pagination-summary"
                >
              <span aria-live="polite">
                {filteredCrafts.length
                    ? `Hiển thị ${startIndex + 1}–${Math.min(startIndex + pageSize, filteredCrafts.length)} / ${filteredCrafts.length} nghề`
                    : "Hiển thị 0 nghề"}
              </span>
                  <label htmlFor="craft-page-size">Số nghề/trang</label>
                  <select
                      id="craft-page-size"
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
                        setPage(1);
                      }}
                      className="mc-control mc-page-size"
                  >
                    {[5, 10, 20, 50].map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                    ))}
                  </select>
                </div>
                {filteredCrafts.length > 0 && (
                    <nav
                        className="admin-pagination-buttons mc-pagination-buttons" aria-label="Phân trang nghề thủ công"
                    >
                      <button
                          type="button"
                          className="btn-outline"
                          aria-label="Trang trước"
                          disabled={currentPage === 1}
                          onClick={() => setPage(currentPage - 1)}
                      >
                        <ChevronLeft size={16} />
                      </button>
                      {visiblePageNumbers[0] > 1 && (
                          <>
                            <button
                                type="button"
                                className="btn-outline"
                                onClick={() => setPage(1)}
                            >
                              1
                            </button>
                            {visiblePageNumbers[0] > 2 && <span>…</span>}
                          </>
                      )}
                      {visiblePageNumbers.map((number) => (
                          <button
                              key={number}
                              type="button"
                              className={
                                number === currentPage ? "btn-primary" : "btn-outline"
                              }
                              aria-current={number === currentPage ? "page" : undefined}
                              aria-label={`Trang ${number}`}
                              onClick={() => setPage(number)}
                          >
                            {number}
                          </button>
                      ))}
                      {visiblePageNumbers[visiblePageNumbers.length - 1] <
                          totalPages && (
                              <>
                                {visiblePageNumbers[visiblePageNumbers.length - 1] <
                                    totalPages - 1 && <span>…</span>}
                                <button
                                    type="button"
                                    className="btn-outline"
                                    onClick={() => setPage(totalPages)}
                                >
                                  {totalPages}
                                </button>
                              </>
                          )}
                      <button
                          type="button"
                          className="btn-outline"
                          aria-label="Trang tiếp theo"
                          disabled={currentPage === totalPages}
                          onClick={() => setPage(currentPage + 1)}
                      >
                        <ChevronRight size={16} />
                      </button>
                    </nav>
                )}
              </div>
            </>
        )}
        {/* Quản lý danh mục trong cùng trang, không làm mất dữ liệu form. */}
        {showDirectoryModal && (
            <CraftDirectoryModal onClose={closeDirectoryModal} />
        )}

        {/* ==========================
                HỘP THOẠI XÁC NHẬN XÓA
            ========================== */}
        {craftToDelete && (
            <div
                ref={deleteOverlayRef}
                onClick={closeDelete}
                className="mc-delete-overlay"
            >
              <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="delete-dialog-title"
                  onClick={(event) => event.stopPropagation()}
                  className="mc-delete-dialog"
              >
                <div
                    className="mc-delete-icon"
                >
                  <Trash2 size={29} />
                </div>

                <h2
                    id="delete-dialog-title"
                    className="mc-delete-title"
                >
                  Xác nhận xóa nghề thủ công?
                </h2>

                <p
                    className="mc-delete-description"
                >
                  Bạn có chắc chắn muốn xóa nghề:
                </p>

                <p
                    className="mc-delete-name"
                >
                  “{craftToDelete.name}”
                </p>

                <p
                    className="mc-delete-warning"
                >
                  Hãy kiểm tra kỹ trước khi xác nhận thao tác này.
                </p>

                <div
                    className="mc-delete-actions"
                >
                  <button
                      type="button"
                      className="btn-outline mc-delete-cancel"
                      onClick={closeDelete}
                      disabled={deleteBusy}
                  >
                    Hủy
                  </button>

                  <button
                      type="button"
                      onClick={confirmDelete}
                      disabled={deleteBusy}
                      className="mc-delete-confirm"
                  >
                    <Trash2 size={15} />
                    Xác nhận xóa
                  </button>
                </div>
              </div>
            </div>
        )}
      </div>
  );
}
