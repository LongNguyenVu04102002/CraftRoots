// LIÊN HỆ
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { House, Send, MessageCircle, HeartHandshake, Mail } from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { createContact } from "../../services/contactService";
import NotificationToast from "../../components/NotificationToast";
import { ASSETS_IMAGES } from "../../assets/images";
import "./Contact.css";

// I. VALIDATION
const validateContact = (values) => {
  const errors = {};

  // 1. Kiểm tra họ và tên
  if (!values.fullName) {
    errors.fullName = "Vui lòng nhập họ và tên";
  } else if (values.fullName.length < 2 || values.fullName.length > 50) {
    errors.fullName = "Họ tên phải từ 2 đến 50 ký tự";
  }

  // 2. Kiểm tra email
  if (!values.email) {
    errors.email = "Vui lòng nhập email";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "Email không hợp lệ";
  }

  // 3. Kiểm tra tiêu đề
  if (values.subject.length > 120) {
    errors.subject = "Tiêu đề không được vượt quá 120 ký tự";
  }

  // 4. Kiểm tra nội dung
  if (!values.message) {
    errors.message = "Vui lòng nhập nội dung liên hệ";
  } else if (values.message.length < 10 || values.message.length > 2000) {
    errors.message = "Nội dung phải từ 10 đến 2000 ký tự";
  }

  return errors;
};

// II. COMPONENT
const Contact = () => {
  // 1. Lấy thông tin tài khoản
  const { user, checkingAuth } = useAuth();

  const defaultName = user?.fullName || "";
  const defaultEmail = user?.email || "";

  // 2. Khai báo State
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    subject: "",
    message: "",
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // 3. Xác định trang chủ theo vai trò
  const homePath =
    user?.role === "ADMIN"
      ? "/adminuser"
      : user?.role === "ARTISAN"
        ? "/artisan"
        : "/user";

  // 4. Tự động điền thông tin tài khoản
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      fullName: defaultName,
      email: defaultEmail,
    }));
  }, [defaultName, defaultEmail]);

  // 5. Tự động đóng thông báo sau 4 giây
  useEffect(() => {
    if (!showSuccess) return;

    const timer = setTimeout(() => {
      setShowSuccess(false);
    }, 4000);

    return () => clearTimeout(timer);
  }, [showSuccess]);

  // 6. Xử lý thay đổi dữ liệu
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Xóa lỗi của trường đang chỉnh sửa
    setErrors((prev) => ({
      ...prev,
      [name]: "",
    }));

    setSubmitError("");
  };

  // 7. Xử lý gửi liên hệ
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading || checkingAuth) return;

    setSubmitError("");
    setShowSuccess(false);

    // Chuẩn hóa dữ liệu
    const values = {
      fullName: form.fullName.trim(),
      email: form.email.trim().toLowerCase(),
      subject: form.subject.trim(),
      message: form.message.trim(),
    };

    // Validation Frontend
    const newErrors = validateContact(values);

    setErrors(newErrors);

    // Nếu có lỗi thì không gọi API
    if (Object.keys(newErrors).length > 0) return;

    try {
      setLoading(true);

      // Gọi API gửi liên hệ
      await createContact(values);

      // Hiển thị thông báo thành công
      setShowSuccess(true);

      // Reset form
      setForm({
        fullName: defaultName,
        email: defaultEmail,
        subject: "",
        message: "",
      });
    } catch (error) {
      // Lấy lỗi validation từ Backend
      const backendErrors = error.response?.data?.errors;

      if (backendErrors && Object.keys(backendErrors).length > 0) {
        setErrors(backendErrors);
      } else {
        setSubmitError(
          error.response?.data?.message ||
            "Không thể gửi liên hệ. Vui lòng thử lại.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // III. GIAO DIỆN
  return (
    <div className="contact-page">
      {/* 1. Breadcrumb và tiêu đề */}
      <div className="container contact-header">
        <nav className="contact-breadcrumb" aria-label="Breadcrumb">
          <Link to={homePath}>
            <House size={16} />
            Trang chủ
          </Link>

          <span>/</span>
          <span aria-current="page">Liên hệ</span>
        </nav>

        <div className="contact-heading">
          <div className="contact-heading-icon">
            <MessageCircle size={30} aria-hidden="true" />
          </div>

          <div>
            <h1>Liên hệ với chúng tôi</h1>

            <p>
              CraftRoots luôn sẵn sàng lắng nghe những ý kiến, thắc mắc và đóng
              góp của bạn.
            </p>
          </div>
        </div>
      </div>

      <div className="container contact-content">
        {/* 2. Thông tin giới thiệu */}
        <div className="contact-info">
          {/* Hình ảnh giới thiệu */}
          <img
            src={ASSETS_IMAGES.defaultCraft}
            alt="Hình ảnh minh họa nghề thủ công"
            className="contact-image"
          />

          <div className="contact-info-body">
            <h2>Kết nối cùng CraftRoots</h2>

            <p>
              Cùng gìn giữ và lan tỏa những giá trị di sản thủ công truyền thống
              Việt Nam.
            </p>

            <div className="contact-info-list">
              {/* Giải đáp thắc mắc */}
              <div className="contact-info-item">
                <div className="contact-info-icon">
                  <MessageCircle size={20} />
                </div>

                <div>
                  <h3>Giải đáp thắc mắc</h3>
                  <p>Hỗ trợ bạn trong quá trình sử dụng CraftRoots.</p>
                </div>
              </div>

              {/* Tiếp nhận đóng góp */}
              <div className="contact-info-item">
                <div className="contact-info-icon">
                  <HeartHandshake size={20} />
                </div>

                <div>
                  <h3>Tiếp nhận đóng góp</h3>
                  <p>Lắng nghe những ý kiến từ cộng đồng.</p>
                </div>
              </div>

              {/* Phản hồi qua email */}
              <div className="contact-info-item">
                <div className="contact-info-icon">
                  <Mail size={20} />
                </div>

                <div>
                  <h3>Phản hồi qua email</h3>
                  <p>Gửi phản hồi đến địa chỉ email của bạn.</p>
                </div>
              </div>
            </div>

            <div className="contact-slogan">
              Gìn giữ cội nguồn. Lan tỏa giá trị.
            </div>
          </div>
        </div>

        {/* 3. Form gửi liên hệ */}
        <form
          className="form-card contact-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="contact-form-heading">
            <h2>Gửi lời nhắn</h2>
            <p>
              Các trường có dấu <span>*</span> là bắt buộc.
            </p>
          </div>

          {/* Họ và tên, Email, Tiêu đề */}
          {[
            {
              name: "fullName",
              label: "Họ và tên",
              type: "text",
              placeholder: "Nhập họ và tên",
              required: true,
            },
            {
              name: "email",
              label: "Email",
              type: "email",
              placeholder: "Nhập email",
              required: true,
            },
            {
              name: "subject",
              label: "Tiêu đề",
              type: "text",
              placeholder: "Nhập tiêu đề liên hệ",
              required: false,
            },
          ].map((field) => (
            <div className="contact-field" key={field.name}>
              <label htmlFor={field.name}>
                {field.label}
                {field.required && <span> *</span>}
              </label>

              <input
                id={field.name}
                name={field.name}
                type={field.type}
                placeholder={field.placeholder}
                value={form[field.name]}
                onChange={handleChange}
                disabled={loading || checkingAuth}
                required={field.required}
                aria-invalid={Boolean(errors[field.name])}
                aria-describedby={
                  errors[field.name] ? `${field.name}-error` : undefined
                }
                className={errors[field.name] ? "input-error" : ""}
              />

              {errors[field.name] && (
                <small
                  id={`${field.name}-error`}
                  className="contact-field-error"
                >
                  {errors[field.name]}
                </small>
              )}
            </div>
          ))}

          {/* Nội dung liên hệ */}
          <div className="contact-field">
            <label htmlFor="message">
              Nội dung liên hệ <span>*</span>
            </label>

            <textarea
              id="message"
              name="message"
              rows={6}
              value={form.message}
              onChange={handleChange}
              placeholder="Nhập nội dung bạn muốn gửi..."
              disabled={loading || checkingAuth}
              required
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? "message-error" : undefined}
              className={errors.message ? "input-error" : ""}
            />

            {errors.message && (
              <small id="message-error" className="contact-field-error">
                {errors.message}
              </small>
            )}
          </div>

          {/* Lỗi chung từ Backend */}
          {submitError && (
            <div className="contact-submit-error" role="alert">
              {submitError}
            </div>
          )}

          {/* Nút gửi liên hệ */}
          <button
            type="submit"
            className="btn-primary"
            disabled={loading || checkingAuth}
          >
            <Send size={18} />
            {loading ? "Đang gửi liên hệ..." : "Gửi liên hệ"}
          </button>
        </form>
      </div>

      {/* 4. Thông báo thành công */}
      {showSuccess && (
        <NotificationToast
          type="success"
          durationMs={4000}
          title="Gửi liên hệ thành công"
          description="CraftRoots sẽ phản hồi bạn qua email."
          onClose={() => setShowSuccess(false)}
        />
      )}
    </div>
  );
};

export default Contact;
