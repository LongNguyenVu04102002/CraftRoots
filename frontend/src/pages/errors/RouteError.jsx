import { useLayoutEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { House, Mail, ShieldAlert, Compass } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getPortalNavigation } from "../../utils/portalNavigation";
import { IMMEDIATE_SCROLL_STATE, scrollToPageTop } from "../../components/motion/NavigationScroll";
import "./RouteError.css";

export default function RouteError({ status = 404 }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { homePath } = getPortalNavigation(user?.role);
  const forbidden = status === 403;
  const Icon = forbidden ? ShieldAlert : Compass;
  useLayoutEffect(() => { scrollToPageTop("instant"); }, [status, pathname]);

  return (
    <section className="route-error-page container" aria-labelledby="route-error-title">
      <div className="route-error-card">
        <span className="route-error-eyebrow">CRAFTROOTS · TINH HOA ĐẤT TRỜI VIỆT</span>
        <div className="route-error-icon" aria-hidden="true"><Icon size={32} /></div>
        <span className="route-error-code" aria-hidden="true">{status}</span>
        <h1 id="route-error-title">{forbidden ? "Bạn không có quyền truy cập" : "Không tìm thấy trang"}</h1>
        <p>{forbidden
          ? "Tài khoản hiện tại không có quyền sử dụng chức năng này. Bạn có thể quay về trang chủ hoặc liên hệ quản trị viên để được hỗ trợ."
          : "Đường dẫn có thể không chính xác, đã thay đổi hoặc không còn tồn tại. Hãy quay về trang chủ để tiếp tục khám phá CraftRoots."}</p>
        <div className="route-error-actions">
          <Link className="route-error-primary" to={homePath} state={IMMEDIATE_SCROLL_STATE}><House size={18} /> Về trang chủ</Link>
          <Link className="route-error-secondary" to="/contact" state={IMMEDIATE_SCROLL_STATE}><Mail size={18} /> Liên hệ hỗ trợ</Link>
        </div>
      </div>
    </section>
  );
}
