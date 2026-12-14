import { useTranslation } from "react-i18next";

// Both languages participate in CSS Grid sizing. Only the current one is
// visible/accessibility-readable. No measurement effects or duplicated controls.
export default function StableText({ t, id, render }) {
  const { i18n } = useTranslation();
  const other = i18n.resolvedLanguage === "en" ? "vi" : "en";
  const content = (lng) => {
    const tr = (key) => lng ? t(key, { lng }) : t(key);
    return render ? render(tr) : tr(id);
  };
  return (
    <span className="cr-stable-copy">
      <span className="cr-stable-copy-visible">{content()}</span>
      <span className="cr-stable-copy-reserve" lang={other} aria-hidden="true">
        {content(other)}
      </span>
    </span>
  );
}
