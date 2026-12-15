import i18n from "i18next";
import { initReactI18next } from "react-i18next";

// Tiếng Việt
import viCommon from "./locales/vi/common.json";
import viRouteError from "./locales/vi/routeError.json";
import viNavbar from "./locales/vi/navbar.json";
import viFooter from "./locales/vi/footer.json";
import viAuth from "./locales/vi/auth.json";
import viProfile from "./locales/vi/profile.json";
import viFavorites from "./locales/vi/favorites.json";
import viPublic from "./locales/vi/public.json";
import viAdmin from "./locales/vi/admin.json";
import viArtisan from "./locales/vi/artisan.json";
// Tiếng Anh
import enCommon from "./locales/en/common.json";
import enRouteError from "./locales/en/routeError.json";
import enNavbar from "./locales/en/navbar.json";
import enFooter from "./locales/en/footer.json";
import enAuth from "./locales/en/auth.json";
import enProfile from "./locales/en/profile.json";
import enFavorites from "./locales/en/favorites.json";
import enPublic from "./locales/en/public.json";
import enAdmin from "./locales/en/admin.json";
import enArtisan from "./locales/en/artisan.json";
import viErrors from "./locales/vi/errors.json";
import enErrors from "./locales/en/errors.json";
//I. TÀI NGUYÊN NGÔN NGỮ
const resources = {
  vi: {
    //translation là namespace mặc định của i18next chứa nội dung dịch
    common: viCommon,
    routeError: viRouteError,
    navbar: viNavbar,
    footer: viFooter,
    auth: viAuth,
    profile: viProfile,
    favorites: viFavorites,
    public: viPublic,
    admin: viAdmin,
    artisan: viArtisan,
    errors: viErrors,
  },
  en: {
    common: enCommon,
    routeError: enRouteError,
    navbar: enNavbar,
    footer: enFooter,
    auth: enAuth,
    profile: enProfile,
    favorites: enFavorites,
    public: enPublic,
    admin: enAdmin,
    artisan: enArtisan,
    errors: enErrors,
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
  ns: ["common", "routeError", "navbar", "footer", "auth", "profile", "favorites", "public", "admin", "artisan", "errors"],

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
  document.documentElement.lang = language;
});

// Đồng bộ thuộc tính lang khi khởi tạo, không phụ thuộc vào lần bấm nút đầu tiên.
document.documentElement.lang = i18n.resolvedLanguage || i18n.language || "vi";

export default i18n;
