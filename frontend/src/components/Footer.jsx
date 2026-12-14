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
  const { homePath, villagePath, accountLinks } = getPortalNavigation(user?.role);

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand-col">
          <Link state={FOOTER_SCROLL_STATE} to={homePath} className="footer-logo-badge" aria-label={t("common:brandHome")}>
            <BrandLogo variant="footer" />
          </Link>
          <p className="footer-desc">
            {t("description")}
          </p>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading">{t("explore")}</h4>
          <ul className="footer-links">
            <li><Link state={FOOTER_SCROLL_STATE} to="/crafts">{t("crafts")}</Link></li>
            <li><Link state={FOOTER_SCROLL_STATE} to={villagePath}>{t("villages")}</Link></li>
            <li><Link state={FOOTER_SCROLL_STATE} to="/artifacts">{t("artifacts")}</Link></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4 className="footer-heading">{t("connect")}</h4>
          <ul className="footer-links">
            {!checkingAuth && !authError && accountLinks.map(({ key, to }) => (
              <li key={key}><Link state={FOOTER_SCROLL_STATE} to={to}>{t(`common:accountLinks.${key}`)}</Link></li>
            ))}
            <li><Link state={FOOTER_SCROLL_STATE} to="/contact">{t("contact")}</Link></li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container">
          <p>{t("copyright")}</p>
        </div>
      </div>
    </footer>
  );
}
