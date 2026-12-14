import AdminStatCard from "../../components/admin/AdminStatCard";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Eye, Pencil, RefreshCw, Users, UserCheck, Clock3, MessageSquareMore, CircleCheck, CircleX, ShieldBan, X, UserRound } from "lucide-react";
import useModalExit from "../../components/motion/useModalExit";
import { useToast } from "../../contexts/ToastContext";
import { getAdminArtisanProfiles, reviewAdminArtisanProfile, updateAdminArtisanProfile } from "../../services/artisanService";
import Pagination from "../../components/Pagination";
import { ProfileStatus, ProfileContent, ProfileForm } from "../../components/artisanProfile/ProfileParts";
import { STATUS_LABELS, toForm, toPayload, validateForm, formatDate, hasActiveRevision, errorMessage } from "../../components/artisanProfile/profileUtils";
import "./ManageArtisans.css";

const cards = [
  { key: "ALL", count: "total", label: "Tổng hồ sơ", icon: Users, tone: "" },
  { key: "PENDING", label: "Chờ duyệt", icon: Clock3, tone: "warning" },
  { key: "DRAFT", label: "Chưa gửi hồ sơ", icon: Pencil, tone: "neutral" },
  { key: "CHANGES_REQUESTED", label: "Chờ bổ sung", icon: MessageSquareMore, tone: "changes" },
  { key: "VERIFIED", label: "Đã xác minh", icon: UserCheck, tone: "success" },
  { key: "REJECTED", label: "Đã từ chối", icon: CircleX, tone: "danger" },
  { key: "SUSPENDED", label: "Đã thu hồi quyền", icon: ShieldBan, tone: "danger" },
];
const normalize = profile => ({ ...profile, displayStatus: hasActiveRevision(profile) ? profile.pendingChanges.status : profile.verificationStatus, reviewData: hasActiveRevision(profile) ? profile.pendingChanges : profile });

export default function ManageArtisans() {
  const { showToast } = useToast();
  const [profiles, setProfiles] = useState([]);
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [statistics, setStatistics] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => toForm());
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [actionError, setActionError] = useState("");
  const [confirm, setConfirm] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const busyRef = useRef(false);
  const dialogRef = useRef(null);
  const exitModal = useModalExit(dialogRef);
  const changeStatus = next => { setStatus(next); setPage(1); };

  const loadProfiles = () => {
    setLoading(true);
    setRefreshKey(key => key + 1);
  };
  useEffect(() => {
    const controller = new AbortController();
    const fetchProfiles = async () => {
      try {
        setLoading(true);
        setError("");
        const result = await getAdminArtisanProfiles({ status, page, limit: 20 }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, result.pagination.totalPages);
        if (page > lastPage) { setPage(lastPage); return; }
        setPagination(result.pagination);
        setProfiles(result.profiles || []);
        setStatistics(result.statistics || {});
      } catch (err) {
        if (!controller.signal.aborted) setError(errorMessage(err, "Không tải được hồ sơ nghệ nhân."));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void fetchProfiles();
    return () => controller.abort();
  }, [status, page, refreshKey]);
  const selectedId = selected?._id;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!selectedId || !dialog) return undefined;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, [selectedId]);

  const openDetails = profile => {
    setSelected(profile); setEditing(false); setErrors({}); setNote(""); setNoteError(""); setActionError(""); setConfirm("");
  };
  const closeDetails = () => { if (!busyRef.current) exitModal(() => setSelected(null)); };
  const activeRevision = hasActiveRevision(selected);
  const reviewData = selected?.reviewData || selected;
  const activeAccount = selected?.userId?.role === "ARTISAN" && selected?.userId?.accountStatus === "ACTIVE";
  const canReview = activeAccount && selected?.displayStatus === "PENDING";
  const canEdit = activeAccount && ["DRAFT", "PENDING", "CHANGES_REQUESTED", "VERIFIED"].includes(selected?.displayStatus);
  const beginEdit = () => { setForm(toForm(reviewData)); setEditing(true); setErrors({}); setActionError(""); setConfirm(""); };
  const prepareReview = decision => {
    if (!canReview || busyRef.current) return;
    if (decision === "REQUEST_CHANGES" && !note.trim()) { setNoteError("Vui lòng ghi rõ nội dung cần bổ sung."); return; }
    setNoteError(""); setActionError(""); setConfirm(decision);
  };
  const handleReview = async () => {
    if (!canReview || !confirm || busyRef.current) return;
    const decision = confirm;
    busyRef.current = true; setBusy(true); setActionError("");
    try {
      await reviewAdminArtisanProfile(selected.userId._id, decision, note.trim(), selected.updatedAt);
      showToast({ title: decision === "APPROVED" ? "Duyệt hồ sơ thành công" : "Đã yêu cầu bổ sung", description: decision === "APPROVED" ? "Đã xác minh nội dung hồ sơ." : "Nghệ nhân có 48 giờ để bổ sung thông tin." });
      exitModal(() => setSelected(null));
      loadProfiles();
    } catch (err) {
      setConfirm(""); setActionError(errorMessage(err, "Không xử lý được hồ sơ."));
      if (err.response?.status === 409) loadProfiles();
    } finally { busyRef.current = false; setBusy(false); }
  };
  const handleAdminEdit = async event => {
    event.preventDefault();
    if (!canEdit || busyRef.current) return;
    const validation = validateForm(form); setErrors(validation);
    if (Object.keys(validation).length) return;
    busyRef.current = true; setBusy(true); setActionError("");
    try {
      const updated = await updateAdminArtisanProfile(selected.userId._id, { ...toPayload(form), expectedUpdatedAt: selected.updatedAt });
      setSelected(current => normalize({ ...current, ...updated, userId: current.userId }));
      setEditing(false);
      showToast({ title: "Cập nhật hồ sơ thành công", description: "Đã lưu thông tin quản trị." }, dialogRef.current);
      loadProfiles();
    } catch (err) {
      setActionError(errorMessage(err, "Không cập nhật được hồ sơ."));
      if (err.response?.status === 409) loadProfiles();
    } finally { busyRef.current = false; setBusy(false); }
  };

  return <div className="admin-page manage-artisans-page">
    <header className="admin-page-heading"><div><h1>Quản lý hồ sơ nghệ nhân</h1><p>Xét duyệt hồ sơ chuyên môn, theo dõi bản chỉnh sửa và quản lý thông tin nghệ nhân.</p></div><BadgeCheck aria-hidden="true" /></header>
    <div className="admin-stat-grid artisan-overview-grid" aria-busy={loading}>
      {cards.map(({ key, count, label, icon, tone }) => (
        <AdminStatCard key={key} label={label} value={statistics[count || key]} icon={icon} tone={tone || "primary"}
          selected={status === key} onClick={() => changeStatus(key)} />
      ))}
    </div>
    <div className="admin-filter-card"><div className="admin-filter-row artisan-filter-row"><label htmlFor="artisanProfileStatus">Trạng thái hồ sơ</label><select id="artisanProfileStatus" value={status} onChange={e => changeStatus(e.target.value)}>{cards.map(card => <option value={card.key} key={card.key}>{card.key === "ALL" ? "Tất cả trạng thái" : card.label}</option>)}</select><button type="button" className="admin-reset-button artisan-refresh" disabled={loading} onClick={loadProfiles}><RefreshCw size={15} /> Tải lại</button></div><p className="admin-filter-meta" role="status">{loading ? "Đang cập nhật danh sách..." : error ? "Không thể cập nhật dữ liệu." : `Tìm thấy ${pagination.total} hồ sơ · ${STATUS_LABELS[status] || "Tất cả trạng thái"}`}</p></div>
    {error && <p className="artisan-list-error" role="alert">{error}</p>}
    <div className="admin-table-wrapper artisan-table-wrapper" aria-busy={loading}>
      <table role="table" data-responsive-table="true" className="admin-table artisan-table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">STT</th><th role="columnheader" scope="col">Nghệ nhân</th><th role="columnheader" scope="col">Kinh nghiệm</th><th role="columnheader" scope="col">Trạng thái hồ sơ</th><th role="columnheader" scope="col">Ngày gửi duyệt</th><th role="columnheader" scope="col">Thao tác</th></tr></thead><tbody role="rowgroup">
        {profiles.map((profile, index) => { const user = profile.userId || {}; const data = profile.reviewData || profile; return <tr role="row" key={profile._id}><td role="cell" data-label="STT">{(pagination.page - 1) * pagination.limit + index + 1}</td><td role="cell" data-label="Nghệ nhân"><div className="artisan-table-person"><span className="artisan-table-avatar"><UserRound size={20} /></span><div><strong>{user.fullName || profile.displayName}</strong><small>{user.email || "Không tìm thấy tài khoản"}</small></div></div></td><td role="cell" data-label="Kinh nghiệm">{data.experienceYears ?? 0} năm</td><td role="cell" data-label="Trạng thái hồ sơ"><ProfileStatus status={profile.displayStatus} />{hasActiveRevision(profile) && <small className="artisan-table-hint">Bản chỉnh sửa hồ sơ</small>}</td><td role="cell" data-label="Ngày gửi duyệt">{formatDate(data.submittedAt)}</td><td role="cell" data-label="Thao tác" data-mobile-wide="true"><button type="button" className="ap-button artisan-row-action" disabled={loading || Boolean(error)} onClick={() => openDetails(profile)}><Eye size={16} /> Chi tiết</button></td></tr>; })}
        {!profiles.length && <tr role="row"><td role="cell" colSpan={6} className="admin-table-empty">{loading ? "Đang tải hồ sơ..." : error ? "Chưa có dữ liệu để hiển thị." : "Không có hồ sơ phù hợp với bộ lọc."}</td></tr>}
      </tbody></table>
    </div>
    <Pagination pagination={pagination} loading={loading || Boolean(error)} onPageChange={setPage} itemLabelKey="items.profile" />
    {selected && <dialog ref={dialogRef} className="artisan-detail-dialog" aria-labelledby="artisan-detail-title" onCancel={event => { event.preventDefault(); closeDetails(); }}>
      <header className="artisan-detail-header"><div><span className="artisan-modal-eyebrow">QUẢN LÝ HỒ SƠ</span><h2 id="artisan-detail-title">Chi tiết hồ sơ nghệ nhân</h2><p>{selected.userId?.fullName || selected.displayName} · {selected.userId?.email || "Không có email"}</p></div><button type="button" className="ap-button" aria-label="Đóng" disabled={busy} onClick={closeDetails}><X size={20} /></button></header>
      <div className="artisan-detail-body">
        <div className="artisan-detail-summary"><div><small>Trạng thái xét duyệt</small><ProfileStatus status={selected.displayStatus} /></div><div><small>Tài khoản</small><strong>{selected.verificationStatus === "SUSPENDED" ? "Đã thu hồi quyền nghệ nhân" : activeAccount ? "Nghệ nhân hoạt động" : "Không đủ điều kiện xử lý"}</strong></div></div>
        {actionError && <p className="artisan-list-error" role="alert">{actionError}</p>}
        {editing ? <section className="artisan-modal-section"><h3>Sửa thông tin quản trị</h3><p className="ap-muted">{activeRevision ? "Đang sửa bản đề xuất, không thay đổi bản đã xác minh." : "Thay đổi trực tiếp nội dung hồ sơ hiện tại."}</p><ProfileForm form={form} setForm={updater => { setForm(updater); setErrors({}); }} errors={errors} busy={busy} onSubmit={handleAdminEdit} onCancel={() => { setEditing(false); setActionError(""); }} submitLabel="Lưu thay đổi" /></section> : <>
          {activeRevision && <ProfileContent data={selected} title="Bản đã xác minh"><ProfileStatus status="VERIFIED" /></ProfileContent>}
          <ProfileContent data={reviewData} title={activeRevision ? "Bản chỉnh sửa cần xét duyệt" : "Nội dung hồ sơ"}><ProfileStatus status={selected.displayStatus} /></ProfileContent>
          <section className="artisan-modal-section"><h3>Thông tin xét duyệt</h3><dl className="artisan-review-meta"><div><dt>Ngày gửi</dt><dd>{formatDate(reviewData?.submittedAt)}</dd></div><div><dt>Ngày xét duyệt</dt><dd>{formatDate(reviewData?.reviewedAt || (!activeRevision && selected.verifiedAt))}</dd></div>{reviewData?.correctionDeadline && <div><dt>Hạn bổ sung</dt><dd>{formatDate(reviewData.correctionDeadline)}</dd></div>}</dl>{reviewData?.reviewNote && <div className="artisan-review-comment"><strong>Phản hồi Admin</strong><p>{reviewData.reviewNote}</p></div>}{selected.verificationStatus === "VERIFIED" && !activeRevision && selected.pendingChanges && <div className="artisan-review-comment"><strong>Kết quả bản chỉnh sửa gần nhất</strong> <ProfileStatus status={selected.pendingChanges.status} />{selected.pendingChanges.reviewNote && <p>{selected.pendingChanges.reviewNote}</p>}</div>}{selected.lastAdminEditedAt && <p className="artisan-audit">Sửa quản trị gần nhất: {selected.lastAdminEditedBy?.fullName || "Admin"} · {formatDate(selected.lastAdminEditedAt)}</p>}</section>
          {selected.verificationStatus === "VERIFIED" && selected.pendingChanges?.status === "REJECTED" && <ProfileContent data={selected.pendingChanges} title="Bản chỉnh sửa bị từ chối"><ProfileStatus status="REJECTED" /></ProfileContent>}
          {canEdit && <div className="ap-actions"><button type="button" className="ap-button" disabled={busy || Boolean(confirm)} onClick={beginEdit}><Pencil size={16} /> Sửa thông tin quản trị</button></div>}
          {canReview && <section className="artisan-modal-section artisan-review-box"><h3>Xét duyệt hồ sơ</h3><label className="ap-field"><span>Ghi chú phản hồi</span><textarea className="ap-review-note" rows={3} maxLength={500} disabled={busy || Boolean(confirm)} aria-invalid={Boolean(noteError)} value={note} onChange={e => { setNote(e.target.value); setNoteError(""); }} placeholder="Bắt buộc khi yêu cầu bổ sung..." /><span className="ap-field-meta"><small>Yêu cầu bổ sung có thời hạn 48 giờ.</small><small>{note.length}/500</small></span>{noteError && <small className="ap-field-error" role="alert">{noteError}</small>}</label>{confirm ? <div className="artisan-confirm" role="group" aria-label="Xác nhận quyết định"><strong>{confirm === "APPROVED" ? "Xác nhận duyệt hồ sơ?" : "Xác nhận yêu cầu bổ sung?"}</strong><p>{confirm === "APPROVED" ? "Nội dung được xác minh sẽ thay thế bản cũ nếu đây là bản chỉnh sửa." : "Nghệ nhân có 48 giờ để gửi lại. Bản đã xác minh (nếu có) được giữ nguyên."}</p><div className="ap-actions"><button type="button" className="ap-button" disabled={busy} onClick={() => setConfirm("")}>Quay lại</button><button type="button" className="ap-button ap-primary" disabled={busy} onClick={handleReview}>{busy ? "Đang xử lý..." : "Xác nhận"}</button></div></div> : <div className="ap-actions"><button type="button" className="ap-button" onClick={() => prepareReview("REQUEST_CHANGES")}><MessageSquareMore size={16} /> Yêu cầu bổ sung</button><button type="button" className="ap-button ap-primary" onClick={() => prepareReview("APPROVED")}><CircleCheck size={16} /> Duyệt hồ sơ</button></div>}</section>}
          {!activeAccount && <p className="artisan-list-error">Tài khoản không còn là nghệ nhân đang hoạt động. Không thể chỉnh sửa hoặc xét duyệt.</p>}
        </>}
      </div>
      <footer className="artisan-detail-footer"><button type="button" className="ap-button" disabled={busy} onClick={closeDetails}>Đóng</button></footer>
    </dialog>}
  </div>;
}
