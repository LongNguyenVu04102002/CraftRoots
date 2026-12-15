import StableText from "./StableText";
import { useTranslation } from "react-i18next";
// PHÂN TRANG
// Hiển thị điều hướng giữa các trang dữ liệu khi danh sách có nhiều bản ghi.
// PHÂN TRANG
const Pagination = ({
  pagination,
  loading = false,
  onPageChange,
  itemLabel,
  itemLabelKey = "items.record",
}) => {
  const { t } = useTranslation("common");
  const { page, totalPages, total } = pagination;

  return (
    <div className="app-pagination">
      {/* 1. Thông tin phân trang */}
      <div className="app-pagination-info">
        <span>
          {t("pagination.page", { page: totalPages === 0 ? 0 : page, totalPages })}
        </span>

        <p>
          {t("pagination.total", { total, item: itemLabel ?? t(itemLabelKey, { count: total }) })}
        </p>
      </div>

      {/* 2. Nút chuyển trang */}
      <div className="app-pagination-buttons">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <StableText t={t} id="pagination.previous" />
        </button>

        {totalPages > 0 && (
          <span className="app-pagination-current">{page}</span>
        )}

        <button
          type="button"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <StableText t={t} id="pagination.next" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
