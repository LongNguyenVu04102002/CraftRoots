import StableText from "../../components/StableText";
import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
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
import { useTranslation } from "react-i18next";
const validateForm = (values, t) => {
  const errors = {};
  const email = values.email.trim();
  if (!email) errors.email = t("validation.emailRequired");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = t("validation.emailInvalid");
  }
  if (!values.password)
    errors.password = errors.password = t("validation.passwordRequired");
  return errors;
};

const Login = () => {
  const { t } = useTranslation(["auth", "common"]);
  const { signIn, showAuthSuccess } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [submitError, setSubmitError] = useApiErrorState("");

  // Cập nhật input; lỗi API cũ không còn phù hợp sau khi sửa dữ liệu.
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");
  };

  const errors = hasAttemptedSubmit ? validateForm(form, t) : {};

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setHasAttemptedSubmit(true);
    setSubmitError("");
    if (Object.keys(validateForm(form, t)).length > 0) return;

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
      showAuthSuccess(t("login.success"));

      const role = data.user?.role;
      const destination =
        role === "ADMIN" ? "/admin" : role === "ARTISAN" ? "/artisan" : "/user";
      navigate(destination, { replace: true });
    } catch (error) {
      setSubmitError(apiErrorInfo(error, "", "auth:login.failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="auth-page-title">
      <header className="auth-heading">
        <p className="auth-eyebrow"><StableText t={t} id="login.eyebrow" /></p>
        <h1 id="auth-page-title"><StableText t={t} id="login.title" /></h1>
        <p><StableText t={t} id="login.description" /></p>
      </header>
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={loading}
      >
        <div className="auth-field">
          <label htmlFor="login-email">
            {t("login.email")} <b>*</b>
          </label>
          <div className={`auth-input ${errors.email ? "invalid" : ""}`}>
            <Mail size={18} aria-hidden="true" />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t("login.emailPlaceholder")}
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
            {t("login.password")} <b>*</b>
          </label>
          <div className={`auth-input ${errors.password ? "invalid" : ""}`}>
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder={t("login.passwordPlaceholder")}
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
              aria-label={
                t(showPassword ? "login.hidePassword" : "login.showPassword")
              }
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

            <span><StableText t={t} id="login.rememberMe" /></span>
          </label>

          <Link className="auth-link" to="/forgot-password">
            <StableText t={t} id="login.forgotPassword" />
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
          <StableText t={t} id={loading ? "login.submitting" : "common:login"} />
        </button>
      </form>
      <footer className="auth-footer">
        <p>
          <StableText t={t} id="login.noAccount" />{" "}
          <Link
            className="auth-link"
            to="/register"
            onClick={(event) => {
              if (loading) event.preventDefault();
            }}
            aria-disabled={loading}
          >
            <StableText t={t} id="login.register" />
          </Link>
        </p>
      </footer>
    </section>
  );
};

export default Login;
