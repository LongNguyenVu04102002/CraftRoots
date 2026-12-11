// Card thống kê dùng chung. Trang cha quản lý bộ lọc và dữ liệu.
export default function AdminStatCard({ label, value, icon: Icon, tone = "primary", selected = false, onClick }) {
  const safeTone = ["primary", "success", "neutral", "warning", "danger", "info", "changes"].includes(tone)
    ? tone : "primary";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      className={`admin-stat-card admin-stat-tone-${safeTone}${onClick ? " admin-stat-filter" : ""}${onClick && selected ? " is-selected" : ""}`}
      {...(onClick ? { type: "button", onClick, "aria-pressed": selected } : {})}
    >
      <span className="admin-stat-top">
        <span>{label}</span>
        {Icon && <span className="admin-stat-icon"><Icon size={22} aria-hidden="true" /></span>}
      </span>
      <strong>{value ?? "—"}</strong>
    </Tag>
  );
}
