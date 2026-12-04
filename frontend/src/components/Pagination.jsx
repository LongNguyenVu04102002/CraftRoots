// PHÂN TRANG
// Hiển thị điều hướng giữa các trang dữ liệu khi danh sách có nhiều bản ghi.
// PHÂN TRANG
const Pagination = ({
  pagination,
  loading = false,
  onPageChange,
  itemLabel = "bản ghi",
}) => {
  const { page, totalPages, total } = pagination;

  return (
    <div className="app-pagination">
      {/* 1. Thông tin phân trang */}
      <div className="app-pagination-info">
        <span>
          Trang {totalPages === 0 ? 0 : page} / {totalPages}
        </span>

        <p>
          Tổng cộng {total} {itemLabel}
        </p>
      </div>

      {/* 2. Nút chuyển trang */}
      <div className="app-pagination-buttons">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Trước
        </button>

        {totalPages > 0 && (
          <span className="app-pagination-current">{page}</span>
        )}

        <button
          type="button"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Sau
        </button>
      </div>
    </div>
  );
};

export default Pagination;
