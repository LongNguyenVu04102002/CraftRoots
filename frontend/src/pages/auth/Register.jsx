import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  UserRound,
  Mail,
  Phone,
  LockKeyhole,
  Eye,
  EyeOff,
  UserRoundPlus,
  AlertCircle,
} from "lucide-react";
import { registerUser } from "../../services/authService";
import { useAuth } from "../../contexts/AuthContext";

const validateForm = (values) => {
  const errors = {};
  const fullName = values.fullName.trim();
  const phone = values.phone.trim();
  if (!fullName) {
    errors.fullName = "Vui lòng nhập họ tên";
  } else if (fullName.length < 2 || fullName.length > 50) {
    errors.fullName = "Họ tên phải từ 2 đến 50 ký tự";
  } else if (!/^[\p{L}\p{M}\s.'-]+$/u.test(fullName)) {
    errors.fullName = "Họ tên không hợp lệ";
  }
  const email = values.email.trim();
  if (!email) errors.email = "Vui lòng nhập email";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Email không hợp lệ";
  }
  // Kiểm tra số điện thoại
  if (phone && !/^0\d{9}$/.test(phone)) {
    errors.phone = "Số điện thoại phải bắt đầu bằng 0 và gồm 10 chữ số";
  }
  // Đồng bộ với giới hạn bcrypt ở Backend; không trim mật khẩu.
  if (!values.password) errors.password = "Vui lòng nhập mật khẩu";
  else if (values.password.length < 8)
    errors.password = "Mật khẩu phải có ít nhất 8 ký tự";
  else if (new TextEncoder().encode(values.password).length > 72) {
    errors.password = "Mật khẩu không được vượt quá 72 byte UTF-8";
  }
  if (!values.confirmPassword)
    errors.confirmPassword = "Vui lòng xác nhận mật khẩu";
  else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Mật khẩu xác nhận không khớp";
  }
  return errors;
};

const Register = () => {
  const navigate = useNavigate();
  const { showAuthSuccess } = useAuth();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Cập nhật input; lỗi API cũ không còn phù hợp sau khi sửa dữ liệu.
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");
  };

  const errors = hasAttemptedSubmit ? validateForm(form) : {};

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setHasAttemptedSubmit(true);
    setSubmitError("");
    if (Object.keys(validateForm(form)).length > 0) return;

    try {
      setLoading(true);
      // Giữ nguyên tên trường và API đăng ký hiện tại.
      await registerUser({
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
      });
      showAuthSuccess("Đăng ký tài khoản thành công!");
      navigate("/login");
    } catch (error) {
      setSubmitError(error.message || "Đăng ký thất bại!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="auth-page-title">
      <header className="auth-heading">
        <p className="auth-eyebrow">Tài khoản CraftRoots</p>
        <h1 id="auth-page-title">Tạo tài khoản</h1>
        <p>Bắt đầu hành trình cùng cộng đồng CraftRoots.</p>
      </header>
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={loading}
      >
        <div className="auth-field">
          <label htmlFor="register-fullName">
            Họ và tên <b>*</b>
          </label>
          <div className={`auth-input ${errors.fullName ? "invalid" : ""}`}>
            <UserRound size={18} aria-hidden="true" />
            <input
              id="register-fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder="Nhập họ và tên"
              value={form.fullName}
              onChange={handleChange}
              disabled={loading}
              required
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={
                errors.fullName ? "register-fullName-error" : undefined
              }
            />
          </div>
          {errors.fullName && (
            <p
              id="register-fullName-error"
              className="auth-field-error"
              role="alert"
            >
              {errors.fullName}
            </p>
          )}
        </div>
        <div className="auth-field">
          <label htmlFor="register-email">
            Email <b>*</b>
          </label>
          <div className={`auth-input ${errors.email ? "invalid" : ""}`}>
            <Mail size={18} aria-hidden="true" />
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Nhập email"
              value={form.email}
              onChange={handleChange}
              disabled={loading}
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? "register-email-error" : undefined
              }
            />
          </div>
          {errors.email && (
            <p
              id="register-email-error"
              className="auth-field-error"
              role="alert"
            >
              {errors.email}
            </p>
          )}
        </div>
        <div className="auth-field">
          <label htmlFor="register-password">
            Mật khẩu <b>*</b>
          </label>
          <div className={`auth-input ${errors.password ? "invalid" : ""}`}>
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Ít nhất 8 ký tự"
              value={form.password}
              onChange={handleChange}
              disabled={loading}
              required
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "register-password-error" : undefined
              }
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={loading}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              aria-controls="register-password"
            >
              {showPassword ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password && (
            <p
              id="register-password-error"
              className="auth-field-error"
              role="alert"
            >
              {errors.password}
            </p>
          )}
        </div>
        <div className="auth-field">
          <label htmlFor="register-confirmPassword">
            Xác nhận mật khẩu <b>*</b>
          </label>
          <div
            className={`auth-input ${errors.confirmPassword ? "invalid" : ""}`}
          >
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              id="register-confirmPassword"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              value={form.confirmPassword}
              onChange={handleChange}
              disabled={loading}
              required
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword
                  ? "register-confirmPassword-error"
                  : undefined
              }
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              disabled={loading}
              aria-label={
                showConfirmPassword
                  ? "Ẩn xác nhận mật khẩu"
                  : "Hiện xác nhận mật khẩu"
              }
              aria-controls="register-confirmPassword"
            >
              {showConfirmPassword ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p
              id="register-confirmPassword-error"
              className="auth-field-error"
              role="alert"
            >
              {errors.confirmPassword}
            </p>
          )}
        </div>
        <div className="auth-field">
          <label htmlFor="register-phone">Số điện thoại</label>
          <div className={`auth-input ${errors.phone ? "invalid" : ""}`}>
            <Phone size={18} aria-hidden="true" />
            <input
              id="register-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="Không bắt buộc"
              value={form.phone}
              onChange={handleChange}
              disabled={loading}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={
                errors.phone ? "register-phone-error" : undefined
              }
            />
          </div>
          {errors.phone && (
            <p
              id="register-phone-error"
              className="auth-field-error"
              role="alert"
            >
              {errors.phone}
            </p>
          )}
        </div>
        {submitError && (
          <div className="auth-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}
        <button type="submit" className="auth-submit" disabled={loading}>
          <UserRoundPlus size={18} aria-hidden="true" />
          {loading ? "Đang đăng ký..." : "Đăng ký tài khoản"}
        </button>
      </form>
      <footer className="auth-footer">
        <p>
          Đã có tài khoản?{" "}
          <Link
            className="auth-link"
            to="/login"
            onClick={(event) => {
              if (loading) event.preventDefault();
            }}
            aria-disabled={loading}
          >
            Đăng nhập
          </Link>
        </p>
      </footer>
    </section>
  );
};

export default Register;
