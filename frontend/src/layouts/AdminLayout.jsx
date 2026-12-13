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
import "../styles/admin.css";
import BackToTop from "../components/motion/BackToTop";
import usePageTransition from "../components/motion/usePageTransition";

import ResponsiveDrawer, { useMobileNavigation } from "../components/responsive/ResponsiveDrawer";

export default function AdminLayout() {
  const navigate = useNavigate();
  const { pathname, key } = useLocation();
  const mobile = useMobileNavigation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [key, mobile]);
  // Dashboard đã có entrance riêng; bỏ qua route biểu mẫu để tránh chồng hiệu ứng modal.
  const pageRef = usePageTransition({ skip: pathname === "/admin" || /\/(create|update)\/?$/.test(pathname) });
  const { user, logout } = useAuth();

  const avatarSrc = user?.avatarUrl
    ? new URL(user.avatarUrl, "http://localhost:5000").href
    : null;

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  // Xử lý đăng xuất tài khoản Admin
  const handleLogout = async () => {
    if (loggingOut) return;

    try {
      setLoggingOut(true);
      setLogoutError("");

      await logout();

      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(error.message || "Đăng xuất thất bại");
    } finally {
      setLoggingOut(false);
    }
  };

  const sidebar = (
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <Link to="/adminuser">
          <BrandLogo variant="dark" />
        </Link>
        <span>Hệ thống Quản trị</span>
      </div>

      <nav className="admin-menu" aria-label="Điều hướng quản trị" onClick={(event) => { if (event.target.closest("a")) setMenuOpen(false); }}>
        <div className="admin-menu-label">Hệ thống</div>

        <NavLink to="/admin" end>
          <LayoutDashboard size={17} /> Tổng quan
        </NavLink>

        <div className="admin-menu-label">Quản lý di sản</div>

        <NavLink to="/admin/regions">
          <Map size={17} /> Vùng miền
        </NavLink>

        <NavLink to="/admin/villages">
          <MapPin size={17} /> Làng nghề
        </NavLink>

        <NavLink to="/admin/crafts">
          <Hammer size={17} /> Nghề thủ công
        </NavLink>

        <NavLink to="/admin/artifacts">
          <Package size={17} /> Hiện vật
        </NavLink>

        <div className="admin-menu-label">Quản lý cộng đồng</div>

        <NavLink to="/admin/contributions">
          <ClipboardCheck size={17} />
          Kiểm duyệt đóng góp
        </NavLink>

        <NavLink to="/admin/users">
          <Users size={17} /> Người dùng
        </NavLink>

        <NavLink to="/admin/artisan-applications">
          <ClipboardCheck size={17} /> Đơn nghệ nhân
        </NavLink>

        <NavLink to="/admin/artisans">
          <ClipboardCheck size={17} /> Hồ sơ nghệ nhân
        </NavLink>

        <NavLink to="/admin/contacts">
          <Mail size={17} /> Liên hệ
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
            <span>Quản trị viên</span>
          </div>
          <ThemeToggle />
        </div>

        <Link to="/adminuser" className="admin-back-link">
          <ArrowLeft size={16} /> Về cổng công khai
        </Link>

        <button
          type="button"
          className="admin-logout-btn"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          <LogOut size={16} />
          {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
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
              <button type="button" className="cr-mobile-menu-button" aria-label="Mở menu quản trị" aria-expanded={menuOpen} aria-controls="cr-admin-drawer" onClick={() => setMenuOpen(true)}><Menu size={24} /></button>
              <Link to="/admin" className="cr-admin-mobile-title">CraftRoots · Quản trị</Link>
              <span className="admin-account-avatar">{avatarSrc ? <img src={avatarSrc} alt="Avatar" /> : <User size={20} />}</span>
            </header>
            <ResponsiveDrawer id="cr-admin-drawer" title="Quản trị CraftRoots" open={menuOpen} onClose={() => setMenuOpen(false)} variant="admin">{sidebar}</ResponsiveDrawer>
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
