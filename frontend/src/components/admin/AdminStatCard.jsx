// Card thống kê thuần trình bày, không gọi API và không xử lý bộ lọc.
export default function AdminStatCard({ label, value, icon: Icon, tone = "primary" }) {
  const safeTone = ["primary", "success", "neutral", "warning", "danger", "info"].includes(tone)
    ? tone : "primary";
  return (
    <div className={`admin-stat-card admin-stat-tone-${safeTone}`}>
      <div className="admin-stat-top">
        <span>{label}</span>
        {Icon && <span className="admin-stat-icon"><Icon size={22} aria-hidden="true" /></span>}
      </div>
      <strong>{value ?? "—"}</strong>
    </div>
  );
}
