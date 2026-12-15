import StableText from "../../components/StableText";
import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Send, ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";
import { forgotPassword } from "../../services/authService";
import { useAuth } from "../../contexts/AuthContext";

const validateForm = (values, t) => {
  const errors = {};
  const email = values.email.trim();
  if (!email) errors.email = t("validation.emailRequired");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = t("validation.emailInvalid");
  }
  return errors;
};

const ForgotPassword = () => {
  const { t: tUI } = useTranslation(["auth", "common", "navbar"]);

  const { showAuthSuccess } = useAuth();
  const [form, setForm] = useState({ email: "" });
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [submitError, setSubmitError] = useApiErrorState("");

  // Cập nhật input; lỗi API cũ không còn phù hợp sau khi sửa dữ liệu.
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");
    setSuccessMessage("");
  };

  const errors = hasAttemptedSubmit ? validateForm(form, tUI) : {};

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setHasAttemptedSubmit(true);
    setSubmitError("");
    setSuccessMessage("");
    if (Object.keys(validateForm(form, tUI)).length > 0) return;

    try {
      setLoading(true);
      await forgotPassword(form.email.trim().toLowerCase());
      // Không khẳng định email đã được gửi; Backend dùng thông báo chung.
      setSuccessMessage(
        "auth:forgotPassword.ifYourEmailIsEligibleYouWillReceiveAPassword",
      );
      showAuthSuccess(uiI18n.t("auth:forgotPassword.requestReceived"));
      setHasAttemptedSubmit(false);
    } catch (error) {
      setSubmitError(
        apiErrorInfo(error, "", "auth:forgotPassword.unableToSendTheRequestPleaseTryAgain"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="auth-page-title">
      <header className="auth-heading">
        <p className="auth-eyebrow"><StableText t={tUI} id="auth:login.eyebrow" /></p>
        <h1 id="auth-page-title"><StableText t={tUI} id="auth:login.forgotPassword" /></h1>
        <p><StableText t={tUI} id="auth:forgotPassword.enterYourRegisteredEmailToRequestAPasswordResetLink" /></p>
      </header>
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={loading}
      >
        <div className="auth-field">
          <label htmlFor="forgot-email">
            {tUI("auth:forgotPassword.emailAddress")}{" "}<b>*</b>
          </label>
          <div className={`auth-input ${errors.email ? "invalid" : ""}`}>
            <Mail size={18} aria-hidden="true" />
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={tUI("auth:forgotPassword.enterYourRegisteredEmail")}
              value={form.email}
              onChange={handleChange}
              disabled={loading}
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "forgot-email-error" : undefined}
            />
          </div>
          {errors.email && (
            <p
              id="forgot-email-error"
              className="auth-field-error"
              role="alert"
            >
              {errors.email}
            </p>
          )}
        </div>
        {successMessage && (
          <div className="auth-success" role="status">
            <CheckCircle2 size={20} aria-hidden="true" />
            <div>
              <strong>{tUI("auth:forgotPassword.yourRequestHasBeenReceived")}</strong>
              <p>{tUI(successMessage)}</p>
              <p>{tUI("auth:forgotPassword.pleaseCheckYourInboxAndSpamFolder")}</p>
            </div>
          </div>
        )}
        {submitError && (
          <div className="auth-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}
        <button type="submit" className="auth-submit" disabled={loading}>
          <Send size={18} aria-hidden="true" />
          <StableText t={tUI} id={loading ? "auth:forgotPassword.sendingRequest" : "auth:forgotPassword.requestAPasswordReset"} />
        </button>
      </form>
      <footer className="auth-footer">
        <Link className="auth-link" to="/login">
          <ArrowLeft size={17} aria-hidden="true" />{" "}<StableText t={tUI} id="auth:forgotPassword.backToLogin" />
        </Link>
      </footer>
    </section>
  );
};

export default ForgotPassword;
