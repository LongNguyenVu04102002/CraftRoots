import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Send, ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";
import { forgotPassword } from "../../services/authService";
import { useAuth } from "../../contexts/AuthContext";

const validateForm = (values) => {
  const errors = {};
  const email = values.email.trim();
  if (!email) errors.email = "Vui lòng nhập email";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Email không hợp lệ";
  }
  return errors;
};

const ForgotPassword = () => {
  const { showAuthSuccess } = useAuth();
  const [form, setForm] = useState({ email: "" });
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Cập nhật input; lỗi API cũ không còn phù hợp sau khi sửa dữ liệu.
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");
    setSuccessMessage("");
  };

  const errors = hasAttemptedSubmit ? validateForm(form) : {};

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setHasAttemptedSubmit(true);
    setSubmitError("");
    setSuccessMessage("");
    if (Object.keys(validateForm(form)).length > 0) return;

    try {
      setLoading(true);
      const result = await forgotPassword(form.email.trim().toLowerCase());
      // Không khẳng định email đã được gửi; Backend dùng thông báo chung.
      setSuccessMessage(
        result.message ||
          "Nếu email đủ điều kiện, bạn sẽ nhận được đường dẫn đặt lại mật khẩu.",
      );
      showAuthSuccess("Đã tiếp nhận yêu cầu");
      setHasAttemptedSubmit(false);
    } catch (error) {
      setSubmitError(
        error.message || "Không thể gửi yêu cầu. Vui lòng thử lại.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="auth-page-title">
      <header className="auth-heading">
        <p className="auth-eyebrow">Tài khoản CraftRoots</p>
        <h1 id="auth-page-title">Quên mật khẩu?</h1>
        <p>Nhập email đã đăng ký để nhận đường dẫn đặt lại mật khẩu.</p>
      </header>
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={loading}
      >
        <div className="auth-field">
          <label htmlFor="forgot-email">
            Địa chỉ email <b>*</b>
          </label>
          <div className={`auth-input ${errors.email ? "invalid" : ""}`}>
            <Mail size={18} aria-hidden="true" />
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Nhập email đã đăng ký"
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
              <strong>Yêu cầu đã được tiếp nhận</strong>
              <p>{successMessage}</p>
              <p>Vui lòng kiểm tra hộp thư đến và thư rác.</p>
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
          {loading ? "Đang gửi yêu cầu..." : "Gửi yêu cầu đặt lại mật khẩu"}
        </button>
      </form>
      <footer className="auth-footer">
        <Link className="auth-link" to="/login">
          <ArrowLeft size={17} aria-hidden="true" /> Quay lại đăng nhập
        </Link>
      </footer>
    </section>
  );
};

export default ForgotPassword;
