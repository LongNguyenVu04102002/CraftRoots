// CẤU HÌNH AXIOS DÙNG CHUNG
// Khai báo baseURL Backend cho các API của dự án.
import axios from "axios";
import { refreshAccessToken } from "./authService";

const api = axios.create({
  baseURL: "http://localhost:5000/api",
  withCredentials: true, //cho phép gửi cookie trong request khác origin

  // KHÔNG ép Content-Type thành application/json.
  // Axios sẽ tự xử lý JSON hoặc FormData tùy request.
});

//1. REQUEST INTERCEPTOR
//Chạy trước mỗi request sử dụng API
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("token");

  // Ngăn request retry bị ghi đè bằng token của phiên khác
  if (
    config._retry &&
    (!token || config.headers.Authorization !== `Bearer ${token}`)
  ) {
    const error = new Error("Phiên đăng nhập đã thay đổi");
    error.status = 409;
    error.code = "AUTH_CHANGED";
    throw error;
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});
// Thông báo phiên đăng nhập không còn hợp lệ
const notifySessionInvalidated = (code) => {
  sessionStorage.removeItem("token");

  window.dispatchEvent(
    new CustomEvent("craftroots:session-invalidated", {
      detail: { code },
    }),
  );
};
//2. REPONSE INTERCEPTOR
//  api.interceptors.response là đoạn code xử lý response hoặc lỗi sau khi request được thực hiện.
api.interceptors.response.use(
  (response) => response,

  async (error) => {
    // Hủy request GET là hành vi bình thường, không phải lỗi xác thực.
    if (axios.isCancel(error) || error.config?.signal?.aborted) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    const status = error.response?.status;
    const code = error.response?.data?.code;

    //1. Lấy Access Token đã gửi trong request ban đầu
    const authorization = originalRequest?.headers?.Authorization;

    const sentToken = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : null;
    // Xác định request có đủ điều kiện refresh hay không
    const shouldRefresh =
      status === 401 &&
      code === "TOKEN_EXPIRED" &&
      originalRequest?.requiresAuth &&
      sentToken &&
      !originalRequest._retry;

    //2. Bỏ qua lỗi từ request thuộc phiên đăng nhập cũ
    if (
      originalRequest?.requiresAuth &&
      !shouldRefresh &&
      sentToken !== sessionStorage.getItem("token")
    ) {
      const staleError = new Error("Phiên đăng nhập đã thay đổi");
      staleError.status = 409;
      staleError.code = "AUTH_CHANGED";

      return Promise.reject(staleError);
    }

    //3. Xử lý tài khoản bị khóa hoặc vô hiệu hóa
    if (status === 403 && code === "ACCOUNT_INACTIVE") {
      if (sentToken && sessionStorage.getItem("token") === sentToken) {
        sessionStorage.removeItem("token");

        window.dispatchEvent(new Event("craftroots:account-inactive"));
      }

      return Promise.reject(error);
    }

    //4. Chỉ refresh khi Access Token hết hạn
    //4. Chỉ refresh khi Access Token hết hạn
    if (shouldRefresh) {
      originalRequest._retry = true;

      try {
        const newToken = await refreshAccessToken(sentToken);

        originalRequest.headers.Authorization = `Bearer ${newToken}`;

        // Gửi lại request ban đầu
        return api(originalRequest);
      } catch (refreshError) {
        if (
          refreshError.status === 401 &&
          sessionStorage.getItem("token") === sentToken
        ) {
          notifySessionInvalidated(refreshError.code || "SESSION_INVALIDATED");
        }

        return Promise.reject(refreshError);
      }
    }

    //5. Xử lý các lỗi 401 không thể khôi phục bằng refresh
    if (
      status === 401 &&
      originalRequest?.requiresAuth &&
      sentToken &&
      sessionStorage.getItem("token") === sentToken
    ) {
      notifySessionInvalidated(code || "SESSION_INVALIDATED");
    }
    //6. Chuẩn hóa lỗi để React xử lý
    error.status = status ?? error.status;
    error.code = code ?? error.code;
    error.message = error.response?.data?.message || error.message;

    return Promise.reject(error);
  },
);
export default api;
