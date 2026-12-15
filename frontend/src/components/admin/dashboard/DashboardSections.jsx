import { getLocale } from "../../../i18n/locale";
import { useTranslation } from "react-i18next";
import uiI18n from "../../../i18n/index.js";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SMOOTH_SCROLL_STATE } from "../../motion/NavigationScroll";
import {
  Map, MapPin, Hammer, Package, Users, UserCheck, BadgeCheck, Lock,
  ClipboardCheck, Mail, FileCheck, ChevronRight, Image, Clock, RefreshCw,
  CalendarDays, LayoutDashboard, CircleAlert,
} from "lucide-react";
import AdminStatCard from "../AdminStatCard";
import { ASSETS_IMAGES } from "../../../assets/images";

const numberFormat = () => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 });
const dateFormat = () => new Intl.DateTimeFormat(getLocale(), {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const dayFormat = () => new Intl.DateTimeFormat(getLocale(), {
  dateStyle: "full", timeZone: "Asia/Ho_Chi_Minh",
});
const formatNumber = (value) => Number.isFinite(value) ? numberFormat().format(value) : "—";
const formatDate = (value) => value && Number.isFinite(new Date(value).getTime())
  ? dateFormat().format(new Date(value)) : "—";
const count = (value) => Number.isFinite(value) && value >= 0 ? value : 0;
const percent = (value, total) => total > 0 ? Math.min(100, Math.max(0, value / total * 100)) : 0;

// Chỉ đếm lên khi mount lần đầu; cập nhật tiếp theo hiển thị ngay.
function CountUp({ value }) {
  useTranslation(["admin", "common", "auth", "navbar"]);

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
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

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
        <h1>{tUI("admin:dashboardSections.welcome")}{" "}{name || tUI("common:roles.ADMIN")}!</h1>
        <p>{tUI("admin:dashboardSections.preserveAndShareVietnamSHeritage")}</p>
        <div className="dashboard-date"><CalendarDays size={15} /> {dayFormat().format(new Date())}</div>
      </div>
      <div className="dashboard-welcome-actions">
        <button type="button" className="dashboard-refresh" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={17} className={loading ? "dashboard-spinning" : ""} aria-hidden="true" />
          {loading ? tUI("common:loading") : tUI("admin:dashboardSections.refreshData")}
        </button>
        <span>{tUI("admin:dashboardSections.updated")}{" "}{formatDate(generatedAt)}</span>
      </div>
    </header>
  );
}

const heritageItems = () => [
  ["regions", uiI18n.t("admin:dashboardSections.regions"), Map, "primary", "/admin/regions"],
  ["villages", uiI18n.t("navbar:villages"), MapPin, "success", "/admin/villages"],
  ["crafts", uiI18n.t("navbar:crafts"), Hammer, "info", "/admin/crafts"],
  ["artifacts", uiI18n.t("navbar:artifacts"), Package, "warning", "/admin/artifacts"],
];
const communityItems = () => [
  ["totalAccounts", uiI18n.t("admin:dashboardSections.totalAccounts"), Users, "primary"],
  ["activeAccounts", uiI18n.t("admin:dashboardSections.active"), UserCheck, "success"],
  ["artisanAccounts", uiI18n.t("common:roles.ARTISAN"), BadgeCheck, "info"],
  ["lockedAccounts", uiI18n.t("admin:dashboardSections.locked"), Lock, "danger"],
];

function StatGroup({ title, id, items, getValue }) {
  useTranslation(["admin", "common", "auth", "navbar"]);

  return <section aria-labelledby={id}>
    <h2 className="dashboard-section-title" id={id}>{title}</h2>
    <div className="admin-stat-grid dashboard-stat-grid">
      {items.map(([key, label, Icon, tone, to], index) => {
        const card = <AdminStatCard label={label} value={<CountUp value={getValue(key)} />} icon={Icon} tone={tone} />;
        return (
          <div className="dashboard-enter" style={{ "--dashboard-index": index }} key={key}>
            {/* Chỉ nhóm di sản có đường dẫn; card cộng đồng vẫn chỉ thống kê. */}
            {to ? <Link state={SMOOTH_SCROLL_STATE} className="dashboard-stat-link" to={to}>{card}</Link> : card}
          </div>
        );
      })}
    </div>
  </section>;
}
export function HeritageOverview({ data }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  return <StatGroup title={tUI("admin:dashboardSections.heritageOverview")} id="dashboard-heritage" items={heritageItems()} getValue={(key) => data[key]?.total} />;
}
export function CommunityOverview({ data }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  return <StatGroup title={tUI("admin:dashboardSections.communityOverview")} id="dashboard-community" items={communityItems()} getValue={(key) => data[key]} />;
}

function Panel({ title, description, children, className = "", icon: Icon }) {
  useTranslation(["admin", "common", "auth", "navbar"]);

  return <section className={`dashboard-panel dashboard-enter ${className}`}>
    <div className="dashboard-panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>
      {Icon && <Icon size={20} aria-hidden="true" />}
    </div>
    {children}
  </section>;
}

// SVG đơn giản, thanh ngang phù hợp tên vùng miền dài. Số liệu lấy từ API.
export function RegionChart({ rows }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const max = Math.max(1, ...rows.map((row) => count(row.count)));
  const total = rows.reduce((sum, row) => sum + count(row.count), 0);
  return <Panel title={tUI("admin:dashboardSections.craftVillageDistribution")} description={tUI("admin:dashboardSections.numberOfCraftVillagesByRegion")} icon={Map}>
    {rows.length === 0 ? <p className="dashboard-empty">{tUI("admin:dashboardSections.noRegionDataAvailable")}</p> : (
      <div className="dashboard-region-chart">
        {rows.map((row, index) => <div className="dashboard-region-row" key={row.regionId ?? "unassigned"}>
          <span className="dashboard-region-name">{row.name}</span>
          <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="dashboard-region-svg" role="img" aria-label={uiI18n.t("admin:dashboardSections.v1V2CraftVillages", { v1: row.name, v2: formatNumber(row.count) })}>
            <title>{row.name}: {formatNumber(row.count)}{" "}{uiI18n.t("common:items.village")}</title>
            <rect x="0" y="0" width="100" height="10" rx="3" fill="var(--cr-surface-soft)" />
            <rect className="dashboard-bar-grow" x="0" y="0" width={percent(count(row.count), max)} height="10" rx="3" fill="var(--cr-chart-bar)" style={{ "--dashboard-index": Math.min(index, 8) }} />
          </svg>
          <strong>{formatNumber(row.count)}</strong>
        </div>)}
        <p className="dashboard-chart-note">{tUI("admin:dashboardSections.totalInChart")}{" "}<strong>{formatNumber(total)}</strong>{" "}{tUI("common:items.village")}</p>
      </div>
    )}
  </Panel>;
}

const tasks = () => [
  ["applications", uiI18n.t("admin:dashboardSections.artisanApplications"), uiI18n.t("admin:dashboardSections.pendingReview"), ClipboardCheck, "/admin/artisan-applications"],
  ["contacts", uiI18n.t("navbar:contact"), uiI18n.t("admin:dashboardSections.awaitingReply"), Mail, "/admin/contacts"],
  ["contributions", uiI18n.t("admin:dashboardSections.contributions"), uiI18n.t("admin:dashboardSections.pendingModeration"), FileCheck, "/admin/contributions"],
];
export function PendingTasks({ data }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const total = tasks().reduce((sum, [key]) => sum + count(data[key]), 0);
  return <Panel title={tUI("admin:dashboardSections.pendingTasks")} description={tUI("admin:dashboardSections.pendingTasksV1", { v1: formatNumber(total) })} icon={ClipboardCheck}>
    <div className="dashboard-tasks">
      {tasks().map(([key, label, description, Icon, to]) => <Link state={SMOOTH_SCROLL_STATE} className="dashboard-task" key={key} to={to}>
        <span className="dashboard-task-icon" aria-hidden="true"><Icon size={21} /></span>
        <span className="dashboard-task-label"><strong>{label}</strong><small>{description}</small></span>
        <span className={count(data[key]) > 0 ? "dashboard-task-count has-pending" : "dashboard-task-count"}>{formatNumber(data[key])}</span>
        <ChevronRight size={17} className="dashboard-task-arrow" aria-hidden="true" />
      </Link>)}
    </div>
    {total === 0 && <p className="dashboard-chart-note">{tUI("admin:dashboardSections.noPendingTasks")}</p>}
  </Panel>;
}

export function AccountChart({ data }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const total = count(data.totalAccounts);
  const known = [
    [tUI("admin:dashboardSections.active"), count(data.activeAccounts), "var(--cr-success)"],
    [tUI("admin:dashboardSections.locked"), count(data.lockedAccounts), "var(--cr-danger)"],
    [tUI("admin:dashboardSections.disabled"), count(data.disabledAccounts), "var(--cr-neutral)"],
  ];
  const sum = known.reduce((n, [, value]) => n + value, 0);
  const parts = total > sum ? [...known, [tUI("admin:dashboardSections.unknown"), total - sum, "var(--cr-warning)"]] : known;
  const denominator = parts.reduce((n, [, value]) => n + value, 0);
  const circumference = 2 * Math.PI * 43;
  let offset = 0;
  return <Panel title={tUI("admin:dashboardSections.accountStatus")} description={tUI("admin:dashboardSections.distributionByAccountStatus")} icon={Users}>
    <div className="dashboard-account-content">
      <svg viewBox="0 0 120 120" className="dashboard-donut" role="img" aria-label={tUI("admin:dashboardSections.totalAccountsV1V2", { v1: formatNumber(total), v2: parts.map(([label, value]) => `${label}: ${value}`).join(", ") })}>
        <title>{tUI("admin:dashboardSections.accountStatusChart")}</title>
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
        <text x="60" y="74" textAnchor="middle" className="dashboard-donut-caption">{tUI("common:account")}</text>
      </svg>
      <div className="dashboard-legend">
        {parts.map(([label, value, color]) => <div key={label} className="dashboard-legend-row"><span className="dashboard-legend-dot" style={{ background: color }} aria-hidden="true" /><span>{label}</span><strong>{formatNumber(value)}</strong></div>)}
      </div>
    </div>
    {total === 0 && <p className="dashboard-chart-note">{tUI("admin:dashboardSections.noAccountsToSummarize")}</p>}
    {sum > total && <p className="dashboard-chart-note">{tUI("admin:dashboardSections.figuresAreInconsistentRefreshToCheck")}</p>}
  </Panel>;
}

export function DataQuality({ data }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const coverage = Number.isFinite(data.imageCoveragePercent) ? Math.min(100, Math.max(0, data.imageCoveragePercent)) : null;
  const types = [["villages", tUI("navbar:villages")], ["crafts", tUI("navbar:crafts")], ["artifacts", tUI("navbar:artifacts")]];
  return <Panel title={tUI("admin:dashboardSections.dataQuality")} description={tUI("admin:dashboardSections.coverImageCompleteness")} icon={Image}>
    <div className="dashboard-quality-head"><strong>{coverage === null ? "—" : `${formatNumber(coverage)}%`}</strong><span>{formatNumber(data.withImage)}/{formatNumber(data.total)}{" "}{tUI("admin:dashboardSections.recordsWithImages")}</span></div>
    <div className="dashboard-progress" role="progressbar" aria-label={tUI("admin:dashboardSections.percentageOfRecordsWithImageUrls")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={coverage ?? undefined} aria-valuetext={coverage === null ? tUI("admin:dashboardSections.noDataAvailable") : `${coverage}%`}><span style={{ width: `${coverage ?? 0}%` }} /></div>
    <div className="dashboard-quality-list">{types.map(([key, label]) => {
      const row = data.byType?.[key];
      return <div className="dashboard-quality-row" key={key}><span>{label}</span><strong>{formatNumber(row?.withImage)}/{formatNumber(row?.total)}</strong></div>;
    })}</div>
    <p className="dashboard-chart-note">{formatNumber(data.missingImage)}{" "}{tUI("admin:dashboardSections.recordsWithoutImagesOnlyStoredUrlsAreCheckedNotActual")}</p>
  </Panel>;
}

const activityIcons = {
  USER_CREATED: Users, APPLICATION_REVIEWED: ClipboardCheck,
  CONTACT_CREATED: Mail, CONTACT_RESOLVED: Mail,
  CONTRIBUTION_CREATED: FileCheck, CONTRIBUTION_REVIEWED: FileCheck,
  CRAFT_CREATED: Hammer, ARTIFACT_CREATED: Package,
};
export function RecentActivities({ rows }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  return <Panel title={tUI("admin:dashboardSections.recentActivity")} description={tUI("admin:dashboardSections.mostRecentRecordedEvents")} icon={Clock}>
    {rows.length === 0 ? <p className="dashboard-empty">{tUI("admin:dashboardSections.noRecentActivity")}</p> : <ul className="dashboard-activity-list">
      {rows.map((row) => { const Icon = activityIcons[row.type] || Clock;
        return <li key={row.id} className="dashboard-activity"><span className="dashboard-activity-icon" aria-hidden="true"><Icon size={17} /></span>
          <div><strong>{row.title}</strong>{row.label && <span>{row.label}</span>}<time dateTime={row.occurredAt}>{formatDate(row.occurredAt)}</time></div></li>;
      })}
    </ul>}
    <p className="dashboard-chart-note">{tUI("admin:dashboardSections.thisIsNotACompleteAuditLogOfAdministrativeActions")}</p>
  </Panel>;
}

export function DashboardSkeleton() {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const cards = (key) => <div className="admin-stat-grid dashboard-stat-grid">{Array.from({ length: 4 }, (_, index) => <div className="dashboard-skeleton-card" key={`${key}-${index}`}><span className="dashboard-shimmer" /><span className="dashboard-shimmer dashboard-shimmer-number" /></div>)}</div>;
  const panels = (key) => <div className="dashboard-two-columns">{Array.from({ length: 2 }, (_, index) => <div key={`${key}-${index}`} className="dashboard-skeleton-panel"><span className="dashboard-shimmer" /><span className="dashboard-shimmer dashboard-shimmer-chart" /></div>)}</div>;
  return <div role="status" aria-label={tUI("admin:dashboardSections.loadingOverviewData")}><div aria-hidden="true"><h2 className="dashboard-section-title">{tUI("admin:dashboardSections.heritageOverview")}</h2>{cards("heritage")}{panels("top")}<h2 className="dashboard-section-title">{tUI("admin:dashboardSections.communityOverview")}</h2>{cards("community")}{panels("bottom")}{panels("recent")}</div></div>;
}

export function DashboardError({ message, stale, onRetry, loading }) {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  return <div className="dashboard-error" role="alert"><CircleAlert size={22} aria-hidden="true" /><div><strong>{tUI("admin:dashboardSections.unableToLoadOverviewData")}</strong><p>{message}{stale ? tUI("admin:dashboardSections.showingDataFromTheLastSuccessfulRequest") : ""}</p></div><button type="button" onClick={onRetry} disabled={loading}>{tUI("common:retry")}</button></div>;
}
