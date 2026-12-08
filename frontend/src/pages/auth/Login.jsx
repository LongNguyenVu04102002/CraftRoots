import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LogIn,
  AlertCircle,
} from "lucide-react";
import { loginUser } from "../../services/authService";
import { useAuth } from "../../contexts/AuthContext";

const validateForm = (values) => {
  const errors = {};
  const email = values.email.trim();
  if (!email) errors.email = "Vui lòng nhập email";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Email không hợp lệ";
  }
  if (!values.password) errors.password = "Vui lòng nhập mật khẩu";
  return errors;
};

const Login = () => {
  const { signIn, showAuthSuccess } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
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
      // Giữ nguyên API, lưu Access Token, cập nhật Context và điều hướng theo Role.
      const data = await loginUser(
        form.email.trim().toLowerCase(),
        form.password,
        rememberMe,
      );
      sessionStorage.setItem("token", data.token);
      signIn(data.user);
      showAuthSuccess("Đăng nhập thành công!");

      const role = data.user?.role;
      const destination =
        role === "ADMIN" ? "/admin" : role === "ARTISAN" ? "/artisan" : "/user";
      navigate(destination, { replace: true });
    } catch (error) {
      setSubmitError(error.message || "Đăng nhập thất bại!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="auth-page-title">
      <header className="auth-heading">
        <p className="auth-eyebrow">Tài khoản CraftRoots</p>
        <h1 id="auth-page-title">Chào mừng trở lại!</h1>
        <p>Đăng nhập để tiếp tục khám phá di sản Việt Nam.</p>
      </header>
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={loading}
      >
        <div className="auth-field">
          <label htmlFor="login-email">
            Email <b>*</b>
          </label>
          <div className={`auth-input ${errors.email ? "invalid" : ""}`}>
            <Mail size={18} aria-hidden="true" />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Nhập email"
              value={form.email}
              onChange={handleChange}
              disabled={loading}
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "login-email-error" : undefined}
            />
          </div>
          {errors.email && (
            <p id="login-email-error" className="auth-field-error" role="alert">
              {errors.email}
            </p>
          )}
        </div>
        <div className="auth-field">
          <label htmlFor="login-password">
            Mật khẩu <b>*</b>
          </label>
          <div className={`auth-input ${errors.password ? "invalid" : ""}`}>
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              value={form.password}
              onChange={handleChange}
              disabled={loading}
              required
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "login-password-error" : undefined
              }
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={loading}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              aria-controls="login-password"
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
              id="login-password-error"
              className="auth-field-error"
              role="alert"
            >
              {errors.password}
            </p>
          )}
        </div>
        <div className="auth-form-actions auth-login-options">
          <label className="auth-remember">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={loading}
            />

            <span>Ghi nhớ đăng nhập</span>
          </label>

          <Link className="auth-link" to="/forgot-password">
            Quên mật khẩu?
          </Link>
        </div>
        {submitError && (
          <div className="auth-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}
        <button type="submit" className="auth-submit" disabled={loading}>
          <LogIn size={18} aria-hidden="true" />
          {loading ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
      </form>
      <footer className="auth-footer">
        <p>
          Chưa có tài khoản?{" "}
          <Link
            className="auth-link"
            to="/register"
            onClick={(event) => {
              if (loading) event.preventDefault();
            }}
            aria-disabled={loading}
          >
            Đăng ký
          </Link>
        </p>
      </footer>
    </section>
  );
};

export default Login;
