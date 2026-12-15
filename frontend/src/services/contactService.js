import api from "./api";

// Gửi thông tin liên hệ
const createContact = async (values) => {
  const response = await api.post("/contacts", values);

  return response.data;
};

export { createContact };
