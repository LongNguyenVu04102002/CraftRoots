import { Outlet } from "react-router-dom";
import { Sprout } from "lucide-react";
import "../pages/auth/Auth.css";

const AuthLayout = () => {
  return (
    <div className="auth-layout">
      <div className="auth-shell">
        {/* 1. Phần giới thiệu thương hiệu */}
        <aside className="auth-brand-panel">
          <div className="auth-brand">
            <Sprout size={30} />

            <div>
              <strong>CraftRoots</strong>
              <span>Di sản thủ công Việt Nam</span>
            </div>
          </div>

          {/* Họa tiết SVG trang trí */}

          <div className="auth-brand-copy">
            <p className="auth-brand-title">
              Gìn giữ cội nguồn.
              <br />
              Lan tỏa giá trị.
            </p>

            <p className="auth-brand-description">
              Khám phá vẻ đẹp làng nghề, kết nối nghệ nhân và gìn giữ những giá
              trị thủ công truyền thống Việt Nam.
            </p>
          </div>

          <p className="auth-brand-footer">
            © CraftRoots — Gìn giữ di sản Việt
          </p>
        </aside>

        {/* 2. Nội dung trang xác thực */}
        <main className="auth-content">
          <div className="auth-content-inner">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AuthLayout;
