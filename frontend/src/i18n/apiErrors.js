import { useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "./index";

// Chỉ cho phép mã lỗi định danh; không đưa dữ liệu tùy ý vào key/options của i18next.
const safeCode = value => typeof value === "string" && /^[A-Z][A-Z0-9_]{0,100}$/.test(value);
const fieldIds = {"Tên": "name", "Slug": "slug", "Mô tả": "description", "Nguyên liệu": "materials", "Ảnh": "images", "Nguồn tư liệu": "sourceReferences", "Ảnh đại diện": "mainImage", "Tỉnh/thành phố": "province", "Xã/phường": "commune", "Địa chỉ": "address", "Lịch sử": "history", "Công cụ": "tools", "Ảnh bước": "stepImage", "Tên bước": "stepTitle", "Mô tả bước": "stepDescription", "Tên nghệ nhân": "artisanName", "Niên đại": "period", "Kích thước": "dimensions", "Ý nghĩa văn hóa": "culturalMeaning", "Kỹ thuật": "technique"};
const safeParams = value => Object.fromEntries(Object.entries(value && typeof value === "object" ? value : {}).filter(([key, item]) => /^[a-zA-Z][a-zA-Z0-9_]*$/.test(key) && ["min", "max", "count", "name", "craftCount", "childCount", "field", "id"].includes(key) && (typeof item === "string" || typeof item === "number")));

// Lưu thông tin lỗi và key dự phòng, KHÔNG lưu bản dịch đã tạo.
export function apiErrorInfo(error, fallback = "", fallbackKey = "") {
  const data = error?.response?.data;
  const code = data?.code ?? error?.code;
  const status = error?.response?.status ?? error?.status;
  return {
    apiError: true,
    code: safeCode(code) ? code : undefined,
    status,
    params: safeParams(data?.params ?? error?.params),
    message: typeof data?.message === "string" ? data.message : (typeof error?.message === "string" ? error.message : ""),
    fallback,
    fallbackKey,
    network: !status && (code === "ERR_NETWORK" || code === "ECONNABORTED" || code === "ETIMEDOUT"),
  };
}

// Dùng được cả ngoài React (toast) và khi render. Không hiển thị stack/raw server error.
export function translateApiError(error, fallback = "", fallbackKey = "") {
  if (!error) return "";
  if (typeof error === "string") return error;
  const info = error.apiError ? error : apiErrorInfo(error, fallback, fallbackKey);
  const lookup = code => safeCode(code) && i18n.exists(`errors:${code}`);
  if (lookup(info.code)) {
    const params = { ...info.params };
    if (typeof params.field === "string") {
      const field = Object.hasOwn(fieldIds, params.field) ? fieldIds[params.field] : params.field;
      const fieldCode = `FIELD_${field.toUpperCase()}`;
      if (lookup(fieldCode)) params.field = i18n.t(`errors:${fieldCode}`);
    }
    return i18n.t(`errors:${info.code}`, params);
  }
  if (info.network) return i18n.t("errors:NETWORK_ERROR");
  const httpCode = `HTTP_${info.status >= 500 ? 500 : info.status}`;
  if (lookup(httpCode)) return i18n.t(`errors:${httpCode}`);
  if (info.fallbackKey && i18n.exists(info.fallbackKey)) return i18n.t(info.fallbackKey);
  if (info.fallback) return info.fallback;
  return i18n.t("errors:REQUEST_FAILED");
}

// Giữ API giống useState cho state lỗi dạng chuỗi; dữ liệu lỗi được dịch lại khi render.
export function useApiErrorState(initial = "") {
  useTranslation("errors");
  const [value, setValue] = useState(initial);
  return [value && typeof value === "object" && value.apiError ? translateApiError(value) : value, setValue];
}
