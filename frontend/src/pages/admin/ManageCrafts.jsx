import TranslationFields from "../../components/heritage/TranslationFields";
import { translationFormData, prepareTranslationForm, heritageSearchText, updateTranslatedSteps } from "../../i18n/heritageData";
import { apiErrorInfo, translateApiError, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import RichTextEditor from "../../components/richtext/RichTextEditor";
import { plainRichText, MAX_RICH_TEXT } from "../../components/richtext/richText";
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
    throw new Error(uiI18n.t("admin:manageCrafts.theServerDidNotReturnAnImageUrl"));
  }
  const url = new URL(
      data.url,
      new URL(api.defaults.baseURL, window.location.origin),
  );
  if (!url.pathname.startsWith("/uploads/")) {
    throw new Error(uiI18n.t("admin:manageCrafts.theReturnedImageUrlIsInvalid"));
  }
  // Lưu đường dẫn tương đối để không gắn cứng localhost vào dữ liệu MongoDB.
  return url.pathname;
}

function CraftImagePreview({ image, index }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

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
                alt={tUI("admin:manageCrafts.craftImageV1", { v1: index + 1 })}
                onError={() => setBroken(true)}
                className="mc-image-preview-img"
            />
        ) : (
            <ImageOff
                size={28}
                color="var(--text-muted-92765e)"
                aria-label={tUI("admin:manageCrafts.noPreviewAvailable")}
            />
        )}
      </div>
  );
}

// Validation dùng chung giữa giao diện và xử lý lưu.
const hasText = value => Boolean(String(value ?? "").replace(/[\u200B-\u200D\uFEFF]/g, "").trim());
const textListInvalid = (items, max = Infinity, maxLength = Infinity) =>
    !Array.isArray(items) || !items.length || items.length > max ||
    items.some(item => !hasText(item) || String(item).trim().length > maxLength);
const stepTitleInvalid = step => !hasText(step.title) || step.title.trim().length > 150;
const stepDescriptionInvalid = step => !hasText(step.description) || step.description.length > 20000;
const validDraftImage = image => typeof image === "string"
    ? Boolean(craftImageUrl(image))
    : Boolean(image && IMAGE_TYPES.has(image.type) && image.size > 0 && image.size <= MAX_IMAGE_BYTES);
function InlineFieldError({ message }) {
  return message ? <small className="cr-inline-field-error" role="alert">{message}</small> : null;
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
                               showErrors = false,
                             }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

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
            {tUI("admin:manageCrafts.entries")}
        </span>
        </div>
        <p
            className="mc-repeat-help"
        >
          {description ||
              tUI("admin:manageCrafts.enterEachV1UsedInTheCraft", { v1: singular })}
        </p>
        <div
            className="mc-repeat-list"
        >
          {items.map((item, index) => (
              <div
                  key={index}
                  className="mc-repeat-row"
              >
                <div className="mc-repeat-field">
                  <input
                      type="text"
                      aria-invalid={showErrors && (!hasText(item) || item.trim().length > (maxLength ?? Infinity))}
                      aria-label={`${title} ${index + 1}`}
                      placeholder={placeholder}
                      maxLength={maxLength}
                      value={item}
                      onChange={(event) => updateItem(index, event.target.value)}
                      className="mc-control mc-repeat-input"
                  />
                  <InlineFieldError message={showErrors && (!hasText(item) || item.trim().length > (maxLength ?? Infinity)) ? tUI("admin:craftRequired.listItem", { field: singular, index: index + 1 }) : ""} />
                </div>
                <button
                    type="button"
                    className="btn-outline mc-remove-item"
                    aria-label={uiI18n.t("admin:manageCrafts.removeV1V2", { v1: singular, v2: index + 1 })}
                    title={uiI18n.t("admin:manageCrafts.removeV1", { v1: singular })}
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
                {tUI("admin:manageCrafts.notAvailable")}{" "}{singular}{" "}{tUI("admin:manageCrafts.yet")}
              </p>
          )}
        </div>
        <InlineFieldError message={showErrors && (!items.length || items.length > max) ? tUI("admin:craftRequired.listRequired", { field: title }) : ""} />
        <button
            type="button"
            className="btn-outline mc-add-item"
            onClick={addItem}
            disabled={items.length >= max}
        >
          <Plus size={15} />{" "}{tUI("admin:manageCrafts.add")}{" "}{singular}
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

// Mỗi bước bắt buộc có tên, mô tả, ảnh; thứ tự lấy theo vị trí trong form.
function CraftProcessEditor({ values, onChange, showErrors }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const steps = Array.isArray(values) ? values : [];
  const [stepImageError, setStepImageError] = useState(null);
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
    setStepImageError(null);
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
      setStepImageError({ index, message: uiI18n.t("admin:manageCrafts.stepV1OnlyJpgPngWebpOrGifUpTo", { v1: index + 1 }) });
      return;
    }
    setStepImageError(null);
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
            {tUI("admin:manageContributions.craftingProcess")}
          </h4>
          <span className="mc-count-text">
          {steps.length}/{MAX_PROCESS_STEPS}{" "}{tUI("admin:manageCrafts.steps")}
        </span>
        </div>
        <p
            className="mc-process-help"
        >
          {tUI("admin:craftRequired.stepsHelp")}
        </p>
        {steps.length === 0 && (
            <p className="mc-muted-text">
              {tUI("admin:manageCrafts.noCraftingStepsYet")}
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
                  <strong>{uiI18n.t("admin:manageCrafts.step")}{" "}{index + 1}</strong>
                  <div className="mc-process-actions">
                    <button
                        type="button"
                        className="btn-outline"
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                        aria-label={uiI18n.t("admin:manageCrafts.moveStepV1Up", { v1: index + 1 })}
                    >
                      {uiI18n.t("admin:manageCrafts.up")}
                    </button>
                    <button
                        type="button"
                        className="btn-outline"
                        disabled={index === steps.length - 1}
                        onClick={() => move(index, 1)}
                        aria-label={uiI18n.t("admin:manageCrafts.moveStepV1Down", { v1: index + 1 })}
                    >
                      {uiI18n.t("admin:manageCrafts.down")}
                    </button>
                    <button
                        type="button"
                        className="btn-outline mc-danger-text"
                        onClick={() => {
                          onChange(steps.filter((_, i) => i !== index));
                          setStepImageError(null);
                        }}
                    >
                      <Trash2 size={15} />{" "}{uiI18n.t("admin:manageCrafts.removeStep")}
                    </button>
                  </div>
                </div>
                <label
                    className="mc-field"
                >
                  {uiI18n.t("admin:manageCrafts.stepName")}
                  <input
                      className="mc-control"
                      aria-invalid={showErrors && stepTitleInvalid(step)}
                      required
                      maxLength={150}
                      value={step.title}
                      placeholder={uiI18n.t("admin:manageCrafts.eGPrepareMaterials")}
                      onChange={(event) =>
                          update(index, { title: event.target.value })
                      }
                  />
                  {showErrors && stepTitleInvalid(step) && <small className="cr-inline-field-error" role="alert">{tUI("admin:manageCrafts.enterTheNameOfCraftingStepV1", { v1: index + 1 })}</small>}
                </label>
                <label
                    className="mc-field"
                >
                  {uiI18n.t("admin:manageCrafts.stepDescription")}
                  <textarea
                      rows={3}
                      maxLength={20000}
                      aria-invalid={showErrors && stepDescriptionInvalid(step)}
                      value={step.description}
                      placeholder={uiI18n.t("admin:manageCrafts.describeHowToCompleteThisStep")}
                      onChange={(event) =>
                          update(index, { description: event.target.value })
                      }
                      className="mc-control mc-process-textarea"
                  />
                  <InlineFieldError message={showErrors && stepDescriptionInvalid(step) ? tUI("admin:craftRequired.stepDescription") : ""} />
                </label>
                <label
                    className="mc-field"
                >
                  {tUI("admin:craftRequired.stepImageLabel")}
                  <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(event) => chooseImage(index, event)}
                      aria-invalid={showErrors && !validDraftImage(step.imageUrl)}
                      className="mc-file-input"
                  />
                  <InlineFieldError message={stepImageError?.index === index ? stepImageError.message : showErrors && !validDraftImage(step.imageUrl) ? tUI("admin:craftRequired.stepImage") : ""} />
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
                            setStepImageError(null);
                          }}
                      >
                        <Trash2 size={15} />{" "}{uiI18n.t("admin:manageCrafts.removeImage")}
                      </button>
                    </div>
                )}
              </div>
          ))}
        </div>
        <InlineFieldError message={showErrors && (!steps.length || steps.length > MAX_PROCESS_STEPS) ? tUI("admin:craftRequired.steps") : ""} />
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
          <Plus size={15} />{" "}{tUI("admin:manageCrafts.addStep")}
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
                           disabled,
                           invalid = false
                         }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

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
            aria-invalid={invalid}
            onClick={() => {
              setOpen(!open);
              setSearch("");
            }}
            className="mc-control mc-directory-trigger"
        >
                <span className="mc-directory-label">
                    {selectedLabel || tUI("admin:manageCrafts.selectCraftGroup")}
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
                  aria-label={tUI("admin:manageCraftDirectories.findCraftGroups")}
                  placeholder={tUI("admin:manageCrafts.searchCraftGroups")}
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
                      {tUI("admin:manageCrafts.noCraftGroupsFound")}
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
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const isOpen = open && !disabled;
  const selected = options.find((item) => item.value === value);
  const selectedLabel = selected?.label || (value ? tUI("admin:manageArtifacts.selectionUnavailable") : allLabel);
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
              <div className="mc-directory-options" role="group" aria-label={tUI("admin:manageArtifacts.v1List", { v1: label.toLowerCase() })}>
                {filtered.length ? filtered.map(renderOption) : (
                    <p className="mc-directory-empty" role="status">
                      {tUI("admin:manageArtifacts.notFound")}{" "}{label.toLowerCase()}.
                    </p>
                )}
              </div>
            </div>
        )}
      </div>
  );
}

export default function ManageCrafts({ mode = "list" }) {
  useTranslation(["admin", "common", "auth", "navbar"]);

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
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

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
  const [showFieldErrors, setShowFieldErrors] = useState(false);

  const [search, setSearch] = useState("");
  const [directoryFilter, setDirectoryFilter] = useState("");
  const [villageFilter, setVillageFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [villageSearch, setVillageSearch] = useState("");

  const [loading, setLoading] = useState(!isCreatePage);
  const [showForm, setShowForm] = useState(isCreatePage);
  const [error, setError] = useApiErrorState("");
  const [craftToDelete, setCraftToDelete] = useState(null);
  const deleteOverlayRef = useRef(null);
  const exitDelete = useModalExit(deleteOverlayRef);
  const deleteBusyRef = useRef(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const finishDelete = () => exitDelete(() => setCraftToDelete(null));
  const closeDelete = () => { if (!deleteBusyRef.current) finishDelete(); };
  const [showDirectoryModal, setShowDirectoryModal] = useState(false);
  const [directoriesLoading, setDirectoriesLoading] = useState(true);
  const [directoryError, setDirectoryError] = useApiErrorState("");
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
        throw new Error(uiI18n.t("admin:manageCrafts.invalidCraftData"));
      }

      setCrafts(data);

      // Nếu đang truy cập trang cập nhật
      if (isEditPage) {
        // Tìm nghề theo ID trên URL
        const craft = data.find((item) => String(item._id) === editingId);

        if (!craft) {
          setError(uiI18n.t("admin:manageCrafts.craftNotFound"));
          return;
        }

        // Đưa dữ liệu lên biểu mẫu
        populateEditForm(craft);
      }
    } catch (err) {
      setError(
          apiErrorInfo(err, "", "admin:manageCrafts.unableToLoadCraftData"),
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
      if (!Array.isArray(data)) throw new Error(uiI18n.t("admin:manageCraftDirectories.invalidData"));
      setDirectories(data);
    } catch (err) {
      setDirectoryError(
          apiErrorInfo(err, "", "admin:manageCrafts.unableToLoadCraftGroupsTryReloading"),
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
              apiErrorInfo(err, "", "admin:manageCrafts.unableToLoadTheVillageList"),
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
    setShowFieldErrors(false);

    navigate("/admin/crafts", {
      replace: true,
    });
  };

  // Mở biểu mẫu thêm mới
  // Chuyển sang trang thêm nghề thủ công
  const handleOpenCreate = () => {
    if (savingRef.current) return;
    setShowFieldErrors(false);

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

  const missingVillageIds = form.villageIds.filter(id => !villages.some(village => String(village._id) === String(id)));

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

  // Slug không bắt buộc: tự tạo từ tên nghề nếu để trống.
  const effectiveSlug = form.slug.trim() || createSlug(form.name);
  const fieldErrors = {
    name: !hasText(form.name) || form.name.trim().length > 150 ? tUI("admin:craftRequired.name") : "",
    directory: !form.directoryId ? tUI("admin:manageCrafts.selectACraftCategory") : unavailableDirectory ? tUI("admin:manageCrafts.theSelectedCraftGroupIsNoLongerAvailableSelectAnother") : "",
    villages: !form.villageIds.length || missingVillageIds.length ? tUI("admin:craftRequired.villages") : "",
    description: !plainRichText(form.description) || form.description.length > MAX_RICH_TEXT ? tUI("admin:craftRequired.richText") : "",
    history: !plainRichText(form.history) || form.history.length > MAX_RICH_TEXT ? tUI("admin:craftRequired.richText") : "",
    materials: textListInvalid(form.materials),
    tools: textListInvalid(form.tools),
    sources: textListInvalid(form.sourceReferences, 30, 2048),
    steps: !form.processSteps.length || form.processSteps.length > MAX_PROCESS_STEPS || form.processSteps.some(step => stepTitleInvalid(step) || stepDescriptionInvalid(step) || !validDraftImage(step.imageUrl)),
    images: !form.images.length || form.images.length > MAX_CRAFT_IMAGES || form.images.some(image => !validDraftImage(image)) ? tUI("admin:craftRequired.images") : "",
  };
  const visibleError = key => showFieldErrors ? fieldErrors[key] : "";

  const handleChooseImages = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (savingRef.current || !files.length) return;
    const messages = [];
    const valid = [];
    let remaining = Math.max(0, MAX_CRAFT_IMAGES - form.images.length);
    for (const file of files) {
      if (!IMAGE_TYPES.has(file.type)) {
        messages.push(uiI18n.t("admin:manageCrafts.v1OnlyJpgPngWebpOrGifIsAccepted", { v1: file.name }));
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES || file.size === 0) {
        messages.push(
            uiI18n.t("admin:manageCrafts.v1FileSizeMustBeGreaterThan0AndNo", { v1: file.name }),
        );
        continue;
      }
      if (remaining === 0) {
        messages.push(uiI18n.t("admin:manageCrafts.selectNoMoreThanV1Images", { v1: MAX_CRAFT_IMAGES }));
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
    setShowFieldErrors(true);
    setError("");
    setImageError("");
    if (Object.values(fieldErrors).some(Boolean)) return;
    if (directoriesLoading || directoryError) {
      setError(uiI18n.t("admin:manageCrafts.reloadTheCraftGroupsBeforeSaving"));
      return;
    }
    const sourceReferences = cleanCraftTextList(form.sourceReferences);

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
    const payload = prepareTranslationForm("Craft", form, tUI);
    if (!payload) return;
    const data = {
      ...payload,
      name: form.name.trim(),
      slug: effectiveSlug,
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
        setSaveProgress(uiI18n.t("admin:manageCrafts.uploadingImageV1V2", { v1: uploaded + 1, v2: pending }));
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
        setSaveProgress(uiI18n.t("admin:manageCrafts.uploadingIllustrationForStepV1", { v1: index + 1 }));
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
      setSaveProgress(uiI18n.t("admin:manageCrafts.savingCraft"));
      data.images = images;
      data.processSteps = steps;
      if (isEditPage) {
        // Cập nhật nghề thủ công
        await craftService.update(editingId, data);
      } else {
        // Thêm nghề thủ công
        await craftService.create(data);
      }

      showToast({ title: isEditPage ? uiI18n.t("admin:manageCrafts.craftUpdatedSuccessfully") : uiI18n.t("admin:manageCrafts.craftAddedSuccessfully") });
      // Quay lại trang danh sách sau khi lưu thành công
      closeForm(true);
    } catch (err) {
      const message =
          translateApiError(err, "", "admin:manageCrafts.unableToSaveCraft");
      if (uploading) setImageError(uiI18n.t("admin:manageCrafts.unableToUploadImageV1", { v1: message }));
      setError(apiErrorInfo(err, "", "admin:manageCrafts.unableToSaveCraft"));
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
    setShowFieldErrors(false);
    setImageError("");

    const sortedSteps = readCraftSteps(craft.processSteps);
    const translation = translationFormData("Craft", craft);
    // EN đi cùng từng bước nếu dữ liệu cũ chưa được sắp theo order.
    const orderedIndices = (craft.processSteps || []).map((step, index) => ({step, index}))
        .filter(({step}) => step && typeof step === "object")
        .sort((a,b) => (Number(a.step.order)||0) - (Number(b.step.order)||0) || a.index-b.index);
    translation.translations.en.processSteps = orderedIndices.map(({index}) =>
        translation.translationOriginal.en.processSteps[index] || {title:"",description:""});
    setForm({
      ...translation,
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

      processSteps: sortedSteps,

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
      showToast({ title: uiI18n.t("admin:manageCrafts.craftDeleted") });

      // Đóng hộp thoại xác nhận sau animation
      finishDelete();

      // Tải lại danh sách sau khi xóa
      await loadCrafts();
    } catch (err) {
      showToast({ type: "warning", title: translateApiError(err, "", "admin:manageCrafts.unableToDeleteCraft") });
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
      showToast({ title: craft.isPublished ? uiI18n.t("admin:manageCrafts.craftHidden") : uiI18n.t("admin:manageCrafts.craftPublished") });

      await loadCrafts();
    } catch (err) {
      showToast({ type: "warning", title: translateApiError(err, "", "admin:manageCrafts.unableToChangeCraftStatus") });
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
    const matchesSearch = normalizeSearch(heritageSearchText(craft)).includes(keyword);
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
                  ? tUI("admin:manageCrafts.addCraft")
                  : isEditPage
                      ? tUI("admin:manageCrafts.updateCraft")
                      : tUI("admin:manageCrafts.manageCrafts")}
            </h1>

            <p
                className="mc-page-subtitle"
            >
              {isCreatePage
                  ? tUI("admin:manageCrafts.addInformationAboutANewTraditionalCraft")
                  : isEditPage
                      ? tUI("admin:manageCrafts.editCraftInformationAndImages")
                      : tUI("admin:manageCrafts.manageInformationCategoriesAndRelatedVillages")}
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
                  {tUI("admin:manageCrafts.backToList")}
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
                    {tUI("admin:manageCrafts.manageCategories")}
                  </button>

                  <button
                      type="button"
                      className="btn-primary"
                      onClick={handleOpenCreate}
                      disabled={saving}
                  >
                    <Plus size={17} />
                    {tUI("admin:manageCrafts.addCraft_850aa")}
                  </button>
                </>
            )}
          </div>
        </div>

        {/* THỐNG KÊ TOÀN BỘ NGHỀ THỦ CÔNG */}
        {!isFormPage && (
            <>
              <div className="admin-stat-grid">
                <AdminStatCard label={tUI("admin:manageCrafts.totalCrafts")} value={loading ? "…" : error && !crafts.length ? "—" : totalCrafts} icon={Hammer} selected={statusFilter === ""} onClick={() => { setStatusFilter(""); setPage(1); }} />
                <AdminStatCard label={tUI("admin:manageArtifacts.published_f9887")} value={loading ? "…" : error && !crafts.length ? "—" : publishedCount} icon={Eye} tone="success" selected={statusFilter === "published"} onClick={() => { setStatusFilter("published"); setPage(1); }} />
                <AdminStatCard label={tUI("admin:manageArtifacts.unpublished")} value={loading ? "…" : error && !crafts.length ? "—" : hiddenCount} icon={EyeOff} tone="neutral" selected={statusFilter === "hidden"} onClick={() => { setStatusFilter("hidden"); setPage(1); }} />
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
                      aria-label={tUI("admin:manageCrafts.searchByCraftName")}
                      placeholder={tUI("admin:manageCrafts.searchByCraftName_4427e")}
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
                      {tUI("admin:manageContributions.craftGroup")}
                    </label>
                    <AdminFilterPicker
                        id="craft-filter-directory"
                        label={tUI("admin:manageContributions.craftGroup")}
                        value={directoryFilter}
                        allLabel={tUI("admin:manageCrafts.allCraftGroups")}
                        onChange={changeFilter(setDirectoryFilter)}
                        disabled={directoriesLoading || Boolean(directoryError)}
                        options={filterDirectories.map((item) => ({
                          value: getDirectoryId(item._id),
                          label: `${getDirectoryLabel(item)}${item.isActive ? "" : uiI18n.t("admin:manageArtifacts.hidden_b0341")}`,
                        }))}
                    />
                  </div>
                  <div className="mc-filter-field">
                    <label
                        htmlFor="craft-filter-village"
                        className="mc-filter-label"
                    >
                      {tUI("navbar:villages")}
                    </label>
                    <AdminFilterPicker
                        id="craft-filter-village"
                        label={tUI("navbar:villages")}
                        value={villageFilter}
                        allLabel={tUI("admin:manageArtifacts.allCraftVillages")}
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
                      {tUI("admin:manageArtifacts.status")}
                    </label>
                    <select
                        id="craft-filter-status"
                        value={statusFilter}
                        onChange={changeFilter(setStatusFilter)}
                        className="mc-control"
                    >
                      <option value="">{tUI("admin:manageArtifacts.allStatuses")}</option>
                      <option value="published">{tUI("admin:manageArtifacts.published_f9887")}</option>
                      <option value="hidden">{tUI("admin:manageArtifacts.unpublished")}</option>
                    </select>
                  </div>
                  <button
                      type="button"
                      className="btn-outline mc-reset-filter"
                      onClick={resetFilters}
                      disabled={!hasFilters}
                  >
                    <RotateCcw size={15} />{" "}{tUI("admin:manageArtifacts.resetFilters")}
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
                <RotateCcw size={15} />{" "}{tUI("admin:manageCrafts.reloadCraftGroups")}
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
                noValidate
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
                    {editingId ? tUI("admin:manageCrafts.updateCraft") : tUI("admin:manageCrafts.addCraft")}
                  </h3>

                  <button
                      type="button"
                      className="btn-icon"
                      onClick={closeForm}
                      aria-label={tUI("admin:manageCraftDirectories.closeForm")}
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
                    {tUI("admin:manageCrafts.craftName")}
                    <input
                        className="mc-control"
                        required
                        aria-invalid={Boolean(visibleError("name"))}
                        maxLength={150}
                        placeholder={tUI("admin:manageCrafts.enterCraftName")}
                        value={form.name}
                        onChange={(event) =>
                            setForm({
                              ...form,
                              name: event.target.value,
                            })
                        }
                    />
                    <InlineFieldError message={visibleError("name")} />
                  </label>

                  {/* SLUG */}
                  <label
                      className="mc-field"
                  >
                    {tUI("admin:manageCrafts.slugGeneratedIfBlank")}
                    <input
                        className="mc-control"
                        placeholder={createSlug(form.name) || tUI("admin:manageCrafts.generatedFromTheCraftName")}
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
                      {tUI("admin:manageCrafts.craftGroup")}
                    </label>
                    <DirectoryPicker
                        options={directoryOptions}
                        invalid={Boolean(visibleError("directory"))}
                        value={selectedDirectoryId}
                        selectedLabel={
                          directoriesLoading
                              ? tUI("admin:manageCrafts.loadingCraftGroups")
                              : directoryError
                                  ? tUI("admin:manageCrafts.unableToLoadCraftGroups")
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
                    <InlineFieldError message={visibleError("directory")} />
                    {unavailableDirectory && !showFieldErrors &&
                        !directoriesLoading &&
                        !directoryError && (
                            <small role="status" className="mc-directory-warning">
                              {tUI("admin:manageCrafts.theSelectedGroupIsUnavailableSelectAnotherGroupOrRestore")}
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
                      <FolderTree size={15} />{" "}{tUI("admin:manageCrafts.manageCraftGroups")}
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
                    {tUI("admin:manageContributions.relatedCraftVillage")}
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
                        placeholder={tUI("admin:manageCrafts.searchCraftVillages")}
                        value={villageSearch}
                        onChange={(event) => setVillageSearch(event.target.value)}
                        className="mc-village-search-input"
                    />
                  </div>

                  {/* SỐ LƯỢNG ĐÃ CHỌN */}
                  <p
                      className="mc-village-count"
                  >
                    {tUI("admin:manageCrafts.selected")}{" "}{form.villageIds.length}{" "}{tUI("common:items.village")}
                  </p>

                  {/* DANH SÁCH LÀNG NGHỀ */}
                  <div
                      className="mc-village-options"
                      aria-invalid={Boolean(visibleError("villages"))}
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
                          {tUI("admin:manageCrafts.noCraftVillagesFound")}
                        </p>
                    )}
                  </div>

                  <InlineFieldError message={visibleError("villages")} />
                  {/* CÁC LÀNG NGHỀ ĐÃ CHỌN */}
                  <div className="mc-village-selected">
                    <p
                        className="mc-village-selected-title"
                    >
                      {tUI("admin:manageCrafts.selectedVillages")}
                    </p>

                    <div
                        className="mc-village-chips"
                    >
                      {missingVillageIds.map(id => <span key={id} className="mc-village-chip">
                        {tUI("admin:craftRequired.missingVillage")} ({id})
                        <button type="button" className="mc-village-remove" onClick={() => toggleVillage(id)} aria-label={tUI("admin:manageCrafts.deselectVillage")}><X size={14}/></button>
                      </span>)}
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
                                    title={uiI18n.t("admin:manageCrafts.deselectVillage")}
                                    className="mc-village-remove"
                                >
                          <X size={14} />
                        </button>
                      </span>
                          ))
                      ) : !missingVillageIds.length && (
                          <span
                              className="mc-village-none"
                          >
                      {tUI("admin:manageCrafts.noVillageSelected")}
                    </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* MÔ TẢ NGHỀ */}
                <div className="mc-description" aria-invalid={Boolean(visibleError("description"))}><strong>{tUI("admin:manageCrafts.craftDescription")}</strong><RichTextEditor label={tUI("admin:manageCrafts.craftDescription")} value={form.description} disabled={saving} onChange={html => setForm(prev => ({ ...prev, description: html }))} /><InlineFieldError message={visibleError("description")} /></div>

                {/* LỊCH SỬ NGHỀ */}
                <div className="mc-history" aria-invalid={Boolean(visibleError("history"))}><strong>{tUI("admin:manageCrafts.originsAndDevelopment")}</strong><RichTextEditor label={tUI("admin:manageCrafts.originsAndDevelopment")} value={form.history} disabled={saving} onChange={html => setForm(prev => ({ ...prev, history: html }))} /><InlineFieldError message={visibleError("history")} /></div>

                {/* NGUYÊN LIỆU VÀ CÔNG CỤ SỬ DỤNG */}
                <div
                    className="mc-repeat-grid"
                >
                  <CraftTextListEditor
                      field="materials"
                      showErrors={showFieldErrors}
                      title={tUI("admin:manageArtifacts.materials")}
                      singular={tUI("admin:manageCrafts.material")}
                      placeholder={tUI("admin:manageCrafts.eGClay")}
                      values={form.materials}
                      onChange={(materials) =>
                          setForm((prev) => ({ ...prev, materials }))
                      }
                  />
                  <CraftTextListEditor
                      field="tools"
                      showErrors={showFieldErrors}
                      title={tUI("admin:manageCrafts.toolsUsed")}
                      singular={tUI("admin:manageCrafts.tool")}
                      placeholder={tUI("admin:manageCrafts.eGPotteryWheel")}
                      values={form.tools}
                      onChange={(tools) => setForm((prev) => ({ ...prev, tools }))}
                  />
                </div>

                {/* QUY TRÌNH CHẾ TÁC */}
                <CraftProcessEditor
                    values={form.processSteps}
                    showErrors={showFieldErrors}
                    onChange={(processSteps) =>
                        setForm((prev) => updateTranslatedSteps(prev, processSteps))
                    }
                />

                {/* NGUỒN TƯ LIỆU THAM KHẢO */}
                <div className="mc-process-wrap">
                  <CraftTextListEditor
                      field="source-references"
                      showErrors={showFieldErrors}
                      title={tUI("admin:manageCrafts.references")}
                      singular={tUI("admin:manageCrafts.reference")}
                      placeholder={tUI("admin:manageCrafts.eGBookTitleArticleOrHttps")}
                      description={tUI("admin:manageCrafts.enterEachBookTitleArticleDocumentOrWebsiteLinkFor")}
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
                      {tUI("admin:manageCrafts.craftImages")}
                    </h4>
                    <span className="mc-count-text">
                  {form.images.length}/{MAX_CRAFT_IMAGES}{" "}{tUI("admin:manageArtifacts.images_df5b4")}
                </span>
                  </div>
                  <p
                      className="mc-image-help"
                  >
                    {tUI("admin:manageCrafts.theCoverImageAppearsInTheCraftListSelectJpg")}
                  </p>
                  <input
                      ref={imageInputRef}
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      aria-label={tUI("admin:manageCrafts.chooseCraftImages")}
                      onChange={handleChooseImages}
                      hidden
                  />
                  <div
                      className="mc-image-grid"
                      aria-invalid={Boolean(visibleError("images"))}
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
                          <Star size={14} fill="currentColor" />{" "}{uiI18n.t("common:avatar")}
                        </span>
                            ) : (
                                <button
                                    type="button"
                                    className="btn-outline mc-cover-button"
                                    onClick={() => makeCover(index)}
                                >
                                  <Star size={13} />{" "}{uiI18n.t("admin:manageArtifacts.setAsCover")}
                                </button>
                            )}
                            <button
                                type="button"
                                className="btn-icon mc-danger-text"
                                aria-label={uiI18n.t("admin:manageArtifacts.removeImageV1", { v1: index + 1 })}
                                title={uiI18n.t("admin:manageCrafts.removeImage")}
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
                          <strong className="mc-add-image-title">{tUI("admin:manageArtifacts.addImages")}</strong>
                          <span className="mc-count-small">
                      {tUI("admin:manageArtifacts.chooseImagesFromDevice")}
                    </span>
                        </button>
                    )}
                  </div>
                  <InlineFieldError message={visibleError("images")} />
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
                    {tUI("admin:manageCrafts.newImagesAreUploadedWhenYouSaveTheFormRemoved")}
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

                  <label>{tUI("admin:manageCrafts.publishCraft")}</label>
                </div>

                <TranslationFields kind="Craft" form={form} setForm={setForm} disabled={saving}/>
                {/* NÚT LƯU / HỦY */}
                <div
                    className="mc-form-actions"
                >
                  <button type="button" className="btn-outline" onClick={closeForm}>
                    {tUI("common:cancel")}
                  </button>

                  <button
                      type="submit"
                      className="btn-primary"
                      disabled={
                          saving ||
                          directoriesLoading ||
                          Boolean(directoryError)
                      }
                  >
                    {saving
                        ? tUI("admin:manageCraftDirectories.saving")
                        : isEditPage
                            ? tUI("admin:manageArtifacts.saveUpdates")
                            : tUI("admin:manageCrafts.createCraft")}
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
                  ? tUI("admin:manageCrafts.updating")
                  : tUI("admin:manageCrafts.craftsFoundV1V2", { v1: filteredCrafts.length, v2: totalCrafts })}
            </span>

                <button
                    type="button"
                    className="btn-outline"
                    onClick={loadCrafts}
                    disabled={loading}
                >
                  <RotateCcw size={14} />
                  {tUI("admin:manageCrafts.reloadList")}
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
                      {tUI("admin:manageArtifacts.images")}
                    </th>

                    <th role="columnheader" scope="col">{tUI("admin:manageCrafts.craftName_0aae8")}</th>

                    <th role="columnheader" scope="col">{tUI("admin:manageCrafts.category")}</th>

                    <th role="columnheader" scope="col">{tUI("admin:manageCrafts.numberOfVillages")}</th>

                    <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.status")}</th>

                    <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.actions")}</th>
                  </tr>
                  </thead>

                  <tbody role="rowgroup">
                  {paginatedCrafts.map((craft) => (
                      <tr role="row"
                          key={craft._id}
                      >
                        <td role="cell" data-label={uiI18n.t("admin:manageCrafts.images")}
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
                              ? uiI18n.t("admin:manageCrafts.v1Images", { v1: craft.images.filter((image) => typeof image === "string" && image.trim()).length })
                              : uiI18n.t("admin:manageArtifacts.noImageAvailable")}
                        </span>
                          </div>
                        </td>

                        <td role="cell" data-label={uiI18n.t("admin:manageCrafts.craftName_0aae8")}
                            className="mc-craft-name"
                        >
                          {craft.name}
                        </td>

                        <td role="cell" data-label={uiI18n.t("admin:manageCrafts.category")}>
                          {(() => {
                            const directory = directoryById.get(
                                getDirectoryId(craft.directoryId),
                            );
                            return directory
                                ? getDirectoryLabel(directory)
                                : craft.directoryId?.name || "—";
                          })()}
                        </td>

                        <td role="cell" data-label={uiI18n.t("admin:manageCrafts.numberOfVillages")}>
                          {craft.villageIds?.length || 0}
                        </td>

                        <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.status")}>
                          <span className={`admin-publication-badge ${craft.isPublished ? "is-published" : ""}`}>{craft.isPublished ? uiI18n.t("admin:manageArtifacts.published_f9887") : uiI18n.t("admin:manageCrafts.hidden")}</span>
                        </td>

                        <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.actions")} data-mobile-wide="true">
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
                              {uiI18n.t("admin:manageArtifacts.edit")}
                            </button>

                            {/* ẨN / CÔNG KHAI */}
                            <button
                                type="button"
                                className="btn-outline"
                                disabled={saving}
                                onClick={() => handleTogglePublished(craft)}
                            >
                              {craft.isPublished ? uiI18n.t("admin:manageArtifacts.hide") : uiI18n.t("admin:manageArtifacts.published_cde25")}
                            </button>

                            {/* XÓA */}
                            <button
                                type="button"
                                className="btn-outline mc-delete-button"
                                disabled={saving}
                                onClick={() => handleDelete(craft)}
                            >
                              <Trash2 size={14} />
                              {uiI18n.t("common:delete")}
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
                          ? tUI("admin:manageCrafts.noCraftsMatchTheFilters")
                          : tUI("admin:manageCrafts.noCraftsYet")}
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
                    ? tUI("admin:manageCrafts.showingV1V2V3Crafts", { v1: startIndex + 1, v2: Math.min(startIndex + pageSize, filteredCrafts.length), v3: filteredCrafts.length })
                    : tUI("admin:manageCrafts.showing0Crafts")}
              </span>
                  <label htmlFor="craft-page-size">{tUI("admin:manageCrafts.craftsPerPage")}</label>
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
                        className="admin-pagination-buttons mc-pagination-buttons" aria-label={tUI("admin:manageCrafts.craftPagination")}
                    >
                      <button
                          type="button"
                          className="btn-outline"
                          aria-label={tUI("common:pagination.previousPage")}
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
                          aria-label={tUI("admin:manageCrafts.nextPage")}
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
                  {tUI("admin:manageCrafts.confirmCraftDeletion")}
                </h2>

                <p
                    className="mc-delete-description"
                >
                  {tUI("admin:manageCrafts.areYouSureYouWantToDeleteThisCraft")}
                </p>

                <p
                    className="mc-delete-name"
                >
                  “{craftToDelete.name}”
                </p>

                <p
                    className="mc-delete-warning"
                >
                  {tUI("admin:manageCrafts.checkCarefullyBeforeConfirmingThisAction")}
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
                    {tUI("common:cancel")}
                  </button>

                  <button
                      type="button"
                      onClick={confirmDelete}
                      disabled={deleteBusy}
                      className="mc-delete-confirm"
                  >
                    <Trash2 size={15} />
                    {tUI("admin:manageArtifacts.confirmDeletion")}
                  </button>
                </div>
              </div>
            </div>
        )}
      </div>
  );
}
