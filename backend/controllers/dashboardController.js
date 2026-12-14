const { getDashboardOverview } = require("../services/dashboardService");

const getOverview = async (req, res) => {
  try {
    const data = await getDashboardOverview();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get Dashboard Overview Error:", error);
    return res.status(500).json({
      success: false,
      code: "DASHBOARD_LOAD_FAILED", message: "Không thể tải dữ liệu tổng quan hệ thống",
    });
  }
};

module.exports = { getOverview };
