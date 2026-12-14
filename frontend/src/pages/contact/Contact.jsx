import { apiErrorInfo, translateApiError, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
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
    errors.fullName = "public:contact.pleaseEnterYourFullName";
  } else if (values.fullName.length < 2 || values.fullName.length > 50) {
    errors.fullName = "public:contact.fullNameMustBeBetween2And50Characters";
  }

  // 2. Kiểm tra email
  if (!values.email) {
    errors.email = "public:contact.pleaseEnterYourEmail";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "public:contact.invalidEmailAddress";
  }

  // 3. Kiểm tra tiêu đề
  if (values.subject.length > 120) {
    errors.subject = "public:contact.subjectMustNotExceed120Characters";
  }

  // 4. Kiểm tra nội dung
  if (!values.message) {
    errors.message = "public:contact.pleaseEnterYourMessage";
  } else if (values.message.length < 10 || values.message.length > 2000) {
    errors.message = "public:contact.messageMustBeBetween10And2000Characters";
  }

  return errors;
};

// II. COMPONENT
const Contact = () => {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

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
  const [submitError, setSubmitError] = useApiErrorState("");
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
      const backendErrors = error.response?.data?.errorDetails ?? error.response?.data?.errors;

      if (backendErrors && Object.keys(backendErrors).length > 0) {
        setErrors(Object.fromEntries(Object.entries(backendErrors).map(([field, detail]) => [field, typeof detail === "object" && detail ? apiErrorInfo(detail) : detail])));
      } else {
        setSubmitError(
          apiErrorInfo(error, "", "public:contact.unableToSendYourMessagePleaseTryAgain"),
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
            {tUI("navbar:home")}
          </Link>

          <span>/</span>
          <span aria-current="page">{tUI("navbar:contact")}</span>
        </nav>

        <div className="contact-heading">
          <div className="contact-heading-icon">
            <MessageCircle size={30} aria-hidden="true" />
          </div>

          <div>
            <h1>{tUI("public:contact.contactUs")}</h1>

            <p>
              {tUI("public:contact.craftrootsWelcomesYourFeedbackQuestionsAndContributions")}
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
            alt={tUI("public:contact.illustrationOfTraditionalCrafts")}
            className="contact-image"
          />

          <div className="contact-info-body">
            <h2>{tUI("public:contact.connectWithCraftroots")}</h2>

            <p>
              {tUI("public:contact.helpPreserveAndShareVietnamSTraditionalCraftHeritage")}
            </p>

            <div className="contact-info-list">
              {/* Giải đáp thắc mắc */}
              <div className="contact-info-item">
                <div className="contact-info-icon">
                  <MessageCircle size={20} />
                </div>

                <div>
                  <h3>{tUI("public:contact.answeringYourQuestions")}</h3>
                  <p>{tUI("public:contact.getHelpUsingCraftroots")}</p>
                </div>
              </div>

              {/* Tiếp nhận đóng góp */}
              <div className="contact-info-item">
                <div className="contact-info-icon">
                  <HeartHandshake size={20} />
                </div>

                <div>
                  <h3>{tUI("public:contact.communityContributions")}</h3>
                  <p>{tUI("public:contact.weWelcomeFeedbackFromTheCommunity")}</p>
                </div>
              </div>

              {/* Phản hồi qua email */}
              <div className="contact-info-item">
                <div className="contact-info-icon">
                  <Mail size={20} />
                </div>

                <div>
                  <h3>{tUI("public:contact.emailResponses")}</h3>
                  <p>{tUI("public:contact.weReplyToYourEmailAddress")}</p>
                </div>
              </div>
            </div>

            <div className="contact-slogan">
              {tUI("public:contact.preserveOurRootsShareOurHeritage")}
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
            <h2>{tUI("public:contact.sendAMessage")}</h2>
            <p>
              {tUI("public:contact.fieldsMarkedWith")}{" "}<span>*</span>{" "}{tUI("public:contact.areRequired")}
            </p>
          </div>

          {/* Họ và tên, Email, Tiêu đề */}
          {[
            {
              name: "fullName",
              label: tUI("public:contact.fullName"),
              type: "text",
              placeholder: tUI("public:contact.enterYourFullName"),
              required: true,
            },
            {
              name: "email",
              label: "Email",
              type: "email",
              placeholder: tUI("public:contact.enterYourEmail"),
              required: true,
            },
            {
              name: "subject",
              label: tUI("public:contact.subject"),
              type: "text",
              placeholder: tUI("public:contact.enterASubject"),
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
                  {typeof errors[field.name] === "string" && errors[field.name].startsWith("public:contact.")
                    ? tUI(errors[field.name])
                    : translateApiError(errors[field.name])}
                </small>
              )}
            </div>
          ))}

          {/* Nội dung liên hệ */}
          <div className="contact-field">
            <label htmlFor="message">
              {tUI("public:contact.message")}{" "}<span>*</span>
            </label>

            <textarea
              id="message"
              name="message"
              rows={6}
              value={form.message}
              onChange={handleChange}
              placeholder={tUI("public:contact.enterYourMessage")}
              disabled={loading || checkingAuth}
              required
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? "message-error" : undefined}
              className={errors.message ? "input-error" : ""}
            />

            {errors.message && (
              <small id="message-error" className="contact-field-error">
                {typeof errors.message === "string" && errors.message.startsWith("public:contact.") ? tUI(errors.message) : translateApiError(errors.message)}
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
            {loading ? tUI("public:contact.sendingMessage") : tUI("public:contact.sendMessage")}
          </button>
        </form>
      </div>

      {/* 4. Thông báo thành công */}
      {showSuccess && (
        <NotificationToast
          type="success"
          durationMs={4000}
          title={tUI("public:contact.messageSentSuccessfully")}
          description={tUI("public:contact.craftrootsWillRespondToYouByEmail")}
          onClose={() => setShowSuccess(false)}
        />
      )}
    </div>
  );
};

export default Contact;
