import { CircleCheck, Clock, Circle, CircleX } from "lucide-react";

const ApplicationTimeline = ({ status }) => {
  // 1. Xác định trạng thái đơn
  const isPending = ["PENDING", "SUPPLEMENTED"].includes(status);
  const isChangesRequested = status === "CHANGES_REQUESTED";
  const isApproved = status === "APPROVED";
  const isRejected = status === "REJECTED";

  // Chỉ hiển thị timeline khi đã có đơn
  if (!isPending && !isChangesRequested && !isApproved && !isRejected) {
    return null;
  }

  return (
    <div className="application-timeline">
      <h3>Tiến trình xét duyệt</h3>

      <div className="application-timeline-steps">
        {/* Bước 1: Gửi đơn */}
        <div className="application-timeline-step">
          <div className="application-timeline-icon completed">
            <CircleCheck size={23} />
          </div>

          <strong>Gửi đơn</strong>
          <small>Đã gửi</small>
        </div>

        {/* Đường nối thứ nhất */}
        <div className="application-timeline-line completed" />

        {/* Bước 2: Xét duyệt */}
        <div className="application-timeline-step">
          <div
            className={`application-timeline-icon ${
              isPending || isChangesRequested ? "pending" : "completed"
            }`}
          >
            {isPending || isChangesRequested ? <Clock size={23} /> : <CircleCheck size={23} />}
          </div>

          <strong>Xét duyệt</strong>

          <small>{isChangesRequested ? "Cần bổ sung" : isPending ? "Đang chờ" : "Hoàn tất"}</small>
        </div>

        {/* Đường nối thứ hai */}
        <div
          className={`application-timeline-line ${
            isPending || isChangesRequested ? "" : "completed"
          }`}
        />

        {/* Bước 3: Kết quả */}
        <div className="application-timeline-step">
          <div
            className={`application-timeline-icon ${
              isApproved ? "completed" : isRejected ? "rejected" : "waiting"
            }`}
          >
            {isApproved ? (
              <CircleCheck size={23} />
            ) : isRejected ? (
              <CircleX size={23} />
            ) : (
              <Circle size={23} />
            )}
          </div>

          <strong>Kết quả</strong>

          <small>
            {isApproved ? "Đã duyệt" : isRejected ? "Từ chối" : isChangesRequested ? "Chờ bổ sung" : "Chưa có"}
          </small>
        </div>
      </div>
    </div>
  );
};

export default ApplicationTimeline;
