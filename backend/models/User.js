// MODEL USER
// Lưu tài khoản, email, mật khẩu đã mã hóa, vai trò USER/ARTISAN/ADMIN,
// trạng thái tài khoản và thông tin đăng ký trở thành nghệ nhân.

const mongoose = require("mongoose");
const RULES = require("../constants/validationRules");
const artisanApplicationSchema = new mongoose.Schema({
  status: {
    type: String,
    enum: [
      "NOT_REQUESTED",
      "PENDING",
      "CHANGES_REQUESTED",
      "SUPPLEMENTED",
      "APPROVED",
      "REJECTED",
    ],
    default: "NOT_REQUESTED",
  },
  introduction: {
    type: String,
    trim: true,
    maxlength: RULES.INTRODUCTION_MAX_LENGTH,
    default: "",
  },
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
  //Array vì cung cấp nhiều ảnh sản phẩm từng làm, ảnh xưởng, vv...
  evidenceUrls: {
    type: [String],
    default: [],
  },
  //Ghi chú của ADMIN khi xét duyệt => Lý do duyệt hay từ chối
  reviewNote: {
    type: String,
    trim: true,
    maxlength: RULES.REVIEW_NOTE_MAX_LENGTH,
    default: "",
  },
  //Thời gian gửi đơn đăng ký
  submittedAt: {
    type: Date,
    default: null,
  },
  //Thời gian ADMIN xét duyệt đơn
  //=> Giúp biết 1 đơn đăng ký mất bao lâu để đc duyệt
  // Cập nhật khi ADMIN nhấn Approve or Reject
  reviewedAt: {
    type: Date,
    default: null,
  },
  //Người đã xét duyệt
  reviewedBy: {
    //lưu ID tham chiếu đến document khác
    type: mongoose.Schema.Types.ObjectId,
    //tham chiếu đến Model User
    ref: "User",
    default: null,
  },
  correctionDeadline: {
    type: Date,
    default: null,
  },
});

// Thông tin cấp quyền nghệ nhân
const artisanAccessSchema = new mongoose.Schema(
  {
    // Nguồn cấp quyền
    source: {
      type: String,
      enum: ["APPLICATION", "ADMIN_DIRECT", null],
      default: null,
    },

    // Thời điểm cấp quyền
    grantedAt: {
      type: Date,
      default: null,
    },

    // ADMIN thực hiện cấp quyền
    grantedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Ghi chú khi cấp quyền
    grantNote: {
      type: String,
      trim: true,
      maxlength: RULES.GRANT_NOTE_MAX_LENGTH,
      default: "",
    },
  },
  {
    _id: false,
  },
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true, // tự động xóa khoảng trắng 2 đầu
      minlength: RULES.NAME_MIN_LENGTH,
      maxlength: RULES.NAME_MAX_LENGTH,
      match: RULES.NAME_REGEX,
    },
    email: {
      type: String,
      required: true,
      unique: true, // email duy nhất
      trim: true,
      lowercase: true, // tự động chuyển thành chữ thường trước khi lưu db
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, // regex check: huy@huy.vn là hợp lệ
    },
    passwordHash: {
      type: String,
      required: true,
      //Tác dụng: Mặc định không lấy trường passwordHash khi truy vấn document bằng Mongoose
      //Mục đích: Nếu vô tình viết res.json(user) sẽ trả password về cho frontend vô tình làm lộ pass
      //Cách lấy:  thêm .select("+passwordHash") sẽ lấy thêm field bị loại
      select: false,
    },
    // Hash của token đặt lại mật khẩu
    passwordResetTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    // Thời điểm Reset Token hết hạn
    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    // Phiên bản xác thực của tài khoản liên quan đến chức năng quên mật khẩu
    authVersion: {
      type: Number,
      default: 0,
      min: 0,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      match: /^(?:0\d{9})?$/,
      default: "",
    },
    avatarUrl: {
      //db chỉ lưu đường dẫn tới ảnh, ảnh sẽ lưu tại folder public của server or Cloudinary
      type: String,
      default: "",
    },
    role: {
      type: String,
      //enumerate(V): Liệt kê
      //Chỉ cho phép các giá trị nằm trong Mảng
      enum: ["USER", "ARTISAN", "ADMIN"],
      //mặc định USER rất quan trọng về bảo mật
      //ko cho phép người dùng tự chọn role:"ADMIN" khi đăng ký
      default: "USER",
    },
    accountStatus: {
      type: String,
      //LOCKED: Tài khoản bị khóa VD: Do bảo mật, nhập sai nhiều, đăng nhập từ vị trí lạ
      //DISALBED: Tài khoản bị vô hiệu hóa VD: Do vi phạm chính sách, đăng nội dung cấm, gian lận
      enum: ["ACTIVE", "LOCKED", "DISABLED"],
      default: "ACTIVE",
    },
    artisanApplication: {
      // thông tin đăng ký thành artisan(nghệ nhân)
      //nhúng Schema vào Schema (Subdocument)
      type: artisanApplicationSchema,
      //cần có để khởi tạo các giá trị của artisanApplicationSchema
      default: () => ({}),
    },
    // Thông tin cấp quyền nghệ nhân
    artisanAccess: {
      type: artisanAccessSchema,
      default: () => ({}),
    },
    artisanRevokedAt: {
      // Thời điểm thu hồi quyền nghệ nhân gần nhất
      // null: Chưa từng bị thu hồi quyền
      // Date: Đã từng bị thu hồi quyền
      type: Date,
      default: null,
    },
    lastLoginAt: {
      // lần cuối đăng nhập
      // trong JS dùng new Date() lấy thời điểm hiện tại
      type: Date,
      default: null,
    },
  },
  {
    //Schema Options: Cấu hình cho toàn bộ Schema
    //Mongoose tự động tạo 2 field createdAt và updatedAt nên ko cần tự tạo
    timestamps: true,
    //collection sẽ lưu document
    collection: "users",
  },
);
//index phục vụ tìm kiếm và lọc
// Trong User Management có thể cần lọc tài khoản theo cả vai trò và trạng thái
//role đứng trước => index phù hợp có ĐK role <=> Ngược lại có thể đảo nếu truy vấn sử dụng accountStatus trước
userSchema.index({ role: 1, accountStatus: 1 });
//Admin cần tìm những người đang chờ xét duyệt trở thành nghệ nhân
userSchema.index({ "artisanApplication.status": 1 });

//Dùng METHOD của Mongoose => ko xuất passwordHash và __v(versionKey) khi chuyển document sang JSON
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    // doc ở đây là document, ret(return value) là JSON trả về
    delete ret.passwordHash;
    // Không trả thông tin Reset Token về Frontend
    delete ret.passwordResetTokenHash;
    delete ret.passwordResetExpiresAt;
    delete ret.authVersion;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
