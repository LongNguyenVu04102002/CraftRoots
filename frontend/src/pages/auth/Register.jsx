import StableText from "../../components/StableText";
import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";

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
import { useTranslation } from "react-i18next";
const validateForm = (values, t) => {
  const errors = {};
  const fullName = values.fullName.trim();
  const phone = values.phone.trim();
  if (!fullName) {
    errors.fullName = t("validation.fullNameRequired");
  } else if (fullName.length < 2 || fullName.length > 50) {
    // tham số thứ 2 của t() là 1 object chứa các value cần chèn vào bản dịch
    errors.fullName = t("validation.fullNameLength", {
      min: 2,
      max: 50,
    });
  } else if (!/^[\p{L}\p{M}\s.'-]+$/u.test(fullName)) {
    errors.fullName = t("validation.fullNameInvalid");
  }
  const email = values.email.trim();
  if (!email) errors.email = t("validation.emailRequired");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = t("validation.emailInvalid");
  }
  // Kiểm tra số điện thoại
  if (phone && !/^0\d{9}$/.test(phone)) {
    errors.phone = t("validation.phoneInvalid");
  }
  // Đồng bộ với giới hạn bcrypt ở Backend; không trim mật khẩu.
  if (!values.password) errors.password = t("validation.passwordRequired");
  else if (values.password.length < 8)
    errors.password = t("validation.passwordMin", {
      min: 8,
    });
  else if (new TextEncoder().encode(values.password).length > 72) {
    errors.password = t("validation.passwordMaxBytes", {
      max: 72,
    });
  }
  if (!values.confirmPassword)
    errors.confirmPassword = t("validation.confirmPasswordRequired");
  else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = t("validation.confirmPasswordMismatch");
  }
  return errors;
};

const Register = () => {
  const { t } = useTranslation(["auth", "common"]);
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
  const [submitError, setSubmitError] = useApiErrorState(null);

  // Cập nhật input; lỗi API cũ không còn phù hợp sau khi sửa dữ liệu.
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError(null);
  };

  const errors = hasAttemptedSubmit ? validateForm(form, t) : {};

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setHasAttemptedSubmit(true);
    setSubmitError(null);
    if (Object.keys(validateForm(form, t)).length > 0) return;

    try {
      setLoading(true);
      // Giữ nguyên tên trường và API đăng ký hiện tại.
      await registerUser({
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
      });
      showAuthSuccess(t("register.success"));
      navigate("/login");
    } catch (error) {
      setSubmitError(apiErrorInfo(error, "", "auth:register.failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="auth-page-title">
      <header className="auth-heading">
        <p className="auth-eyebrow"><StableText t={t} id="login.eyebrow" /></p>
        <h1 id="auth-page-title"><StableText t={t} id="register.title" /></h1>
        <p><StableText t={t} id="register.description" /></p>
      </header>
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={loading}
      >
        <div className="auth-field">
          <label htmlFor="register-fullName">
            {t("register.fullName")} <b>*</b>
          </label>
          <div className={`auth-input ${errors.fullName ? "invalid" : ""}`}>
            <UserRound size={18} aria-hidden="true" />
            <input
              id="register-fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder={t("register.fullNamePlaceholder")}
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
              placeholder={t("login.emailPlaceholder")}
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
            {t("login.password")} <b>*</b>
          </label>
          <div className={`auth-input ${errors.password ? "invalid" : ""}`}>
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("register.passwordPlaceholder", { min: 8 })}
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
              aria-label={t(showPassword ? "login.hidePassword" : "login.showPassword")}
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
            {t("register.confirmPassword")} <b>*</b>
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
              placeholder={t("register.confirmPasswordPlaceholder")}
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
                  ? t("register.hideConfirmPassword")
                  : t("register.showConfirmPassword")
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
          <label htmlFor="register-phone">{t("register.phone")}</label>
          <div className={`auth-input ${errors.phone ? "invalid" : ""}`}>
            <Phone size={18} aria-hidden="true" />
            <input
              id="register-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder={t("register.phonePlaceholder")}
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
          <StableText t={t} id={loading ? "register.submitting" : "register.submit"} />
        </button>
      </form>
      <footer className="auth-footer">
        <p>
          <StableText t={t} id="register.hasAccount" />{" "}
          <Link
            className="auth-link"
            to="/login"
            onClick={(event) => {
              if (loading) event.preventDefault();
            }}
            aria-disabled={loading}
          >
            <StableText t={t} id="common:login" />
          </Link>
        </p>
      </footer>
    </section>
  );
};

export default Register;
