const { rateLimit } = require("express-rate-limit");

//1. Giới hạn API Register
const registerLimiter = rateLimit({
  //Khoảng thời gian: test 1 phút, thực tế nên để 15p
  windowMs: 15 * 60 * 1000,
  //Tối đa 5 request trong khoảng thời gian trên
  limit: 5,
  //Trả thông tin giới hạn trong Response Headers
  standardHeaders: "draft-8",
  legacyHeaders: false,
  //Thông báo khi vượt giới hạn
  message: {
    success: false,
    code: "REGISTER_RATE_LIMIT",
    message: "Đăng ký quá nhiều lần, vui lòng thử lại sau ít phút",
  },
});

//2. Giới hạn API Login
const loginLimiter = rateLimit({
  //Khoảng thời gian
  windowMs: 15 * 60 * 1000,
  limit: 10,
  //Không tính request đăng nhập thành công
  skipSuccessfulRequests: true, //nó dựa trên HTTP status trả về
  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    code: "LOGIN_RATE_LIMIT",
    message: "Đăng nhập thất bại quá nhiều lần. Vui lòng thử lại sau.",
  },
});

//3. Giới hạn API Forgot Password
const forgotPasswordLimiter = rateLimit({
  //Khoảng thời gian
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "RATE_LIMIT",
    message: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.",
  },
});
//4. Giới hạn API Reset Password
const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 10,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    code: "RATE_LIMIT",
    message: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.",
  },
});
// Giới hạn riêng cho kiểm tra link; không dùng chung quota với reset mật khẩu.
const verifyResetTokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "RATE_LIMIT",
    message: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.",
  },
});
//5. Giới hạn API Contact
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    code: "CONTACT_RATE_LIMIT",
    message: "Bạn đã gửi quá nhiều liên hệ. Vui lòng thử lại sau.",
  },
});

// 6. Giới hạn upload theo tài khoản đã xác thực.
// Đặt sau authenticate/authorize và trước Multer.
const avatarUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "AVATAR_RATE_LIMIT",
    message: "Bạn đã đổi ảnh đại diện quá nhiều lần. Vui lòng thử lại sau.",
  },
});

const adminImageUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "UPLOAD_RATE_LIMIT",
    message: "Bạn đã tải quá nhiều ảnh. Vui lòng thử lại sau.",
  },
});

module.exports = {
  avatarUploadLimiter,
  adminImageUploadLimiter,
  registerLimiter,
  loginLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  verifyResetTokenLimiter,
  contactLimiter,
};
