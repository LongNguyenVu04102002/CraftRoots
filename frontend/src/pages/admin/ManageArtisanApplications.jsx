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
  const [error, setError] = useState("");

  //5. Yêu cầu tải lại danh sách
  const [refreshKey, setRefreshKey] = useState(0);
  //6. Quản lý Modal chi tiết hồ sơ
  const [selectedUser, setSelectedUser] = useState(null);

  //7. Dữ liệu xét duyệt
  const [decision, setDecision] = useState("");
  const [reviewNote, setReviewNote] = useState("");

  //8. Trạng thái xử lý xét duyệt
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");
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

        setError(error.message || "Không thể tải danh sách đơn đăng ký");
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
    PENDING: "Chờ xét duyệt",
    CHANGES_REQUESTED: "Yêu cầu bổ sung",
    SUPPLEMENTED: "Đã bổ sung",
    APPROVED: "Đã phê duyệt",
    REJECTED: "Bị từ chối",
  };

  //8. Định dạng ngày tháng
  const formatDate = (value) => {
    if (!value) return "Chưa cập nhật";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Chưa cập nhật";
    }

    return date.toLocaleDateString("vi-VN");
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
        "Tài khoản không ở trạng thái hoạt động. Vui lòng kiểm tra trạng thái tài khoản trước khi xét duyệt.";
    } else if (selectedUser.role !== "USER") {
      reviewBlockReason =
        "Tài khoản không còn đủ điều kiện xét duyệt hồ sơ nghệ nhân.";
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
      return "Vui lòng chọn kết quả xét duyệt";
    }

    return "";
  };

  //20. Validate ghi chú xét duyệt
  const validateReviewNote = () => {
    const note = reviewNote.trim();

    if (note.length > 500) {
      return "Ghi chú xét duyệt không được vượt quá 500 ký tự";
    }

    if (["REJECTED", "REQUEST_CHANGES"].includes(decision) && !note) {
      return decision === "REJECTED"
        ? "Vui lòng nhập lý do từ chối đơn đăng ký"
        : "Vui lòng ghi nội dung cần bổ sung";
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
            ? "Phê duyệt hồ sơ thành công"
            : decision === "REQUEST_CHANGES"
              ? "Đã yêu cầu bổ sung"
              : "Từ chối hồ sơ thành công",

        description:
          decision === "APPROVED"
            ? `Tài khoản ${selectedUser.fullName} đã được cấp quyền nghệ nhân.`
            : decision === "REQUEST_CHANGES"
              ? `Đơn của ${selectedUser.fullName} cần bổ sung trong 2 ngày.`
              : `Hồ sơ của ${selectedUser.fullName} đã được từ chối.`,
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
          `${error.message || "Hồ sơ không còn đủ điều kiện xét duyệt"}. Vui lòng đóng hộp thoại và kiểm tra lại danh sách.`,
        );

        setLoading(true);
        setRequestedPage(1);
        setRefreshKey((prev) => prev + 1);
      } else {
        setReviewError(
          error.message || "Không thể xét duyệt hồ sơ. Vui lòng thử lại.",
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
          <h1>Quản lý đơn đăng ký nghệ nhân</h1>

          <p>Quản lý và xét duyệt hồ sơ đăng ký trở thành nghệ nhân</p>
        </div>

        <ClipboardCheck size={28} />
      </div>
      {/* 2. Tổng số đơn đăng ký */}
      <div className="admin-stat-grid" aria-busy={loading}>
        {[
          ["ALL", "Tổng số đơn", ClipboardCheck, "primary"],
          ["PENDING", "Chờ xét duyệt", Clock3, "warning"],
          ["CHANGES_REQUESTED", "Yêu cầu bổ sung", MessageSquare, "changes"],
          ["SUPPLEMENTED", "Đã bổ sung", FileCheck, "info"],
          ["APPROVED", "Đã phê duyệt", CheckCircle2, "success"],
          ["REJECTED", "Bị từ chối", XCircle, "danger"],
        ].map(([key, label, icon, tone]) => (
          <AdminStatCard key={key} label={label} value={statistics?.[key === "ALL" ? "total" : key]} icon={icon} tone={tone}
            selected={statusFilter === key} onClick={() => handleFilterChange(key)} />
        ))}
      </div>
      {/* 3. Bộ lọc đơn đăng ký */}
      <div className="admin-filter-card manage-applications-filters">
        <label htmlFor="applicationStatusFilter">Trạng thái đơn đăng ký</label>

        <div className="admin-filter-row manage-applications-filter-row">
          <select
            id="applicationStatusFilter"
            value={statusFilter}
            onChange={(e) => handleFilterChange(e.target.value)}
          >
            <option value="PENDING">Chờ xét duyệt</option>

            <option value="CHANGES_REQUESTED">Yêu cầu bổ sung</option>

            <option value="SUPPLEMENTED">Đã bổ sung</option>

            <option value="APPROVED">Đã phê duyệt</option>

            <option value="REJECTED">Bị từ chối</option>

            <option value="ALL">Tất cả đơn đăng ký</option>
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
            Thử lại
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
                <th role="columnheader" scope="col">STT</th>
                <th role="columnheader" scope="col">Người đăng ký</th>
                <th role="columnheader" scope="col">Kinh nghiệm</th>
                <th role="columnheader" scope="col">Ngày gửi đơn</th>
                <th role="columnheader" scope="col">Trạng thái</th>
                <th role="columnheader" scope="col">Thao tác</th>
              </tr>
            </thead>

            <tbody role="rowgroup">
              {applications.map((user, index) => {
                const application = user.artisanApplication;

                return (
                  <tr role="row" key={user._id}>
                    {/* 1. Số thứ tự */}
                    <td role="cell" data-label="STT">
                      {(pagination.page - 1) * pagination.limit + index + 1}
                    </td>

                    {/* 2. Thông tin người đăng ký */}
                    <td role="cell" data-label="Người đăng ký">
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
                    <td role="cell" data-label="Kinh nghiệm">
                      {application?.experienceYears != null
                        ? `${application.experienceYears} năm`
                        : "Chưa cập nhật"}
                    </td>

                    {/* 4. Ngày gửi đơn */}
                    <td role="cell" data-label="Ngày gửi đơn">{formatDate(application?.submittedAt)}</td>

                    {/* 5. Trạng thái đơn */}
                    <td role="cell" data-label="Trạng thái">
                      <span
                        className={`manage-applications-badge ${
                          application?.status?.toLowerCase() ?? "unknown"
                        }`}
                      >
                        {statusLabels[application?.status] || "Không xác định"}
                      </span>
                    </td>

                    {/* 6. Xem hồ sơ */}
                    <td role="cell" data-label="Thao tác" data-mobile-wide="true">
                      <button
                        type="button"
                        className="manage-applications-view"
                        disabled={loading || reviewing}
                        onClick={() => handleOpenModal(user)}
                      >
                        <Eye size={16} />
                        Xem hồ sơ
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
                      ? "Đang tải danh sách đơn đăng ký..."
                      : "Không có đơn đăng ký nào"}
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
                <h2 id="application-modal-title">Chi tiết hồ sơ đăng ký</h2>

                <p>Thông tin đăng ký trở thành nghệ nhân</p>
              </div>

              <button
                type="button"
                className="manage-applications-close"
                aria-label="Đóng hồ sơ"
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
                    "Không xác định"}
                </span>
              </div>

              {/* 2. Thông tin tổng quan */}
              <div className="manage-applications-detail-grid">
                <div>
                  <span>Số điện thoại</span>
                  <strong>{selectedUser.phone || "Chưa cập nhật"}</strong>
                </div>

                <div>
                  <span>Vai trò hiện tại</span>
                  <strong>{selectedUser.role}</strong>
                </div>

                <div>
                  <span>Trạng thái tài khoản</span>
                  <strong>{selectedUser.accountStatus}</strong>
                </div>

                <div>
                  <span>Số năm kinh nghiệm</span>
                  <strong>
                    {selectedApplication?.experienceYears != null
                      ? `${selectedApplication.experienceYears} năm`
                      : "Chưa cập nhật"}
                  </strong>
                </div>

                <div>
                  <span>Ngày gửi đơn</span>
                  <strong>
                    {formatDate(selectedApplication?.submittedAt)}
                  </strong>
                </div>

                {!isPending && (
                  <div>
                    <span>Ngày xét duyệt</span>
                    <strong>
                      {formatDate(selectedApplication?.reviewedAt)}
                    </strong>
                  </div>
                )}

                {selectedApplication?.status === "CHANGES_REQUESTED" &&
                  selectedApplication.correctionDeadline && (
                    <div>
                      <span>Hạn bổ sung (2 ngày)</span>
                      <strong>
                        {new Date(
                          selectedApplication.correctionDeadline,
                        ).toLocaleString("vi-VN")}
                      </strong>
                    </div>
                  )}
              </div>

              {/* 3. Giới thiệu bản thân */}
              <div className="manage-applications-section">
                <h3>Giới thiệu bản thân</h3>

                <p>
                  {selectedApplication?.introduction ||
                    "Chưa có thông tin giới thiệu."}
                </p>
              </div>

              {/* 4. Đường dẫn minh chứng */}
              <div className="manage-applications-section">
                <h3>Đường dẫn minh chứng ({safeEvidenceUrls.length})</h3>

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

              {/* 5. Cảnh báo không đủ điều kiện */}
              {reviewBlockReason && (
                <div className="manage-applications-warning">
                  {reviewBlockReason}
                </div>
              )}

              {/* 6. FORM XÉT DUYỆT */}
              {canReview && (
                <div className="manage-applications-review">
                  <h3>Kết quả xét duyệt</h3>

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
                      Phê duyệt hồ sơ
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
                      Từ chối hồ sơ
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
                      Yêu cầu bổ sung (2 ngày)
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
                            ? "Lý do từ chối"
                            : "Nội dung cần bổ sung"}{" "}
                          <b>*</b>
                        </>
                      ) : (
                        "Ghi chú xét duyệt (không bắt buộc)"
                      )}
                    </label>

                    <textarea
                      id="reviewNote"
                      rows={4}
                      value={reviewNote}
                      disabled={reviewing || reviewConflict}
                      placeholder={
                        decision === "REJECTED"
                          ? "Nhập lý do từ chối hồ sơ..."
                          : decision === "REQUEST_CHANGES"
                            ? "Nêu rõ thông tin cần bổ sung..."
                            : "Nhập ghi chú xét duyệt nếu cần..."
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

                    <small>{reviewNote.trim().length}/500 ký tự</small>
                  </div>

                  {/* Giải thích kết quả xét duyệt */}
                  {decision && (
                    <p className="manage-applications-review-hint">
                      {decision === "APPROVED"
                        ? "Tài khoản sẽ được cấp quyền ARTISAN sau khi phê duyệt."
                        : decision === "REQUEST_CHANGES"
                          ? "Người đăng ký có 2 ngày để bổ sung; quá hạn đơn sẽ tự động bị từ chối."
                          : "Người dùng có thể gửi đơn mới sau khi bị từ chối."}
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
                  <h3>Kết quả xét duyệt</h3>

                  <strong>{statusLabels[selectedApplication.status]}</strong>

                  <p>
                    {selectedApplication.reviewNote ||
                      "Không có ghi chú xét duyệt."}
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
                {canReview && !reviewConflict ? "Hủy" : "Đóng"}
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
                    ? "Đang xử lý..."
                    : decision === "APPROVED"
                      ? "Xác nhận phê duyệt"
                      : decision === "REQUEST_CHANGES"
                        ? "Gửi yêu cầu bổ sung"
                        : decision === "REJECTED"
                          ? "Xác nhận từ chối"
                          : "Xác nhận xét duyệt"}
                </button>
              )}
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
}
