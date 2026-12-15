import { apiErrorInfo, useApiErrorState } from "../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../i18n/index.js";
// BỐ CỤC TRANG QUẢN TRỊ
// Bao gồm menu Admin, thanh tiêu đề và khu vực nội dung quản trị.
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

import {
  User,
  LayoutDashboard,
  MapPin,
  Map,
  Hammer,
  ArrowLeft,
  LogOut,
  Package,
  Users,
  ClipboardCheck,
  Mail,
  Menu,
} from "lucide-react";

import BrandLogo from "../components/BrandLogo";
import { ToastProvider } from "../contexts/ToastContext";
import ThemeToggle from "../components/ThemeToggle";
import LanguageSwitcher from "../components/LanguageSwitcher";
import "../styles/admin.css";
import BackToTop from "../components/motion/BackToTop";
import { SMOOTH_SCROLL_STATE } from "../components/motion/NavigationScroll";
import usePageTransition from "../components/motion/usePageTransition";

import ResponsiveDrawer, { useMobileNavigation } from "../components/responsive/ResponsiveDrawer";

export default function AdminLayout() {
  const { t: tUI } = useTranslation(["admin", "common", "auth", "navbar"]);

  const navigate = useNavigate();
  const { pathname, key } = useLocation();
  const mobile = useMobileNavigation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [key, mobile]);
  // Dashboard đã có entrance riêng; bỏ qua route biểu mẫu để tránh chồng hiệu ứng modal.
  const pageRef = usePageTransition({ skip: pathname === "/admin/dashboard" || /\/(create|update)\/?$/.test(pathname) });
  const { user, logout } = useAuth();

  const avatarSrc = user?.avatarUrl
    ? new URL(user.avatarUrl, "http://localhost:5000").href
    : null;

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useApiErrorState("");

  // Xử lý đăng xuất tài khoản Admin
  const handleLogout = async () => {
    if (loggingOut) return;

    try {
      setLoggingOut(true);
      setLogoutError("");

      await logout();

      navigate("/", { replace: true, state: SMOOTH_SCROLL_STATE });
    } catch (error) {
      setLogoutError(apiErrorInfo(error, "", "navbar:logoutFailed"));
    } finally {
      setLoggingOut(false);
    }
  };

  const sidebar = (
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <Link state={SMOOTH_SCROLL_STATE} to="/">
          <BrandLogo variant="dark" />
        </Link>
        <span>{tUI("admin:adminLayout.administrationSystem")}</span>
      </div>

      <nav className="admin-menu" aria-label={tUI("admin:adminLayout.adminNavigation")} onClick={(event) => { if (event.target.closest("a")) setMenuOpen(false); }}>
        <div className="admin-menu-label">{tUI("admin:adminLayout.system")}</div>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/dashboard" end>
          <LayoutDashboard size={17} />{" "}{tUI("admin:adminLayout.overview")}
        </NavLink>

        <div className="admin-menu-label">{tUI("admin:adminLayout.heritageManagement")}</div>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/regions">
          <Map size={17} />{" "}{tUI("admin:dashboardSections.regions")}
        </NavLink>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/villages">
          <MapPin size={17} />{" "}{tUI("navbar:villages")}
        </NavLink>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/crafts">
          <Hammer size={17} />{" "}{tUI("navbar:crafts")}
        </NavLink>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/artifacts">
          <Package size={17} />{" "}{tUI("navbar:artifacts")}
        </NavLink>

        <div className="admin-menu-label">{tUI("admin:adminLayout.communityManagement")}</div>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/contributions">
          <ClipboardCheck size={17} />
          {tUI("admin:adminLayout.contributionModeration")}
        </NavLink>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/users">
          <Users size={17} />{" "}{tUI("common:roles.USER")}
        </NavLink>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/artisan-applications">
          <ClipboardCheck size={17} />{" "}{tUI("admin:dashboardSections.artisanApplications")}
        </NavLink>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/artisans">
          <ClipboardCheck size={17} />{" "}{tUI("common:accountLinks.artisan-profile")}
        </NavLink>

        <NavLink state={SMOOTH_SCROLL_STATE} to="/admin/contacts">
          <Mail size={17} />{" "}{tUI("navbar:contact")}
        </NavLink>
      </nav>

      <div className="admin-sidebar-footer">
        <div className="admin-account">
          <div className="admin-account-avatar">
            {avatarSrc ? (
              <img src={avatarSrc} alt="Avatar" />
            ) : (
              <User size={20} />
            )}
          </div>

          <div className="admin-account-info">
            <strong>{user?.fullName || "Admin"}</strong>
            <span>{tUI("common:roles.ADMIN")}</span>
          </div>
          <ThemeToggle />
        </div>
        <div className="admin-language-control"><LanguageSwitcher /></div>

        <Link state={SMOOTH_SCROLL_STATE} to="/" className="admin-back-link">
          <ArrowLeft size={16} />{" "}{tUI("admin:adminLayout.backToPublicPortal")}
        </Link>

        <button
          type="button"
          className="admin-logout-btn"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          <LogOut size={16} />
          {loggingOut ? tUI("admin:adminLayout.loggingOut") : tUI("common:logout")}
        </button>

        {logoutError && (
          <p className="admin-logout-error" role="alert">
            {logoutError}
          </p>
        )}
      </div>
    </aside>
  );

  return (
    <ToastProvider>
      <div className="admin-shell">
        {mobile ? (
          <>
            <header className="cr-admin-mobile-topbar">
              <button type="button" className="cr-mobile-menu-button" aria-label={tUI("admin:adminLayout.openAdminMenu")} aria-expanded={menuOpen} aria-controls="cr-admin-drawer" onClick={() => setMenuOpen(true)}><Menu size={24} /></button>
              <Link state={SMOOTH_SCROLL_STATE} to="/admin/dashboard" className="cr-admin-mobile-title">{tUI("admin:adminLayout.craftrootsAdministration")}</Link>
              <span className="admin-account-avatar">{avatarSrc ? <img src={avatarSrc} alt="Avatar" /> : <User size={20} />}</span>
            </header>
            <ResponsiveDrawer id="cr-admin-drawer" title={tUI("admin:adminLayout.craftrootsAdministration_b33e7")} titleTo="/admin/dashboard" open={menuOpen} onClose={() => setMenuOpen(false)} variant="admin">{sidebar}</ResponsiveDrawer>
          </>
        ) : sidebar}

        <div className="admin-main" ref={pageRef}>
          <Outlet />
        </div>
        <BackToTop admin />
      </div>
    </ToastProvider>
  );
}
