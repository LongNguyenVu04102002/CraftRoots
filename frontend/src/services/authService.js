import { createApiError, fetchAuth, readApiJson } from "./apiError";

const API_URL = "http://localhost:5000/api/auth";

// Quản lý request refresh đang thực hiện
let refreshInFlight = null;

// Ghi nhớ lần refresh thành công gần nhất
let lastRefresh = null;
//1.Gọi API đăng nhập
const loginUser = async (email, password, rememberMe = false) => {
  const response = await fetchAuth(`${API_URL}/login`, {
    method: "POST",
    credentials: "include", //cho phép trình duyệt nhận và gửi cookie trong request khác origin
    //VD localhost:5173 và backend ở localhost:5000, khi server cấu hình CORS phù hợp
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      //chuyển object JS thành chuỗi JSON
      email,
      password,
      rememberMe,
    }),
  });
  const result = await readApiJson(response); // đọc và chuyển chuỗi JSON thành object JS
  if (!response.ok) {
    throw createApiError(result, response.status, "Đăng nhập thất bại");
  }
  return result.data; // chính là bên backend user và token cho component React sử dụng
};

//2. Gọi API đăng ký
const registerUser = async (values) => {
  const response = await fetchAuth(`${API_URL}/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(values),
  });
  const result = await readApiJson(response);
  if (!response.ok) {
    //backend sẽ trả về lỗi VD 400,409,500 ném lỗi về catch trong Register.jsx
    throw createApiError(result, response.status, "Đăng ký thất bại");
  }

  return result.data.user;
};

//3. Làm mới Access Token
const requestNewAccessToken = async (
  oldToken = sessionStorage.getItem("token"),
) => {
  // Không refresh nếu phiên trong tab đã thay đổi
  if (sessionStorage.getItem("token") !== oldToken) {
    const error = new Error("Phiên đăng nhập đã thay đổi");
    error.status = 409;
    error.code = "AUTH_CHANGED";
    throw error;
  }

  const response = await fetchAuth(`${API_URL}/refresh`, {
    method: "POST",
    credentials: "include",
    headers: oldToken ? { Authorization: `Bearer ${oldToken}` } : {},
  });

  const result = await readApiJson(response);

  if (!response.ok || !result.data?.token) {
    throw createApiError(result, response.status, "Không thể làm mới Access Token");
  }

  // Kiểm tra lại trước khi lưu Access Token mới
  if (sessionStorage.getItem("token") !== oldToken) {
    const error = new Error("Phiên đăng nhập đã thay đổi");
    error.status = 409;
    error.code = "AUTH_CHANGED";
    throw error;
  }

  const newToken = result.data.token;
  sessionStorage.setItem("token", newToken);

  // Ghi nhớ token cũ đã được thay bằng token nào
  lastRefresh = {
    oldToken,
    newToken,
  };

  return newToken;
};

// Điều phối việc làm mới Access Token bằng Single Flight
const refreshAccessToken = async (
  oldToken = sessionStorage.getItem("token"),
) => {
  const currentToken = sessionStorage.getItem("token");

  // 1. Kiểm tra Access Token đã thay đổi hay chưa
  if (currentToken !== oldToken) {
    // Token cũ vừa được refresh thành công
    if (
      oldToken &&
      lastRefresh?.oldToken === oldToken &&
      lastRefresh.newToken === currentToken
    ) {
      return currentToken;
    }

    // Token thay đổi do chuyển phiên đăng nhập
    const error = new Error("Phiên đăng nhập đã thay đổi");
    error.status = 409;
    error.code = "AUTH_CHANGED";

    throw error;
  }

  // 2. Nếu token này đang được refresh thì chờ chung Promise
  if (refreshInFlight?.oldToken === oldToken) {
    return refreshInFlight.promise;
  }

  // 3. Tạo thông tin request refresh mới
  const flight = {
    oldToken,
    promise: null,
  };

  // 4. Thực sự gọi Backend
  flight.promise = requestNewAccessToken(oldToken).finally(() => {
    // Chỉ dọn dẹp nếu đây vẫn là request đang được quản lý
    if (refreshInFlight === flight) {
      refreshInFlight = null;
    }
  });

  // 5. Lưu lại để các request khác sử dụng chung
  refreshInFlight = flight;

  return flight.promise;
};

//4. Gọi API đăng xuất
const logoutUser = async (token = sessionStorage.getItem("token")) => {
  const response = await fetchAuth(`${API_URL}/logout`, {
    method: "POST",
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  const result = await readApiJson(response);

  if (!response.ok) {
    throw createApiError(result, response.status, "Đăng xuất thất bại");
  }

  return result;
};

//5. Gọi API quên mật khẩu
const forgotPassword = async (email) => {
  const response = await fetchAuth(`${API_URL}/forgot-password`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      email,
    }),
  });

  const result = await readApiJson(response);

  if (!response.ok) {
    throw createApiError(result, response.status, "Không thể gửi yêu cầu đặt lại mật khẩu");
  }

  return result;
};
// Kiểm tra link trước khi hiển thị form, không gửi cookie xác thực.
const verifyResetToken = async (token, signal) => {
  const response = await fetchAuth(`${API_URL}/verify-reset-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
    signal,
    cache: "no-store",
  });
  const result = await readApiJson(response);
  if (!response.ok || result?.success !== true) {
    throw createApiError(result, response.status, "Không thể kiểm tra đường dẫn");
  }
  return result;
};
//6. Gọi API đặt lại mật khẩu
const resetPassword = async (values) => {
  const response = await fetchAuth(`${API_URL}/reset-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(values),
  });

  const result = await readApiJson(response);

  if (!response.ok) {
    throw createApiError(result, response.status, "Đặt lại mật khẩu thất bại");
  }

  return result;
};

export {
  loginUser,
  registerUser,
  refreshAccessToken,
  logoutUser,
  forgotPassword,
  resetPassword,
  verifyResetToken,
};
