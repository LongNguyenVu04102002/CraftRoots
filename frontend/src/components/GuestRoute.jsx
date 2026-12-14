import { useTranslation } from "react-i18next";
//Ngăn người đã đăng nhập truy cập Login/Register
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const GuestRoute = () => {
  const { t } = useTranslation("common");
  const { user, checkingAuth, authError } = useAuth();

  // 1. Chờ kiểm tra phiên đăng nhập
  if (checkingAuth) {
    return <p>{t("access.checkingAuth")}</p>;
  }

  // 2. Lỗi xác thực
  if (authError) {
    return <p>{t("access.authFailed", { error: authError })}</p>;
  }

  // 3. Nếu đã đăng nhập thì chuyển hướng theo Role
  if (user) {
    const destination =
      user.role === "ADMIN"
        ? "/admin"
        : user.role === "ARTISAN"
          ? "/artisan"
          : "/user";

    return <Navigate to={destination} replace />;
  }

  // 4. Chưa đăng nhập thì cho phép truy cập
  return <Outlet />;
};

export default GuestRoute;
