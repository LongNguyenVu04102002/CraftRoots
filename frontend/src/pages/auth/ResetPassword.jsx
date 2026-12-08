import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  LockKeyhole,
  Eye,
  EyeOff,
  KeyRound,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import { resetPassword } from "../../services/authService";
import { useAuth } from "../../contexts/AuthContext";

// Đồng bộ validation với Backend; không trim mật khẩu.
const validateForm = (values) => {
  const errors = {};
  if (!values.newPassword) {
    errors.newPassword = "Vui lòng nhập mật khẩu mới";
  } else if (values.newPassword.length < 8) {
    errors.newPassword = "Mật khẩu mới phải có ít nhất 8 ký tự";
  } else if (new TextEncoder().encode(values.newPassword).length > 72) {
    errors.newPassword = "Mật khẩu không được vượt quá 72 byte UTF-8";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Vui lòng xác nhận mật khẩu";
  } else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = "Mật khẩu xác nhận không khớp";
  }
  return errors;
};

const ResetPassword = () => {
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
  const [submitError, setSubmitError] = useState("");

  const errors = hasAttemptedSubmit ? validateForm(form) : {};

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !isTokenFormatValid) return;
    setHasAttemptedSubmit(true);
    setSubmitError("");
    if (Object.keys(validateForm(form)).length > 0) return;

    setLoading(true);
    try {
      await resetPassword({
        token,
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword,
      });
    } catch (error) {
      setSubmitError(
        error.message || "Không thể đặt lại mật khẩu. Vui lòng thử lại.",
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
      "Đặt lại mật khẩu thành công!",
      logoutFailed
        ? "Hãy đăng nhập lại bằng mật khẩu mới. Không thể xóa cookie phiên cũ."
        : "Vui lòng đăng nhập lại bằng mật khẩu mới.",
    );
    navigate("/login", { replace: true });
  };

  return (
    <section aria-labelledby="auth-page-title">
      <header className="auth-heading">
        <p className="auth-eyebrow">Tài khoản CraftRoots</p>
        <h1 id="auth-page-title">Đặt lại mật khẩu</h1>
        <p>Tạo mật khẩu mới để tiếp tục sử dụng tài khoản của bạn.</p>
      </header>

      {!isTokenFormatValid ? (
        <div className="auth-form">
          <div className="auth-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <div>
              <strong>Đường dẫn đặt lại mật khẩu không hợp lệ</strong>
              <p>Vui lòng yêu cầu đường dẫn mới.</p>
            </div>
          </div>
          <Link className="auth-link" to="/forgot-password" replace>
            Yêu cầu đường dẫn mới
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
              Mật khẩu mới <b>*</b>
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
                placeholder="Ít nhất 8 ký tự"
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
                  showPassword ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"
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
              Xác nhận mật khẩu <b>*</b>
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
                placeholder="Nhập lại mật khẩu"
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
                    ? "Ẩn mật khẩu xác nhận"
                    : "Hiện mật khẩu xác nhận"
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
            {loading ? "Đang đặt lại mật khẩu..." : "Đặt lại mật khẩu"}
          </button>
          <div className="auth-form-actions">
            <Link className="auth-link" to="/forgot-password" replace>
              Yêu cầu đường dẫn mới
            </Link>
          </div>
        </form>
      )}

      <footer className="auth-footer">
        <Link className="auth-link" to="/login" replace>
          <ArrowLeft size={17} aria-hidden="true" /> Quay lại đăng nhập
        </Link>
      </footer>
    </section>
  );
};

export default ResetPassword;
