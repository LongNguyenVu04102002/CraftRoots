import { useCallback, useEffect, useState } from "react";
import { message } from "antd";
import {
  getMyArtisanProfile,
  updateMyArtisanProfile,
} from "../../services/artisanService";

const emptyForm = { bio: "", experienceYears: "", evidenceUrls: [""] };

const statusLabels = {
  DRAFT: "Cần bổ sung hồ sơ",
  PENDING: "Đang chờ admin duyệt",
  CHANGES_REQUESTED: "Admin yêu cầu bổ sung",
  VERIFIED: "Đã được xác minh",
  REJECTED: "Hồ sơ bị từ chối",
  SUSPENDED: "Hồ sơ đang bị đình chỉ",
};

export default function ArtisanProfile() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const loadProfile = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      setError("");
      const result = await getMyArtisanProfile();
      setProfile(result);
      // Polling chỉ cập nhật trạng thái, không ghi đè nội dung đang nhập.
      if (!showLoading) return;
      const draft = ["PENDING", "CHANGES_REQUESTED"].includes(result.pendingChanges?.status)
        ? result.pendingChanges
        : result;
      setForm({
        bio: draft.bio || "",
        experienceYears: String(draft.experienceYears ?? ""),
        evidenceUrls: draft.evidenceUrls?.length ? [...draft.evidenceUrls] : [""],
      });
      if (result.verificationStatus === "DRAFT" || result.verificationStatus === "CHANGES_REQUESTED" || result.pendingChanges?.status === "CHANGES_REQUESTED") {
        setEditing(true);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Không tải được hồ sơ nghệ nhân.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (profile?.verificationStatus !== "CHANGES_REQUESTED" && profile?.pendingChanges?.status !== "CHANGES_REQUESTED") return undefined;
    const timer = setInterval(() => loadProfile(false), 60 * 1000);
    return () => clearInterval(timer);
  }, [profile?.verificationStatus, profile?.pendingChanges?.status, loadProfile]);

  const setEvidence = (index, value) => {
    setForm((current) => ({
      ...current,
      evidenceUrls: current.evidenceUrls.map((url, itemIndex) => itemIndex === index ? value : url),
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const years = Number(form.experienceYears);
    const urls = form.evidenceUrls.map((url) => url.trim()).filter(Boolean);
    if (form.bio.trim().length < 20 || form.bio.trim().length > 1000) {
      message.error("Phần giới thiệu cần có từ 20 đến 1000 ký tự.");
      return;
    }
    if (!form.experienceYears.trim() || !Number.isInteger(years) || years < 0 || years > 80) {
      message.error("Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.");
      return;
    }
    if (urls.length > 5 || urls.some((url) => {
      try { return url.length > 500 || !["http:", "https:"].includes(new URL(url).protocol); }
      catch { return true; }
    })) {
      message.error("Mỗi minh chứng cần là URL HTTP/HTTPS hợp lệ, tối đa 5 URL.");
      return;
    }
    try {
      setSaving(true);
      const updated = await updateMyArtisanProfile({ bio: form.bio.trim(), experienceYears: years, evidenceUrls: urls });
      setProfile(updated);
      setForm({ bio: form.bio.trim(), experienceYears: String(years), evidenceUrls: urls.length ? urls : [""] });
      setEditing(false);
      message.success("Đã gửi hồ sơ, chờ admin duyệt.");
    } catch (err) {
      message.error(err.response?.data?.message || err.message || "Không gửi được hồ sơ.");
      // Giữ nội dung người dùng vừa nhập nếu API trả lỗi.
      await loadProfile(false);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>Đang tải hồ sơ nghệ nhân...</p>;
  if (error) return <p className="artisan-dashboard-error" role="alert">{error}</p>;
  if (!profile) return <p>Chưa có hồ sơ nghệ nhân. Vui lòng liên hệ quản trị viên.</p>;

  const pendingStatus = profile.pendingChanges?.status;
  const isExistingProfileEdit = profile.verificationStatus === "VERIFIED";
  const correctionDeadline = isExistingProfileEdit
    ? profile.pendingChanges?.correctionDeadline
    : profile.correctionDeadline;
  const reviewNote = isExistingProfileEdit && ["CHANGES_REQUESTED", "REJECTED"].includes(pendingStatus)
    ? profile.pendingChanges?.reviewNote
    : profile.reviewNote;
  const isCorrectionExpired = (profile.verificationStatus === "CHANGES_REQUESTED" || pendingStatus === "CHANGES_REQUESTED") &&
    correctionDeadline && new Date(correctionDeadline) <= new Date();
  const canEdit = profile.verificationStatus === "DRAFT" ||
    (profile.verificationStatus === "CHANGES_REQUESTED" && !isCorrectionExpired) ||
    (isExistingProfileEdit && pendingStatus === "CHANGES_REQUESTED" && !isCorrectionExpired) ||
    (isExistingProfileEdit && !["PENDING", "CHANGES_REQUESTED"].includes(pendingStatus) && editing);
  const displayStatus = isExistingProfileEdit && ["PENDING", "CHANGES_REQUESTED"].includes(pendingStatus)
    ? pendingStatus
    : profile.verificationStatus;

  return (
    <section className="artisan-profile-view">
      <h2 className="artisan-dashboard-section-title">Hồ sơ nghệ nhân</h2>
      <p><strong>Trạng thái:</strong> {statusLabels[displayStatus] || displayStatus}</p>
      {correctionDeadline && displayStatus === "CHANGES_REQUESTED" && (
        <p><strong>Hạn bổ sung:</strong> {new Date(correctionDeadline).toLocaleString("vi-VN")}</p>
      )}
      {reviewNote && (
        <div className="artisan-application-review"><strong>Ghi chú của admin</strong><p>{reviewNote}</p></div>
      )}
      {(profile.verificationStatus === "PENDING" || pendingStatus === "PENDING") && <p>{isExistingProfileEdit ? "Bản chỉnh sửa đang chờ admin duyệt; hồ sơ công khai hiện tại vẫn được giữ nguyên." : "Hồ sơ đã gửi và đang chờ admin kiểm tra."}</p>}
      {profile.verificationStatus === "VERIFIED" && (
        <p>Hồ sơ đã được duyệt và đang hiển thị công khai.</p>
      )}
      {isExistingProfileEdit && pendingStatus === "REJECTED" && (
        <p>Bản chỉnh sửa trước chưa được chấp thuận; thông tin đã duyệt trước đó vẫn đang công khai.</p>
      )}
      {profile.verificationStatus === "REJECTED" && (
        <p>Hồ sơ đã bị từ chối. Vui lòng liên hệ quản trị viên nếu cần hỗ trợ.</p>
      )}
      {profile.verificationStatus === "SUSPENDED" && <p>Hồ sơ hiện không được hiển thị công khai.</p>}
      {isExistingProfileEdit && pendingStatus !== "PENDING" && !editing && (
        <button type="button" onClick={() => setEditing(true)}>Chỉnh sửa hồ sơ</button>
      )}
      {canEdit && (
        <form className="artisan-profile-form" onSubmit={handleSave}>
          <label>Giới thiệu bản thân<textarea required minLength={20} maxLength={1000} value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} /></label>
          <label>Số năm kinh nghiệm<input required type="number" min="0" max="80" step="1" value={form.experienceYears} onChange={(event) => setForm({ ...form, experienceYears: event.target.value })} /></label>
          <div className="artisan-profile-evidence"><strong>Đường dẫn minh chứng (tối đa 5)</strong>
            {form.evidenceUrls.map((url, index) => <div className="artisan-profile-evidence-row" key={index}>
              <input type="url" placeholder="https://..." value={url} onChange={(event) => setEvidence(index, event.target.value)} />
              <button type="button" aria-label="Xóa minh chứng" onClick={() => setForm({ ...form, evidenceUrls: form.evidenceUrls.filter((_, i) => i !== index) })}>Xóa</button>
            </div>)}
            {form.evidenceUrls.length < 5 && <button type="button" onClick={() => setForm({ ...form, evidenceUrls: [...form.evidenceUrls, ""] })}>Thêm minh chứng</button>}
          </div>
          <div className="artisan-profile-actions">
            {isExistingProfileEdit && <button type="button" disabled={saving} onClick={() => setEditing(false)}>Hủy</button>}
            <button type="submit" disabled={saving}>{saving ? "Đang gửi..." : "Gửi cho admin duyệt"}</button>
          </div>
        </form>
      )}
      {isCorrectionExpired && <p className="artisan-dashboard-error">Đã quá hạn 2 ngày để bổ sung. Hồ sơ sẽ được tự động từ chối.</p>}
      {profile.verificationStatus === "VERIFIED" && (
        <>
          <p><strong>Số năm kinh nghiệm:</strong> {profile.experienceYears} năm</p>
          <div className="artisan-application-description"><strong>Giới thiệu</strong><p>{profile.bio || "Chưa có"}</p></div>
          <div><strong>Minh chứng</strong>{profile.evidenceUrls?.length ? <ul>{profile.evidenceUrls.map((url, index) => <li key={`${url}-${index}`}><a href={url} target="_blank" rel="noreferrer">Minh chứng {index + 1}</a></li>)}</ul> : <p>Chưa có minh chứng.</p>}</div>
        </>
      )}
    </section>
  );
}
