import { useLayoutEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { House, Mail, ShieldAlert, Compass } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getPortalNavigation } from "../../utils/portalNavigation";
import {
  IMMEDIATE_SCROLL_STATE,
  scrollToPageTop,
} from "../../components/motion/NavigationScroll";
import "./RouteError.css";
import { useTranslation } from "react-i18next";

export default function RouteError({ status = 404 }) {
  const { user } = useAuth();

  //Lấy hàm dịch và đối tượng quản lý ngôn ngữ
  const { t, i18n } = useTranslation(["routeError", "common"]);
  const { pathname } = useLocation();
  const { homePath } = getPortalNavigation(user?.role);
  const forbidden = status === 403;
  const Icon = forbidden ? ShieldAlert : Compass;
  useLayoutEffect(() => {
    scrollToPageTop("instant");
  }, [status, pathname]);

  return (
    <section
      className="route-error-page container"
      aria-labelledby="route-error-title"
      lang={i18n.resolvedLanguage}
    >
      <div className="route-error-card">
        <span className="route-error-eyebrow">{t("eyebrow")}</span>
        <div className="route-error-icon" aria-hidden="true">
          <Icon size={32} />
        </div>
        <span className="route-error-code" aria-hidden="true">
          {status}
        </span>
        <h1 id="route-error-title">
          {forbidden ? t("forbidden.title") : t("notFound.title")}
        </h1>
        <p>
          {forbidden ? t("forbidden.description") : t("notFound.description")}
        </p>
        <div className="route-error-actions">
          <Link
            className="route-error-primary"
            to={homePath}
            state={IMMEDIATE_SCROLL_STATE}
          >
            <House size={18} /> {t("common:backHome")}
          </Link>
          <Link
            className="route-error-secondary"
            to="/contact"
            state={IMMEDIATE_SCROLL_STATE}
          >
            <Mail size={18} /> {t("common:contactSupport")}
          </Link>
        </div>
      </div>
    </section>
  );
}
