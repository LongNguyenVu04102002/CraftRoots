import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { getLocale } from "../../i18n/locale.js";
import {
  CalendarDays,
  CalendarCheck,
  BriefcaseBusiness,
  FileText,
  ChevronDown,
  Link as LinkIcon,
  ExternalLink,
} from "lucide-react";

const ApplicationDetails = ({ application }) => {
  const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

  // 1. Kiểm tra dữ liệu
  if (!application) return null;

  // 2. Lấy các trường cần sử dụng
  const {
    status,
    introduction,
    experienceYears,
    evidenceUrls = [],
    submittedAt,
    reviewedAt,
  } = application;

  // 3. Tên trạng thái hiển thị
  const statusLabels = {
    PENDING: tUI("artisan:applicationDetails.pendingReview"),
    CHANGES_REQUESTED: tUI("artisan:applicationDetails.requestAdditionalInformation"),
    SUPPLEMENTED: tUI("artisan:applicationDetails.resubmittedPendingReview"),
    APPROVED: tUI("artisan:applicationDetails.approved"),
    REJECTED: tUI("artisan:applicationDetails.rejected"),
  };

  // 4. Định dạng ngày tháng
  const formatDate = (value) => {
    if (!value) return uiI18n.t("artisan:applicationDetails.notUpdated");

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return uiI18n.t("artisan:applicationDetails.notUpdated");
    }

    return date.toLocaleDateString(getLocale());
  };

  // 5. Chỉ hiển thị liên kết HTTP hoặc HTTPS hợp lệ
  const safeEvidenceUrls = (
    Array.isArray(evidenceUrls) ? evidenceUrls : []
  ).filter((url) => {
    if (typeof url !== "string") return false;

    try {
      const parsedUrl = new URL(url);

      return ["http:", "https:"].includes(parsedUrl.protocol);
    } catch {
      return false;
    }
  });

  return (
    <>
      {/* A. Thông tin tổng quan */}
      <div className="apply-artisan-summary">
        {/* Ngày gửi đơn */}
        <div className="apply-artisan-summary-row">
          <div className="apply-artisan-summary-label">
            <CalendarDays size={18} />
            <span>{tUI("artisan:applicationDetails.applicationDate")}</span>
          </div>

          <strong>{formatDate(submittedAt)}</strong>
        </div>

        {/* Kinh nghiệm */}
        <div className="apply-artisan-summary-row">
          <div className="apply-artisan-summary-label">
            <BriefcaseBusiness size={18} />
            <span>{tUI("artisan:applicationDetails.experience")}</span>
          </div>

          <strong>
            {experienceYears != null
              ? tUI("artisan:applicationDetails.v1Years", { v1: experienceYears })
              : tUI("artisan:applicationDetails.notUpdated")}
          </strong>
        </div>

        {/* Ngày xét duyệt */}
        {!["PENDING", "SUPPLEMENTED"].includes(status) && (
          <div className="apply-artisan-summary-row">
            <div className="apply-artisan-summary-label">
              <CalendarCheck size={18} />
              <span>{tUI("artisan:applicationDetails.reviewDate")}</span>
            </div>

            <strong>{formatDate(reviewedAt)}</strong>
          </div>
        )}

        {/* Trạng thái */}
        <div className="apply-artisan-summary-row">
          <span>{tUI("artisan:applicationDetails.status")}</span>

          <span
            className={`apply-artisan-status-badge ${
              status?.toLowerCase() || ""
            }`}
          >
            {statusLabels[status] || tUI("artisan:applicationDetails.unknown")}
          </span>
        </div>
      </div>

      {/* B. Chi tiết hồ sơ đã gửi */}
      <details className="application-details">
        <summary className="application-details-toggle">
          <FileText size={19} />

          <span>{tUI("artisan:applicationDetails.submittedProfileInformation")}</span>

          <ChevronDown size={18} className="application-details-chevron" />
        </summary>

        <div className="application-details-body">
          {/* Giới thiệu bản thân */}
          <div className="application-details-field">
            <h4>{tUI("artisan:applicationDetails.aboutYourself")}</h4>

            <p>{introduction || tUI("artisan:applicationDetails.noInformationAvailable")}</p>
          </div>

          {/* Danh sách minh chứng */}
          <div className="application-details-field">
            <h4>{tUI("artisan:applicationDetails.evidenceLinks")}{safeEvidenceUrls.length})</h4>

            {safeEvidenceUrls.length > 0 ? (
              <div className="application-details-evidence">
                {safeEvidenceUrls.map((url, index) => (
                  <a
                    key={`${url}-${index}`}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="application-evidence-link"
                  >
                    <LinkIcon size={18} />

                    <div>
                      <strong>{uiI18n.t("artisan:applicationDetails.evidence")}{" "}{index + 1}</strong>

                      <span>{url}</span>
                    </div>

                    <ExternalLink size={16} />
                  </a>
                ))}
              </div>
            ) : (
              <p>{tUI("artisan:applicationDetails.noValidEvidenceLinks")}</p>
            )}
          </div>
        </div>
      </details>
    </>
  );
};

export default ApplicationDetails;
