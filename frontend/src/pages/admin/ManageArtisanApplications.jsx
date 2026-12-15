import { apiErrorInfo, translateApiError, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { getLocale } from "../../i18n/locale.js";
import AdminStatCard from "../../components/admin/AdminStatCard";
import useModalExit from "../../components/motion/useModalExit";
// QUẢN LÝ ĐƠN ĐĂNG KÝ NGHỆ NHÂN
import { useState, useEffect, useRef } from "react";

import {
  ClipboardCheck,
  Clock3,
  MessageSquare,
  FileCheck,
  CheckCircle2,
  XCircle,
  UserRound,
  Eye,
  X,
  Link as LinkIcon,
  ExternalLink,
} from "lucide-react";

import {
  getAdminArtisanApplications,
  reviewAdminArtisanApplication,
} from "../../services/adminArtisanApplicationService";

import "./ManageArtisanApplications.css";

import Pagination from "../../components/Pagination";
import { useToast } from "../../contexts/ToastContext";

export default function ManageArtisanApplications() {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  //1. Danh sách đơn đăng ký
  const [applications, setApplications] = useState([]);
  const [statistics, setStatistics] = useState(null);

  // Bộ lọc trạng thái đơn đăng ký
  const [statusFilter, setStatusFilter] = useState("PENDING");

  // Trang muốn lấy dữ liệu
  const [requestedPage, setRequestedPage] = useState(1);

  //2. Thông tin phân trang
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  //3. Trạng thái tải dữ liệu
  const [loading, setLoading] = useState(true);

  //4. Lỗi khi gọi API
  const [error, setError] = useApiErrorState("");

  //5. Yêu cầu tải lại danh sách
  const [refreshKey, setRefreshKey] = useState(0);
  //6. Quản lý Modal chi tiết hồ sơ
  const [selectedUser, setSelectedUser] = useState(null);

  //7. Dữ liệu xét duyệt
  const [decision, setDecision] = useState("");
  const [reviewNote, setReviewNote] = useState("");

  //8. Trạng thái xử lý xét duyệt
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useApiErrorState("");
  const [reviewAttempted, setReviewAttempted] = useState(false);
  const [reviewConflict, setReviewConflict] = useState(false);

  //9. Thông báo sau khi xét duyệt
  const { showToast } = useToast();

  //10. Tham chiếu đến Modal
  const dialogRef = useRef(null);
  const exitModal = useModalExit(dialogRef);
  //6. Lấy danh sách đơn đăng ký nghệ nhân
  useEffect(() => {
    const controller = new AbortController();

    const loadApplications = async () => {
      try {
        setLoading(true);
        setError("");

        // Các tham số gửi lên Backend
        const params = {
          status: statusFilter,
          page: requestedPage,
          limit: pagination.limit,
        };

        // Gọi API lấy danh sách
        const data = await getAdminArtisanApplications(params, { signal: controller.signal });

        // Bỏ qua response đã cũ
        if (controller.signal.aborted) return;

        // Cập nhật dữ liệu
        setApplications(data.applications);
        setStatistics(data.statistics ?? null);
        setPagination(data.pagination);
      } catch (error) {
        if (controller.signal.aborted) return;

        setError(apiErrorInfo(error, "", "admin:manageArtisanApplications.unableToLoadApplications"));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadApplications();

    return () => {
      controller.abort();
    };
  }, [statusFilter, requestedPage, pagination.limit, refreshKey]);
  //7. Tên trạng thái đơn đăng ký
  const statusLabels = {
    PENDING: tUI("admin:dashboardSections.pendingReview"),
    CHANGES_REQUESTED: tUI("admin:manageArtisanApplications.requestAdditionalInformation"),
    SUPPLEMENTED: tUI("admin:manageArtisanApplications.resubmitted"),
    APPROVED: tUI("admin:manageArtisanApplications.approved"),
    REJECTED: tUI("admin:manageArtisanApplications.rejected"),
  };

  //8. Định dạng ngày tháng
  const formatDate = (value) => {
    if (!value) return uiI18n.t("admin:manageArtisanApplications.notUpdated");

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return uiI18n.t("admin:manageArtisanApplications.notUpdated");
    }

    return date.toLocaleDateString(getLocale());
  };
  //9. Thay đổi bộ lọc trạng thái
  const handleFilterChange = (newStatus) => {
    // Không cập nhật nếu bộ lọc và trang không thay đổi
    if (newStatus === statusFilter && requestedPage === 1) {
      return;
    }

    setLoading(true);

    setStatusFilter(newStatus);

    // Quay về trang đầu tiên khi đổi bộ lọc
    setRequestedPage(1);
  };

  //10. Xử lý chuyển trang
  const handlePageChange = (newPage) => {
    // Không chuyển trang khi đang tải
    if (loading) return;

    // Kiểm tra trang hợp lệ
    if (newPage < 1 || newPage > pagination.totalPages) {
      return;
    }

    // Không gọi lại API nếu vẫn ở trang hiện tại
    if (newPage === requestedPage) return;

    setLoading(true);

    setRequestedPage(newPage);
  };
  //11. Mở Modal chi tiết hồ sơ
  const handleOpenModal = (user) => {
    if (loading || error || reviewing) return;

    // Reset dữ liệu của lần xét duyệt trước
    setDecision("");
    setReviewNote("");
    setReviewError("");
    setReviewAttempted(false);
    setReviewConflict(false);

    // Lưu tài khoản được chọn
    setSelectedUser(user);
  };

  //12. Đóng Modal
  const handleCloseModal = () => {
    // Không đóng khi đang gửi request
    if (reviewing) return;

    exitModal(() => setSelectedUser(null));
  };
  //13. Điều khiển Modal
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!selectedUser || !dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [selectedUser]);
  //14. Thông tin đơn đang được xem
  const selectedApplication = selectedUser?.artisanApplication;

  //15. Kiểm tra trạng thái đơn
  const isPending = ["PENDING", "SUPPLEMENTED"].includes(
    selectedApplication?.status,
  );

  //16. Kiểm tra điều kiện xét duyệt
  const canReview =
    selectedUser?.role === "USER" &&
    selectedUser?.accountStatus === "ACTIVE" &&
    isPending;
  //17. Lý do không thể xét duyệt
  let reviewBlockReason = "";

  if (selectedUser && isPending) {
    if (selectedUser.accountStatus !== "ACTIVE") {
      reviewBlockReason =
        tUI("admin:manageArtisanApplications.theAccountIsNotActiveCheckItsStatusBeforeReviewing");
    } else if (selectedUser.role !== "USER") {
      reviewBlockReason =
        tUI("admin:manageArtisanApplications.theAccountIsNoLongerEligibleForArtisanApplicationReview");
    }
  }
  //18. Lấy danh sách minh chứng hợp lệ
  const evidenceUrls = Array.isArray(selectedApplication?.evidenceUrls)
    ? selectedApplication.evidenceUrls
    : [];

  const safeEvidenceUrls = evidenceUrls.flatMap((url) => {
    if (typeof url !== "string") return [];

    try {
      const parsedUrl = new URL(url);

      return ["http:", "https:"].includes(parsedUrl.protocol)
        ? [parsedUrl.href]
        : [];
    } catch {
      return [];
    }
  });
  //19. Validate quyết định xét duyệt
  const validateDecision = () => {
    if (!["APPROVED", "REJECTED", "REQUEST_CHANGES"].includes(decision)) {
      return uiI18n.t("admin:manageArtisanApplications.selectAReviewDecision");
    }

    return "";
  };

  //20. Validate ghi chú xét duyệt
  const validateReviewNote = () => {
    const note = reviewNote.trim();

    if (note.length > 500) {
      return uiI18n.t("admin:manageArtisanApplications.reviewNotesMustNotExceed500Characters");
    }

    if (["REJECTED", "REQUEST_CHANGES"].includes(decision) && !note) {
      return decision === "REJECTED"
        ? uiI18n.t("admin:manageArtisanApplications.enterAReasonForRejectingTheApplication")
        : uiI18n.t("admin:manageArtisanApplications.specifyTheAdditionalInformationRequired");
    }

    return "";
  };

  //21. Chỉ hiển thị lỗi khi đã bấm xác nhận
  const decisionError = reviewAttempted ? validateDecision() : "";

  const reviewNoteError = reviewAttempted ? validateReviewNote() : "";
  //22. Xác nhận xét duyệt hồ sơ
  const handleReviewApplication = async (e) => {
    e.preventDefault();

    //1. Kiểm tra điều kiện
    if (!selectedUser || !canReview || reviewing || reviewConflict) {
      return;
    }

    //2. Validate dữ liệu
    setReviewAttempted(true);
    setReviewError("");

    if (validateDecision() || validateReviewNote()) {
      return;
    }

    try {
      //3. Bắt đầu xử lý
      setReviewing(true);

      //4. Gọi API xét duyệt
      await reviewAdminArtisanApplication(
        selectedUser._id,
        decision,
        reviewNote.trim(),
      );

      //5. Thông báo thành công
      showToast({
        type: "success",

        title:
          decision === "APPROVED"
            ? uiI18n.t("admin:manageArtisanApplications.applicationApprovedSuccessfully")
            : decision === "REQUEST_CHANGES"
              ? uiI18n.t("admin:manageArtisanApplications.additionalInformationRequested")
              : uiI18n.t("admin:manageArtisanApplications.applicationRejectedSuccessfully"),

        description:
          decision === "APPROVED"
            ? uiI18n.t("admin:manageArtisanApplications.accountV1HasBeenGrantedArtisanAccess", { v1: selectedUser.fullName })
            : decision === "REQUEST_CHANGES"
              ? uiI18n.t("admin:manageArtisanApplications.v1MustSupplementTheApplicationWithin2Days", { v1: selectedUser.fullName })
              : uiI18n.t("admin:manageArtisanApplications.v1SApplicationHasBeenRejected", { v1: selectedUser.fullName }),
      });

      //6. Đóng Modal
      exitModal(() => setSelectedUser(null));

      //7. Quay về trang đầu và tải lại danh sách
      setLoading(true);
      setRequestedPage(1);
      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      const httpStatus = error.response?.status ?? error.status;

      // Hồ sơ hoặc tài khoản không còn hợp lệ
      if ([404, 409].includes(httpStatus)) {
        setReviewConflict(true);

        setReviewError(
          uiI18n.t("admin:manageArtisanApplications.v1CloseTheDialogAndCheckTheListAgain", { v1: translateApiError(error, "", "admin:manageArtisanApplications.applicationNoLongerEligibleForReview") }),
        );

        setLoading(true);
        setRequestedPage(1);
        setRefreshKey((prev) => prev + 1);
      } else {
        setReviewError(
          apiErrorInfo(error, "", "admin:manageArtisanApplications.unableToReviewTheApplicationPleaseTryAgain"),
        );
      }
    } finally {
      setReviewing(false);
    }
  };
  return (
    <div className="admin-page manage-applications-page">
      {/* 1. Tiêu đề */}
      <div className="admin-page-heading manage-applications-heading">
        <div>
          <h1>{tUI("admin:manageArtisanApplications.manageArtisanApplications")}</h1>

          <p>{tUI("admin:manageArtisanApplications.manageAndReviewApplicationsForArtisanAccess")}</p>
        </div>

        <ClipboardCheck size={28} />
      </div>
      {/* 2. Tổng số đơn đăng ký */}
      <div className="admin-stat-grid" aria-busy={loading}>
        {[
          ["ALL", tUI("admin:manageArtisanApplications.totalApplications"), ClipboardCheck, "primary"],
          ["PENDING", tUI("admin:dashboardSections.pendingReview"), Clock3, "warning"],
          ["CHANGES_REQUESTED", tUI("admin:manageArtisanApplications.requestAdditionalInformation"), MessageSquare, "changes"],
          ["SUPPLEMENTED", tUI("admin:manageArtisanApplications.resubmitted"), FileCheck, "info"],
          ["APPROVED", tUI("admin:manageArtisanApplications.approved"), CheckCircle2, "success"],
          ["REJECTED", tUI("admin:manageArtisanApplications.rejected"), XCircle, "danger"],
        ].map(([key, label, icon, tone]) => (
          <AdminStatCard key={key} label={label} value={statistics?.[key === "ALL" ? "total" : key]} icon={icon} tone={tone}
            selected={statusFilter === key} onClick={() => handleFilterChange(key)} />
        ))}
      </div>
      {/* 3. Bộ lọc đơn đăng ký */}
      <div className="admin-filter-card manage-applications-filters">
        <label htmlFor="applicationStatusFilter">{tUI("admin:manageArtisanApplications.applicationStatus")}</label>

        <div className="admin-filter-row manage-applications-filter-row">
          <select
            id="applicationStatusFilter"
            value={statusFilter}
            onChange={(e) => handleFilterChange(e.target.value)}
          >
            <option value="PENDING">{tUI("admin:dashboardSections.pendingReview")}</option>

            <option value="CHANGES_REQUESTED">{tUI("admin:manageArtisanApplications.requestAdditionalInformation")}</option>

            <option value="SUPPLEMENTED">{tUI("admin:manageArtisanApplications.resubmitted")}</option>

            <option value="APPROVED">{tUI("admin:manageArtisanApplications.approved")}</option>

            <option value="REJECTED">{tUI("admin:manageArtisanApplications.rejected")}</option>

            <option value="ALL">{tUI("admin:manageArtisanApplications.allApplications")}</option>
          </select>

          <button
            type="button"
            className="admin-reset-button manage-applications-reset"
            onClick={() => handleFilterChange("PENDING")}
          >
            Reset
          </button>
        </div>
      </div>
      {/* 3. Hiển thị lỗi API */}
      {error && (
        <div className="manage-applications-error" role="alert">
          <span>{error}</span>

          <button
            type="button"
            className="manage-applications-view"
            onClick={() => setRefreshKey((prev) => prev + 1)}
          >
            {tUI("common:retry")}
          </button>
        </div>
      )}

      {/* 4. Bảng danh sách đơn đăng ký */}
      {!error && (
        <div
          className="admin-table-wrapper manage-applications-table-wrapper"
          aria-busy={loading}
        >
          <table role="table" data-responsive-table="true" className="admin-table manage-applications-table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">{tUI("common:rowNumber")}</th>
                <th role="columnheader" scope="col">{tUI("admin:manageArtisanApplications.applicant")}</th>
                <th role="columnheader" scope="col">{tUI("admin:manageArtisanApplications.experience")}</th>
                <th role="columnheader" scope="col">{tUI("admin:manageArtisanApplications.applicationDate")}</th>
                <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.status")}</th>
                <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.actions")}</th>
              </tr>
            </thead>

            <tbody role="rowgroup">
              {applications.map((user, index) => {
                const application = user.artisanApplication;

                return (
                  <tr role="row" key={user._id}>
                    {/* 1. Số thứ tự */}
                    <td role="cell" data-label={tUI("common:rowNumber")}>
                      {(pagination.page - 1) * pagination.limit + index + 1}
                    </td>

                    {/* 2. Thông tin người đăng ký */}
                    <td role="cell" data-label={uiI18n.t("admin:manageArtisanApplications.applicant")}>
                      <div className="manage-applications-person">
                        <div className="manage-applications-avatar">
                          {user.avatarUrl ? (
                            <img
                              src={
                                new URL(user.avatarUrl, "http://localhost:5000")
                                  .href
                              }
                              alt={user.fullName}
                            />
                          ) : (
                            <UserRound size={20} />
                          )}
                        </div>

                        <div className="manage-applications-person-info">
                          <strong>{user.fullName}</strong>
                          <span>{user.email}</span>
                        </div>
                      </div>
                    </td>

                    {/* 3. Kinh nghiệm */}
                    <td role="cell" data-label={uiI18n.t("admin:manageArtisanApplications.experience")}>
                      {application?.experienceYears != null
                        ? uiI18n.t("admin:manageArtisanApplications.v1Years", { v1: application.experienceYears })
                        : uiI18n.t("admin:manageArtisanApplications.notUpdated")}
                    </td>

                    {/* 4. Ngày gửi đơn */}
                    <td role="cell" data-label={uiI18n.t("admin:manageArtisanApplications.applicationDate")}>{formatDate(application?.submittedAt)}</td>

                    {/* 5. Trạng thái đơn */}
                    <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.status")}>
                      <span
                        className={`manage-applications-badge ${
                          application?.status?.toLowerCase() ?? "unknown"
                        }`}
                      >
                        {statusLabels[application?.status] || uiI18n.t("admin:manageArtisanApplications.unknown")}
                      </span>
                    </td>

                    {/* 6. Xem hồ sơ */}
                    <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.actions")} data-mobile-wide="true">
                      <button
                        type="button"
                        className="manage-applications-view"
                        disabled={loading || reviewing}
                        onClick={() => handleOpenModal(user)}
                      >
                        <Eye size={16} />
                        {uiI18n.t("admin:manageArtisanApplications.viewApplication")}
                      </button>
                    </td>
                  </tr>
                );
              })}

              {/* Chưa có dữ liệu */}
              {applications.length === 0 && (
                <tr role="row">
                  <td role="cell"
                    colSpan={6}
                    className="admin-table-empty manage-applications-empty"
                  >
                    {loading
                      ? tUI("admin:manageArtisanApplications.loadingApplications")
                      : tUI("admin:manageArtisanApplications.noApplications")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {/* 5. Phân trang */}
      {!error && (
        <Pagination
          pagination={pagination}
          loading={loading}
          onPageChange={handlePageChange}
          itemLabelKey="items.application"
        />
      )}
      {/* 6. MODAL CHI TIẾT VÀ XÉT DUYỆT HỒ SƠ */}
      {selectedUser && (
        <dialog
          ref={dialogRef}
          className="manage-applications-modal"
          aria-labelledby="application-modal-title"
          onCancel={(e) => {
            e.preventDefault();
            handleCloseModal();
          }}
        >
          <form
            className="manage-applications-modal-form"
            onSubmit={handleReviewApplication}
            noValidate
          >
            {/* A. HEADER */}
            <div className="manage-applications-modal-header">
              <div>
                <h2 id="application-modal-title">{tUI("admin:manageArtisanApplications.applicationDetails")}</h2>

                <p>{tUI("admin:manageArtisanApplications.artisanApplicationInformation")}</p>
              </div>

              <button
                type="button"
                className="manage-applications-close"
                aria-label={tUI("admin:manageArtisanApplications.closeApplication")}
                disabled={reviewing}
                onClick={handleCloseModal}
              >
                <X size={22} />
              </button>
            </div>

            {/* B. NỘI DUNG MODAL */}
            <div className="manage-applications-modal-body">
              {/* 1. Thông tin người đăng ký */}
              <div className="manage-applications-modal-profile">
                <div className="manage-applications-avatar">
                  {selectedUser.avatarUrl ? (
                    <img
                      src={
                        new URL(selectedUser.avatarUrl, "http://localhost:5000")
                          .href
                      }
                      alt={selectedUser.fullName}
                    />
                  ) : (
                    <UserRound size={28} />
                  )}
                </div>

                <div className="manage-applications-person-info">
                  <strong>{selectedUser.fullName}</strong>
                  <span>{selectedUser.email}</span>
                </div>

                <span
                  className={`manage-applications-badge ${
                    selectedApplication?.status?.toLowerCase() ?? "unknown"
                  }`}
                >
                  {statusLabels[selectedApplication?.status] ||
                    tUI("admin:manageArtisanApplications.unknown")}
                </span>
              </div>

              {/* 2. Thông tin tổng quan */}
              <div className="manage-applications-detail-grid">
                <div>
                  <span>{tUI("admin:manageArtisanApplications.phoneNumber")}</span>
                  <strong>{selectedUser.phone || tUI("admin:manageArtisanApplications.notUpdated")}</strong>
                </div>

                <div>
                  <span>{tUI("admin:manageArtisanApplications.currentRole")}</span>
                  <strong>{selectedUser.role}</strong>
                </div>

                <div>
                  <span>{tUI("admin:dashboardSections.accountStatus")}</span>
                  <strong>{selectedUser.accountStatus}</strong>
                </div>

                <div>
                  <span>{tUI("admin:manageArtisanApplications.yearsOfExperience")}</span>
                  <strong>
                    {selectedApplication?.experienceYears != null
                      ? tUI("admin:manageArtisanApplications.v1Years", { v1: selectedApplication.experienceYears })
                      : tUI("admin:manageArtisanApplications.notUpdated")}
                  </strong>
                </div>

                <div>
                  <span>{tUI("admin:manageArtisanApplications.applicationDate")}</span>
                  <strong>
                    {formatDate(selectedApplication?.submittedAt)}
                  </strong>
                </div>

                {!isPending && (
                  <div>
                    <span>{tUI("admin:manageArtisanApplications.reviewDate")}</span>
                    <strong>
                      {formatDate(selectedApplication?.reviewedAt)}
                    </strong>
                  </div>
                )}

                {selectedApplication?.status === "CHANGES_REQUESTED" &&
                  selectedApplication.correctionDeadline && (
                    <div>
                      <span>{tUI("admin:manageArtisanApplications.supplementDeadline2Days")}</span>
                      <strong>
                        {new Date(
                          selectedApplication.correctionDeadline,
                        ).toLocaleString(getLocale())}
                      </strong>
                    </div>
                  )}
              </div>

              {/* 3. Giới thiệu bản thân */}
              <div className="manage-applications-section">
                <h3>{tUI("admin:manageArtisanApplications.aboutYourself")}</h3>

                <p>
                  {selectedApplication?.introduction ||
                    tUI("admin:manageArtisanApplications.noIntroductionAvailable")}
                </p>
              </div>

              {/* 4. Đường dẫn minh chứng */}
              <div className="manage-applications-section">
                <h3>{tUI("admin:manageArtisanApplications.evidenceLinks")}{safeEvidenceUrls.length})</h3>

                {safeEvidenceUrls.length > 0 ? (
                  <div className="manage-applications-evidence">
                    {safeEvidenceUrls.map((url, index) => (
                      <a
                        key={`${url}-${index}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <LinkIcon size={18} />

                        <div>
                          <strong>{uiI18n.t("admin:manageArtisanApplications.evidence")}{" "}{index + 1}</strong>
                          <span>{url}</span>
                        </div>

                        <ExternalLink size={16} />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p>{tUI("admin:manageArtisanApplications.noValidEvidenceLinks")}</p>
                )}
              </div>

              {/* 5. Cảnh báo không đủ điều kiện */}
              {reviewBlockReason && (
                <div className="manage-applications-warning">
                  {reviewBlockReason}
                </div>
              )}

              {/* 6. FORM XÉT DUYỆT */}
              {canReview && (
                <div className="manage-applications-review">
                  <h3>{tUI("admin:manageArtisanApplications.reviewDecision")}</h3>

                  {/* Chọn quyết định */}
                  <div className="manage-applications-decisions">
                    <label
                      className={`manage-applications-decision approved ${
                        decision === "APPROVED" ? "selected" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name="decision"
                        value="APPROVED"
                        checked={decision === "APPROVED"}
                        disabled={reviewing || reviewConflict}
                        onChange={(e) => setDecision(e.target.value)}
                      />
                      {tUI("admin:manageArtisanApplications.approveApplication")}
                    </label>

                    <label
                      className={`manage-applications-decision rejected ${
                        decision === "REJECTED" ? "selected" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name="decision"
                        value="REJECTED"
                        checked={decision === "REJECTED"}
                        disabled={reviewing || reviewConflict}
                        onChange={(e) => setDecision(e.target.value)}
                      />
                      {tUI("admin:manageArtisanApplications.rejectApplication")}
                    </label>

                    <label
                      className={`manage-applications-decision changes-requested ${decision === "REQUEST_CHANGES" ? "selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="decision"
                        value="REQUEST_CHANGES"
                        checked={decision === "REQUEST_CHANGES"}
                        disabled={reviewing || reviewConflict}
                        onChange={(e) => setDecision(e.target.value)}
                      />
                      {tUI("admin:manageArtisanApplications.requestAdditionalInformation2Days")}
                    </label>
                  </div>

                  {decisionError && (
                    <p className="manage-applications-field-error" role="alert">
                      {decisionError}
                    </p>
                  )}

                  {/* Ghi chú xét duyệt */}
                  <div className="manage-applications-review-field">
                    <label htmlFor="reviewNote">
                      {["REJECTED", "REQUEST_CHANGES"].includes(decision) ? (
                        <>
                          {decision === "REJECTED"
                            ? tUI("admin:manageArtisanApplications.reasonForRejection")
                            : tUI("admin:manageArtisanApplications.additionalInformationRequired")}{" "}
                          <b>*</b>
                        </>
                      ) : (
                        tUI("admin:manageArtisanApplications.reviewNotesOptional")
                      )}
                    </label>

                    <textarea
                      id="reviewNote"
                      rows={4}
                      value={reviewNote}
                      disabled={reviewing || reviewConflict}
                      placeholder={
                        decision === "REJECTED"
                          ? tUI("admin:manageArtisanApplications.enterARejectionReason")
                          : decision === "REQUEST_CHANGES"
                            ? tUI("admin:manageArtisanApplications.specifyTheAdditionalInformationNeeded")
                            : tUI("admin:manageArtisanApplications.enterReviewNotesIfNeeded")
                      }
                      aria-invalid={Boolean(reviewNoteError)}
                      aria-describedby={
                        reviewNoteError ? "review-note-error" : undefined
                      }
                      onChange={(e) => setReviewNote(e.target.value)}
                    />

                    {reviewNoteError && (
                      <p
                        id="review-note-error"
                        className="manage-applications-field-error"
                      >
                        {reviewNoteError}
                      </p>
                    )}

                    <small>{reviewNote.trim().length}{tUI("common:limits.chars", { max: 500 })}</small>
                  </div>

                  {/* Giải thích kết quả xét duyệt */}
                  {decision && (
                    <p className="manage-applications-review-hint">
                      {decision === "APPROVED"
                        ? tUI("admin:manageArtisanApplications.theAccountWillReceiveArtisanAccessOnceApproved")
                        : decision === "REQUEST_CHANGES"
                          ? tUI("admin:manageArtisanApplications.theApplicantHas2DaysToRespondOverdueApplicationsWill")
                          : tUI("admin:manageArtisanApplications.theUserMaySubmitANewApplicationAfterRejection")}
                    </p>
                  )}
                </div>
              )}

              {/* 7. Kết quả xét duyệt trước đây */}
              {[
                "APPROVED",
                "REJECTED",
                "CHANGES_REQUESTED",
              ].includes(selectedApplication?.status) && (
                <div
                  className={`manage-applications-review-result ${selectedApplication.status.toLowerCase()}`}
                >
                  <h3>{tUI("admin:manageArtisanApplications.reviewDecision")}</h3>

                  <strong>{statusLabels[selectedApplication.status]}</strong>

                  <p>
                    {selectedApplication.reviewNote ||
                      tUI("admin:manageArtisanApplications.noReviewNotes")}
                  </p>
                </div>
              )}

              {/* 8. Lỗi trả về từ Backend */}
              {reviewError && (
                <div className="manage-applications-review-error" role="alert">
                  {reviewError}
                </div>
              )}
            </div>

            {/* C. FOOTER */}
            <div className="manage-applications-modal-footer">
              <button
                type="button"
                className="manage-applications-cancel"
                disabled={reviewing}
                onClick={handleCloseModal}
              >
                {canReview && !reviewConflict ? tUI("common:cancel") : tUI("admin:manageArtisanApplications.close")}
              </button>

              {canReview && (
                <button
                  type="submit"
                  className={`manage-applications-confirm ${
                    decision === "REJECTED" ? "rejected" : ""
                  }`}
                  disabled={reviewing || reviewConflict}
                >
                  {reviewing
                    ? tUI("admin:manageArtisanApplications.processing")
                    : decision === "APPROVED"
                      ? tUI("admin:manageArtisanApplications.confirmApproval")
                      : decision === "REQUEST_CHANGES"
                        ? tUI("admin:manageArtisanApplications.sendRequestForAdditionalInformation")
                        : decision === "REJECTED"
                          ? tUI("admin:manageArtisanApplications.confirmRejection")
                          : tUI("admin:manageArtisanApplications.confirmReview")}
                </button>
              )}
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
}
