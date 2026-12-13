import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { Dropdown, message as antdMessage } from "antd";
import ThemeToggle from "./ThemeToggle";
import {
  User,
  LogOut,
  ShieldCheck,
  ChevronDown,
  BadgeCheck,
  Menu,
  Heart,
} from "lucide-react";
import { useFavorites } from "../contexts/FavoriteContext";
import BrandLogo from "./BrandLogo";
import { useAuth } from "../contexts/AuthContext";
import { getPortalNavigation } from "../utils/portalNavigation";

import ResponsiveDrawer, {
  useMobileNavigation,
} from "./responsive/ResponsiveDrawer";

export default function Navbar() {
  const [message, messageHolder] = antdMessage.useMessage();
  const navigate = useNavigate();
  const location = useLocation();
  const mobile = useMobileNavigation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { favorites, allowed } = useFavorites();
  useEffect(() => setMenuOpen(false), [location.key, mobile]);

  // 1. Lấy thông tin đăng nhập dùng chung
  const { user, checkingAuth, logout } = useAuth();

  // 2. Xác định đường dẫn bằng role thật
  const role = user?.role;
  const roleName =
    role === "ADMIN"
      ? " Quản trị viên"
      : role === "ARTISAN"
        ? " Nghệ nhân "
        : " Người dùng ";

  // 3.Lấy fullName của user
  const displayName = user?.fullName || "Tài khoản";
  //tạo URL ảnh đại diện từ Backend
  const avatarSrc = user?.avatarUrl
    ? new URL(user.avatarUrl, "http://localhost:5000").href
    : null;

  const {
    homePath: basePath,
    villagePath,
    accountLinks,
  } = getPortalNavigation(role);

  // 3. Đăng xuất
  const handleLogout = async () => {
    try {
      await logout();

      navigate("/login", { replace: true });
    } catch (error) {
      message.error(error.message || "Đăng xuất thất bại");
    }
  };

  // 4. Menu tài khoản
  const userMenuItems = [
    {
      type: "group",

      // Phần thông tin tài khoản ở đầu Dropdown
      label: (
        <div className="navbar-menu-header">
          <span>VAI TRÒ</span>
          <strong>{roleName}</strong>
        </div>
      ),

      // Các mục hành động nằm bên dưới
      children: [
        ...accountLinks
          .filter(({ key }) => key !== "admin")
          .map(({ key, label }) => ({
            key,
            label,
            icon:
              key === "favorites" ? (
                <Heart size={16} />
              ) : key === "artisan-application" || key === "artisan-profile" ? (
                <BadgeCheck size={16} />
              ) : (
                <User size={16} />
              ),
          })),

        {
          type: "divider",
        },
        {
          key: "logout",
          label: "Đăng xuất",
          icon: <LogOut size={16} />,
          danger: true,
        },
      ],
    },
  ];

  const handleMenuClick = ({ key }) => {
    if (key === "logout") {
      handleLogout();
      return;
    }
    const item = accountLinks.find((link) => link.key === key);
    if (item) navigate(item.to);
  };

  return (
    <nav className="container navbar-inner" aria-label="Điều hướng chính">
      {messageHolder}
      <button
        type="button"
        className="cr-public-menu-toggle cr-mobile-menu-button"
        aria-label="Mở menu"
        aria-expanded={mobile && menuOpen}
        aria-controls="cr-public-drawer"
        onClick={() => setMenuOpen(true)}
      >
        <Menu size={24} />
      </button>
      {/* LOGO */}
      <Link to={basePath} className="brand" aria-label="CraftRoots Trang chủ">
        <BrandLogo />
      </Link>

      {/* CÁC LIÊN KẾT */}
      <div className="nav-links">
        <NavLink to={basePath} end>
          Trang chủ
        </NavLink>

        <NavLink to="/crafts">Nghề thủ công</NavLink>

        <NavLink to={villagePath}>Làng nghề</NavLink>

        <NavLink to="/artifacts">Hiện vật</NavLink>

        <NavLink to="/contact">Liên hệ</NavLink>
      </div>

      {/* TÀI KHOẢN */}
      <div className="nav-actions">
        {!mobile && <ThemeToggle />}
        {allowed && (
          <Link
            to="/favorites"
            className="btn-outline favorite-nav"
            aria-label={`Yêu thích, ${favorites.length} nội dung`}
            title="Danh sách yêu thích"
          >
            <span className="favorite-nav-icon">
              <Heart size={18} strokeWidth={2.1} />
            </span>

            {favorites.length > 0 && (
              <span className="favorite-nav-count">{favorites.length}</span>
            )}
          </Link>
        )}
        {role === "ADMIN" && (
          <Link to="/admin" className="btn-badge-admin">
            <ShieldCheck size={15} />
            Quản trị
          </Link>
        )}

        {!checkingAuth &&
          (user ? (
            <Dropdown
              menu={{
                items: userMenuItems,
                onClick: handleMenuClick,
              }}
              trigger={["click"]}
              placement="bottomRight"
            >
              <button
                type="button"
                className="btn-outline cr-account-trigger"
                aria-label={`Tài khoản ${displayName}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  cursor: "pointer",
                }}
              >
                {avatarSrc ? (
                  <img src={avatarSrc} alt="Avatar" className="navbar-avatar" />
                ) : (
                  <User size={18} />
                )}

                <span className="navbar-user-name">{displayName}</span>

                <ChevronDown size={14} />
              </button>
            </Dropdown>
          ) : (
            <Link to="/login" className="btn-outline nav-login-link">
              Đăng nhập
            </Link>
          ))}
      </div>
      {mobile && (
        <ResponsiveDrawer
          id="cr-public-drawer"
          title="CraftRoots"
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
        >
          <div className="cr-drawer-links">
            <ThemeToggle showLabel />
            {[
              [basePath, "Trang chủ"],
              ["/crafts", "Nghề thủ công"],
              [villagePath, "Làng nghề"],
              ["/artifacts", "Hiện vật"],
              ["/contact", "Liên hệ"],
            ].map(([to, label], index) => (
              <NavLink
                key={to}
                to={to}
                end={index === 0}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </NavLink>
            ))}
            {allowed && !user && (
              <NavLink to="/favorites" onClick={() => setMenuOpen(false)}>
                <Heart size={17} /> Yêu thích
              </NavLink>
            )}
            {!checkingAuth &&
              (user ? (
                <>
                  <div className="cr-drawer-account">
                    <strong>{displayName}</strong>
                    <small>{roleName}</small>
                  </div>
                  {accountLinks.map(({ key, to, label }) => (
                    <NavLink
                      key={key}
                      to={to}
                      onClick={() => setMenuOpen(false)}
                    >
                      {label}
                    </NavLink>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      handleLogout();
                    }}
                  >
                    <LogOut size={17} /> Đăng xuất
                  </button>
                </>
              ) : (
                <NavLink to="/login" onClick={() => setMenuOpen(false)}>
                  Đăng nhập
                </NavLink>
              ))}
          </div>
        </ResponsiveDrawer>
      )}
    </nav>
  );
}
