import api from "./api";

// 1. Lấy thông tin đơn đăng ký nghệ nhân
const getMyArtisanApplication = async () => {
  const response = await api.get("/users/me/artisan-application", {
    requiresAuth: true,
  });

  return response.data.data;
};
//2. Gửi đơn đăng ký trở thành nghệ nhân
const applyForArtisan = async (values) => {
  const response = await api.post("/users/me/artisan-application", values, {
    requiresAuth: true,
  });

  return response.data.data.artisanApplication;
};

// Nghệ nhân cập nhật phần thông tin nghề trong hồ sơ đã được duyệt.
const updateArtisanProfile = async (values) => {
  const response = await api.patch("/users/me/artisan-profile", values, {
    requiresAuth: true,
  });

  return response.data.data.artisanApplication;
};

export { getMyArtisanApplication, applyForArtisan, updateArtisanProfile };
