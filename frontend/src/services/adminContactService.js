import api from "./api";

// 1. Lấy danh sách liên hệ
const getAdminContacts = async (params = {}, { signal } = {}) => {
  const response = await api.get("/admin/contacts", {
    params,
    signal,
    requiresAuth: true,
  });

  return response.data.data;
};

// 2. Gửi phản hồi liên hệ
const replyAdminContact = async (id, adminReply) => {
  const response = await api.patch(
    `/admin/contacts/${id}/reply`,
    {
      adminReply,
    },
    {
      requiresAuth: true,
    },
  );

  return response.data.data.contact;
};

export { getAdminContacts, replyAdminContact };
