import { apiErrorInfo, translateApiError, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { getLocale } from "../../i18n/locale.js";
import useDebounce from "../../hooks/useDebounce";
import AdminStatCard from "../../components/admin/AdminStatCard";
import useModalExit from "../../components/motion/useModalExit";
// QUẢN LÝ TÀI KHOẢN
import { useEffect, useState, useRef } from "react";
import {
  Users,
  UserRound,
  MoreVertical,
  Eye,
  Shield,
  Lock,
  Unlock,
  X,
  UserCheck,
  BadgeCheck,
  LockKeyhole,
  Search,
  ContactRound,
  Clock,
} from "lucide-react";

import {
  getAdminUsers,
  getAdminUserById,
  changeAdminUserStatus,
  changeAdminUserRole,
} from "../../services/adminUserService";
import { useToast } from "../../contexts/ToastContext";
import "./ManageUsers.css";
// Cấu hình các Card thống kê tài khoản
const ACCOUNT_STAT_CARDS = () => [
  {
    key: "totalAccounts",
    label: uiI18n.t("admin:dashboardSections.totalAccounts"),
    icon: Users,
    tone: "total",
  },
  {
    key: "activeAccounts",
    label: uiI18n.t("admin:dashboardSections.active"),
    icon: UserCheck,
    tone: "active",
  },
  {
    key: "artisanAccounts",
    label: uiI18n.t("common:roles.ARTISAN"),
    icon: BadgeCheck,
    tone: "artisan",
  },
  {
    key: "lockedAccounts",
    label: uiI18n.t("admin:dashboardSections.locked"),
    icon: LockKeyhole,
    tone: "locked",
  },
];
export default function ManageUsers() {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  //1. State chứa danh sách người dùng
  const [users, setUsers] = useState([]);
  // Thống kê tổng quan toàn bộ tài khoản
  const [statistics, setStatistics] = useState(null);
  //2. State chứa thông tin phân trang
  const [pagination, setPagination] = useState({
    page: 1, // Trang đang xem
    limit: 10, // Limit mỗi trang
    total: 0, // Tổng tài khoản khớp bộ lọc
    totalPages: 0, //Tổng số trang
  });
  //3. State xử lý loading và lỗi
  const [loading, setLoading] = useState(true);
  const [error, setError] = useApiErrorState("");

  //Tham chiếu đến vị trí đầu trang
  const topRef = useRef(null); //giúp tham chiếu đến 1 phần tử ko cần dùng document.querySelector()

  //Từ khóa đang nhập vào ô Search
  const [searchInput, setSearchInput] = useState("");
  //Từ khóa đã xác nhận để gửi lên Backend
  const [search, setSearch] = useState("");
  //Bộ lọc vai trò
  const [roleFilter, setRoleFilter] = useState("");
  //Bộ lọc trạng thái
  const [statusFilter, setStatusFilter] = useState("");

  //Các state lấy chi tiết tài khoản theo ID
  // ID tài khoản đang được xem chi tiết, khi null modal đóng
  const [detailUserId, setDetailUserId] = useState(null);
  // Dữ liệu chi tiết trả về từ Backend
  const [detailUser, setDetailUser] = useState(null);
  // Trạng thái tải chi tiết
  const [detailLoading, setDetailLoading] = useState(false);
  // Lỗi khi lấy chi tiết tài khoản
  const [detailError, setDetailError] = useApiErrorState("");

  // ID tài khoản đang mở Action Dropdown(Chi tiết nhỏ cho UX)
  const [openActionId, setOpenActionId] = useState(null);
  //Các State khóa mở tài khoản
  //Tài khoản được chọn
  const [statusTarget, setStatusTarget] = useState(null);
  //Trạng thái đang gọi API Patch
  const [statusLoading, setStatusLoading] = useState(false);
  // Lỗi khi cập nhật trạng thái
  const [statusError, setStatusError] = useApiErrorState("");
  // Các State quản lý thay đổi Role
  const [roleTarget, setRoleTarget] = useState(null);
  const [roleLoading, setRoleLoading] = useState(false);
  const [roleError, setRoleError] = useApiErrorState("");
  const detailOverlayRef = useRef(null);
  const statusOverlayRef = useRef(null);
  const roleOverlayRef = useRef(null);
  const exitDetail = useModalExit(detailOverlayRef);
  const exitStatus = useModalExit(statusOverlayRef);
  const exitRole = useModalExit(roleOverlayRef);

  // Lý do cấp quyền trực tiếp
  const [grantNote, setGrantNote] = useState("");

  // Kiểm soát thời điểm hiển thị validation
  const [roleSubmitted, setRoleSubmitted] = useState(false);

  // Đánh dấu dữ liệu đã thay đổi ở Backend
  const [roleConflict, setRoleConflict] = useState(false);
  // Dùng để yêu cầu tải lại bảng sau khi cập nhật
  const [refreshKey, setRefreshKey] = useState(0);
  // Thông báo thao tác ADMIN thành công
  const { showToast } = useToast();
  const keyword = searchInput.trim();
  const debouncedSearch = useDebounce(keyword, 200);
  useEffect(() => {
    if (debouncedSearch !== keyword || debouncedSearch === search) return;
    setPagination((prev) => ({ ...prev, page: 1 }));
    setSearch(debouncedSearch);
  }, [debouncedSearch, keyword, search]);
  //4. Gọi API khi component được mount
  useEffect(() => {
    if (keyword !== search) {
      setLoading(true);
      return;
    }

    const controller = new AbortController();

    const loadUsers = async () => {
      try {
        setLoading(true);
        setError("");

        const params = {
          page: pagination.page,
          limit: pagination.limit,
        };
        if (search) {
          params.search = search;
        }
        if (roleFilter) {
          params.role = roleFilter;
        }
        if (statusFilter) {
          params.accountStatus = statusFilter;
        }
        //gọi API với các tham số
        const data = await getAdminUsers(params, { signal: controller.signal });
        if (controller.signal.aborted) return;

        setUsers(data.users);
        setPagination(data.pagination);
        setStatistics(data.statistics ?? null);
      } catch (error) {
        if (controller.signal.aborted) return;

        setError(apiErrorInfo(error, "", "admin:manageUsers.unableToLoadAccounts"));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };
    loadUsers();
    return () => {
      controller.abort();
    };
  }, [
    keyword,
    search,
    roleFilter,
    statusFilter,
    pagination.page,
    pagination.limit,
    refreshKey,
  ]); //Chạy lại khi 1 trong 3 state thay đổi => gọi lại API
  // Gọi API lấy chi tiết tài khoản
  useEffect(() => {
    // Chưa chọn tài khoản => không gọi API
    if (!detailUserId) return;
    const controller = new AbortController();
    const loadUserDetail = async () => {
      try {
        setDetailLoading(true);
        setDetailError("");
        setDetailUser(null);

        // Gọi API theo ID
        const user = await getAdminUserById(detailUserId, { signal: controller.signal });

        if (controller.signal.aborted) return;

        setDetailUser(user);
      } catch (error) {
        if (controller.signal.aborted) return;

        setDetailError(apiErrorInfo(error, "", "admin:manageUsers.unableToLoadAccountDetails"));
      } finally {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      }
    };
    loadUserDetail();
    return () => {
      controller.abort();
    };
  }, [detailUserId]);
  const closeDetail = () => exitDetail(() => setDetailUserId(null));
  const closeStatus = () => exitStatus(() => setStatusTarget(null));
  const closeRole = () => exitRole(() => setRoleTarget(null));
  // Đóng Modal bằng phím Escape
  useEffect(() => {
    // Modal chưa mở thì không cần lắng nghe
    if (!detailUserId) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        exitDetail(() => setDetailUserId(null));
      }
    };

    // Đăng ký sự kiện bàn phím
    window.addEventListener("keydown", handleKeyDown);

    // Cleanup khi Modal đóng hoặc component unmount
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [detailUserId, exitDetail]);
  //Hàm xử lý chuyển trang
  const handlePageChange = (newPage) => {
    //Ko chuyển trang khi đang cập nhật
    if (loading) return;
    //Ko cho chuyển đến trang ko hợp lệ
    if (newPage < 1 || newPage > pagination.totalPages) return;
    //Ko gọi lại API khi vẫn ở trang hiện tại
    if (newPage === pagination.page) return;
    //Cập nhật trang mới
    setPagination((prev) => ({ ...prev, page: newPage }));

    // Tự động cuộn lên đầu trang quản lý
    topRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const getPageNumbers = () => {
    const total = pagination.totalPages;
    const current = pagination.page;
    //1. Có tối đa 5 trang thì hiên thị tất cả
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    //2. Xác định khoảng trang ở giữa
    let start = Math.max(2, current - 1);
    let end = Math.min(total - 1, current + 1);
    //Gần trang đầu
    if (current <= 3) {
      start = 2;
      end = 4;
    }
    //Gần trang cuối
    if (current >= total - 2) {
      start = total - 3;
      end = total - 1;
    }
    //3. Luôn hiển thị trang đầu
    const pages = [1];
    //có khoảng cách với trang đầu => thêm dấu ...
    if (start > 2) {
      pages.push("start-ellipsis");
    }
    //Các trang ở giữa
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    //có khoảng cách với trang cuối => thêm dấu ...
    if (end < total - 1) {
      pages.push("end-ellipsis");
    }
    //4. Luôn hiển thị trang cuối
    pages.push(total);
    return pages;
  };
  //Danh sách số trang để render
  const pageNumbers = getPageNumbers();
  //reset về trang 1 khi thay đổi tìm kiếm or lọc
  const resetToFirstPage = () => {
    setPagination((prev) => ({ ...prev, page: 1 }));
  };
  // Xác định Role mới
  const newRole = roleTarget?.role === "USER" ? "ARTISAN" : "USER";

  // Trạng thái đơn đăng ký
  const applicationStatus =
    roleTarget?.artisanApplication?.status ?? "NOT_REQUESTED";

  // Kiểm tra có đang nâng quyền hay không
  const isPromoting = roleTarget?.role === "USER" && newRole === "ARTISAN";

  // Kiểm tra có cần nhập lý do cấp quyền trực tiếp không
  const requiresGrantNote =
    isPromoting && ["NOT_REQUESTED", "REJECTED"].includes(applicationStatus);

  // Xác định lý do không được đổi Role
  let roleBlockReason = "";

  if (roleTarget) {
    if (isPromoting && ["PENDING", "SUPPLEMENTED", "CHANGES_REQUESTED"].includes(applicationStatus)) {
      roleBlockReason =
        tUI("admin:manageUsers.theAccountHasAnArtisanApplicationAwaitingReviewProcessThe");
    } else if (isPromoting && roleTarget.accountStatus !== "ACTIVE") {
      roleBlockReason =
        tUI("admin:manageUsers.artisanAccessMayOnlyBeGrantedToActiveAccounts");
    } else if (
      isPromoting &&
      !["NOT_REQUESTED", "REJECTED", "APPROVED"].includes(applicationStatus)
    ) {
      roleBlockReason = tUI("admin:manageUsers.theApplicationStatusIsNotEligibleForGrantingAccess");
    }
  }

  // Validation lý do cấp quyền
  const validateGrantNote = () => {
    if (!isPromoting) return "";

    if (requiresGrantNote && !grantNote.trim()) {
      return uiI18n.t("admin:manageUsers.enterAReasonForDirectlyGrantingArtisanAccess");
    }

    if (grantNote.trim().length > 500) {
      return uiI18n.t("admin:manageUsers.notesMustNotExceed500Characters");
    }

    return "";
  };

  // Chỉ hiển thị lỗi sau khi ADMIN bấm xác nhận
  const grantNoteError = roleSubmitted ? validateGrantNote() : "";
  //Xác nhận khóa or mở khóa
  const handleConfirmStatus = async () => {
    //chưa chọn tài khoản hoặc đang xử lý
    if (!statusTarget || statusLoading) return;
    //Trạng thái mới
    const newStatus =
      statusTarget.accountStatus === "LOCKED" ? "ACTIVE" : "LOCKED";
    try {
      setStatusLoading(true);
      setStatusError("");
      //1. Gọi API cập nhật Status
      await changeAdminUserStatus(statusTarget._id, newStatus);
      //2.// Hiển thị Toast thành công
      showToast({
        type: "success",
        title:
          newStatus === "LOCKED"
            ? uiI18n.t("admin:manageUsers.accountLockedSuccessfully")
            : uiI18n.t("admin:manageUsers.accountUnlockedSuccessfully"),
        description: uiI18n.t("admin:manageUsers.accountV1StatusUpdated", { v1: statusTarget.fullName }),
      });
      //3. Đóng Modal khi thành công
      closeStatus();
      //4. Quay về trang đầu
      setPagination((prev) => ({
        ...prev,
        page: 1,
      }));
      //5. Yêu cầu useEffect tải lại dữ liệu
      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      setStatusError(
        apiErrorInfo(error, "", "admin:manageUsers.unableToChangeAccountStatus"),
      );
    } finally {
      setStatusLoading(false);
    }
  };
  // Xác nhận thay đổi vai trò
  const handleConfirmRole = async () => {
    //1. Kiểm tra điều kiện
    if (
      !roleTarget ||
      roleLoading ||
      roleConflict ||
      roleBlockReason ||
      !["USER", "ARTISAN"].includes(roleTarget.role) ||
      roleTarget.accountStatus === "DISABLED"
    ) {
      return;
    }

    //2. Kiểm tra validation
    setRoleSubmitted(true);
    setRoleError("");

    const validationError = validateGrantNote();

    if (validationError) return;

    try {
      //3. Bắt đầu gọi API
      setRoleLoading(true);

      await changeAdminUserRole(
        roleTarget._id,
        newRole,
        isPromoting ? grantNote.trim() : "",
      );

      //4. Thông báo thành công
      showToast({
        type: "success",
        title: uiI18n.t("admin:manageUsers.roleChangedSuccessfully"),
        description: uiI18n.t("admin:manageUsers.accountV1NowHasTheRoleV2", { v1: roleTarget.fullName, v2: newRole }),
      });

      //5. Đóng Modal
      closeRole();

      //6. Quay về trang đầu
      setPagination((prev) => ({
        ...prev,
        page: 1,
      }));

      //7. Tải lại danh sách
      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      const status = error.response?.status ?? error.status;

      // Dữ liệu tài khoản có thể vừa thay đổi
      if (status === 409) {
        setRoleConflict(true);

        setRoleError(
          uiI18n.t("admin:manageUsers.v1CloseAndReopenTheDialogToRetrieveUpdatedInformation", { v1: translateApiError(error, "", "admin:manageUsers.unableToChangeRole") }),
        );

        setRefreshKey((prev) => prev + 1);
      } else {
        setRoleError(apiErrorInfo(error, "", "admin:manageUsers.unableToChangeAccountRole"));
      }
    } finally {
      setRoleLoading(false);
    }
  };
  //5. Hiển thị giao diện
  return (
    <div className="admin-page manage-users-page">
      {/* Tiêu đề */}
      <div ref={topRef} className="admin-page-heading manage-users-heading">
        <div>
          <h1>{tUI("admin:manageUsers.manageUsers")}</h1>
          <p>{tUI("admin:manageUsers.manageAccountsAndSystemPermissions")}</p>
        </div>

        <Users size={28} />
      </div>

      {/* Tổng số tài khoản */}
      {/* Thống kê tổng quan tài khoản */}
      <div className="admin-stat-grid manage-users-summary" aria-busy={loading}>
        {ACCOUNT_STAT_CARDS().map(({ key, label, icon, tone }) => {
          const role = key === "artisanAccounts" ? "ARTISAN" : "";
          const status = key === "activeAccounts" ? "ACTIVE" : key === "lockedAccounts" ? "LOCKED" : "";
          const colors = { total: "primary", active: "success", artisan: "info", locked: "danger" };
          return (
            <AdminStatCard key={key} label={label} value={statistics?.[key]} icon={icon} tone={colors[tone]}
              selected={roleFilter === role && statusFilter === status}
              onClick={() => { resetToFirstPage(); setRoleFilter(role); setStatusFilter(status); }} />
          );
        })}
      </div>
      <div ref={topRef} className="admin-filter-card manage-users-filters">
        {/* Form chỉ chứa tìm kiếm */}
        <div className="admin-search manage-users-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="text"
            aria-label={tUI("admin:manageUsers.searchAccounts")}
            placeholder={tUI("admin:manageUsers.enterNameEmailOrPhoneNumber")}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            maxLength={100}
          />
        </div>

        {/* Bộ lọc nằm NGOÀI form */}
        <div className="admin-filter-row manage-users-filter-row">
          <select
            aria-label={tUI("admin:manageUsers.filterByRole")}
            value={roleFilter}
            onChange={(e) => {
              resetToFirstPage();
              setRoleFilter(e.target.value);
            }}
          >
            <option value="">{tUI("admin:manageUsers.allRoles")}</option>
            <option value="USER">{tUI("common:roles.USER")}</option>
            <option value="ARTISAN">{tUI("common:roles.ARTISAN")}</option>
            <option value="ADMIN">{tUI("common:roles.ADMIN")}</option>
          </select>

          <select
            aria-label={tUI("admin:manageUsers.filterByStatus")}
            value={statusFilter}
            onChange={(e) => {
              resetToFirstPage();
              setStatusFilter(e.target.value);
            }}
          >
            <option value="">{tUI("admin:manageArtifacts.allStatuses")}</option>
            <option value="ACTIVE">{tUI("admin:manageUsers.active")}</option>
            <option value="LOCKED">{tUI("admin:manageUsers.locked")}</option>
            <option value="DISABLED">{tUI("admin:dashboardSections.disabled")}</option>
          </select>

          <button
            type="button"
            className="admin-reset-button manage-users-reset"
            onClick={() => {
              resetToFirstPage();
              setSearchInput("");
              setSearch("");
              setRoleFilter("");
              setStatusFilter("");
            }}
          >
            Reset
          </button>
        </div>
        {/* Trạng thái cập nhật và số kết quả */}
        <p className="admin-filter-meta manage-users-filter-meta" role="status">
          {loading
            ? tUI("admin:manageArtisans.updatingList")
            : error
              ? tUI("admin:manageArtisans.unableToUpdateData")
              : tUI("admin:manageUsers.accountsFoundV1", { v1: pagination.total })}
        </p>
      </div>

      {/* Hiển thị lỗi */}
      {error && <p className="manage-users-error">{error}</p>}

      {/* Bảng danh sách */}
      {!error && (
        <div className="admin-table-wrapper manage-users-table-wrapper" aria-busy={loading}>
          <table role="table" data-responsive-table="true" className="admin-table manage-users-table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">{tUI("common:rowNumber")}</th>
                <th role="columnheader" scope="col">{tUI("common:roles.USER")}</th>
                <th role="columnheader" scope="col">{tUI("admin:manageUsers.role")}</th>
                <th role="columnheader" scope="col">{tUI("admin:manageArtifacts.status")}</th>
                <th role="columnheader" scope="col">{tUI("admin:manageUsers.createdDate")}</th>
                <th role="columnheader" scope="col">Action</th>
              </tr>
            </thead>

            <tbody role="rowgroup">
              {users.map((user, index) => (
                <tr role="row" key={user._id}>
                  {/* 1. Số thứ tự */}
                  <td role="cell" data-label={tUI("common:rowNumber")}>
                    {(pagination.page - 1) * pagination.limit + index + 1}
                  </td>

                  {/* 2. Avatar + Tên + Email */}
                  <td role="cell" data-label={uiI18n.t("common:roles.USER")}>
                    <div className="manage-users-person">
                      <div className="manage-users-avatar">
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

                      <div className="manage-users-person-info">
                        <strong>{user.fullName}</strong>
                        <span>{user.email}</span>
                      </div>
                    </div>
                  </td>

                  {/* 3. Vai trò */}
                  <td role="cell" data-label={uiI18n.t("admin:manageUsers.role")}>
                    <span
                      className={`manage-users-role role-${user.role?.toLowerCase() ?? "unknown"}`}
                    >
                      {tUI(`common:roles.${user.role}`, { defaultValue: user.role })}
                    </span>
                  </td>

                  {/* 4. Trạng thái */}
                  <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.status")}>
                    <span
                      className={`manage-users-status status-${user.accountStatus?.toLowerCase() ?? "unknown"}`}
                    >
                      <span className="manage-users-status-dot" />
                      {tUI(`common:accountStatuses.${user.accountStatus}`, { defaultValue: user.accountStatus })}
                    </span>
                  </td>

                  {/* 5. Ngày tạo */}
                  <td role="cell" data-label={uiI18n.t("admin:manageUsers.createdDate")}>
                    {new Date(user.createdAt).toLocaleDateString(getLocale())}
                  </td>

                  {/* 6. Dropdown Action — giao diện trước */}
                  <td role="cell" data-label={uiI18n.t("admin:manageArtifacts.actions")} data-mobile-wide="true" className="manage-users-action-cell">
                    <details
                      open={openActionId === user._id}
                      className="manage-users-action"
                    >
                      <summary
                        className="manage-users-action-trigger"
                        aria-label={uiI18n.t("admin:manageUsers.actionsForV1", { v1: user.fullName })}
                        aria-expanded={openActionId === user._id}
                        onClick={(e) => {
                          // Ngăn details tự đóng/mở
                          e.preventDefault();

                          setOpenActionId((currentId) =>
                            currentId === user._id ? null : user._id,
                          );
                        }}
                      >
                        <MoreVertical size={18} />
                      </summary>

                      <div className="manage-users-action-dropdown">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null); // Đóng Dropdown
                            setDetailUserId(user._id); // Mở Modal
                          }}
                        >
                          <Eye size={16} />
                          {uiI18n.t("admin:manageUsers.viewDetails")}
                        </button>

                        <button
                          type="button"
                          disabled={
                            user.role === "ADMIN" ||
                            user.accountStatus === "DISABLED" ||
                            roleLoading ||
                            loading
                          }
                          onClick={() => {
                            // Đóng Dropdown
                            setOpenActionId(null);

                            // Reset dữ liệu của lần thao tác trước
                            setRoleError("");
                            setGrantNote("");
                            setRoleSubmitted(false);
                            setRoleConflict(false);

                            // Mở Modal đổi Role
                            setRoleTarget(user);
                          }}
                        >
                          <Shield size={16} />
                          {uiI18n.t("admin:manageUsers.changeRole")}
                        </button>

                        <div className="manage-users-action-divider" />

                        <button
                          type="button"
                          disabled={
                            user.role === "ADMIN" ||
                            user.accountStatus === "DISABLED" ||
                            statusLoading ||
                            loading
                          }
                          onClick={() => {
                            // Đóng Dropdown
                            setOpenActionId(null);

                            // Xóa lỗi của lần thao tác trước
                            setStatusError("");

                            // Lưu tài khoản được chọn để hiển thị Modal
                            setStatusTarget(user);
                          }}
                        >
                          {user.accountStatus === "LOCKED" ? (
                            <>
                              <Unlock size={16} />
                              {uiI18n.t("admin:manageUsers.unlockAccount")}
                            </>
                          ) : user.accountStatus === "DISABLED" ? (
                            <>
                              <Lock size={16} />
                              {uiI18n.t("admin:manageUsers.unableToChangeStatus")}
                            </>
                          ) : (
                            <>
                              <Lock size={16} />
                              {uiI18n.t("admin:manageUsers.lockAccount")}
                            </>
                          )}
                        </button>
                      </div>
                    </details>
                  </td>
                </tr>
              ))}

              {users.length === 0 && (
                <tr role="row">
                  <td role="cell" colSpan={6} className="admin-table-empty manage-users-empty">
                    {loading
                      ? tUI("admin:manageUsers.loadingAccounts")
                      : tUI("admin:manageUsers.noAccountsFound")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {/* Phân trang */}
      {!error && (
        <div className="admin-pagination manage-users-pagination">
          <div className="admin-pagination-info manage-users-pagination-info">
            <span>
              {tUI("admin:manageRegions.page")}{" "}{pagination.totalPages === 0 ? 0 : pagination.page}
              {" / "}
              {pagination.totalPages}
            </span>

            <p>{tUI("admin:manageUsers.total")}{" "}{pagination.total}{" "}{tUI("admin:manageUsers.accounts")}</p>
          </div>

          <div className="admin-pagination-buttons manage-users-pagination-buttons">
            {/* 1. Nút Trang trước */}
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => handlePageChange(pagination.page - 1)}
            >
              {tUI("common:pagination.previous")}
            </button>

            {/* 2. Các số trang */}
            {pageNumbers.map((pageNumber) => {
              // Nếu là dấu ... thì không tạo button
              if (typeof pageNumber === "string") {
                return (
                  <span
                    key={pageNumber}
                    className="admin-pagination-ellipsis manage-users-pagination-ellipsis"
                  >
                    ...
                  </span>
                );
              }

              // Hiển thị nút số trang
              return (
                <button
                  key={pageNumber}
                  type="button"
                  className={pagination.page === pageNumber ? "is-active" : ""}
                  aria-current={
                    pagination.page === pageNumber ? "page" : undefined
                  }
                  onClick={() => handlePageChange(pageNumber)}
                >
                  {pageNumber}
                </button>
              );
            })}

            {/* 3. Nút Trang sau */}
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => handlePageChange(pagination.page + 1)}
            >
              {tUI("common:pagination.next")}
            </button>
          </div>
        </div>
      )}
      {/* ================= MODAL CHI TIẾT TÀI KHOẢN ================= */}
      {detailUserId && (
        <div
          className="manage-users-modal-overlay"
          ref={detailOverlayRef}
          onMouseDown={(e) => {
            // Nhấn ra ngoài Modal để đóng
            if (e.target === e.currentTarget) {
              closeDetail();
            }
          }}
        >
          <section
            className="manage-users-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-detail-title"
          >
            {/* Header Modal */}
            <div className="manage-users-modal-header">
              <div>
                <h2 id="user-detail-title">{tUI("admin:manageUsers.accountDetails")}</h2>

                <p>{tUI("admin:manageUsers.userInformationInTheSystem")}</p>
              </div>

              <button
                type="button"
                onClick={closeDetail}
                aria-label={tUI("admin:manageUsers.closeAccountDetails")}
              >
                <X size={20} />
              </button>
            </div>
            {/* Body Modal */}
            <div className="manage-users-modal-body">
              {/* Đang tải */}
              {detailLoading && <p>{tUI("admin:manageUsers.loadingAccountInformation")}</p>}

              {/* Lỗi API */}
              {!detailLoading && detailError && (
                <p className="manage-users-error">{detailError}</p>
              )}

              {/* Dữ liệu chi tiết */}
              {!detailLoading && !detailError && detailUser && (
                <>
                  <div className="manage-users-modal-profile">
                    <div className="manage-users-modal-avatar">
                      {detailUser.avatarUrl ? (
                        <img
                          src={
                            new URL(
                              detailUser.avatarUrl,
                              "http://localhost:5000",
                            ).href
                          }
                          alt={detailUser.fullName}
                        />
                      ) : (
                        <UserRound size={30} />
                      )}
                    </div>

                    <div className="manage-users-modal-profile-info">
                      <h3>{detailUser.fullName}</h3>
                      <p>{detailUser.email}</p>
                    </div>

                    <span
                      className={`manage-users-status status-${
                        detailUser.accountStatus?.toLowerCase() ?? "unknown"
                      }`}
                    >
                      <span className="manage-users-status-dot" />

                      {detailUser.accountStatus ? tUI(`common:accountStatuses.${detailUser.accountStatus}`, { defaultValue: detailUser.accountStatus }) : tUI("admin:dashboardSections.unknown")}
                    </span>
                  </div>

                  {/* Thông tin cá nhân */}
                  <div className="manage-users-modal-section">
                    <h3>
                      <ContactRound size={18} />
                      {tUI("admin:manageUsers.personalInformation")}
                    </h3>

                    <div className="manage-users-modal-grid">
                      <div>
                        <span>{tUI("admin:manageContacts.fullName")}</span>

                        <strong>
                          {detailUser.fullName || tUI("admin:manageArtisanApplications.notUpdated")}
                        </strong>
                      </div>

                      <div>
                        <span>{tUI("admin:manageArtisanApplications.phoneNumber")}</span>

                        <strong>{detailUser.phone || tUI("admin:manageArtisanApplications.notUpdated")}</strong>
                      </div>

                      <div>
                        <span>{tUI("admin:manageUsers.role")}</span>

                        <strong>{detailUser.role ? tUI(`common:roles.${detailUser.role}`, { defaultValue: detailUser.role }) : tUI("admin:dashboardSections.unknown")}</strong>
                      </div>

                      <div>
                        <span>{tUI("admin:dashboardSections.accountStatus")}</span>

                        <strong>
                          {detailUser.accountStatus ? tUI(`common:accountStatuses.${detailUser.accountStatus}`, { defaultValue: detailUser.accountStatus }) : tUI("admin:dashboardSections.unknown")}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Thông tin hoạt động */}
                  <div className="manage-users-modal-section">
                    <h3>
                      <Clock size={18} />
                      {tUI("admin:manageUsers.activityInformation")}
                    </h3>

                    <div className="manage-users-modal-grid">
                      <div>
                        <span>{tUI("admin:manageUsers.accountCreationDate")}</span>

                        <strong>
                          {detailUser.createdAt
                            ? new Date(detailUser.createdAt).toLocaleString(
                                getLocale(),
                              )
                            : tUI("admin:manageCrafts.notAvailable")}
                        </strong>
                      </div>

                      <div>
                        <span>{tUI("admin:manageUsers.lastLogin")}</span>

                        <strong>
                          {detailUser.lastLoginAt
                            ? new Date(detailUser.lastLoginAt).toLocaleString(
                                getLocale(),
                              )
                            : tUI("admin:manageCrafts.notAvailable")}
                        </strong>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Footer Modal */}
            <div className="manage-users-modal-footer">
              <button type="button" onClick={closeDetail}>
                {tUI("admin:manageArtisanApplications.close")}
              </button>
            </div>
          </section>
        </div>
      )}
      {/* ================= MODAL KHÓA / MỞ KHÓA ================= */}
      {statusTarget && (
        <div className="manage-users-modal-overlay" ref={statusOverlayRef}>
          <section
            className={`manage-users-status-confirm ${
              statusTarget.accountStatus === "LOCKED"
                ? "is-unlocking"
                : "is-locking"
            }`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="status-confirm-title"
            aria-describedby="status-confirm-description"
          >
            {/* Tiêu đề */}
            <div className="manage-users-status-confirm-header">
              {statusTarget.accountStatus === "LOCKED" ? (
                <Unlock size={24} />
              ) : (
                <Lock size={24} />
              )}

              <h2 id="status-confirm-title">
                {statusTarget.accountStatus === "LOCKED"
                  ? tUI("admin:manageUsers.unlockAccount")
                  : tUI("admin:manageUsers.lockAccount")}
              </h2>
            </div>
            <div className="manage-users-confirm-body">
              {/* Nội dung xác nhận */}
              <p id="status-confirm-description">
                {tUI("admin:manageCraftDirectories.areYouSureYouWantTo")}{" "}
                <strong>
                  {statusTarget.accountStatus === "LOCKED" ? tUI("admin:manageUsers.unlock") : tUI("admin:manageUsers.lock")}
                </strong>{" "}
                {tUI("admin:manageUsers.accounts")}{" "}<strong>{statusTarget.fullName}</strong>?
              </p>

              <p className="manage-users-status-confirm-note">
                {statusTarget.accountStatus === "LOCKED"
                  ? tUI("admin:manageUsers.theAccountWillRegainAccess")
                  : tUI("admin:manageUsers.theAccountWillNotBeAbleToUseApisRequiring")}
              </p>

              {/* Lỗi nếu API thất bại */}
              {statusError && (
                <p className="manage-users-error">{statusError}</p>
              )}
            </div>
            {/* Nút hành động */}
            <div className="manage-users-status-confirm-actions">
              <button
                type="button"
                disabled={statusLoading}
                onClick={closeStatus}
              >
                {tUI("common:cancel")}
              </button>

              <button
                type="button"
                className={
                  statusTarget.accountStatus === "LOCKED"
                    ? "confirm-unlock"
                    : "confirm-lock"
                }
                disabled={statusLoading}
                onClick={handleConfirmStatus}
              >
                {statusLoading ? tUI("admin:manageArtisanApplications.processing") : tUI("admin:manageArtisans.confirm")}
              </button>
            </div>
          </section>
        </div>
      )}
      {/* ================= MODAL THAY ĐỔI ROLE ================= */}
      {roleTarget && (
        <div className="manage-users-modal-overlay" ref={roleOverlayRef}>
          <section
            className="manage-users-status-confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-confirm-title"
          >
            {/* 1. Tiêu đề */}
            <div className="manage-users-status-confirm-header">
              <Shield size={24} />

              <h2 id="role-confirm-title">{tUI("admin:manageUsers.changeRole")}</h2>
            </div>
            <div className="manage-users-confirm-body">
              {/* 2. Thông tin tài khoản */}
              <p>
                {tUI("admin:manageUsers.doYouWantToChangeTheRoleOfAccount")}{" "}
                <strong>{roleTarget.fullName}</strong>?
              </p>

              {/* 3. Role hiện tại và Role mới */}
              <div className="manage-users-role-transition">
                <span
                  className={`manage-users-role role-${roleTarget.role.toLowerCase()}`}
                >
                  {tUI(`common:roles.${roleTarget.role}`, { defaultValue: roleTarget.role })}
                </span>

                <span>→</span>

                <span
                  className={`manage-users-role role-${newRole.toLowerCase()}`}
                >
                  {tUI(`common:roles.${newRole}`, { defaultValue: newRole })}
                </span>
              </div>

              {/* 4. Cảnh báo nếu không được đổi Role */}
              {roleBlockReason ? (
                <div className="manage-users-role-warning" role="status">
                  {roleBlockReason}
                </div>
              ) : (
                <>
                  {/* 5. Nhập lý do khi cấp quyền trực tiếp */}
                  {requiresGrantNote && (
                    <div className="manage-users-role-field">
                      <label htmlFor="grantNote">
                        {tUI("admin:manageUsers.reasonForGrantingAccess")}{" "}<b>*</b>
                      </label>

                      <textarea
                        id="grantNote"
                        rows={4}
                        maxLength={500}
                        placeholder={tUI("admin:manageUsers.enterReasonForGrantingArtisanAccess")}
                        value={grantNote}
                        disabled={roleLoading || roleConflict}
                        onChange={(e) => setGrantNote(e.target.value)}
                        aria-invalid={Boolean(grantNoteError)}
                        aria-describedby={
                          grantNoteError ? "grant-note-error" : undefined
                        }
                      />

                      {grantNoteError && (
                        <p
                          id="grant-note-error"
                          className="manage-users-role-field-error"
                        >
                          {grantNoteError}
                        </p>
                      )}

                      <small>{grantNote.length}{tUI("common:limits.chars", { max: 500 })}</small>
                    </div>
                  )}

                  {/* 6. Ghi chú khi hạ quyền */}
                  {!isPromoting && (
                    <p className="manage-users-status-confirm-note">
                      {tUI("admin:manageUsers.theAccountWillLoseAccessToArtisanOnlyFeatures")}
                    </p>
                  )}

                  {/* 7. Cấp lại quyền từ đơn APPROVED */}
                  {isPromoting && applicationStatus === "APPROVED" && (
                    <p className="manage-users-status-confirm-note">
                      {tUI("admin:manageUsers.theAccountHasAnApprovedApplicationAndIsEligibleTo")}
                    </p>
                  )}
                </>
              )}

              {/* 8. Lỗi trả về từ Backend */}
              {roleError && (
                <p className="manage-users-role-field-error" role="alert">
                  {roleError}
                </p>
              )}
            </div>
            {/* 9. Các nút thao tác */}
            <div className="manage-users-status-confirm-actions">
              <button
                type="button"
                disabled={roleLoading}
                onClick={closeRole}
              >
                {roleBlockReason || roleConflict ? tUI("admin:manageArtisanApplications.close") : tUI("common:cancel")}
              </button>

              <button
                type="button"
                className="confirm-role"
                disabled={
                  roleLoading || Boolean(roleBlockReason) || roleConflict
                }
                onClick={handleConfirmRole}
              >
                {roleLoading ? tUI("admin:manageArtisanApplications.processing") : tUI("admin:manageArtisans.confirm")}
              </button>
            </div>
          </section>
        </div>
      )}

    </div>
  );
}
