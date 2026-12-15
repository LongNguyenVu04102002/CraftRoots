import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { getLocale } from "../../i18n/locale.js";
import useDebounce from "../../hooks/useDebounce";
import AdminStatCard from "../../components/admin/AdminStatCard";
import useModalExit from "../../components/motion/useModalExit";
// QUẢN LÝ TIN NHẮN LIÊN HỆ
import { useEffect, useState, useRef } from "react";
import {
  Mail,
  Clock,
  CheckCircle2,
  Search,
  RotateCcw,
  Eye,
  X,
  Send,
  Info,
} from "lucide-react";

import {
  getAdminContacts,
  replyAdminContact,
} from "../../services/adminContactService";
import Pagination from "../../components/Pagination";
import { useToast } from "../../contexts/ToastContext";
import "./ManageContacts.css";

// I. TÊN TRẠNG THÁI
const statusLabels = () => ({
  PENDING: uiI18n.t("admin:dashboardSections.awaitingReply"),
  RESOLVED: uiI18n.t("admin:manageContacts.replied"),
});

// II. ĐỊNH DẠNG NGÀY THÁNG
const formatDate = (value) => {
  if (!value) return uiI18n.t("admin:manageArtisanApplications.notUpdated");

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return uiI18n.t("admin:manageArtisanApplications.notUpdated");
  }

  return date.toLocaleString(getLocale());
};

// III. COMPONENT
export default function ManageContacts() {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  // 1. Danh sách liên hệ
  const [contacts, setContacts] = useState([]);

  // 2. Thống kê tổng quan
  const [summary, setSummary] = useState(null);

  // 3. Phân trang
  const [requestedPage, setRequestedPage] = useState(1);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  // 4. Trạng thái tải dữ liệu và lỗi
  const [loading, setLoading] = useState(true);
  const [error, setError] = useApiErrorState("");

  // 5. Yêu cầu tải lại dữ liệu
  const [refreshKey, setRefreshKey] = useState(0);
  // 5.1. Tìm kiếm liên hệ
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  // 5.2. Lọc theo trạng thái
  const [statusFilter, setStatusFilter] = useState("ALL");
  // 5.3. Debounce tìm kiếm
  const keyword = searchInput.trim();
  const debouncedSearch = useDebounce(keyword, 200);
  useEffect(() => {
    if (debouncedSearch !== keyword || debouncedSearch === search) return;
    setLoading(true);
    setSearch(debouncedSearch);
    setRequestedPage(1);
  }, [debouncedSearch, keyword, search]);
  // 6. Quản lý Modal chi tiết
  const [selectedContact, setSelectedContact] = useState(null);

  const dialogRef = useRef(null);
  const exitModal = useModalExit(dialogRef);

  // 7. Quản lý nội dung phản hồi
  const [adminReply, setAdminReply] = useState("");

  // 8. Trạng thái gửi phản hồi
  const [replying, setReplying] = useState(false);
  const [replyError, setReplyError] = useApiErrorState("");
  const [replyFieldError, setReplyFieldError] = useApiErrorState("");
  const [replyBlocked, setReplyBlocked] = useState(false);

  // 9. Thông báo thành công
  const { showToast } = useToast();
  // 10. Gọi API lấy danh sách liên hệ
  useEffect(() => {
    if (keyword !== search) {
      setLoading(true);
      return;
    }

    const controller = new AbortController();

    const loadContacts = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getAdminContacts({
          page: requestedPage,
          limit: 10,
          status: statusFilter,
          search: search,
        }, { signal: controller.signal });

        // Bỏ qua response cũ
        if (controller.signal.aborted) return;

        setContacts(data.contacts);
        setSummary(data.summary);
        setPagination(data.pagination);
      } catch (error) {
        if (controller.signal.aborted) return;

        setError(apiErrorInfo(error, "", "admin:manageContacts.unableToLoadContactMessages"));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadContacts();

    return () => {
      controller.abort();
    };
  }, [requestedPage, refreshKey, statusFilter, search, keyword]);
  // Điều khiển Modal chi tiết liên hệ
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!selectedContact || !dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [selectedContact]);
  // 11. Xử lý chuyển trang
  const handlePageChange = (newPage) => {
    if (loading || error) return;

    if (newPage < 1 || newPage > pagination.totalPages) {
      return;
    }

    setRequestedPage(newPage);
  };
  // 12. Thay đổi bộ lọc trạng thái
  const handleStatusChange = (newStatus) => {
    if (newStatus === statusFilter && requestedPage === 1) return;

    setLoading(true);
    setStatusFilter(newStatus);
    setRequestedPage(1);
  };
  // 13. Đặt lại bộ lọc
  const handleResetFilters = () => {
    if (search !== "" || statusFilter !== "ALL" || requestedPage !== 1) {
      setLoading(true);
    }

    setSearchInput("");
    setSearch("");
    setStatusFilter("ALL");
    setRequestedPage(1);
  };
  // Mở Modal chi tiết liên hệ
  const handleOpenModal = (contact) => {
    if (loading || error || replying) return;

    // Reset dữ liệu phản hồi của lần trước
    setAdminReply("");
    setReplyError("");
    setReplyFieldError("");
    setReplyBlocked(false);

    // Lưu liên hệ được chọn
    setSelectedContact(contact);
  };
  // Đóng Modal chi tiết
  const handleCloseModal = () => {
    if (replying) return;

    exitModal(() => setSelectedContact(null));
  };
  // Kiểm tra liên hệ có được phép phản hồi không
  const canReply =
    selectedContact?.status === "PENDING" &&
    !selectedContact?.replyInProgress &&
    !replyBlocked;
  // Kiểm tra nội dung phản hồi
  const validateReply = () => {
    const content = adminReply.trim();

    if (!content) {
      return uiI18n.t("admin:manageContacts.enterAReply");
    }

    if (content.length > 2000) {
      return uiI18n.t("admin:manageContacts.replyMustNotExceed2000Characters");
    }

    return "";
  };
  // Gửi phản hồi liên hệ
  const handleReplyContact = async (e) => {
    e.preventDefault();

    // 1. Kiểm tra điều kiện
    if (!selectedContact || !canReply || replying) return;

    setReplyError("");
    setReplyFieldError("");

    // 2. Validation Frontend
    const validationError = validateReply();

    if (validationError) {
      setReplyFieldError(validationError);
      return;
    }

    try {
      setReplying(true);

      // 3. Gọi API gửi phản hồi
      await replyAdminContact(selectedContact._id, adminReply.trim());

      // 4. Đóng Modal
      exitModal(() => setSelectedContact(null));

      // 5. Hiển thị thông báo thành công
      showToast({
        title: uiI18n.t("admin:manageContacts.replySentSuccessfully"),
        description: uiI18n.t("admin:manageContacts.contactStatusUpdated"),
      });

      // 6. Tải lại danh sách và thống kê
      setRequestedPage(1);
      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      const status = error.response?.status ?? error.status;

      const backendError = error.response?.data?.errorDetails?.adminReply ?? error.response?.data?.errors?.adminReply;

      // 7. Lỗi validation từ Backend
      if (backendError) {
        setReplyFieldError(typeof backendError === "object" ? apiErrorInfo(backendError) : backendError);
      } else {
        setReplyError(
          apiErrorInfo(error, "", "admin:manageContacts.unableToConfirmTheReplyResultPleaseCheckAgain"),
        );
      }

      // 8. Xử lý xung đột hoặc kết quả gửi không chắc chắn
      if (status === 404 || status === 409 || status >= 500 || !status) {
        setReplyBlocked(true);

        setRequestedPage(1);
        setRefreshKey((prev) => prev + 1);
      }
    } finally {
      setReplying(false);
    }
  };
  // IV. GIAO DIỆN
  return (
    <div className="admin-page manage-contacts-page">
      {/* 1. Tiêu đề */}
      <div className="admin-page-heading manage-contacts-heading">
        <div>
          <h1>{tUI("admin:manageContacts.manageContacts")}</h1>

          <p>{tUI("admin:manageContacts.receiveAndRespondToFeedbackFromTheCraftrootsCommunity")}</p>
        </div>

        <Mail size={28} />
      </div>

      {/* 2. Thống kê tổng quan */}
      <div className="admin-stat-grid manage-contacts-summary">
        <AdminStatCard label={tUI("admin:manageContacts.totalContactMessages")} value={summary?.total} icon={Mail} selected={statusFilter === "ALL"} onClick={() => handleStatusChange("ALL")} />
        <AdminStatCard label={tUI("admin:dashboardSections.awaitingReply")} value={summary?.pending} icon={Clock} tone="warning" selected={statusFilter === "PENDING"} onClick={() => handleStatusChange("PENDING")} />
        <AdminStatCard label={tUI("admin:manageContacts.replied")} value={summary?.resolved} icon={CheckCircle2} tone="success" selected={statusFilter === "RESOLVED"} onClick={() => handleStatusChange("RESOLVED")} />
      </div>
      {/* 3. Bộ lọc và tìm kiếm */}
      <div className="admin-filter-card manage-contacts-filters">
        {/* Tìm kiếm */}
        <div className="admin-search manage-contacts-search">
          <Search size={19} />

          <input
            type="text"
            placeholder={tUI("admin:manageContacts.searchByNameEmailOrSubject")}
            aria-label={tUI("admin:manageContacts.searchContacts")}
            maxLength={100}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="admin-filter-row">
          {/* Lọc trạng thái */}
          <select
            aria-label={tUI("admin:manageContacts.filterContactStatus")}
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value)}
          >
            <option value="ALL">{tUI("admin:manageArtifacts.allStatuses")}</option>

            <option value="PENDING">{tUI("admin:dashboardSections.awaitingReply")}</option>

            <option value="RESOLVED">{tUI("admin:manageContacts.replied")}</option>
          </select>

          {/* Đặt lại bộ lọc */}
          <button
            type="button"
            className="admin-reset-button manage-contacts-reset"
            onClick={handleResetFilters}
          >
            <RotateCcw size={16} />
            {tUI("admin:manageContacts.reset")}
          </button>
        </div>
      </div>

      {/* 4. Hiển thị lỗi API */}
      {error && (
        <div className="manage-contacts-error" role="alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setRefreshKey((prev) => prev + 1)}
          >
            {tUI("common:retry")}
          </button>
        </div>
      )}

      {/* 5. Bảng danh sách liên hệ */}
      <div className="admin-table-wrapper manage-contacts-table-wrapper" aria-busy={loading}>
        <table role="table" data-responsive-table="true" className="admin-table manage-contacts-table">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">{tUI("common:rowNumber")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageContacts.sender")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageContacts.subject")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageArtisans.submissionDate_39318")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.status")}</th>
              <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.actions")}</th>
            </tr>
          </thead>

          <tbody role="rowgroup">
            {contacts.map((contact, index) => (
              <tr role="row" key={contact._id}>
                {/* Số thứ tự */}
                <td role="cell" data-label={tUI("common:rowNumber")}>{(pagination.page - 1) * pagination.limit + index + 1}</td>

                {/* Người gửi */}
                <td role="cell" data-label={uiI18n.t("admin:manageContacts.sender")}>
                  <div className="manage-contacts-person">
                    <strong>{contact.fullName}</strong>
                    <span>{contact.email}</span>
                  </div>
                </td>

                {/* Tiêu đề */}
                <td role="cell" data-label={uiI18n.t("admin:manageContacts.subject")}>{contact.subject || uiI18n.t("admin:manageContacts.noSubject")}</td>

                {/* Ngày gửi */}
                <td role="cell" data-label={uiI18n.t("admin:manageArtisans.submissionDate_39318")}>{formatDate(contact.createdAt)}</td>

                {/* Trạng thái */}
                <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.status")}>
                  <span
                    className={`manage-contacts-badge ${contact.status.toLowerCase()}`}
                  >
                    {statusLabels()[contact.status] || uiI18n.t("admin:manageArtisanApplications.unknown")}
                  </span>
                </td>
                {/* Xem chi tiết liên hệ */}
                <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.actions")} data-mobile-wide="true">
                  <button
                    type="button"
                    className="manage-contacts-view"
                    disabled={loading || Boolean(error) || replying}
                    onClick={() => handleOpenModal(contact)}
                  >
                    <Eye size={16} />
                    {uiI18n.t("admin:manageArtisans.details")}
                  </button>
                </td>
              </tr>
            ))}

            {/* Khi chưa có dữ liệu */}
            {contacts.length === 0 && (
              <tr role="row">
                <td role="cell" colSpan={6} className="admin-table-empty manage-contacts-empty">
                  {loading
                    ? tUI("admin:manageContacts.loadingContactMessages")
                    : error
                      ? tUI("admin:manageContacts.unableToLoadData")
                      : search || statusFilter !== "ALL"
                        ? tUI("admin:manageContacts.noMatchingContacts")
                        : tUI("admin:manageContacts.noContactMessagesYet")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 6. Phân trang */}
      <Pagination
        pagination={pagination}
        loading={loading || Boolean(error)}
        onPageChange={handlePageChange}
        itemLabelKey="items.contact"
      />
      {/* 6. Modal chi tiết liên hệ */}
      <dialog
        ref={dialogRef}
        className="manage-contacts-dialog"
        aria-labelledby="contact-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          handleCloseModal();
        }}
      >
        {selectedContact && (
          <>
            {/* A. Tiêu đề Modal */}
            <div className="manage-contacts-dialog-header">
              <div>
                <h2 id="contact-dialog-title">{tUI("admin:manageContacts.contactDetails")}</h2>
                <p>{tUI("admin:manageContacts.viewSenderInformationAndMessage")}</p>
              </div>

              <button
                type="button"
                className="manage-contacts-dialog-close"
                onClick={handleCloseModal}
                disabled={replying}
                aria-label={tUI("admin:manageContacts.closeContactDetails")}
              >
                <X size={22} />
              </button>
            </div>

            <div className="manage-contacts-dialog-body">
              {/* B. Thông tin người gửi */}
              <section className="manage-contacts-detail-section">
                <div className="manage-contacts-section-heading">
                  <h3>{tUI("admin:manageContacts.senderInformation")}</h3>

                  <span
                    className={`manage-contacts-badge ${selectedContact.status.toLowerCase()}`}
                  >
                    {statusLabels()[selectedContact.status] || tUI("admin:manageArtisanApplications.unknown")}
                  </span>
                </div>

                <div className="manage-contacts-detail-grid">
                  <div>
                    <span>{tUI("admin:manageContacts.fullName")}</span>
                    <strong>{selectedContact.fullName}</strong>
                  </div>

                  <div>
                    <span>Email</span>
                    <strong>{selectedContact.email}</strong>
                  </div>

                  <div>
                    <span>{tUI("admin:manageArtisans.submissionDate_39318")}</span>
                    <strong>{formatDate(selectedContact.createdAt)}</strong>
                  </div>

                  <div>
                    <span>{tUI("admin:manageContacts.subject")}</span>
                    <strong>
                      {selectedContact.subject || tUI("admin:manageContacts.noSubject")}
                    </strong>
                  </div>
                </div>
              </section>

              {/* C. Nội dung liên hệ */}
              <section className="manage-contacts-detail-section">
                <h3>{tUI("admin:manageContacts.message")}</h3>

                <div className="manage-contacts-message">
                  {selectedContact.message}
                </div>
              </section>

              {/* D. Liên hệ chưa được phản hồi */}
              {selectedContact.status === "PENDING" && (
                <form
                  className="manage-contacts-reply-form"
                  onSubmit={handleReplyContact}
                  noValidate
                >
                  <h3>{tUI("admin:manageContacts.replyToContact")}</h3>

                  <div className="manage-contacts-reply-notice">
                    <Info size={18} />

                    <span>
                      {tUI("admin:manageContacts.theReplyWillBeSentToTheSenderSEmail")}
                    </span>
                  </div>

                  {selectedContact.replyInProgress && (
                    <div className="manage-contacts-reply-notice">
                      {tUI("admin:manageContacts.thisContactIsBeingProcessedPleaseCheckAgainLater")}
                    </div>
                  )}

                  <label htmlFor="adminReply">{tUI("admin:manageContacts.reply")}</label>

                  <textarea
                    id="adminReply"
                    name="adminReply"
                    rows={6}
                    maxLength={2000}
                    value={adminReply}
                    onChange={(e) => {
                      setAdminReply(e.target.value);
                      setReplyFieldError("");
                      setReplyError("");
                    }}
                    placeholder={tUI("admin:manageContacts.enterYourReply")}
                    disabled={replying || !canReply}
                    required
                    aria-invalid={Boolean(replyFieldError)}
                    aria-describedby={
                      replyFieldError ? "contact-reply-error" : undefined
                    }
                    className={replyFieldError ? "input-error" : ""}
                  />

                  {/* Validation dưới textarea */}
                  {replyFieldError && (
                    <small
                      id="contact-reply-error"
                      className="manage-contacts-field-error"
                    >
                      {replyFieldError}
                    </small>
                  )}

                  <small className="manage-contacts-counter">
                    {adminReply.length}{tUI("common:limits.chars", { max: 2000 })}
                  </small>

                  {/* Lỗi API */}
                  {replyError && (
                    <div className="manage-contacts-error" role="alert">
                      {replyError}
                    </div>
                  )}

                  {replyBlocked && (
                    <div className="manage-contacts-reply-notice">
                      {tUI("admin:manageContacts.closeTheWindowAndCheckTheContactStatusAndEmail")}
                    </div>
                  )}

                  {/* Nút thao tác */}
                  <div className="manage-contacts-dialog-actions">
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={handleCloseModal}
                      disabled={replying}
                    >
                      {tUI("admin:manageArtisanApplications.close")}
                    </button>

                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={replying || !canReply}
                    >
                      <Send size={17} />

                      {replying ? tUI("admin:manageContacts.sendingReply") : tUI("admin:manageContacts.sendReply")}
                    </button>
                  </div>
                </form>
              )}

              {/* E. Liên hệ đã được phản hồi */}
              {selectedContact.status === "RESOLVED" && (
                <section className="manage-contacts-resolved">
                  <h3>{tUI("admin:manageContacts.replyInformation")}</h3>

                  <div className="manage-contacts-detail-grid">
                    <div>
                      <span>{tUI("admin:manageContacts.repliedBy")}</span>
                      <strong>
                        {selectedContact.resolvedBy?.fullName ||
                          tUI("admin:manageArtisanApplications.unknown")}
                      </strong>
                    </div>

                    <div>
                      <span>{tUI("admin:manageContacts.replyTime")}</span>
                      <strong>{formatDate(selectedContact.resolvedAt)}</strong>
                    </div>
                  </div>

                  <div className="manage-contacts-message">
                    {selectedContact.adminReply || tUI("admin:manageContacts.noReplyContent")}
                  </div>

                  <div className="manage-contacts-dialog-actions">
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={handleCloseModal}
                    >
                      {tUI("admin:manageArtisanApplications.close")}
                    </button>
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </dialog>

    </div>
  );
}
