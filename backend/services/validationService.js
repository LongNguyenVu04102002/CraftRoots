const bcrypt = require("bcryptjs");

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

  return null;
};
//II. Kiểm tra dữ liệu đăng nhập
const validateLogin = (data) => {
  const { email, password } = data || {};
  //Validate data
  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password
  )
    return "Vui lòng nhập email và mật khẩu";

  // nếu ko có lỗi
  //services chỉ có trách nhiệm kiểm tra và thông báo kết quả, ko tự trả HTTP 400, ko tự gọi next() và ko lưu db
  return null;
};

//III. Kiểm tra dữ liệu lúc ấn cập nhật hồ sơ
const validateUpdateProfile = (data) => {
  const { fullName, phone, avatarUrl } = data || {};
  //Kiểm tra fullName
  if (fullName !== undefined) {
    if (typeof fullName !== "string" || !fullName.trim()) {
      return "Họ tên không hợp lệ";
    }
  }
  //Kiểm tra phone
  if (phone !== undefined) {
    if (typeof phone !== "string") {
      return "Số điện thoại không hợp lệ";
    }
  }
  //Kiểm tra avatarUrl
  if (avatarUrl !== undefined) {
    if (typeof avatarUrl !== "string") {
      return "Đường dẫn ảnh không hợp lệ";
    }
  }
  //nếu ko có lỗi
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
    introduction.trim().length < 20 ||
    introduction.trim().length > 1000
  ) {
    return "Phần giới thiệu phải có từ 20 đến 1000 ký tự";
  }
  //3. Kiểm tra experienceYears
  if (
    !Number.isInteger(experienceYears) ||
    experienceYears < 0 ||
    experienceYears > 80
  ) {
    return "Số năm kinh nghiệm không hợp lệ, Vui lòng nhập lại!";
  }
  // 4. Kiểm tra evidenceUrls
  if (!Array.isArray(evidenceUrls) || evidenceUrls.length > 5) {
    return "Danh sách minh chứng không hợp lệ hoặc vượt quá 5 ảnh";
  }
  //5. Kiểm tra từng đường dẫn ảnh
  for (const url of evidenceUrls) {
    if (typeof url !== "string" || !url.trim() || url.length > 500) {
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
  if (!["APPROVED", "REJECTED"].includes(decision)) {
    return "Quyết định phải là APPROVED hoặc REJECTED";
  }
  // 3. Kiểm tra ghi chú của ADMIN
  if (typeof reviewNote !== "string" || reviewNote.trim().length > 500) {
    return "Ghi chú xét duyệt không được vượt quá 500 ký tự";
  }
  // 4. Nếu từ chối đơn thì bắt buộc ghi lý do
  if (decision === "REJECTED" && !reviewNote.trim()) {
    return "Vui lòng nhập lý do từ chối đơn đăng ký";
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

module.exports = {
  validateRegister,
  validateLogin,
  validateUpdateProfile,
  validateChangePassword,
  validateArtisanApplication,
  validateReviewArtisanApplication,
  validateForgotPassword,
  validateResetPassword,
};
