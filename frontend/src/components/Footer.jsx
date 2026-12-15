import StableText from "./StableText";
import { useTranslation } from "react-i18next";
// FOOTER DÙNG CHUNG
// Hiển thị thông tin cuối trang, liên hệ và các liên kết cần thiết.
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getPortalNavigation } from '../utils/portalNavigation';
import { FOOTER_SCROLL_STATE } from './motion/NavigationScroll';
import BrandLogo from './BrandLogo';
import './Footer.css';

export default function Footer() {
  const { t } = useTranslation(["footer", "common"]);
  const { user, checkingAuth, authError } = useAuth();
  const { homePath, villagePath, craftPath, artifactPath, contactPath, accountLinks } = getPortalNavigation(user?.role);

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand-col">
          <Link state={FOOTER_SCROLL_STATE} to={homePath} className="footer-logo-badge" aria-label={t("common:brandHome")}>
            <BrandLogo variant="footer" />
          </Link>
          <p className="footer-desc">
            <StableText t={t} id="description" />
          </p>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading"><StableText t={t} id="explore" /></h4>
          <ul className="footer-links">
            <li><Link state={FOOTER_SCROLL_STATE} to={craftPath}><StableText t={t} id="crafts" /></Link></li>
            <li><Link state={FOOTER_SCROLL_STATE} to={villagePath}><StableText t={t} id="villages" /></Link></li>
            <li><Link state={FOOTER_SCROLL_STATE} to={artifactPath}><StableText t={t} id="artifacts" /></Link></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading"><StableText t={t} id="connect" /></h4>
          <ul className="footer-links">
            {!checkingAuth && !authError && accountLinks.map(({ key, to }) => (
              <li key={key}><Link state={FOOTER_SCROLL_STATE} to={to}><StableText t={t} id={`common:accountLinks.${key}`} /></Link></li>
            ))}
            <li><Link state={FOOTER_SCROLL_STATE} to={contactPath}><StableText t={t} id="contact" /></Link></li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container">
          <p><StableText t={t} id="copyright" /></p>
        </div>
      </div>
    </footer>
  );
}
