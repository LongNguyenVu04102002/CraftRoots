import { useTranslation } from "react-i18next";
import { useId, useState } from "react";
import { SlidersHorizontal, ChevronDown } from "lucide-react";

// Keep children mounted: changing viewport or closing the filter never resets its values.
export default function ResponsiveFilter({ children, active = false }) {
  const { t } = useTranslation("common");
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="cr-responsive-filter" data-expanded={open}>
      <button type="button" className="cr-filter-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        <SlidersHorizontal size={18} /> {t("advancedFilters")}
        {active && <span className="cr-filter-active">{t("filterActive")}</span>}
        <ChevronDown className="cr-filter-chevron" size={17} />
      </button>
      <div id={id} className="cr-filter-content">{children}</div>
    </div>
  );
}
