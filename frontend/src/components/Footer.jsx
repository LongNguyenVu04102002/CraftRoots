// FOOTER DÙNG CHUNG
// Hiển thị thông tin cuối trang, liên hệ và các liên kết cần thiết.
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getPortalNavigation } from '../utils/portalNavigation';
import { FOOTER_SCROLL_STATE } from './motion/NavigationScroll';
import footerLogo from '../assets/images/Logo_footer_dark.png';
import './Footer.css';

export default function Footer() {
  const { user, checkingAuth, authError } = useAuth();
  const { homePath, villagePath, accountLinks } = getPortalNavigation(user?.role);

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand-col">
          <Link state={FOOTER_SCROLL_STATE} to={homePath} className="footer-logo-badge" aria-label="CraftRoots Trang chủ">
            <img
              src={footerLogo}
              alt="CraftRoots - Tinh hoa đất trời Việt"
              className="footer-logo-img"
            />
          </Link>
          <p className="footer-desc">
            Cổng thông tin số khám phá, kết nối và bảo tồn tinh hoa các làng nghề thủ công truyền thống Việt Nam.
          </p>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading">Khám phá</h4>
          <ul className="footer-links">
            <li><Link state={FOOTER_SCROLL_STATE} to="/crafts">Danh mục nghề thủ công</Link></li>
            <li><Link state={FOOTER_SCROLL_STATE} to={villagePath}>Bản đồ làng nghề truyền thống</Link></li>
            <li><Link state={FOOTER_SCROLL_STATE} to="/artifacts">Không gian trưng bày hiện vật</Link></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading">Kết nối & Đóng góp</h4>
          <ul className="footer-links">
            {!checkingAuth && !authError && accountLinks.map(({ key, label, to }) => (
              <li key={key}><Link state={FOOTER_SCROLL_STATE} to={to}>{label}</Link></li>
            ))}
            <li><Link state={FOOTER_SCROLL_STATE} to="/contact">Gửi phản hồi / Liên hệ</Link></li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container">
          <p>© 2026 CraftRoots Portal — Tinh Hoa Đất Trời Việt. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
