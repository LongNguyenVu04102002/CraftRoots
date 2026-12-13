import { ExternalLink, Plus, Trash2, FileText, BriefcaseBusiness } from "lucide-react";
import { PROFILE_LIMITS as L, STATUS_LABELS, isHttpUrl } from "./profileUtils";
import "./ProfileParts.css";

export function ProfileStatus({ status }) {
  return <span className={`ap-status ap-status--${status?.toLowerCase()}`}><span aria-hidden="true" />{STATUS_LABELS[status] || status || "Chưa rõ"}</span>;
}

export function ProfileContent({ data, title, children }) {
  const links = data?.evidenceUrls || [];
  return <section className="ap-content">
    <header className="ap-content-head"><FileText size={19} aria-hidden="true" /><h3>{title}</h3>{children}</header>
    <div className="ap-experience"><BriefcaseBusiness size={18} aria-hidden="true" /><span><strong>{data?.experienceYears ?? 0}</strong> năm kinh nghiệm</span></div>
    <h4>Giới thiệu bản thân</h4><p className="ap-bio">{data?.bio || "Chưa có giới thiệu."}</p>
    <h4>Minh chứng <small>({links.length})</small></h4>
    {links.length ? <ul className="ap-links">{links.map((url, index) => <li key={`${url}-${index}`}>{isHttpUrl(url) ? <a href={url} target="_blank" rel="noopener noreferrer"><span>Minh chứng {index + 1}<small>{url}</small></span><ExternalLink size={16} aria-hidden="true" /></a> : <span>Minh chứng {index + 1}: đường dẫn không hợp lệ</span>}</li>)}</ul> : <p className="ap-muted">Chưa có minh chứng.</p>}
  </section>;
}

export function ProfileForm({ form, setForm, errors, busy, onSubmit, onCancel, submitLabel }) {
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const error = (key) => errors[key] && <small className="ap-field-error" role="alert">{errors[key]}</small>;
  return <form className="ap-form" noValidate onSubmit={onSubmit}>
    <fieldset disabled={busy}>
      <label className="ap-field"><span>Giới thiệu bản thân <b>*</b></span><textarea rows={6} maxLength={L.bioMax} value={form.bio} aria-invalid={Boolean(errors.bio)} onChange={e => update("bio", e.target.value)} placeholder="Chia sẻ kinh nghiệm, kỹ năng và hành trình làm nghề..." /><span className="ap-field-meta"><small>Tối thiểu {L.bioMin} ký tự</small><small>{form.bio.length}/{L.bioMax}</small></span>{error("bio")}</label>
      <label className="ap-field ap-years"><span>Số năm kinh nghiệm <b>*</b></span><input type="number" min="0" max={L.yearsMax} step="1" value={form.experienceYears} aria-invalid={Boolean(errors.experienceYears)} onChange={e => update("experienceYears", e.target.value)} />{error("experienceYears")}</label>
      <div className="ap-field"><strong>Đường dẫn minh chứng <small>({form.evidenceUrls.length}/{L.evidenceMax})</small></strong><small className="ap-muted">Không bắt buộc. Sử dụng đường dẫn HTTP/HTTPS.</small>
        {form.evidenceUrls.map((url, i) => <div className="ap-evidence-item" key={i}><div className="ap-evidence-row"><input type="url" maxLength={L.urlMax} aria-label={`Minh chứng ${i + 1}`} aria-invalid={Boolean(errors[`url${i}`])} placeholder="https://..." value={url} onChange={e => update("evidenceUrls", form.evidenceUrls.map((item, j) => j === i ? e.target.value : item))} /><button type="button" className="ap-button ap-remove" aria-label={`Xóa minh chứng ${i + 1}`} onClick={() => update("evidenceUrls", form.evidenceUrls.filter((_, j) => i !== j))}><Trash2 size={17} /></button></div>{error(`url${i}`)}</div>)}
        {error("evidence")}{form.evidenceUrls.length < L.evidenceMax && <button type="button" className="ap-button ap-add" onClick={() => update("evidenceUrls", [...form.evidenceUrls, ""])}><Plus size={16} /> Thêm minh chứng</button>}
      </div>
      <div className="ap-actions">{onCancel && <button type="button" className="ap-button" onClick={onCancel}>Hủy</button>}<button type="submit" className="ap-button ap-primary">{busy ? "Đang xử lý..." : submitLabel}</button></div>
    </fieldset>
  </form>;
}
