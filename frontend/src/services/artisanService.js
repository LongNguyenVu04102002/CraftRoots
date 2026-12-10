import api from "./api";

export const getMyArtisanProfile = async () => {
  const response = await api.get("/artisan/profile", { requiresAuth: true });
  return response.data.data.profile;
};

export const updateMyArtisanProfile = async (values) => {
  const response = await api.put("/artisan/profile", values, { requiresAuth: true });
  return response.data.data.profile;
};

export const getAdminArtisanProfiles = async (params = {}) => {
  const response = await api.get("/admin/artisans", { params, requiresAuth: true });
  return response.data.data;
};

export const reviewAdminArtisanProfile = async (userId, decision, reviewNote = "") => {
  const response = await api.patch(
    `/admin/artisans/${userId}/review`,
    { decision, reviewNote },
    { requiresAuth: true },
  );
  return response.data.data.profile;
};

export const updateAdminArtisanProfile = async (userId, values) => {
  const response = await api.patch(`/admin/artisans/${userId}`, values, { requiresAuth: true });
  return response.data.data.profile;
};
