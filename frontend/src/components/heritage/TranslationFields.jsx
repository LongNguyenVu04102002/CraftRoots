import { useState } from "react";
import { useTranslation } from "react-i18next";
import RichTextEditor from "../richtext/RichTextEditor";
import { plainRichText } from "../richtext/richText";
import { translationFields } from "../../i18n/heritageData";
import "./TranslationFields.css";

export default function TranslationFields({ kind, form, setForm, disabled = false }) {
  const { t } = useTranslation("admin");
  const [expanded, setExpanded] = useState(false);
  const label = key => t(`heritageTranslation.fields.${key}`);
  const en = form.translations?.en || {};
  const change = (key, value) => setForm(old => ({ ...old, translations: { en: { ...old.translations?.en, [key]: value } } }));
  const stepChange = (i, key, value) => setForm(old => {
    const rows = (old.processSteps || []).map((_,j) => ({ title: "", description: "", ...old.translations?.en?.processSteps?.[j] }));
    rows[i][key] = value;
    return { ...old, translations: { en: { ...old.translations?.en, processSteps: rows } } };
  });
  return <details className="heritage-translation" onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary>{t("heritageTranslation.title")}</summary>
    <p>{t("heritageTranslation.hint")}</p>
    {expanded && <div className="heritage-translation-fields">
      {Object.entries(translationFields[kind]).map(([key,type]) => type === "steps" ?
        <div className="heritage-translation-wide" key={key}>
          <strong>{label(key)}</strong>
          <p>{t("heritageTranslation.stepsHint")}</p>
          {(form.processSteps || []).map((step,i) => <div key={step._id || i} className="heritage-translation-step">
            <p>{i+1}. {step.title}</p>
            <label>{label("title")}<input disabled={disabled} maxLength={500} value={en[key]?.[i]?.title || ""} onChange={e=>stepChange(i,"title",e.target.value)}/></label>
            <label>{label("description")}<textarea disabled={disabled} rows={3} maxLength={20000} value={en[key]?.[i]?.description || ""} onChange={e=>stepChange(i,"description",e.target.value)}/></label>
          </div>)}
        </div> : <div className={type === "rich" || type === "list" || type === 20000 ? "heritage-translation-wide" : ""} key={key}>
          <label>{label(key)} (EN)</label>
          {form[key] && <small>{t("heritageTranslation.source")}: {type === "list" ? form[key].join(", ") : type === "rich" ? plainRichText(form[key]).slice(0,180) : String(form[key]).slice(0,180)}</small>}
          {type === "rich" ? <RichTextEditor label={`${label(key)} (EN)`} value={en[key] || ""} disabled={disabled} onChange={html=>change(key,html)}/> :
            type === "list" ? <textarea aria-label={`${label(key)} (EN)`} disabled={disabled} rows={3} placeholder={t("heritageTranslation.onePerLine")} value={(en[key] || []).join("\n")} onChange={e=>change(key,e.target.value.split("\n"))}/> :
            type === 20000 ? <textarea aria-label={`${label(key)} (EN)`} disabled={disabled} maxLength={type} rows={3} value={en[key] || ""} onChange={e=>change(key,e.target.value)}/> :
            <input aria-label={`${label(key)} (EN)`} disabled={disabled} maxLength={type} value={en[key] || ""} onChange={e=>change(key,e.target.value)}/>}
        </div>)}
    </div>}
  </details>;
}
