import StableText from "../components/StableText";
import { useState, useEffect } from "react";
import { Link, useOutlet, useLocation } from "react-router-dom";
import {
  motion,
  AnimatePresence,
  useIsPresent,
  useReducedMotion,
} from "motion/react";

import { Sprout, House } from "lucide-react";
import "../pages/auth/Auth.css";
import ThemeToggle from "../components/ThemeToggle";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";
import { SMOOTH_SCROLL_STATE } from "../components/motion/NavigationScroll";

// =====================================================
// I. COMPONENT QUẢN LÝ ANIMATION CHO FORM
// =====================================================
const AuthFormPanel = ({ children, isRegister, isDesktop, reduceMotion }) => {
  // Kiểm tra component còn đang hiện diện hay đang biến mất
  const isPresent = useIsPresent();

  // Khoảng cách dịch chuyển nhẹ theo vị trí của form
  // Register: bên trái (-12px)
  // Login: bên phải (12px)
  const offset = isDesktop && !reduceMotion ? (isRegister ? -12 : 12) : 0;

  return (
    <motion.main
      className={`auth-content ${isRegister ? "auth-content-left" : ""}`}
      // Ngăn tương tác với form đang biến mất
      inert={!isPresent}
      // 1. Trạng thái ban đầu
      initial={{
        opacity: 0,
        x: offset,
      }}
      // 2. Trạng thái khi form xuất hiện
      animate={{
        opacity: 1,
        x: 0,
        transition: {
          duration: reduceMotion ? 0 : 0.25,
          delay: isDesktop && !reduceMotion ? 0.12 : 0,
          ease: [0.22, 1, 0.36, 1],
        },
      }}
      // 3. Trạng thái khi form biến mất
      exit={{
        opacity: 0,
        x: offset,
        transition: {
          duration: reduceMotion ? 0 : 0.18,
          ease: "easeOut",
        },
      }}
      // Form mới nằm trên form cũ
      style={{
        zIndex: isPresent ? 1 : 0,
      }}
    >
      <div className="auth-content-inner">{children}</div>
    </motion.main>
  );
};

// =====================================================
// II. BỐ CỤC CHÍNH CỦA AUTHENTICATION
// =====================================================
const AuthLayout = () => {
  const { t } = useTranslation(["auth", "common", "navbar"]);
  // 1. Xác định đường dẫn hiện tại
  const location = useLocation();

  const pathname = location.pathname;
  const isRegister = pathname === "/register";

  // 2. Lấy component của route hiện tại
  // Thay thế Outlet để AnimatePresence giữ được form cũ
  const outlet = useOutlet();

  // 3. Kiểm tra tùy chọn hạn chế chuyển động
  const reduceMotion = useReducedMotion();

  // 4. Xác định kích thước màn hình
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia("(min-width: 901px)").matches,
  );

  // Theo dõi sự thay đổi kích thước màn hình
  useEffect(() => {
    const media = window.matchMedia("(min-width: 901px)");

    const handleResize = (event) => {
      setIsDesktop(event.matches);
    };

    media.addEventListener("change", handleResize);

    // Cleanup khi component bị unmount
    return () => {
      media.removeEventListener("change", handleResize);
    };
  }, []);
  // Cho phép animation trên desktop
  const canAnimate = isDesktop && !reduceMotion;

  // Hình dạng panel khi ở trang Login
  const loginShape = "polygon(0% 0%, 50% 0%, 54% 100%, 0% 100%)";

  // Hình dạng panel trong quá trình chuyển cảnh
  const expandedShape = "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)";

  // Hình dạng panel khi ở trang Register
  const registerShape = "polygon(46% 0%, 100% 0%, 100% 100%, 50% 100%)";

  // Hình dạng cuối cùng phụ thuộc trang hiện tại
  const activeShape = isRegister ? registerShape : loginShape;

  // =====================================================
  // III. GIAO DIỆN
  // =====================================================
  return (
    <div className="auth-layout">
      <div className="auth-frame">
        <div className="auth-topbar">
          <Link state={SMOOTH_SCROLL_STATE} to="/user" className="auth-home-link">
            <House size={22} aria-hidden="true" />
            {t("navbar:home")}
          </Link>

          <div className="auth-topbar-actions">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="auth-shell">
          {/* Lớp nền chuyển động độc lập với nội dung */}
          <motion.div
            className="auth-brand-surface"
            aria-hidden="true"
            initial={false}
            animate={{
              clipPath: canAnimate
                ? [null, expandedShape, activeShape]
                : activeShape,
            }}
            transition={
              canAnimate
                ? {
                    type: "tween",
                    duration: 0.5,
                    times: [0, 0.5, 1],
                    ease: ["easeIn", "easeOut"],
                  }
                : { duration: 0 }
            }
          >
            <div className="auth-brand-artwork">
              <div
                className="auth-brand-artwork-layer
                  auth-brand-artwork-login"
              />

              <div
                className="auth-brand-artwork-layer
                  auth-brand-artwork-register"
              />
            </div>
          </motion.div>
          {/* 1. Panel giới thiệu thương hiệu CraftRoots */}
          <motion.aside
            className="auth-brand-panel"
            // Không chạy animation khi tải trang lần đầu
            initial={false}
            // Di chuyển panel dựa trên trang hiện tại
            animate={{
              x: isDesktop && isRegister ? "100%" : "0%",
            }}
            // Cấu hình chuyển động
            transition={{
              type: "tween",
              duration: canAnimate ? 0.5 : 0,
              ease: [0.45, 0, 0.55, 1],
            }}
          >
            <div className="auth-brand-inner">
              {/* Logo và tên thương hiệu */}
              <div className="auth-brand">
                <Sprout size={30} />

                <div>
                  <strong>CraftRoots</strong>
                  <span><StableText t={t} id="layout.heritage" /></span>
                </div>
              </div>

              {/* Nội dung giới thiệu thương hiệu */}
              <div className="auth-brand-copy">
                <p className="auth-brand-title">
                  <StableText t={t} render={(tr) => <>{tr("layout.titleFirst")}<br />{tr("layout.titleSecond")}</>} />
                </p>

                <p className="auth-brand-description">
                  <StableText t={t} id="layout.description" />
                </p>
              </div>

              {/* Footer thương hiệu */}
              <p className="auth-brand-footer"><StableText t={t} id="layout.footer" /></p>
            </div>
          </motion.aside>

          {/* 2. Nội dung các trang Authentication */}
          <AnimatePresence
            initial={false}
            // Desktop: form cũ và mới chuyển động đồng thời
            // Mobile: form cũ biến mất rồi mới hiện form mới
            mode={isDesktop ? "sync" : "wait"}
          >
            <AuthFormPanel
              key={pathname}
              isRegister={isRegister}
              isDesktop={isDesktop}
              reduceMotion={reduceMotion}
            >
              {outlet}
            </AuthFormPanel>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
