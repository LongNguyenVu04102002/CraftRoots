import { useTranslation } from "react-i18next";
import { CircleCheck, Clock, Circle, CircleX } from "lucide-react";

const ApplicationTimeline = ({ status }) => {
  const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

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
      <h3>{tUI("artisan:applicationTimeline.reviewProgress")}</h3>

      <div className="application-timeline-steps">
        {/* Bước 1: Gửi đơn */}
        <div className="application-timeline-step">
          <div className="application-timeline-icon completed">
            <CircleCheck size={23} />
          </div>

          <strong>{tUI("artisan:applicationTimeline.submitApplication")}</strong>
          <small>{tUI("artisan:applicationTimeline.submitted")}</small>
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

          <strong>{tUI("artisan:applicationTimeline.review")}</strong>

          <small>{isChangesRequested ? tUI("artisan:applicationTimeline.moreInformationNeeded") : isPending ? tUI("artisan:applicationTimeline.pending") : tUI("artisan:applicationTimeline.completed")}</small>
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

          <strong>{tUI("artisan:applicationTimeline.result")}</strong>

          <small>
            {isApproved ? tUI("artisan:applicationTimeline.approved") : isRejected ? tUI("artisan:applicationTimeline.reject") : isChangesRequested ? tUI("artisan:applicationTimeline.awaitingAdditionalInformation") : tUI("artisan:applicationTimeline.notAvailable")}
          </small>
        </div>
      </div>
    </div>
  );
};

export default ApplicationTimeline;
