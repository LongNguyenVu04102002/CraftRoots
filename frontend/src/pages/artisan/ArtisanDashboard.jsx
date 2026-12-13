import { useEffect, useState } from "react";
import { NavLink, Outlet, Link, useOutletContext, useLocation } from "react-router-dom";
import { BadgeCheck, UserRound, Award, LayoutDashboard, FilePlus2, ChevronDown } from "lucide-react";
import "./ArtisanDashboard.css";

const sections = [
  { to: ".", end: true, label: "Tổng quan", icon: LayoutDashboard },
  { to: "personal-profile", label: "Hồ sơ cá nhân", icon: UserRound },
  { to: "application", label: "Hồ sơ đăng ký nghệ nhân", icon: BadgeCheck },
  { to: "artisan-profile", label: "Hồ sơ nghệ nhân", icon: Award },
  { to: "contributions", label: "Đóng góp của tôi", icon: FilePlus2 },
];

export function ArtisanDashboardHome() {
  return (
    <section className="artisan-dashboard-welcome">
      <span className="artisan-dashboard-eyebrow">KHU VỰC NGHỆ NHÂN</span>
      <h2>Dashboard</h2>
      <p>Quản lý thông tin cá nhân và các hồ sơ nghệ nhân của bạn.</p>
      <div className="artisan-dashboard-cards">
        {sections.slice(1).map(({ to, label, icon: Icon }) => (
          <Link className="artisan-dashboard-card" to={to} key={to}>
            <span className="artisan-dashboard-card-icon"><Icon size={21} /></span>
            <span><strong>{label}</strong><small>Xem và quản lý thông tin</small></span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function ArtisanDashboard() {
  const outletContext = useOutletContext();
  const { key } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [key]);
  return (
    <main className="artisan-dashboard-page">
      <div className="artisan-dashboard-container">
        <header className="artisan-dashboard-header">
          <div>
            <span className="artisan-dashboard-eyebrow">CRAFTROOTS</span>
            <h1>Dashboard nghệ nhân</h1>
            <p>Xin chào {outletContext?.user?.fullName || "nghệ nhân"}, quản lý hồ sơ của bạn tại đây.</p>
          </div>
        </header>
        <div className="artisan-dashboard-layout">
          <div className="cr-artisan-nav-shell" data-expanded={menuOpen}>
            <button type="button" className="cr-artisan-nav-toggle" aria-expanded={menuOpen} aria-controls="cr-artisan-nav" onClick={() => setMenuOpen(value => !value)}>Menu nghệ nhân <ChevronDown size={18} /></button>
          <nav id="cr-artisan-nav" className="artisan-dashboard-nav" aria-label="Điều hướng dashboard">
            {sections.map(({ to, end, label, icon: Icon }) => (
              <NavLink to={to} end={end} key={to} onClick={() => setMenuOpen(false)}>
                <Icon size={18} />{label}
              </NavLink>
            ))}
          </nav>
          </div>
          <div className="artisan-dashboard-panel">
            <Outlet context={outletContext} />
          </div>
        </div>
      </div>
    </main>
  );
}
