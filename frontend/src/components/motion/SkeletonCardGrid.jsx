import { useTranslation } from "react-i18next";
import "../../styles/content-motion.css";

// Chỉ dựng một số card giả vừa đủ; không tạo hàng trăm node khi pageSize lớn.
export default function SkeletonCardGrid({
  count = 6,
  label,
  labelKey,
  minColumnWidth = 310,
}) {
  const { t } = useTranslation("common");
  const size = Math.max(1, Math.min(6, Math.trunc(Number(count) || 6)));
  return (
    <div className="cr-skeleton-region" role="status" aria-live="polite">
      <p className="cr-skeleton-status">{label ?? t(labelKey ?? "loadingHeritage")}</p>
      <div
        className="cards-grid cr-skeleton-grid"
        style={{ "--cr-skeleton-column": `${minColumnWidth}px` }}
        aria-hidden="true"
      >
        {Array.from({ length: size }, (_, i) => (
          <div className="cr-skeleton-card" key={i}>
            <div className="cr-skeleton-block cr-skeleton-image" />
            <div className="cr-skeleton-body">
              <div className="cr-skeleton-block cr-skeleton-meta" />
              <div className="cr-skeleton-block cr-skeleton-title" />
              <div className="cr-skeleton-block cr-skeleton-line" />
              <div className="cr-skeleton-block cr-skeleton-line-short" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
