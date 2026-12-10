// MODEL NGHỆ NHÂN
const mongoose = require("mongoose");
const RULES = require("../constants/validationRules");

const pendingArtisanChangesSchema = new mongoose.Schema({
  bio: { type: String, trim: true, maxlength: RULES.INTRODUCTION_MAX_LENGTH, default: "" },
  experienceYears: {
    type: Number,
    min: RULES.EXPERIENCE_MIN,
    max: RULES.EXPERIENCE_MAX,
    validate: { validator: Number.isInteger, message: "Số năm kinh nghiệm phải là số nguyên" },
    default: 0,
  },
  evidenceUrls: {
    type: [{ type: String, trim: true, maxlength: RULES.EVIDENCE_URL_MAX_LENGTH }],
    default: [],
    validate: { validator: (urls) => urls.length <= RULES.EVIDENCE_MAX_COUNT },
  },
  status: { type: String, enum: ["PENDING", "CHANGES_REQUESTED", "APPROVED", "REJECTED"] },
  submittedAt: { type: Date, default: null },
  correctionDeadline: { type: Date, default: null },
  reviewNote: { type: String, trim: true, maxlength: RULES.REVIEW_NOTE_MAX_LENGTH, default: "" },
  reviewedAt: { type: Date, default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
});

const artisanSchema = new mongoose.Schema(
  {
    //1. Liên kết với tài khoản User (1-1)
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    // 2. Tên hiển thị nghệ nhân
    // Đồng bộ validation với fullName của User
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: RULES.NAME_MIN_LENGTH,
      maxlength: RULES.NAME_MAX_LENGTH,
      match: RULES.NAME_REGEX,
    },
    // 3. Tiểu sử, giới thiệu nghệ nhân
    // Cho phép rỗng khi hồ sơ mới được khởi tạo
    bio: {
      type: String,
      trim: true,
      maxlength: RULES.INTRODUCTION_MAX_LENGTH,
      default: "",
      validate: {
        validator: (value) =>
          value === "" ||
          (typeof value === "string" &&
            value.length >= RULES.INTRODUCTION_MIN_LENGTH),
        message: `Tiểu sử phải có ít nhất ${RULES.INTRODUCTION_MIN_LENGTH} ký tự nếu có nội dung`,
      },
    },
    // 4. Ảnh đại diện hồ sơ nghệ nhân
    avatarUrl: {
      type: String,
      default: "",
    },
    // 5. Số năm kinh nghiệm
    // Đồng bộ với đơn đăng ký nghệ nhân trong User
    experienceYears: {
      type: Number,
      min: RULES.EXPERIENCE_MIN,
      max: RULES.EXPERIENCE_MAX,
      validate: {
        validator: Number.isInteger,
        message: "Số năm kinh nghiệm phải là số nguyên",
      },
      default: 0,
    },
    evidenceUrls: {
      type: [{ type: String, trim: true, maxlength: RULES.EVIDENCE_URL_MAX_LENGTH }],
      default: [],
      validate: {
        validator: (urls) => urls.length <= RULES.EVIDENCE_MAX_COUNT,
        message: `Chỉ được có tối đa ${RULES.EVIDENCE_MAX_COUNT} minh chứng`,
      },
    },
    // 6. Danh sách làng nghề liên quan
    villageIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Village",
          required: true,
        },
      ],
      default: [],
      validate: {
        validator: (ids) => new Set(ids.map(String)).size === ids.length,
        message: "Danh sách làng nghề không được trùng lặp",
      },
    },
    // 7. Danh sách nghề thủ công thực hành
    craftIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Craft",
          required: true,
        },
      ],
      default: [],
      validate: {
        validator: (ids) => new Set(ids.map(String)).size === ids.length,
        message: "Danh sách nghề thủ công không được trùng lặp",
      },
    },
    // 8. Danh hiệu và thành tựu
    achievements: {
      type: [
        {
          type: String,
          trim: true,
          required: true,
          maxlength: RULES.ACHIEVEMENT_MAX_LENGTH,
        },
      ],
      default: [],
    },
    // 9. Trạng thái xác minh hồ sơ
    verificationStatus: {
      type: String,
      enum: [
        "DRAFT",
        "PENDING",
        "CHANGES_REQUESTED",
        "VERIFIED",
        "REJECTED",
        "SUSPENDED",
      ],
      default: "DRAFT",
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: RULES.REVIEW_NOTE_MAX_LENGTH,
      default: "",
    },
    correctionDeadline: {
      type: Date,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    pendingChanges: {
      type: pendingArtisanChangesSchema,
      default: undefined,
    },
    lastAdminEditedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    lastAdminEditedAt: {
      type: Date,
      default: null,
    },
    // 10. Admin thực hiện xác minh
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // 11. Thời điểm xác minh
    verifiedAt: {
      type: Date,
      default: null,
    },
    // 12. Trạng thái hiển thị công khai
    isPublic: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, collection: "artisans" },
);

// Index phục vụ tìm kiếm và lọc nghệ nhân
artisanSchema.index({ verificationStatus: 1 });
artisanSchema.index({ craftIds: 1 });

module.exports = mongoose.model("Artisan", artisanSchema);
