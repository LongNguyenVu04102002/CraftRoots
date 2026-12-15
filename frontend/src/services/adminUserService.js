//Tạo mới, gọi API Backend
import api from "./api";

//1. Lấy danh sách tài khoản
const getAdminUsers = async (params = {}, { signal } = {}) => {
  const response = await api.get("/admin/users", {
    params, // tham số query string, ví dụ: /admin/users?page=1&limit=10
    signal,
    requiresAuth: true, //Sử dụng cơ chế Access Token và Refresh Token đã xây dựng
  });
  return response.data.data;
};
//2. Lấy chi tiết tài khoản theo ID
const getAdminUserById = async (id, { signal } = {}) => {
  const response = await api.get(`/admin/users/${id}`, {
    signal,
    requiresAuth: true, //Sử dụng cơ chế Access Token và Refresh Token đã xây dựng
  });
  return response.data.data.user;
};
//3. Khóa hoặc mở khóa tài khoản
const changeAdminUserStatus = async (id, accountStatus) => {
  const response = await api.patch(
    `/admin/users/${id}/status`,
    { accountStatus },
    {
      requiresAuth: true, //Sử dụng cơ chế Access Token và Refresh Token đã xây dựng
    },
  );
  return response.data.data.user;
};
//4. Thay đổi vai trò tài khoản
const changeAdminUserRole = async (id, role, grantNote = "") => {
  const response = await api.patch(
    `/admin/users/${id}/role`,
    {
      role,
      grantNote,
    },
    {
      requiresAuth: true,
    },
  );

  return response.data.data.user;
};

export {
  getAdminUsers,
  getAdminUserById,
  changeAdminUserStatus,
  changeAdminUserRole,
};
