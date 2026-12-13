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
    PENDING: "Chờ xét duyệt",
    CHANGES_REQUESTED: "Yêu cầu bổ sung",
    SUPPLEMENTED: "Đã bổ sung, chờ xét duyệt",
    APPROVED: "Đã phê duyệt",
    REJECTED: "Bị từ chối",
  };

  // 4. Định dạng ngày tháng
  const formatDate = (value) => {
    if (!value) return "Chưa cập nhật";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Chưa cập nhật";
    }

    return date.toLocaleDateString("vi-VN");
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
            <span>Ngày gửi đơn</span>
          </div>

          <strong>{formatDate(submittedAt)}</strong>
        </div>

        {/* Kinh nghiệm */}
        <div className="apply-artisan-summary-row">
          <div className="apply-artisan-summary-label">
            <BriefcaseBusiness size={18} />
            <span>Kinh nghiệm</span>
          </div>

          <strong>
            {experienceYears != null
              ? `${experienceYears} năm`
              : "Chưa cập nhật"}
          </strong>
        </div>

        {/* Ngày xét duyệt */}
        {!["PENDING", "SUPPLEMENTED"].includes(status) && (
          <div className="apply-artisan-summary-row">
            <div className="apply-artisan-summary-label">
              <CalendarCheck size={18} />
              <span>Ngày xét duyệt</span>
            </div>

            <strong>{formatDate(reviewedAt)}</strong>
          </div>
        )}

        {/* Trạng thái */}
        <div className="apply-artisan-summary-row">
          <span>Trạng thái</span>

          <span
            className={`apply-artisan-status-badge ${
              status?.toLowerCase() || ""
            }`}
          >
            {statusLabels[status] || "Không xác định"}
          </span>
        </div>
      </div>

      {/* B. Chi tiết hồ sơ đã gửi */}
      <details className="application-details">
        <summary className="application-details-toggle">
          <FileText size={19} />

          <span>Thông tin hồ sơ đã gửi</span>

          <ChevronDown size={18} className="application-details-chevron" />
        </summary>

        <div className="application-details-body">
          {/* Giới thiệu bản thân */}
          <div className="application-details-field">
            <h4>Giới thiệu bản thân</h4>

            <p>{introduction || "Chưa có thông tin"}</p>
          </div>

          {/* Danh sách minh chứng */}
          <div className="application-details-field">
            <h4>Đường dẫn minh chứng ({safeEvidenceUrls.length})</h4>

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
                      <strong>Minh chứng {index + 1}</strong>

                      <span>{url}</span>
                    </div>

                    <ExternalLink size={16} />
                  </a>
                ))}
              </div>
            ) : (
              <p>Không có đường dẫn minh chứng hợp lệ.</p>
            )}
          </div>
        </div>
      </details>
    </>
  );
};

export default ApplicationDetails;
