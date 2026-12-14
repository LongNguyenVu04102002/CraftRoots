import { Trans, useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./PublicListPagination.css";

export const DEFAULT_PAGE_SIZE = 9;
const PAGE_SIZES = [6, 9, 12, 18, 24];
export function readPageSize(value) {
  const size = Number(value);
  return PAGE_SIZES.includes(size) ? size : DEFAULT_PAGE_SIZE;
}

// Chỉ cuộn khi người dùng chủ động phân trang hoặc đổi số mục.
function scrollToTop() {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
}

export default function PublicListPagination({
  page, pageSize, total, itemLabel, itemLabelKey = "items.record", onPageChange, onPageSizeChange,
}) {
  const { t } = useTranslation("common");
  if (!total) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 1), totalPages);
  const first = (current - 1) * pageSize + 1;
  const last = Math.min(current * pageSize, total);

  const changePage = (next) => {
    if (next < 1 || next > totalPages || next === current) return;
    onPageChange(next);
    scrollToTop();
  };

  return (
    <nav className="public-list-pagination" aria-label={t("pagination.aria", { item: itemLabel ?? t(itemLabelKey) })}>
      <span className="public-list-pagination-info" aria-live="polite">
        <Trans t={t} i18nKey="pagination.range" values={{ first, last, total, item: itemLabel ?? t(itemLabelKey, { count: total }) }} components={{ range: <strong /> }} />
      </span>
      <label className="public-list-pagination-size">
        {t("pagination.size")}
        <select value={pageSize} onChange={(event) => {
          const next = readPageSize(event.target.value);
          if (next === pageSize) return;
          onPageSizeChange(next);
          scrollToTop();
        }}>
          {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      <div className="public-list-pagination-actions">
        <button type="button" className="btn-outline" disabled={current === 1}
          onClick={() => changePage(current - 1)}><ChevronLeft size={16} /> {t("pagination.previousPage")}</button>
        <span className="public-list-pagination-page">{t("pagination.compactPage", { page: current, totalPages })}</span>
        <button type="button" className="btn-outline" disabled={current === totalPages}
          onClick={() => changePage(current + 1)}>{t("pagination.nextPage")} <ChevronRight size={16} /></button>
      </div>
    </nav>
  );
}
