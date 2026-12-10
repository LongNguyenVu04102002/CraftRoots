import useModalExit from "../../components/motion/useModalExit";
import { useCallback, useEffect, useRef, useState } from "react";
import { BadgeCheck, Eye, Pencil, RefreshCw, Users, UserCheck, Clock3, MessageSquareMore, CircleCheck, CircleX, ShieldBan, X } from "lucide-react";
import { message } from "antd";
import {
  getAdminArtisanProfiles,
  reviewAdminArtisanProfile,
  updateAdminArtisanProfile,
} from "../../services/artisanService";
import Pagination from "../../components/Pagination";
import "./ManageUsers.css";
import "./ManageArtisans.css";

const labels = {
  DRAFT: "Chưa gửi hồ sơ",
  PENDING: "Chờ duyệt",
  CHANGES_REQUESTED: "Đang chờ bổ sung",
  VERIFIED: "Đã xác minh",
  REJECTED: "Đã từ chối",
  SUSPENDED: "Đình chỉ",
};

const cards = [
  { key: "ALL", count: "total", label: "Tổng hồ sơ", icon: Users, tone: "artisan-total" },
  { key: "PENDING", count: "PENDING", label: "Chờ duyệt", icon: Clock3, tone: "artisan-pending" },
  { key: "DRAFT", count: "DRAFT", label: "Chưa gửi hồ sơ", icon: Pencil, tone: "artisan-draft" },
  { key: "CHANGES_REQUESTED", count: "CHANGES_REQUESTED", label: "Đang chờ bổ sung", icon: MessageSquareMore, tone: "artisan-changes" },
  { key: "VERIFIED", count: "VERIFIED", label: "Đã xác minh", icon: UserCheck, tone: "artisan-verified" },
  { key: "REJECTED", count: "REJECTED", label: "Đã từ chối", icon: CircleX, tone: "artisan-rejected" },
  { key: "SUSPENDED", count: "SUSPENDED", label: "Đình chỉ", icon: ShieldBan, tone: "artisan-suspended" },
];

const blankAdminEdit = { bio: "", experienceYears: "", evidenceUrls: [""] };

export default function ManageArtisans() {
  const [profiles, setProfiles] = useState([]);
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const requestId = useRef(0);
  const changeStatus = (nextStatus) => {
    if (nextStatus === status && page === 1) return;
    setPage(1);
    setStatus(nextStatus);
  };
  const [statistics, setStatistics] = useState({});
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [editingAdminFields, setEditingAdminFields] = useState(false);
  const [adminEdit, setAdminEdit] = useState(blankAdminEdit);
  const dialogRef = useRef(null);
  const exitModal = useModalExit(dialogRef);

  const loadProfiles = useCallback(async () => {
    const id = ++requestId.current;
    try {
      setLoading(true);
      setError("");
      const result = await getAdminArtisanProfiles({ status, page, limit: 20 });
      if (id !== requestId.current) return;
      const lastPage = Math.max(1, result.pagination.totalPages);
      if (page > lastPage) { setPage(lastPage); return; }
      setPagination(result.pagination);
      setProfiles(result.profiles || []);
      setStatistics(result.statistics || {});
    } catch (err) {
      if (id === requestId.current) setError(err.response?.data?.message || err.message || "Không tải được hồ sơ nghệ nhân.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    loadProfiles();
    return () => { requestId.current += 1; };
  }, [loadProfiles]);

  useEffect(() => {
    if (!selected || !dialogRef.current) return undefined;
    if (!dialogRef.current.open) dialogRef.current.showModal();
    return () => { if (dialogRef.current?.open) dialogRef.current.close(); };
  }, [selected]);

  const openDetails = (profile) => {
    setEditingAdminFields(false);
    const formData = profile.reviewData || profile;
    setAdminEdit({
      bio: formData.bio || "",
      experienceYears: String(formData.experienceYears ?? ""),
      evidenceUrls: formData.evidenceUrls?.length ? [...formData.evidenceUrls] : [""],
    });
    setSelected(profile);
  };

  const closeDetails = () => {
    if (busyId) return;
    exitModal(() => {
      setSelected(null);
      setEditingAdminFields(false);
    });
  };

  const handleReview = async (decision) => {
    if (!selected) return;
    const note = (notes[selected._id] || "").trim();
    if (decision === "REQUEST_CHANGES" && !note) {
      message.error("Vui lòng ghi nội dung cần bổ sung.");
      return;
    }
    try {
      setBusyId(selected._id);
      await reviewAdminArtisanProfile(selected.userId._id, decision, note);
      message.success(decision === "APPROVED"
        ? "Đã duyệt hồ sơ. Thông tin mới được công khai."
        : "Đã yêu cầu bổ sung. Nghệ nhân có 2 ngày để cập nhật.");
      exitModal(() => setSelected(null));
      await loadProfiles();
    } catch (err) {
      message.error(err.response?.data?.message || err.message || "Không xử lý được hồ sơ.");
    } finally {
      setBusyId("");
    }
  };

  const handleAdminEdit = async (event) => {
    event.preventDefault();
    if (!selected?.userId?._id) return;
    try {
      setBusyId(selected._id);
      const updated = await updateAdminArtisanProfile(selected.userId._id, {
        bio: adminEdit.bio.trim(),
        experienceYears: Number(adminEdit.experienceYears),
        evidenceUrls: adminEdit.evidenceUrls.map((value) => value.trim()).filter(Boolean),
      });
      setSelected((current) => {
        const hasPendingUpdate = current.verificationStatus === "VERIFIED" &&
          ["PENDING", "CHANGES_REQUESTED"].includes(updated.pendingChanges?.status);
        return {
          ...current,
          ...updated,
          userId: current.userId,
          displayStatus: hasPendingUpdate ? updated.pendingChanges.status : updated.verificationStatus,
          reviewData: hasPendingUpdate ? updated.pendingChanges : updated,
          hasPublishedVersion: updated.verificationStatus === "VERIFIED" && updated.isPublic,
        };
      });
      setEditingAdminFields(false);
      message.success("Đã cập nhật thông tin quản trị hồ sơ.");
      await loadProfiles();
    } catch (err) {
      message.error(err.response?.data?.message || err.message || "Không cập nhật được hồ sơ.");
    } finally {
      setBusyId("");
    }
  };

  const reviewData = selected?.reviewData || selected;
  const canReview = selected?.displayStatus === "PENDING" && selected?.userId?.role === "ARTISAN" && selected?.userId?.accountStatus === "ACTIVE";
  const publishedBio = selected?.bio;
  const isPendingUpdate = selected?.verificationStatus === "VERIFIED" && selected?.pendingChanges?.status === "PENDING";

  return (
    <div className="manage-users-page manage-artisans-page">
      <div className="manage-users-heading">
        <div><h1>Quản lý hồ sơ nghệ nhân</h1><p>Duyệt hồ sơ, xem chi tiết và quản lý thông tin nghệ nhân.</p></div>
        <BadgeCheck size={28} />
      </div>

      <div className="artisan-overview-grid" aria-busy={loading}>
        {cards.map(({ key, count, label, icon: Icon, tone }) => (
          <button key={key} type="button" className={`artisan-overview-card ${tone} ${status === key ? "selected" : ""}`} onClick={() => changeStatus(key)} aria-pressed={status === key}>
            <span className="artisan-overview-top"><span>{label}</span><span className="artisan-overview-icon"><Icon size={20} /></span></span>
            <strong>{statistics[count] ?? "—"}</strong>
          </button>
        ))}
      </div>

      <div className="manage-users-filters">
        <div className="manage-users-filter-row">
          <label htmlFor="artisanProfileStatus">Trạng thái hồ sơ</label>
          <select id="artisanProfileStatus" value={status} onChange={(event) => changeStatus(event.target.value)}>
            <option value="PENDING">Chờ duyệt</option>
            <option value="DRAFT">Chưa gửi hồ sơ</option>
            <option value="CHANGES_REQUESTED">Đang chờ bổ sung</option>
            <option value="VERIFIED">Đã xác minh</option>
            <option value="REJECTED">Đã từ chối</option>
            <option value="SUSPENDED">Đình chỉ</option>
            <option value="ALL">Tất cả</option>
          </select>
          <button type="button" className="manage-users-reset" onClick={loadProfiles} disabled={loading}><RefreshCw size={15} /> Tải lại</button>
        </div>
      </div>

      {error && <p className="manage-users-error" role="alert">{error}</p>}
      {loading ? <p>Đang tải hồ sơ...</p> : profiles.length === 0 ? <p>Không có hồ sơ ở trạng thái này.</p> : (
        <div className="manage-users-table-wrapper">
          <table className="manage-users-table">
            <thead><tr><th>Nghệ nhân</th><th>Giới thiệu</th><th>Kinh nghiệm</th><th>Trạng thái</th><th>Xử lý</th></tr></thead>
            <tbody>{profiles.map((profile) => {
              const user = profile.userId || {};
              const item = profile.reviewData || profile;
              return (
                <tr key={profile._id}>
                  <td><strong>{user.fullName || profile.displayName}</strong><br /><small>{user.email || "Tài khoản không còn tồn tại"}</small></td>
                  <td>{item.bio || "Chưa có giới thiệu"}{profile.hasPublishedVersion && profile.displayStatus === "PENDING" && <small className="artisan-published-note">Đang sửa bản công khai hiện tại</small>}</td>
                  <td>{item.experienceYears} năm</td>
                  <td>{labels[profile.displayStatus] || profile.displayStatus}{profile.isPublic && <small className="artisan-published-note">Bản hiện tại vẫn công khai</small>}</td>
                  <td><button type="button" className="artisan-row-action" onClick={() => openDetails(profile)}><Eye size={16} /> Chi tiết</button></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}

      {!error && <Pagination pagination={pagination} loading={loading} onPageChange={setPage} itemLabel="hồ sơ" />}

      {selected && (
        <dialog ref={dialogRef} className="artisan-detail-dialog" onCancel={(event) => { event.preventDefault(); closeDetails(); }}>
          <header className="artisan-detail-header"><div><h2>Chi tiết hồ sơ nghệ nhân</h2><p>{selected.userId?.fullName || selected.displayName} · {selected.userId?.email || ""}</p></div><button type="button" aria-label="Đóng" onClick={closeDetails}><X size={20} /></button></header>
          {editingAdminFields ? (
            <form className="artisan-admin-edit-form" onSubmit={handleAdminEdit}>
              <label>Giới thiệu bản thân<textarea required minLength={20} maxLength={1000} value={adminEdit.bio} onChange={(event) => setAdminEdit({ ...adminEdit, bio: event.target.value })} /></label>
              <label>Số năm kinh nghiệm<input required type="number" min="0" max="80" step="1" value={adminEdit.experienceYears} onChange={(event) => setAdminEdit({ ...adminEdit, experienceYears: event.target.value })} /></label>
              <div className="artisan-admin-edit-evidence"><strong>Đường dẫn minh chứng (tối đa 5)</strong>
                {adminEdit.evidenceUrls.map((url, index) => <div className="artisan-profile-evidence-row" key={index}><input type="url" maxLength={500} placeholder="https://..." value={url} onChange={(event) => setAdminEdit((current) => ({ ...current, evidenceUrls: current.evidenceUrls.map((item, itemIndex) => itemIndex === index ? event.target.value : item) }))} /><button type="button" disabled={busyId !== ""} onClick={() => setAdminEdit((current) => ({ ...current, evidenceUrls: current.evidenceUrls.filter((_, itemIndex) => itemIndex !== index) }))}>Xóa</button></div>)}
                {adminEdit.evidenceUrls.length < 5 && <button type="button" onClick={() => setAdminEdit((current) => ({ ...current, evidenceUrls: [...current.evidenceUrls, ""] }))}>Thêm minh chứng</button>}
              </div>
              <div className="artisan-detail-actions"><button type="button" onClick={() => setEditingAdminFields(false)}>Hủy</button><button type="submit" disabled={Boolean(busyId)}>{busyId ? "Đang lưu..." : "Lưu thay đổi"}</button></div>
            </form>
          ) : (
            <>
              {selected.hasPublishedVersion && isPendingUpdate && <div className="artisan-published-version"><strong>Bản đang công khai</strong><p>{publishedBio || "Chưa có giới thiệu"}</p><span>{selected.experienceYears} năm kinh nghiệm</span></div>}
              <section className="artisan-detail-section"><h3>{isPendingUpdate ? "Thông tin gửi duyệt" : "Giới thiệu"}</h3><p>{reviewData?.bio || "Chưa có giới thiệu"}</p><strong>{reviewData?.experienceYears ?? 0} năm kinh nghiệm</strong></section>
              <section className="artisan-detail-section"><h3>Minh chứng</h3>{reviewData?.evidenceUrls?.length ? reviewData.evidenceUrls.map((url, index) => <p key={`${url}-${index}`}><a href={url} target="_blank" rel="noreferrer">Minh chứng {index + 1}</a></p>) : <p>Chưa có minh chứng.</p>}</section>
              <section className="artisan-detail-section"><h3>Trạng thái</h3><p>{labels[selected.displayStatus] || selected.displayStatus}{selected.isPublic ? " · Bản hiện tại đang công khai" : ""}</p>{reviewData?.correctionDeadline && <p>Hạn bổ sung: {new Date(reviewData.correctionDeadline).toLocaleString("vi-VN")}</p>}{reviewData?.reviewNote && <p>Ghi chú admin: {reviewData.reviewNote}</p>}</section>
              {selected.lastAdminEditedAt && <small className="artisan-admin-audit">Lần sửa quản trị gần nhất: {selected.lastAdminEditedBy?.fullName || "Admin"} · {new Date(selected.lastAdminEditedAt).toLocaleString("vi-VN")}</small>}
              <button type="button" className="artisan-row-action" disabled={!selected.userId?._id} onClick={() => setEditingAdminFields(true)}><Pencil size={16} /> Sửa thông tin quản trị</button>
              {canReview && <div className="artisan-review-actions artisan-dialog-review"><textarea maxLength={500} placeholder="Nội dung cần bổ sung (bắt buộc nếu yêu cầu)" value={notes[selected._id] || ""} onChange={(event) => setNotes((current) => ({ ...current, [selected._id]: event.target.value }))} /><div className="artisan-detail-actions"><button type="button" disabled={Boolean(busyId)} onClick={() => handleReview("REQUEST_CHANGES")}>Yêu cầu bổ sung (2 ngày)</button><button type="button" disabled={Boolean(busyId)} onClick={() => handleReview("APPROVED")}><CircleCheck size={16} /> Duyệt hồ sơ</button></div></div>}
              {selected.displayStatus === "SUSPENDED" && <p className="artisan-suspended-note">Hồ sơ đã ẩn công khai do tài khoản không còn role ARTISAN.</p>}
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
