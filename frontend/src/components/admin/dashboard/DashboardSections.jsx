import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Map, MapPin, Hammer, Package, Users, UserCheck, BadgeCheck, Lock,
  ClipboardCheck, Mail, FileCheck, ChevronRight, Image, Clock, RefreshCw,
  CalendarDays, LayoutDashboard, CircleAlert,
} from "lucide-react";
import AdminStatCard from "../AdminStatCard";
import { ASSETS_IMAGES } from "../../../assets/images";

const numberFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const dayFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "full", timeZone: "Asia/Ho_Chi_Minh",
});
const formatNumber = (value) => Number.isFinite(value) ? numberFormat.format(value) : "—";
const formatDate = (value) => value && Number.isFinite(new Date(value).getTime())
  ? dateFormat.format(new Date(value)) : "—";
const count = (value) => Number.isFinite(value) && value >= 0 ? value : 0;
const percent = (value, total) => total > 0 ? Math.min(100, Math.max(0, value / total * 100)) : 0;

// Chỉ đếm lên khi mount lần đầu; cập nhật tiếp theo hiển thị ngay.
function CountUp({ value }) {
  const target = Number.isFinite(value) ? value : null;
  const initialTarget = useRef(target);
  const completed = useRef(false);
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (target === null || target !== initialTarget.current || completed.current ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      completed.current = true;
      setDisplay(target ?? 0);
      return;
    }
    let frame;
    let start;
    const tick = (time) => {
      start ??= time;
      const progress = Math.min((time - start) / 650, 1);
      setDisplay(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else completed.current = true;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  const animated = target !== null && target === initialTarget.current && !completed.current;
  return <><span aria-hidden="true">{formatNumber(animated ? display : target)}</span>
    <span className="dashboard-sr-only">{formatNumber(target)}</span></>;
}

export function WelcomeBanner({ name, generatedAt, loading, onRefresh }) {
  return (
    <header className="dashboard-welcome">
      <img
        className="dashboard-welcome-background"
        src={ASSETS_IMAGES.dashboardBackground}
        alt=""
        aria-hidden="true"
      />
      <div className="dashboard-welcome-main">
        <span className="dashboard-eyebrow"><LayoutDashboard size={15} /> CRAFTROOTS ADMIN</span>
        <h1>Chào mừng, {name || "Quản trị viên"}!</h1>
        <p>Gìn giữ và lan tỏa giá trị di sản Việt Nam.</p>
        <div className="dashboard-date"><CalendarDays size={15} /> {dayFormat.format(new Date())}</div>
      </div>
      <div className="dashboard-welcome-actions">
        <button type="button" className="dashboard-refresh" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={17} className={loading ? "dashboard-spinning" : ""} aria-hidden="true" />
          {loading ? "Đang tải..." : "Làm mới dữ liệu"}
        </button>
        <span>Cập nhật: {formatDate(generatedAt)}</span>
      </div>
    </header>
  );
}

const heritageItems = [
  ["regions", "Vùng miền", Map, "primary", "/admin/regions"],
  ["villages", "Làng nghề", MapPin, "success", "/admin/villages"],
  ["crafts", "Nghề thủ công", Hammer, "info", "/admin/crafts"],
  ["artifacts", "Hiện vật", Package, "warning", "/admin/artifacts"],
];
const communityItems = [
  ["totalAccounts", "Tổng số tài khoản", Users, "primary"],
  ["activeAccounts", "Đang hoạt động", UserCheck, "success"],
  ["artisanAccounts", "Nghệ nhân", BadgeCheck, "info"],
  ["lockedAccounts", "Đang bị khóa", Lock, "danger"],
];

function StatGroup({ title, id, items, getValue }) {
  return <section aria-labelledby={id}>
    <h2 className="dashboard-section-title" id={id}>{title}</h2>
    <div className="admin-stat-grid dashboard-stat-grid">
      {items.map(([key, label, Icon, tone, to], index) => {
        const card = <AdminStatCard label={label} value={<CountUp value={getValue(key)} />} icon={Icon} tone={tone} />;
        return (
          <div className="dashboard-enter" style={{ "--dashboard-index": index }} key={key}>
            {/* Chỉ nhóm di sản có đường dẫn; card cộng đồng vẫn chỉ thống kê. */}
            {to ? <Link className="dashboard-stat-link" to={to}>{card}</Link> : card}
          </div>
        );
      })}
    </div>
  </section>;
}
export function HeritageOverview({ data }) {
  return <StatGroup title="Tổng quan di sản" id="dashboard-heritage" items={heritageItems} getValue={(key) => data[key]?.total} />;
}
export function CommunityOverview({ data }) {
  return <StatGroup title="Tổng quan cộng đồng" id="dashboard-community" items={communityItems} getValue={(key) => data[key]} />;
}

function Panel({ title, description, children, className = "", icon: Icon }) {
  return <section className={`dashboard-panel dashboard-enter ${className}`}>
    <div className="dashboard-panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>
      {Icon && <Icon size={20} aria-hidden="true" />}
    </div>
    {children}
  </section>;
}

// SVG đơn giản, thanh ngang phù hợp tên vùng miền dài. Số liệu lấy từ API.
export function RegionChart({ rows }) {
  const max = Math.max(1, ...rows.map((row) => count(row.count)));
  const total = rows.reduce((sum, row) => sum + count(row.count), 0);
  return <Panel title="Phân bố làng nghề" description="Số làng nghề theo vùng miền" icon={Map}>
    {rows.length === 0 ? <p className="dashboard-empty">Chưa có dữ liệu vùng miền.</p> : (
      <div className="dashboard-region-chart">
        {rows.map((row, index) => <div className="dashboard-region-row" key={row.regionId ?? "unassigned"}>
          <span className="dashboard-region-name">{row.name}</span>
          <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="dashboard-region-svg" role="img" aria-label={`${row.name}: ${formatNumber(row.count)} làng nghề`}>
            <title>{row.name}: {formatNumber(row.count)} làng nghề</title>
            <rect x="0" y="0" width="100" height="10" rx="3" fill="var(--cr-surface-soft)" />
            <rect className="dashboard-bar-grow" x="0" y="0" width={percent(count(row.count), max)} height="10" rx="3" fill="var(--cr-chart-bar)" style={{ "--dashboard-index": Math.min(index, 8) }} />
          </svg>
          <strong>{formatNumber(row.count)}</strong>
        </div>)}
        <p className="dashboard-chart-note">Tổng số trong biểu đồ: <strong>{formatNumber(total)}</strong> làng nghề</p>
      </div>
    )}
  </Panel>;
}

const tasks = [
  ["applications", "Đơn nghệ nhân", "Chờ xét duyệt", ClipboardCheck, "/admin/artisan-applications"],
  ["contacts", "Liên hệ", "Chờ phản hồi", Mail, "/admin/contacts"],
  ["contributions", "Đóng góp", "Chờ kiểm duyệt", FileCheck, "/admin/contributions"],
];
export function PendingTasks({ data }) {
  const total = tasks.reduce((sum, [key]) => sum + count(data[key]), 0);
  return <Panel title="Công việc cần xử lý" description={`${formatNumber(total)} công việc đang chờ`} icon={ClipboardCheck}>
    <div className="dashboard-tasks">
      {tasks.map(([key, label, description, Icon, to]) => <Link className="dashboard-task" key={key} to={to}>
        <span className="dashboard-task-icon" aria-hidden="true"><Icon size={21} /></span>
        <span className="dashboard-task-label"><strong>{label}</strong><small>{description}</small></span>
        <span className={count(data[key]) > 0 ? "dashboard-task-count has-pending" : "dashboard-task-count"}>{formatNumber(data[key])}</span>
        <ChevronRight size={17} className="dashboard-task-arrow" aria-hidden="true" />
      </Link>)}
    </div>
    {total === 0 && <p className="dashboard-chart-note">Không có công việc đang chờ xử lý.</p>}
  </Panel>;
}

export function AccountChart({ data }) {
  const total = count(data.totalAccounts);
  const known = [
    ["Đang hoạt động", count(data.activeAccounts), "var(--cr-success)"],
    ["Đang bị khóa", count(data.lockedAccounts), "var(--cr-danger)"],
    ["Vô hiệu hóa", count(data.disabledAccounts), "var(--cr-neutral)"],
  ];
  const sum = known.reduce((n, [, value]) => n + value, 0);
  const parts = total > sum ? [...known, ["Chưa xác định", total - sum, "var(--cr-warning)"]] : known;
  const denominator = parts.reduce((n, [, value]) => n + value, 0);
  const circumference = 2 * Math.PI * 43;
  let offset = 0;
  return <Panel title="Trạng thái tài khoản" description="Phân bố theo accountStatus" icon={Users}>
    <div className="dashboard-account-content">
      <svg viewBox="0 0 120 120" className="dashboard-donut" role="img" aria-label={`Tổng số tài khoản: ${formatNumber(total)}. ${parts.map(([label, value]) => `${label}: ${value}`).join(", ")}`}>
        <title>Biểu đồ trạng thái tài khoản</title>
        <circle cx="60" cy="60" r="43" fill="none" stroke="var(--cr-surface-soft)" strokeWidth="15" />
        <g transform="rotate(-90 60 60)" className="dashboard-donut-reveal">
          {parts.filter(([, value]) => value > 0).map(([label, value, color]) => {
            const length = denominator ? value / denominator * circumference : 0;
            const dashOffset = -offset;
            offset += length;
            return <circle key={label} cx="60" cy="60" r="43" fill="none" stroke={color} strokeWidth="15" strokeDasharray={`${length} ${Math.max(0, circumference - length)}`} strokeDashoffset={dashOffset}><title>{label}: {value}</title></circle>;
          })}
        </g>
        <text x="60" y="60" textAnchor="middle" className="dashboard-donut-total">{formatNumber(total)}</text>
        <text x="60" y="74" textAnchor="middle" className="dashboard-donut-caption">Tài khoản</text>
      </svg>
      <div className="dashboard-legend">
        {parts.map(([label, value, color]) => <div key={label} className="dashboard-legend-row"><span className="dashboard-legend-dot" style={{ background: color }} aria-hidden="true" /><span>{label}</span><strong>{formatNumber(value)}</strong></div>)}
      </div>
    </div>
    {total === 0 && <p className="dashboard-chart-note">Chưa có tài khoản để thống kê.</p>}
    {sum > total && <p className="dashboard-chart-note">Số liệu đang chênh lệch. Hãy làm mới để kiểm tra.</p>}
  </Panel>;
}

export function DataQuality({ data }) {
  const coverage = Number.isFinite(data.imageCoveragePercent) ? Math.min(100, Math.max(0, data.imageCoveragePercent)) : null;
  const types = [["villages", "Làng nghề"], ["crafts", "Nghề thủ công"], ["artifacts", "Hiện vật"]];
  return <Panel title="Chất lượng dữ liệu" description="Mức độ bổ sung ảnh đại diện" icon={Image}>
    <div className="dashboard-quality-head"><strong>{coverage === null ? "—" : `${formatNumber(coverage)}%`}</strong><span>{formatNumber(data.withImage)}/{formatNumber(data.total)} bản ghi có ảnh</span></div>
    <div className="dashboard-progress" role="progressbar" aria-label="Tỷ lệ bản ghi có đường dẫn ảnh" aria-valuemin={0} aria-valuemax={100} aria-valuenow={coverage ?? undefined} aria-valuetext={coverage === null ? "Chưa có dữ liệu" : `${coverage}%`}><span style={{ width: `${coverage ?? 0}%` }} /></div>
    <div className="dashboard-quality-list">{types.map(([key, label]) => {
      const row = data.byType?.[key];
      return <div className="dashboard-quality-row" key={key}><span>{label}</span><strong>{formatNumber(row?.withImage)}/{formatNumber(row?.total)}</strong></div>;
    })}</div>
    <p className="dashboard-chart-note">{formatNumber(data.missingImage)} bản ghi chưa có ảnh. Chỉ kiểm tra đường dẫn đã lưu, không kiểm tra file ảnh thực tế.</p>
  </Panel>;
}

const activityIcons = {
  USER_CREATED: Users, APPLICATION_REVIEWED: ClipboardCheck,
  CONTACT_CREATED: Mail, CONTACT_RESOLVED: Mail,
  CONTRIBUTION_CREATED: FileCheck, CONTRIBUTION_REVIEWED: FileCheck,
  CRAFT_CREATED: Hammer, ARTIFACT_CREATED: Package,
};
export function RecentActivities({ rows }) {
  return <Panel title="Hoạt động gần đây" description="Các mốc ghi nhận gần nhất trong dữ liệu" icon={Clock}>
    {rows.length === 0 ? <p className="dashboard-empty">Chưa có hoạt động nào.</p> : <ul className="dashboard-activity-list">
      {rows.map((row) => { const Icon = activityIcons[row.type] || Clock;
        return <li key={row.id} className="dashboard-activity"><span className="dashboard-activity-icon" aria-hidden="true"><Icon size={17} /></span>
          <div><strong>{row.title}</strong>{row.label && <span>{row.label}</span>}<time dateTime={row.occurredAt}>{formatDate(row.occurredAt)}</time></div></li>;
      })}
    </ul>}
    <p className="dashboard-chart-note">Không phải nhật ký đầy đủ của mọi thao tác quản trị.</p>
  </Panel>;
}

export function DashboardSkeleton() {
  const cards = (key) => <div className="admin-stat-grid dashboard-stat-grid">{Array.from({ length: 4 }, (_, index) => <div className="dashboard-skeleton-card" key={`${key}-${index}`}><span className="dashboard-shimmer" /><span className="dashboard-shimmer dashboard-shimmer-number" /></div>)}</div>;
  const panels = (key) => <div className="dashboard-two-columns">{Array.from({ length: 2 }, (_, index) => <div key={`${key}-${index}`} className="dashboard-skeleton-panel"><span className="dashboard-shimmer" /><span className="dashboard-shimmer dashboard-shimmer-chart" /></div>)}</div>;
  return <div role="status" aria-label="Đang tải dữ liệu tổng quan"><div aria-hidden="true"><h2 className="dashboard-section-title">Tổng quan di sản</h2>{cards("heritage")}{panels("top")}<h2 className="dashboard-section-title">Tổng quan cộng đồng</h2>{cards("community")}{panels("bottom")}{panels("recent")}</div></div>;
}

export function DashboardError({ message, stale, onRetry, loading }) {
  return <div className="dashboard-error" role="alert"><CircleAlert size={22} aria-hidden="true" /><div><strong>Không thể tải dữ liệu tổng quan</strong><p>{message}{stale ? " Đang hiển thị dữ liệu lần tải thành công trước đó." : ""}</p></div><button type="button" onClick={onRetry} disabled={loading}>Thử lại</button></div>;
}
