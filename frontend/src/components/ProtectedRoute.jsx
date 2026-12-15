import { useTranslation } from "react-i18next";
//Ngăn khách truy cập trang yêu cầu đăng nhập
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import RevokedArtisanRedirect from "./RevokedArtisanRedirect";

const ProtectedRoute = ({ allowedRoles = [], redirectRevokedArtisan = false }) => {
  const { t } = useTranslation("common");
  // Nhận trạng thái xác thực từ Context
  const { user, setUser, checkingAuth, authError } = useAuth();

  // 1. Đang kiểm tra phiên đăng nhập
  if (checkingAuth) {
    return <p>{t("access.checkingAuth")}</p>;
  }

  // 2. Lỗi mạng hoặc lỗi server
  if (authError) {
    return <p>{t("access.authFailed", { error: authError })}</p>;
  }

  // 3. Chưa đăng nhập
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // 4. Không đủ quyền truy cập
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    if (redirectRevokedArtisan && user.role === "USER" && allowedRoles.includes("ARTISAN")) {
      return <RevokedArtisanRedirect key={user._id ?? user.id} />;
    }
    return <Navigate to="/403" replace />;
  }

  // 5. Cho phép truy cập trang con
  return <Outlet context={{ user, setUser }} />;
};

export default ProtectedRoute;
