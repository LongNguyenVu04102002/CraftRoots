import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { ExternalLink, Plus, Trash2, FileText, BriefcaseBusiness } from "lucide-react";
import { PROFILE_LIMITS as L, getStatusLabel, isHttpUrl } from "./profileUtils";
import "./ProfileParts.css";

export function ProfileStatus({ status }) {
  const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

  return <span className={`ap-status ap-status--${status?.toLowerCase()}`}><span aria-hidden="true" />{status ? getStatusLabel(status) : tUI("artisan:profileParts.unknown")}</span>;
}

export function ProfileContent({ data, title, children }) {
  const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

  const links = data?.evidenceUrls || [];
  return <section className="ap-content">
    <header className="ap-content-head"><FileText size={19} aria-hidden="true" /><h3>{title}</h3>{children}</header>
    <div className="ap-experience"><BriefcaseBusiness size={18} aria-hidden="true" /><span><strong>{data?.experienceYears ?? 0}</strong>{" "}{tUI("artisan:profileParts.yearsOfExperience")}</span></div>
    <h4>{tUI("artisan:applicationDetails.aboutYourself")}</h4><p className="ap-bio">{data?.bio || tUI("artisan:profileParts.noIntroductionYet")}</p>
    <h4>{tUI("artisan:applicationDetails.evidence")}{" "}<small>({links.length})</small></h4>
    {links.length ? <ul className="ap-links">{links.map((url, index) => <li key={`${url}-${index}`}>{isHttpUrl(url) ? <a href={url} target="_blank" rel="noopener noreferrer"><span>{uiI18n.t("artisan:applicationDetails.evidence")}{" "}{index + 1}<small>{url}</small></span><ExternalLink size={16} aria-hidden="true" /></a> : <span>{uiI18n.t("artisan:applicationDetails.evidence")}{" "}{index + 1}{uiI18n.t("artisan:profileParts.invalidLink")}</span>}</li>)}</ul> : <p className="ap-muted">{tUI("artisan:profileParts.noEvidenceYet")}</p>}
  </section>;
}

export function ProfileForm({ form, setForm, errors, busy, onSubmit, onCancel, submitLabel }) {
  const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const error = (key) => errors[key] && <small className="ap-field-error" role="alert">{tUI(errors[key], { defaultValue: errors[key] })}</small>;
  return <form className="ap-form" noValidate onSubmit={onSubmit}>
    <fieldset disabled={busy}>
      <label className="ap-field"><span>{tUI("artisan:applicationDetails.aboutYourself")}{" "}<b>*</b></span><textarea rows={6} maxLength={L.bioMax} value={form.bio} aria-invalid={Boolean(errors.bio)} onChange={e => update("bio", e.target.value)} placeholder={tUI("artisan:profileParts.shareYourExperienceSkillsAndJourneyAsAnArtisan")} /><span className="ap-field-meta"><small>{tUI("artisan:profileParts.minimum")}{" "}{L.bioMin}{" "}{tUI("artisan:profileParts.characters")}</small><small>{form.bio.length}/{L.bioMax}</small></span>{error("bio")}</label>
      <label className="ap-field ap-years"><span>{tUI("artisan:profileParts.yearsOfExperience_7ee8f")}{" "}<b>*</b></span><input type="number" min="0" max={L.yearsMax} step="1" value={form.experienceYears} aria-invalid={Boolean(errors.experienceYears)} onChange={e => update("experienceYears", e.target.value)} />{error("experienceYears")}</label>
      <div className="ap-field"><strong>{tUI("artisan:profileParts.evidenceLinks")}{" "}<small>({form.evidenceUrls.length}/{L.evidenceMax})</small></strong><small className="ap-muted">{tUI("artisan:profileParts.optionalUseHttpHttpsLinks")}</small>
        {form.evidenceUrls.map((url, i) => <div className="ap-evidence-item" key={i}><div className="ap-evidence-row"><input type="url" maxLength={L.urlMax} aria-label={uiI18n.t("artisan:profileParts.evidenceV1", { v1: i + 1 })} aria-invalid={Boolean(errors[`url${i}`])} placeholder="https://..." value={url} onChange={e => update("evidenceUrls", form.evidenceUrls.map((item, j) => j === i ? e.target.value : item))} /><button type="button" className="ap-button ap-remove" aria-label={uiI18n.t("artisan:profileParts.removeEvidenceV1", { v1: i + 1 })} onClick={() => update("evidenceUrls", form.evidenceUrls.filter((_, j) => i !== j))}><Trash2 size={17} /></button></div>{error(`url${i}`)}</div>)}
        {error("evidence")}{form.evidenceUrls.length < L.evidenceMax && <button type="button" className="ap-button ap-add" onClick={() => update("evidenceUrls", [...form.evidenceUrls, ""])}><Plus size={16} />{" "}{tUI("artisan:profileParts.addEvidence")}</button>}
      </div>
      <div className="ap-actions">{onCancel && <button type="button" className="ap-button" onClick={onCancel}>{tUI("common:cancel")}</button>}<button type="submit" className="ap-button ap-primary">{busy ? tUI("artisan:profileParts.processing") : submitLabel}</button></div>
    </fieldset>
  </form>;
}
