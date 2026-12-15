import { useTranslation } from "react-i18next";
import { useLayoutEffect, useRef } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import "./NotificationToast.css";

export default function NotificationToast({
  title,
  description,
  type = "success",
  onClose,
  durationMs = 5000,
  noticeKey,
}) {
  const { t } = useTranslation("common");
  const Icon = type === "success" ? CheckCircle2 : AlertCircle;
  const progressRef = useRef(null);

  // Reset thanh thời gian nếu toast mới thay thế toast đang hiển thị.
  // Timer tự đóng vẫn nằm ở component/context cha, không tạo timer thứ hai.
  useLayoutEffect(() => {
    const bar = progressRef.current;
    if (!bar) return;
    bar.style.animation = "none";
    void bar.offsetWidth;
    bar.style.animation = "";
  }, [noticeKey, durationMs]);

  return (
    <div
      className={`notification-toast notification-toast--${type}`}
      role={type === "warning" ? "alert" : "status"}
    >
      {/* Icon trạng thái */}
      <Icon size={22} className="notification-toast-icon" />

      {/* Nội dung */}
      <div className="notification-toast-content">
        <strong>{title}</strong>
        {description && <p>{description}</p>}
      </div>

      <div className="notification-toast-progress-track" aria-hidden="true">
        <div
          ref={progressRef}
          className="notification-toast-progress"
          style={{ "--toast-duration": `${durationMs}ms` }}
        />
      </div>

      {/* Nút đóng */}
      <button
        type="button"
        className="notification-toast-close"
        onClick={onClose}
        aria-label={t("closeNotice")}
      >
        <X size={17} />
      </button>
    </div>
  );
}
