import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { getDashboardOverview } from "../../services/dashboardService";
import {
  WelcomeBanner, HeritageOverview, CommunityOverview, RegionChart,
  PendingTasks, AccountChart, DataQuality, RecentActivities,
  DashboardSkeleton, DashboardError,
} from "../../components/admin/dashboard/DashboardSections";
import "./Dashboard.css";

export default function Dashboard() {
  useTranslation(["admin", "common", "auth", "navbar"]);

  const { user } = useAuth();
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useApiErrorState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await getDashboardOverview({ signal: controller.signal });
        if (!active) return;
        setOverview(data);
        if (refreshKey > 0) showToast({ type: "success", title: uiI18n.t("admin:dashboard.overviewUpdated") });
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        setError(apiErrorInfo(err, "", "admin:dashboard.pleaseTryAgain"));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; controller.abort(); };
  }, [refreshKey, showToast]);

  const refresh = () => {
    if (loading) return;
    setLoading(true);
    setRefreshKey((key) => key + 1);
  };

  return (
    <div className="admin-page dashboard-page">
      <WelcomeBanner name={user?.fullName} generatedAt={overview?.generatedAt} loading={loading} onRefresh={refresh} />
      {error && <DashboardError message={error} stale={Boolean(overview)} onRetry={refresh} loading={loading} />}
      {!overview && loading && <DashboardSkeleton />}
      {overview && <div className="dashboard-content" aria-busy={loading}>
        <HeritageOverview data={overview.heritage} />
        <div className="dashboard-primary-grid">
          <RegionChart rows={overview.charts.villagesByRegion} />
          <PendingTasks data={overview.pendingTasks} />
        </div>
        <CommunityOverview data={overview.community} />
        <div className="dashboard-two-columns">
          <AccountChart data={overview.community} />
          <DataQuality data={overview.dataQuality} />
        </div>
        <RecentActivities rows={overview.recentActivities} />
      </div>}
    </div>
  );
}
