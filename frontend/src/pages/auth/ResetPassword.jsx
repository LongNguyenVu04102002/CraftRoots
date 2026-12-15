import StableText from "../../components/StableText";
import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  LockKeyhole,
  Eye,
  EyeOff,
  KeyRound,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import { resetPassword, verifyResetToken } from "../../services/authService";
import { useAuth } from "../../contexts/AuthContext";

// Đồng bộ validation với Backend; không trim mật khẩu.
const validateForm = (values, t) => {
  const errors = {};
  if (!values.newPassword) {
    errors.newPassword = t("resetPassword.pleaseEnterYourNewPassword");
  } else if (values.newPassword.length < 8) {
    errors.newPassword = t("resetPassword.newPasswordMustContainAtLeast8Characters");
  } else if (new TextEncoder().encode(values.newPassword).length > 72) {
    errors.newPassword = t("validation.passwordMaxBytes", { max: 72 });
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = t("validation.confirmPasswordRequired");
  } else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = t("validation.confirmPasswordMismatch");
  }
  return errors;
};

const ResetPassword = () => {
  const { t: tUI } = useTranslation(["auth", "common", "navbar"]);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showAuthSuccess, signIn, logout } = useAuth();

  // Token gốc đến từ email, không lưu vào localStorage.
  const token = searchParams.get("token") || "";
  const isTokenFormatValid = /^[a-f0-9]{64}$/.test(token);

  const [form, setForm] = useState({ newPassword: "", confirmPassword: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [submitError, setSubmitError] = useApiErrorState("");

  const [verification, setVerification] = useState({ token: null, status: "checking" });
  const [verifyError, setVerifyError] = useApiErrorState("");
  const [verifyAttempt, setVerifyAttempt] = useState(0);
  const tokenStatus = !isTokenFormatValid
    ? "invalid"
    : verification.token === token ? verification.status : "checking";

  useEffect(() => {
    if (!isTokenFormatValid) return;
    const controller = new AbortController();
    setVerification({ token, status: "checking" });
    setVerifyError("");
    verifyResetToken(token, controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setVerification({ token, status: "valid" });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.code === "RESET_LINK_INVALID") {
          setVerification({ token, status: "invalid" });
        } else {
          setVerifyError(apiErrorInfo(error, "", "auth:resetPassword.verifyLinkFailed"));
          setVerification({ token, status: "error" });
        }
      });
    return () => controller.abort();
  }, [token, isTokenFormatValid, verifyAttempt, setVerifyError]);

  const errors = hasAttemptedSubmit ? validateForm(form, tUI) : {};

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || tokenStatus !== "valid") return;
    setHasAttemptedSubmit(true);
    setSubmitError("");
    if (Object.keys(validateForm(form, tUI)).length > 0) return;

    setLoading(true);
    try {
      await resetPassword({
        token,
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword,
      });
    } catch (error) {
      if (error.code === "RESET_LINK_INVALID") {
        setVerification({ token, status: "invalid" });
        setForm({ newPassword: "", confirmPassword: "" });
        setLoading(false);
        return;
      }
      setSubmitError(
        apiErrorInfo(error, "", "auth:resetPassword.unableToResetYourPasswordPleaseTryAgain"),
      );
      setLoading(false);
      return;
    }

    // Reset đã thành công. Kết thúc trạng thái đăng nhập ở trình duyệt này
    // để không giữ user/token cũ. Không coi lỗi logout là lỗi reset mật khẩu.
    let logoutFailed = false;

    try {
      // Chỉ logout khi có phiên đăng nhập trong tab
      if (sessionStorage.getItem("token")) {
        await logout();
      }
    } catch {
      logoutFailed = true;
    } finally {
      sessionStorage.removeItem("token");
      signIn(null);
    }

    showAuthSuccess(
      uiI18n.t("auth:resetPassword.passwordResetSuccessfully"),
      logoutFailed
        ? uiI18n.t("auth:resetPassword.pleaseLogInWithYourNewPasswordThePreviousSession")
        : uiI18n.t("auth:resetPassword.pleaseLogInAgainWithYourNewPassword"),
    );
    navigate("/login", { replace: true });
  };

  return (
    <section aria-labelledby="auth-page-title">
      <header className="auth-heading">
        <p className="auth-eyebrow"><StableText t={tUI} id="auth:login.eyebrow" /></p>
        <h1 id="auth-page-title"><StableText t={tUI} id="auth:resetPassword.resetPassword" /></h1>
        <p><StableText t={tUI} id="auth:resetPassword.createANewPasswordToContinueUsingYourAccount" /></p>
      </header>

      {tokenStatus === "checking" ? (
        <div className="auth-form" role="status" aria-busy="true">
          <p>{tUI("auth:resetPassword.checkingLink")}</p>
        </div>
      ) : tokenStatus === "error" ? (
        <div className="auth-form">
          <div className="auth-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{verifyError || tUI("auth:resetPassword.verifyLinkFailed")}</span>
          </div>
          <button type="button" className="auth-submit" onClick={() => {
            setVerification({ token, status: "checking" });
            setVerifyAttempt((prev) => prev + 1);
          }}>
            {tUI("auth:resetPassword.retryLinkCheck")}
          </button>
          <Link className="auth-link" to="/forgot-password" replace>
            <StableText t={tUI} id="auth:resetPassword.requestANewLink" />
          </Link>
        </div>
      ) : tokenStatus === "invalid" ? (
        <div className="auth-form">
          <div className="auth-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <div>
              <strong>{tUI("auth:resetPassword.invalidPasswordResetLink")}</strong>
              <p>{tUI("auth:resetPassword.pleaseRequestANewLink")}</p>
            </div>
          </div>
          <Link className="auth-link" to="/forgot-password" replace>
            <StableText t={tUI} id="auth:resetPassword.requestANewLink" />
          </Link>
        </div>
      ) : (
        <form
          className="auth-form"
          onSubmit={handleSubmit}
          noValidate
          aria-busy={loading}
        >
          <div className="auth-field">
            <label htmlFor="reset-password">
              {tUI("auth:resetPassword.newPassword")}{" "}<b>*</b>
            </label>
            <div
              className={`auth-input ${errors.newPassword ? "invalid" : ""}`}
            >
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                id="reset-password"
                name="newPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder={tUI("auth:resetPassword.atLeast8Characters")}
                value={form.newPassword}
                onChange={handleChange}
                disabled={loading}
                required
                aria-invalid={Boolean(errors.newPassword)}
                aria-describedby={
                  errors.newPassword ? "reset-password-error" : undefined
                }
              />
              <button
                type="button"
                className="auth-password-toggle"
                disabled={loading}
                aria-label={
                  showPassword ? tUI("auth:resetPassword.hideNewPassword") : tUI("auth:resetPassword.showNewPassword")
                }
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? (
                  <EyeOff size={18} aria-hidden="true" />
                ) : (
                  <Eye size={18} aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.newPassword && (
              <p
                id="reset-password-error"
                className="auth-field-error"
                role="alert"
              >
                {errors.newPassword}
              </p>
            )}
          </div>

          <div className="auth-field">
            <label htmlFor="reset-confirm-password">
              {tUI("auth:register.confirmPassword")}{" "}<b>*</b>
            </label>
            <div
              className={`auth-input ${errors.confirmPassword ? "invalid" : ""}`}
            >
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                id="reset-confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder={tUI("auth:register.confirmPasswordPlaceholder")}
                value={form.confirmPassword}
                onChange={handleChange}
                disabled={loading}
                required
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={
                  errors.confirmPassword ? "reset-confirm-error" : undefined
                }
              />
              <button
                type="button"
                className="auth-password-toggle"
                disabled={loading}
                aria-label={
                  showConfirmPassword
                    ? tUI("auth:resetPassword.hideConfirmationPassword")
                    : tUI("auth:resetPassword.showConfirmationPassword")
                }
                onClick={() => setShowConfirmPassword((prev) => !prev)}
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
                id="reset-confirm-error"
                className="auth-field-error"
                role="alert"
              >
                {errors.confirmPassword}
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
            <KeyRound size={18} aria-hidden="true" />
            <StableText t={tUI} id={loading ? "auth:resetPassword.resettingPassword" : "auth:resetPassword.resetPassword"} />
          </button>
          <div className="auth-form-actions">
            <Link className="auth-link" to="/forgot-password" replace>
              <StableText t={tUI} id="auth:resetPassword.requestANewLink" />
            </Link>
          </div>
        </form>
      )}

      <footer className="auth-footer">
        <Link className="auth-link" to="/login" replace>
          <ArrowLeft size={17} aria-hidden="true" />{" "}<StableText t={tUI} id="auth:forgotPassword.backToLogin" />
        </Link>
      </footer>
    </section>
  );
};

export default ResetPassword;
