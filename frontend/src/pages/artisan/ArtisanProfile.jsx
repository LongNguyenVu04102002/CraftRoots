import { useCallback, useEffect, useRef, useState } from "react";
import { Award, Clock3, RefreshCw, Pencil, CircleCheck, AlertCircle, FileText, Send } from "lucide-react";
import { ToastProvider, useToast } from "../../contexts/ToastContext";
import { getMyArtisanProfile, updateMyArtisanProfile } from "../../services/artisanService";
import { ProfileContent, ProfileForm, ProfileStatus } from "../../components/artisanProfile/ProfileParts";
import { toForm, toPayload, validateForm, formatDate, hasActiveRevision, errorMessage } from "../../components/artisanProfile/profileUtils";
import "./ArtisanProfile.css";

const messages = {
  DRAFT: ["Hoàn thiện hồ sơ của bạn", "Bổ sung giới thiệu, kinh nghiệm và minh chứng rồi gửi quản trị viên xác minh."],
  PENDING: ["Hồ sơ đang chờ duyệt", "Bạn có thể xem nội dung đã gửi nhưng chưa thể chỉnh sửa trong thời gian xét duyệt."],
  CHANGES_REQUESTED: ["Bạn cần bổ sung hồ sơ", "Đọc phản hồi bên dưới và gửi lại hồ sơ trước thời hạn 48 giờ."],
  VERIFIED: ["Hồ sơ đã được xác minh", "Bạn có thể gửi bản chỉnh sửa mới để quản trị viên xét duyệt."],
  REJECTED: ["Hồ sơ đã bị từ chối", "Vui lòng liên hệ quản trị viên nếu cần hỗ trợ."],
  SUSPENDED: ["Đã thu hồi quyền nghệ nhân", "Bạn không còn quyền sử dụng chức năng nghệ nhân. Vui lòng liên hệ quản trị viên."],
};

function ArtisanProfilePage() {
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(() => toForm());
  const [errors, setErrors] = useState({});
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const requestId = useRef(0);
  const savingRef = useRef(false);
  const editVersion = useRef(null);
  const load = useCallback(async (initial = false, silent = false) => {
    if (savingRef.current) return;
    const id = ++requestId.current;
    if (initial) setLoading(true);
    else if (!silent) setRefreshing(true);
    try {
      const result = await getMyArtisanProfile();
      if (id !== requestId.current) return;
      setProfile(result);
      setLoadError("");
    } catch (err) {
      if (id === requestId.current) setLoadError(errorMessage(err, "Không tải được hồ sơ nghệ nhân."));
    } finally {
      if (id === requestId.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);
  useEffect(() => { load(true); return () => { requestId.current += 1; }; }, [load]);
  // Tự cập nhật khi đang chờ duyệt/bổ sung, không ghi đè form đang nhập.
  const waitingForReview = ["PENDING", "CHANGES_REQUESTED"].includes(profile?.verificationStatus) ||
    hasActiveRevision(profile);
  useEffect(() => {
    if (!waitingForReview) return undefined;
    const interval = setInterval(() => load(false, true), 30000);
    return () => clearInterval(interval);
  }, [waitingForReview, load]);

  const verified = profile?.verificationStatus === "VERIFIED";
  const revision = verified ? profile.pendingChanges : null;
  const activeRevision = hasActiveRevision(profile);
  const status = activeRevision ? revision.status : profile?.verificationStatus;
  const review = revision || profile;
  const correction = status === "CHANGES_REQUESTED";
  const expired = correction && (!review?.correctionDeadline || new Date(review.correctionDeadline) <= new Date());
  const canEdit = Boolean(profile && (status === "DRAFT" || (correction && !expired) || (verified && !activeRevision)));
  const editSource = activeRevision ? revision : profile;

  const startEdit = () => { editVersion.current = profile.updatedAt; setForm(toForm(editSource)); setErrors({}); setEditing(true); };
  const cancelEdit = () => { setForm(toForm(editSource)); setErrors({}); setEditing(false); };
  // Đóng form nếu hồ sơ chuyển sang trạng thái không được sửa, kể cả khi polling.
  useEffect(() => { if (!canEdit) setEditing(false); }, [canEdit]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (savingRef.current || !canEdit) return;
    const validation = validateForm(form);
    setErrors(validation);
    if (Object.keys(validation).length) return;
    savingRef.current = true;
    setSaving(true);
    requestId.current += 1;
    setRefreshing(false);
    try {
      const updated = await updateMyArtisanProfile({ ...toPayload(form), expectedUpdatedAt: editVersion.current || undefined });
      setProfile(updated);
      setLoadError("");
      setEditing(false);
      showToast({ title: "Gửi hồ sơ thành công", description: "Hồ sơ của bạn đang chờ quản trị viên duyệt." });
    } catch (err) {
      showToast({ type: "warning", title: "Không gửi được hồ sơ", description: errorMessage(err, "Vui lòng thử lại.") });
    } finally {
      savingRef.current = false;
      setSaving(false);
      load(false, true);
    }
  };

  if (loading) return <div className="ap-page-empty" role="status">Đang tải hồ sơ nghệ nhân...</div>;
  if (!profile) return <div className="ap-page-empty"><AlertCircle size={28} /><h2>Chưa tải được hồ sơ</h2><p>{loadError || "Vui lòng liên hệ quản trị viên."}</p><button className="ap-button" onClick={() => load(true)}>Thử lại</button></div>;
  const [heading, description] = messages[status] || ["Hồ sơ nghệ nhân", "Theo dõi trạng thái hồ sơ tại đây."];
  const StatusIcon = status === "VERIFIED" ? CircleCheck : ["REJECTED", "CHANGES_REQUESTED", "SUSPENDED"].includes(status) ? AlertCircle : status === "PENDING" ? Clock3 : FileText;
  const note = review?.reviewNote;
  return <section className="ap-owner-page">
    <header className="ap-owner-heading"><div><span className="ap-owner-eyebrow">HỒ SƠ CHUYÊN MÔN</span><h2>Hồ sơ nghệ nhân</h2><p>Quản lý thông tin làm nghề và theo dõi tiến độ xác minh.</p></div><button type="button" className="ap-button" disabled={refreshing || saving} onClick={() => load()}><RefreshCw size={16} />{refreshing ? "Đang tải..." : "Làm mới"}</button></header>
    {loadError && <p className="ap-load-error" role="alert">Không cập nhật được trạng thái mới nhất: {loadError}</p>}
    <div className="ap-owner-identity"><div className="ap-owner-avatar"><Award size={28} /></div><div><h3>{profile.displayName}</h3><p>Hồ sơ chuyên môn</p></div><ProfileStatus status={status} /></div>
    <div className={`ap-owner-feedback ap-feedback--${status?.toLowerCase()}`}>
      <div className="ap-feedback-main"><StatusIcon size={24} /><div><h3>{heading}</h3><p>{description}</p>{activeRevision && <p>Bản đã xác minh được giữ nguyên trong khi bản chỉnh sửa được xét duyệt.</p>}{verified && revision?.status === "REJECTED" && <p>Bản chỉnh sửa gần nhất đã bị từ chối. Bản đã xác minh không thay đổi.</p>}</div></div>
      {correction && <div className="ap-deadline"><Clock3 size={17} /><div><strong>{expired ? "Đã hết hạn bổ sung" : "Hạn bổ sung"}</strong><span>{formatDate(review.correctionDeadline)}</span>{expired && <small>Hệ thống sẽ tự động từ chối yêu cầu quá hạn.</small>}</div></div>}
      {note && <div className="ap-review-feedback"><strong>Phản hồi của quản trị viên</strong><p>{note}</p></div>}
      {verified && revision && <div className="ap-revision-result"><span>Kết quả bản chỉnh sửa gần nhất</span><ProfileStatus status={revision.status} /></div>}
      <div className="ap-review-dates"><span>Gửi duyệt: <strong>{formatDate(review?.submittedAt)}</strong></span><span>Xét duyệt: <strong>{formatDate(review?.reviewedAt || (!revision && profile.verifiedAt))}</strong></span></div>
    </div>
    {canEdit && !editing && <div className="ap-owner-edit-cta"><div><strong>{status === "DRAFT" ? "Bắt đầu hoàn thiện hồ sơ" : correction ? "Cập nhật theo yêu cầu của Admin" : "Bạn muốn cập nhật hồ sơ?"}</strong><p>{verified ? "Thông tin mới phải được duyệt trước khi thay thế bản đã xác minh." : "Hãy kiểm tra thông tin trước khi gửi duyệt."}</p></div><button type="button" className="ap-button ap-primary" onClick={startEdit}><Pencil size={16} />{correction ? "Bổ sung hồ sơ" : status === "DRAFT" ? "Hoàn thiện hồ sơ" : "Chỉnh sửa hồ sơ"}</button></div>}
    {editing && canEdit && <section className="ap-owner-form-card"><h3><Send size={19} />{correction ? "Bổ sung thông tin" : "Cập nhật hồ sơ"}</h3><ProfileForm form={form} setForm={updater => { setForm(updater); setErrors({}); }} errors={errors} busy={saving} onSubmit={handleSave} onCancel={cancelEdit} submitLabel="Gửi cho Admin duyệt" /></section>}
    {verified && <ProfileContent data={profile} title="Hồ sơ đã xác minh"><ProfileStatus status="VERIFIED" /></ProfileContent>}
    {verified && revision && ["PENDING", "CHANGES_REQUESTED", "REJECTED"].includes(revision.status) && <ProfileContent data={revision} title="Bản chỉnh sửa gần nhất"><ProfileStatus status={revision.status} /></ProfileContent>}
    {!verified && status !== "DRAFT" && <ProfileContent data={profile} title="Nội dung hồ sơ đã gửi"><ProfileStatus status={status} /></ProfileContent>}
  </section>;
}

export default function ArtisanProfile() {
  return <ToastProvider><ArtisanProfilePage /></ToastProvider>;
}
