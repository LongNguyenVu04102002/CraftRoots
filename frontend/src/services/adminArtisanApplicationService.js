import api from "./api";

//1. Lấy danh sách đơn đăng ký nghệ nhân
const getAdminArtisanApplications = async (params = {}) => {
  const response = await api.get("/admin/artisan-applications", {
    params,
    requiresAuth: true,
  });

  return response.data.data;
};

//2. Xét duyệt đơn đăng ký nghệ nhân
const reviewAdminArtisanApplication = async (
  userId,
  decision,
  reviewNote = "",
) => {
  const response = await api.patch(
    `/admin/artisan-applications/${userId}/review`,
    {
      decision,
      reviewNote,
    },
    {
      requiresAuth: true,
    },
  );

  return response.data.data.user;
};

export { getAdminArtisanApplications, reviewAdminArtisanApplication };
