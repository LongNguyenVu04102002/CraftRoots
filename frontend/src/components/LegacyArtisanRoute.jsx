import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { getLegacyArtisanDestination } from "../utils/portalNavigation";
import { IMMEDIATE_SCROLL_STATE } from "./motion/NavigationScroll";

export default function LegacyArtisanRoute() {
  const { user, checkingAuth, authError } = useAuth();
  if (checkingAuth) return <p className="container" role="status">Đang kiểm tra đăng nhập...</p>;
  if (authError) return <p className="container" role="alert">Không thể xác thực: {authError}</p>;
  return <Navigate to={getLegacyArtisanDestination(user?.role)} replace state={IMMEDIATE_SCROLL_STATE} />;
}
