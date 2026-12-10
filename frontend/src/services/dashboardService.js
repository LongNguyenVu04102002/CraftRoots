import api from "./api";

// Dùng Axios chung để giữ cơ chế Access Token / Refresh Token hiện tại.
export async function getDashboardOverview({ signal } = {}) {
  const response = await api.get("/admin/dashboard/overview", {
    requiresAuth: true,
    signal,
  });
  const data = response.data?.data;
  if (response.data?.success !== true || !data?.heritage || !data.community ||
      !data.pendingTasks || !Array.isArray(data.charts?.villagesByRegion) ||
      !data.dataQuality || !Array.isArray(data.recentActivities)) {
    throw new Error("Dữ liệu tổng quan không hợp lệ.");
  }
  return data;
}
