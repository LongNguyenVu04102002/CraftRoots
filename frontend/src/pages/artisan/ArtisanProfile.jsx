import { useEffect, useState } from "react";
import { message } from "antd";
import { getMyArtisanApplication, updateArtisanProfile } from "../../services/artisanApplicationService";

const emptyForm = { introduction: "", experienceYears: "", evidenceUrls: [""] };

export default function ArtisanProfile() {
  const [application, setApplication] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let active = true;
    getMyArtisanApplication()
      .then((data) => {
        if (!active) return;
        const record = data?.artisanApplication || null;
        setApplication(record);
        setForm({
          introduction: record?.introduction || "",
          experienceYears: String(record?.experienceYears ?? ""),
          evidenceUrls: record?.evidenceUrls?.length ? [...record.evidenceUrls] : [""],
        });
      })
      .catch((err) => { if (active) setError(err.message || "Không tải được hồ sơ nghệ nhân."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const setEvidence = (index, value) => setForm((current) => ({
    ...current,
    evidenceUrls: current.evidenceUrls.map((url, itemIndex) => itemIndex === index ? value : url),
  }));

  const handleSave = async (event) => {
    event.preventDefault();
    const years = Number(form.experienceYears);
    const urls = form.evidenceUrls.map((url) => url.trim()).filter(Boolean);
    if (form.introduction.trim().length < 20 || form.introduction.trim().length > 1000) {
      message.error("Phần giới thiệu cần có từ 20 đến 1000 ký tự.");
      return;
    }
    if (!Number.isInteger(years) || years < 0 || years > 80) {
      message.error("Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.");
      return;
    }
    if (urls.length > 5 || urls.some((url) => !/^https?:\/\//i.test(url))) {
      message.error("Mỗi minh chứng cần là URL HTTP/HTTPS hợp lệ, tối đa 5 URL.");
      return;
    }
    try {
      setSaving(true);
      const updated = await updateArtisanProfile({
        introduction: form.introduction.trim(),
        experienceYears: years,
        evidenceUrls: urls,
      });
      setApplication(updated);
      setForm({ introduction: updated.introduction || "", experienceYears: String(updated.experienceYears ?? 0), evidenceUrls: updated.evidenceUrls?.length ? [...updated.evidenceUrls] : [""] });
      setEditing(false);
      message.success("Đã cập nhật hồ sơ nghệ nhân.");
    } catch (err) {
      message.error(err.response?.data?.message || err.message || "Không cập nhật được hồ sơ.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>Đang tải hồ sơ nghệ nhân...</p>;
  if (error) return <p className="artisan-dashboard-error" role="alert">{error}</p>;
  if (application?.status !== "APPROVED") {
    return <section className="artisan-profile-view"><h2 className="artisan-dashboard-section-title">Hồ sơ nghệ nhân</h2><p>Chưa có hồ sơ đăng ký được phê duyệt để hiển thị.</p></section>;
  }

  return (
    <section className="artisan-profile-view">
      <h2 className="artisan-dashboard-section-title">Hồ sơ nghệ nhân</h2>
      {!editing ? (
        <>
          <p><strong>Số năm kinh nghiệm:</strong> {application.experienceYears} năm</p>
          <div className="artisan-application-description"><strong>Giới thiệu</strong><p>{application.introduction}</p></div>
          <div><strong>Minh chứng</strong>{application.evidenceUrls?.length ? <ul>{application.evidenceUrls.map((url, index) => <li key={`${url}-${index}`}><a href={url} target="_blank" rel="noreferrer">Minh chứng {index + 1}</a></li>)}</ul> : <p>Chưa có minh chứng.</p>}</div>
          <div className="artisan-profile-actions"><button type="button" onClick={() => setEditing(true)}>Chỉnh sửa hồ sơ</button></div>
        </>
      ) : (
        <form className="artisan-profile-form" onSubmit={handleSave}>
          <label>Giới thiệu bản thân<textarea required minLength={20} maxLength={1000} value={form.introduction} onChange={(event) => setForm({ ...form, introduction: event.target.value })} /></label>
          <label>Số năm kinh nghiệm<input required type="number" min="0" max="80" step="1" value={form.experienceYears} onChange={(event) => setForm({ ...form, experienceYears: event.target.value })} /></label>
          <div className="artisan-profile-evidence"><strong>Đường dẫn minh chứng (tối đa 5)</strong>
            {form.evidenceUrls.map((url, index) => <div className="artisan-profile-evidence-row" key={index}>
              <input type="url" placeholder="https://..." value={url} onChange={(event) => setEvidence(index, event.target.value)} />
              <button type="button" aria-label="Xóa minh chứng" onClick={() => setForm({ ...form, evidenceUrls: form.evidenceUrls.filter((_, i) => i !== index) })}>Xóa</button>
            </div>)}
            {form.evidenceUrls.length < 5 && <button type="button" onClick={() => setForm({ ...form, evidenceUrls: [...form.evidenceUrls, ""] })}>Thêm minh chứng</button>}
          </div>
          <div className="artisan-profile-actions"><button type="button" disabled={saving} onClick={() => setEditing(false)}>Hủy</button><button type="submit" disabled={saving}>{saving ? "Đang lưu..." : "Lưu thay đổi"}</button></div>
        </form>
      )}
    </section>
  );
}
