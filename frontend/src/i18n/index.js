import i18n from "i18next";
import { initReactI18next } from "react-i18next";

// Tiếng Việt
import viCommon from "./locales/vi/common.json";
import viRouteError from "./locales/vi/routeError.json";
import viNavbar from "./locales/vi/navbar.json";
import viFooter from "./locales/vi/footer.json";
// Tiếng Anh
import enCommon from "./locales/en/common.json";
import enRouteError from "./locales/en/routeError.json";
import enNavbar from "./locales/en/navbar.json";
import enFooter from "./locales/en/footer.json";
//I. TÀI NGUYÊN NGÔN NGỮ
const resources = {
  vi: {
    //translation là namespace mặc định của i18next chứa nội dung dịch
    common: viCommon,
    routeError: viRouteError,
    navbar: viNavbar,
    footer: viFooter,
  },
  en: {
    common: enCommon,
    routeError: enRouteError,
    navbar: enNavbar,
    footer: enFooter,
  },
};

//II. KHỞI TẠO I18NEXT
i18n.use(initReactI18next).init({
  resources,
  //Ngôn ngữ mặc định
  lng: localStorage.getItem("craftroots_language") || "vi",

  // Ngôn ngữ dự phòng khi thiếu bản dịch
  fallbackLng: "vi",
  //Danh sách ngôn ngữ được hỗ trợ
  supportedLngs: ["vi", "en"],

  // Danh sách Namespace
  ns: ["common", "routeError", "navbar", "footer"],

  // Namespace mặc định => t("login"); = t("common:login"); giúp cú pháp ngắn gọn hơn
  //ns mặc định toàn cục nếu khai báo ns mặc định cục bộ sẽ đè lên cái này
  defaultNS: "common",

  interpolation: {
    //ko escape thêm nội dung nội suy vì React đã xử lý việc escape văn bản
    escapeValue: false,
  },
});

//III. LƯU NGÔN NGỮ KHI THAY ĐỔI
i18n.on("languageChanged", (language) => {
  localStorage.setItem("craftroots_language", language);
});

export default i18n;
