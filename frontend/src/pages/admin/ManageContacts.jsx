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
const statusLabels = {
  PENDING: "Chờ phản hồi",
  RESOLVED: "Đã phản hồi",
};

// II. ĐỊNH DẠNG NGÀY THÁNG
const formatDate = (value) => {
  if (!value) return "Chưa cập nhật";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Chưa cập nhật";
  }

  return date.toLocaleString("vi-VN");
};

// III. COMPONENT
export default function ManageContacts() {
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
  const [error, setError] = useState("");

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
  const [replyError, setReplyError] = useState("");
  const [replyFieldError, setReplyFieldError] = useState("");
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

        setError(error.message || "Không thể tải danh sách liên hệ");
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
      return "Vui lòng nhập nội dung phản hồi";
    }

    if (content.length > 2000) {
      return "Nội dung phản hồi không được vượt quá 2000 ký tự";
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
        title: "Gửi phản hồi thành công",
        description: "Liên hệ đã được cập nhật trạng thái.",
      });

      // 6. Tải lại danh sách và thống kê
      setRequestedPage(1);
      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      const status = error.response?.status ?? error.status;

      const backendError = error.response?.data?.errors?.adminReply;

      // 7. Lỗi validation từ Backend
      if (backendError) {
        setReplyFieldError(backendError);
      } else {
        setReplyError(
          error.response?.data?.message ||
            "Không thể xác nhận kết quả phản hồi. Vui lòng kiểm tra lại.",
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
          <h1>Quản lý liên hệ</h1>

          <p>Tiếp nhận và phản hồi các ý kiến từ cộng đồng CraftRoots.</p>
        </div>

        <Mail size={28} />
      </div>

      {/* 2. Thống kê tổng quan */}
      <div className="admin-stat-grid manage-contacts-summary">
        <AdminStatCard label="Tổng số liên hệ" value={summary?.total} icon={Mail} selected={statusFilter === "ALL"} onClick={() => handleStatusChange("ALL")} />
        <AdminStatCard label="Chờ phản hồi" value={summary?.pending} icon={Clock} tone="warning" selected={statusFilter === "PENDING"} onClick={() => handleStatusChange("PENDING")} />
        <AdminStatCard label="Đã phản hồi" value={summary?.resolved} icon={CheckCircle2} tone="success" selected={statusFilter === "RESOLVED"} onClick={() => handleStatusChange("RESOLVED")} />
      </div>
      {/* 3. Bộ lọc và tìm kiếm */}
      <div className="admin-filter-card manage-contacts-filters">
        {/* Tìm kiếm */}
        <div className="admin-search manage-contacts-search">
          <Search size={19} />

          <input
            type="text"
            placeholder="Tìm theo tên, email, tiêu đề..."
            aria-label="Tìm kiếm liên hệ"
            maxLength={100}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="admin-filter-row">
          {/* Lọc trạng thái */}
          <select
            aria-label="Lọc trạng thái liên hệ"
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value)}
          >
            <option value="ALL">Tất cả trạng thái</option>

            <option value="PENDING">Chờ phản hồi</option>

            <option value="RESOLVED">Đã phản hồi</option>
          </select>

          {/* Đặt lại bộ lọc */}
          <button
            type="button"
            className="admin-reset-button manage-contacts-reset"
            onClick={handleResetFilters}
          >
            <RotateCcw size={16} />
            Đặt lại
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
            Thử lại
          </button>
        </div>
      )}

      {/* 5. Bảng danh sách liên hệ */}
      <div className="admin-table-wrapper manage-contacts-table-wrapper" aria-busy={loading}>
        <table role="table" data-responsive-table="true" className="admin-table manage-contacts-table">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">STT</th>
              <th role="columnheader" scope="col">Người gửi</th>
              <th role="columnheader" scope="col">Tiêu đề</th>
              <th role="columnheader" scope="col">Ngày gửi</th>
              <th role="columnheader" scope="col">Trạng thái</th>
              <th role="columnheader" scope="col">Thao tác</th>
            </tr>
          </thead>

          <tbody role="rowgroup">
            {contacts.map((contact, index) => (
              <tr role="row" key={contact._id}>
                {/* Số thứ tự */}
                <td role="cell" data-label="STT">{(pagination.page - 1) * pagination.limit + index + 1}</td>

                {/* Người gửi */}
                <td role="cell" data-label="Người gửi">
                  <div className="manage-contacts-person">
                    <strong>{contact.fullName}</strong>
                    <span>{contact.email}</span>
                  </div>
                </td>

                {/* Tiêu đề */}
                <td role="cell" data-label="Tiêu đề">{contact.subject || "Không có tiêu đề"}</td>

                {/* Ngày gửi */}
                <td role="cell" data-label="Ngày gửi">{formatDate(contact.createdAt)}</td>

                {/* Trạng thái */}
                <td role="cell" data-label="Trạng thái">
                  <span
                    className={`manage-contacts-badge ${contact.status.toLowerCase()}`}
                  >
                    {statusLabels[contact.status] || "Không xác định"}
                  </span>
                </td>
                {/* Xem chi tiết liên hệ */}
                <td role="cell" data-label="Thao tác" data-mobile-wide="true">
                  <button
                    type="button"
                    className="manage-contacts-view"
                    disabled={loading || Boolean(error) || replying}
                    onClick={() => handleOpenModal(contact)}
                  >
                    <Eye size={16} />
                    Chi tiết
                  </button>
                </td>
              </tr>
            ))}

            {/* Khi chưa có dữ liệu */}
            {contacts.length === 0 && (
              <tr role="row">
                <td role="cell" colSpan={6} className="admin-table-empty manage-contacts-empty">
                  {loading
                    ? "Đang tải danh sách liên hệ..."
                    : error
                      ? "Không thể tải dữ liệu"
                      : search || statusFilter !== "ALL"
                        ? "Không tìm thấy liên hệ phù hợp"
                        : "Chưa có liên hệ nào"}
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
                <h2 id="contact-dialog-title">Chi tiết liên hệ</h2>
                <p>Xem thông tin và nội dung lời nhắn</p>
              </div>

              <button
                type="button"
                className="manage-contacts-dialog-close"
                onClick={handleCloseModal}
                disabled={replying}
                aria-label="Đóng chi tiết liên hệ"
              >
                <X size={22} />
              </button>
            </div>

            <div className="manage-contacts-dialog-body">
              {/* B. Thông tin người gửi */}
              <section className="manage-contacts-detail-section">
                <div className="manage-contacts-section-heading">
                  <h3>Thông tin người gửi</h3>

                  <span
                    className={`manage-contacts-badge ${selectedContact.status.toLowerCase()}`}
                  >
                    {statusLabels[selectedContact.status] || "Không xác định"}
                  </span>
                </div>

                <div className="manage-contacts-detail-grid">
                  <div>
                    <span>Họ và tên</span>
                    <strong>{selectedContact.fullName}</strong>
                  </div>

                  <div>
                    <span>Email</span>
                    <strong>{selectedContact.email}</strong>
                  </div>

                  <div>
                    <span>Ngày gửi</span>
                    <strong>{formatDate(selectedContact.createdAt)}</strong>
                  </div>

                  <div>
                    <span>Tiêu đề</span>
                    <strong>
                      {selectedContact.subject || "Không có tiêu đề"}
                    </strong>
                  </div>
                </div>
              </section>

              {/* C. Nội dung liên hệ */}
              <section className="manage-contacts-detail-section">
                <h3>Nội dung liên hệ</h3>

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
                  <h3>Phản hồi liên hệ</h3>

                  <div className="manage-contacts-reply-notice">
                    <Info size={18} />

                    <span>
                      Nội dung phản hồi sẽ được gửi đến email của người liên hệ.
                    </span>
                  </div>

                  {selectedContact.replyInProgress && (
                    <div className="manage-contacts-reply-notice">
                      Liên hệ đang được xử lý. Vui lòng kiểm tra lại sau.
                    </div>
                  )}

                  <label htmlFor="adminReply">Nội dung phản hồi *</label>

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
                    placeholder="Nhập nội dung phản hồi..."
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
                    {adminReply.length}/2000 ký tự
                  </small>

                  {/* Lỗi API */}
                  {replyError && (
                    <div className="manage-contacts-error" role="alert">
                      {replyError}
                    </div>
                  )}

                  {replyBlocked && (
                    <div className="manage-contacts-reply-notice">
                      Hãy đóng cửa sổ và kiểm tra lại trạng thái liên hệ, kết
                      quả gửi email trước khi thực hiện phản hồi tiếp.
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
                      Đóng
                    </button>

                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={replying || !canReply}
                    >
                      <Send size={17} />

                      {replying ? "Đang gửi phản hồi..." : "Gửi phản hồi"}
                    </button>
                  </div>
                </form>
              )}

              {/* E. Liên hệ đã được phản hồi */}
              {selectedContact.status === "RESOLVED" && (
                <section className="manage-contacts-resolved">
                  <h3>Thông tin phản hồi</h3>

                  <div className="manage-contacts-detail-grid">
                    <div>
                      <span>Người phản hồi</span>
                      <strong>
                        {selectedContact.resolvedBy?.fullName ||
                          "Không xác định"}
                      </strong>
                    </div>

                    <div>
                      <span>Thời gian phản hồi</span>
                      <strong>{formatDate(selectedContact.resolvedAt)}</strong>
                    </div>
                  </div>

                  <div className="manage-contacts-message">
                    {selectedContact.adminReply || "Không có nội dung phản hồi"}
                  </div>

                  <div className="manage-contacts-dialog-actions">
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={handleCloseModal}
                    >
                      Đóng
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
