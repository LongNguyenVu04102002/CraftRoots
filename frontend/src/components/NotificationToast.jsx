import { CheckCircle2, AlertCircle, X } from "lucide-react";
import "./NotificationToast.css";

export default function NotificationToast({
  title,
  description,
  type = "success",
  onClose,
}) {
  const Icon = type === "success" ? CheckCircle2 : AlertCircle;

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

      {/* Nút đóng */}
      <button
        type="button"
        className="notification-toast-close"
        onClick={onClose}
        aria-label="Đóng thông báo"
      >
        <X size={17} />
      </button>
    </div>
  );
}
