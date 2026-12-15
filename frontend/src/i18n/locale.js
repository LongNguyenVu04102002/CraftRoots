import i18n from "./index";

// Định dạng địa phương, không đổi dữ liệu gốc hay múi giờ nghiệp vụ.
export const getLocale = () => i18n.resolvedLanguage === "en" ? "en-GB" : "vi-VN";
