// Dữ liệu lỗi độc lập với ngôn ngữ, dùng cho Fetch và Axios.
export function createApiError(data = {}, status, fallback = "Request failed") {
  const error = new Error(typeof data?.message === "string" ? data.message : fallback);
  error.status = status;
  error.code = typeof data?.code === "string" ? data.code : undefined;
  error.params = data?.params;
  error.fieldErrors = data?.errorDetails;
  return error;
}

// Giữ nguyên AxiosError, config, response và các điều kiện refresh token.
export function normalizeApiError(error) {
  if (!error || typeof error !== "object") return error;
  const data = error.response?.data;
  error.status = error.response?.status ?? error.status;
  error.code = data?.code ?? error.code;
  error.params = data?.params ?? error.params;
  error.fieldErrors = data?.errorDetails ?? error.fieldErrors;
  if (typeof data?.message === "string") error.message = data.message;
  return error;
}

// Chỉ bao quanh fetch và đọc JSON; không thay đổi credentials hoặc request body.
export async function fetchAuth(url, options) {
  try {
    return await fetch(url, options);
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw createApiError({ code: "NETWORK_ERROR" }, undefined, "Unable to connect to the server");
  }
}

export async function readApiJson(response) {
  try {
    return await response.json();
  } catch {
    throw createApiError({ code: response.ok ? "INVALID_RESPONSE" : undefined }, response.status);
  }
}
