//Ngăn người đã đăng nhập truy cập Login/Register
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const GuestRoute = () => {
  const { user, checkingAuth, authError } = useAuth();

  // 1. Chờ kiểm tra phiên đăng nhập
  if (checkingAuth) {
    return <p>Đang kiểm tra đăng nhập...</p>;
  }

  // 2. Lỗi xác thực
  if (authError) {
    return <p>Không thể xác thực: {authError}</p>;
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
