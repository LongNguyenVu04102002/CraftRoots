const bcrypt = require("bcryptjs");
const { z } = require("zod");
const RULES = require("../constants/validationRules");
//I. Kiểm tra dữ liệu đăng ký
const validateRegister = (data) => {
  const { fullName, email, password, confirmPassword, phone } = data || {};

  //Validate data
  if (
    typeof fullName !== "string" || // kiểm tra kiểu dữ liệu và chuỗi rỗng
    !fullName.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    typeof confirmPassword !== "string"
  )
    return "Vui lòng nhập đầy đủ thông tin bắt buộc";
  // Validate fullName
  if (
    fullName.trim().length < RULES.NAME_MIN_LENGTH ||
    fullName.trim().length > RULES.NAME_MAX_LENGTH
  ) {
    return `Họ tên phải từ ${RULES.NAME_MIN_LENGTH} đến ${RULES.NAME_MAX_LENGTH} ký tự`;
  }

  if (!RULES.NAME_REGEX.test(fullName.trim())) {
    return "Họ tên không hợp lệ";
  }
  //Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return "Email không hợp lệ";
  }
  //Check password length
  if (password.length < 8 || bcrypt.truncates(password))
    return "Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte UTF-8";
  //Check confirmPassword
  if (password !== confirmPassword) return "Mật khẩu xác nhận không khớp";
  // Validate phone (không bắt buộc)
  if (
    phone !== undefined &&
    (typeof phone !== "string" || !/^(?:0\d{9})?$/.test(phone.trim()))
  ) {
    return "Số điện thoại phải bắt đầu bằng 0 và gồm 10 chữ số";
  }
  return null;
};
//II. Kiểm tra dữ liệu đăng nhập
const validateLogin = (data) => {
  const { email, password, rememberMe } = data || {};
  //Validate data
  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password
  )
    return "Vui lòng nhập email và mật khẩu";
  if (rememberMe !== undefined && typeof rememberMe !== "boolean") {
    return "Giá trị ghi nhớ đăng nhập không hợp lệ";
  }
  // nếu ko có lỗi
  //services chỉ có trách nhiệm kiểm tra và thông báo kết quả, ko tự trả HTTP 400, ko tự gọi next() và ko lưu db
  return null;
};

//III. Kiểm tra dữ liệu lúc ấn cập nhật hồ sơ
const updateProfileSchema = z
  .object({
    //1. Kiểm tra họ tên
    fullName: z
      .string()
      .trim()
      .min(
        RULES.NAME_MIN_LENGTH,
        `Họ tên phải có ít nhất ${RULES.NAME_MIN_LENGTH} ký tự`,
      )
      .max(
        RULES.NAME_MAX_LENGTH,
        `Họ tên không được vượt quá ${RULES.NAME_MAX_LENGTH} ký tự`,
      )
      .regex(
        RULES.NAME_REGEX,
        "Họ tên không được chứa số hoặc ký tự đặc biệt không hợp lệ",
      )
      .optional(),
    //2. Kiểm tra số điện thoại
    phone: z
      .string()
      .trim()
      .refine((value) => value === "" || /^0\d{9}$/.test(value), {
        message: "Số điện thoại phải bắt đầu bằng 0 và gồm 10 chữ số",
      })
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Không có dữ liệu cập nhật",
  });
//hàm controller sẽ gọi
const validateUpdateProfile = (data) => {
  const result = updateProfileSchema.safeParse(data);

  if (!result.success) {
    return result.error.issues[0].message;
  }

  return null;
};

//IV. Kiểm tra dữ liệu lúc đổi mật khẩu
const validateChangePassword = (data) => {
  const { currentPassword, newPassword } = data || {};

  //1. Kiểm tra data và rỗng
  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    typeof newPassword !== "string" ||
    !newPassword
  ) {
    return "Vui lòng nhập đầy đủ mật khẩu";
  }
  //2. Kiểm tra độ dài mật khẩu mới
  if (newPassword.length < 8 || bcrypt.truncates(newPassword)) {
    return "Mật khẩu mới phải có ít nhất 8 ký tự và không vượt quá 72 byte UTF-8";
  }
  //không có lỗi
  return null;
};

//V. Kiểm tra dữ liệu lúc đăng ký nghệ nhân
const validateArtisanApplication = (data) => {
  //1. Kiểm tra dữ liệu đầu vào
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return "Dữ liệu đăng ký không hợp lệ";
  }
  const { introduction, experienceYears, evidenceUrls = [] } = data;
  //2. Kiểm tra phần introduction
  if (
    typeof introduction !== "string" ||
    introduction.trim().length < RULES.INTRODUCTION_MIN_LENGTH ||
    introduction.trim().length > RULES.INTRODUCTION_MAX_LENGTH
  ) {
    return `Phần giới thiệu phải có từ ${RULES.INTRODUCTION_MIN_LENGTH} đến ${RULES.INTRODUCTION_MAX_LENGTH} ký tự`;
  }
  //3. Kiểm tra experienceYears
  if (
    !Number.isInteger(experienceYears) ||
    experienceYears < RULES.EXPERIENCE_MIN ||
    experienceYears > RULES.EXPERIENCE_MAX
  ) {
    return "Số năm kinh nghiệm không hợp lệ, Vui lòng nhập lại!";
  }
  // 4. Kiểm tra evidenceUrls
  if (
    !Array.isArray(evidenceUrls) ||
    evidenceUrls.length > RULES.EVIDENCE_MAX_COUNT
  ) {
    return `Danh sách minh chứng không hợp lệ hoặc vượt quá ${RULES.EVIDENCE_MAX_COUNT} ảnh`;
  }
  //5. Kiểm tra từng đường dẫn ảnh
  for (const url of evidenceUrls) {
    if (
      typeof url !== "string" ||
      !url.trim() ||
      url.length > RULES.EVIDENCE_URL_MAX_LENGTH
    ) {
      return "Đường dẫn minh chứng không hợp lệ";
    }
    try {
      const parsedUrl = new URL(url);

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return "Đường dẫn minh chứng phải sử dụng HTTP hoặc HTTPS";
      }
    } catch (error) {
      return "Đường dẫn minh chứng không đúng định dạng URL";
    }
  }
  //6. Dữ liệu hợp lệ
  return null;
};

//VI. Validate dữ liệu ADMIN xét duyệt đơn nghệ nhân
const validateReviewArtisanApplication = (data) => {
  //1. Kiểm tra request body
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return "Dữ liệu xét duyệt không hợp lệ";
  }
  const { decision, reviewNote = "" } = data;
  // 2. Kiểm tra quyết định xét duyệt
  if (!["APPROVED", "REJECTED", "REQUEST_CHANGES"].includes(decision)) {
    return "Quyết định xét duyệt không hợp lệ";
  }
  // 3. Kiểm tra ghi chú của ADMIN
  if (
    typeof reviewNote !== "string" ||
    reviewNote.trim().length > RULES.REVIEW_NOTE_MAX_LENGTH
  ) {
    return `Ghi chú xét duyệt không được vượt quá ${RULES.REVIEW_NOTE_MAX_LENGTH} ký tự`;
  }
  // 4. Nếu từ chối đơn thì bắt buộc ghi lý do
  if (["REJECTED", "REQUEST_CHANGES"].includes(decision) && !reviewNote.trim()) {
    return decision === "REJECTED"
      ? "Vui lòng nhập lý do từ chối đơn đăng ký"
      : "Vui lòng ghi nội dung cần bổ sung";
  }
  // 5. Dữ liệu hợp lệ
  return null;
};

//VII. Validate yêu cầu quên mật khẩu
const validateForgotPassword = (data) => {
  const { email } = data || {};

  //1. Kiểm tra email bắt buộc
  if (typeof email !== "string" || !email.trim()) {
    return "Vui lòng nhập email";
  }

  //2. Kiểm tra định dạng email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(email.trim())) {
    return "Email không hợp lệ";
  }

  return null;
};
//VIII. Validate dữ liệu đặt lại mật khẩu
const validateResetPassword = (data) => {
  const { token, newPassword, confirmPassword } = data || {};

  //1. Kiểm tra Reset Token
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return "Đường dẫn đặt lại mật khẩu không hợp lệ";
  }

  //2. Kiểm tra mật khẩu mới
  if (typeof newPassword !== "string" || !newPassword) {
    return "Vui lòng nhập mật khẩu mới";
  }

  //3. Kiểm tra độ dài mật khẩu
  if (newPassword.length < 8 || bcrypt.truncates(newPassword)) {
    return "Mật khẩu mới phải có ít nhất 8 ký tự và không vượt quá 72 byte UTF-8";
  }

  //4. Kiểm tra xác nhận mật khẩu
  if (typeof confirmPassword !== "string" || !confirmPassword) {
    return "Vui lòng xác nhận mật khẩu";
  }

  //5. So sánh mật khẩu
  if (newPassword !== confirmPassword) {
    return "Mật khẩu xác nhận không khớp";
  }

  return null;
};
//IX. Kiểm tra dữ liệu liên hệ
const validateContact = (data) => {
  const { fullName, email, subject = "", message } = data || {};
  const errors = {};

  //1. fullName
  if (typeof fullName !== "string" || !fullName.trim()) {
    errors.fullName = "Vui lòng nhập họ và tên";
  } else if (fullName.trim().length < 2 || fullName.trim().length > 50) {
    errors.fullName = "Họ tên phải từ 2 đến 50 ký tự";
  }
  //2. email
  if (typeof email !== "string" || !email.trim()) {
    errors.email = "Vui lòng nhập email";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = "Email không hợp lệ";
  }
  //3. subject
  if (typeof subject !== "string" || subject.trim().length > 120) {
    errors.subject = "Tiêu đề không được vượt quá 120 ký tự";
  }
  //4. message
  if (typeof message !== "string" || !message.trim()) {
    errors.message = "Vui lòng nhập nội dung liên hệ";
  } else if (message.trim().length < 10 || message.trim().length > 2000) {
    errors.message = "Nội dung phải từ 10 đến 2000 ký tự";
  }

  return errors;
};
//X. Kiểm tra nội dung phản hồi liên hệ
const validateContactReply = (data) => {
  const { adminReply } = data || {};
  const errors = {};

  if (typeof adminReply !== "string" || !adminReply.trim()) {
    errors.adminReply = "Vui lòng nhập nội dung phản hồi";
  } else if (adminReply.trim().length > 2000) {
    errors.adminReply = "Nội dung phản hồi không được vượt quá 2000 ký tự";
  }

  return errors;
};

module.exports = {
  validateRegister,
  validateLogin,
  validateUpdateProfile,
  validateChangePassword,
  validateArtisanApplication,
  validateReviewArtisanApplication,
  validateForgotPassword,
  validateResetPassword,
  validateContact,
  validateContactReply,
};
