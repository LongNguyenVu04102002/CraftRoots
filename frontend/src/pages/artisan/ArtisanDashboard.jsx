import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { useEffect, useState } from "react";
import { NavLink, Outlet, Link, useOutletContext, useLocation } from "react-router-dom";
import { BadgeCheck, UserRound, Award, LayoutDashboard, FilePlus2, ChevronDown } from "lucide-react";
import "./ArtisanDashboard.css";
import { SMOOTH_SCROLL_STATE } from "../../components/motion/NavigationScroll";

const sections = () => [
  { to: "/artisan/dashboard", end: true, label: uiI18n.t("artisan:artisanDashboard.overview"), icon: LayoutDashboard },
  { to: "/artisan/personal-profile", label: uiI18n.t("common:accountLinks.profile"), icon: UserRound },
  { to: "/artisan/application", label: uiI18n.t("common:accountLinks.artisan-application"), icon: BadgeCheck },
  { to: "/artisan/artisan-profile", label: uiI18n.t("common:accountLinks.artisan-profile"), icon: Award },
  { to: "/artisan/contributions", label: uiI18n.t("artisan:artisanDashboard.myContributions"), icon: FilePlus2 },
];

export function ArtisanDashboardHome() {
  const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

  return (
    <section className="artisan-dashboard-welcome">
      <span className="artisan-dashboard-eyebrow">{tUI("artisan:artisanDashboard.artisanPortal")}</span>
      <h2>Dashboard</h2>
      <p>{tUI("artisan:artisanDashboard.manageYourPersonalInformationAndArtisanProfiles")}</p>
      <div className="artisan-dashboard-cards">
        {sections().slice(1).map(({ to, label, icon: Icon }) => (
          <Link state={SMOOTH_SCROLL_STATE} className="artisan-dashboard-card" to={to} key={to}>
            <span className="artisan-dashboard-card-icon"><Icon size={21} /></span>
            <span><strong>{label}</strong><small>{uiI18n.t("artisan:artisanDashboard.viewAndManageInformation")}</small></span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function ArtisanDashboard() {
  const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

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
            <h1>{tUI("common:accountLinks.artisan-dashboard")}</h1>
            <p>{tUI("artisan:artisanDashboard.hello")}{" "}{outletContext?.user?.fullName || tUI("artisan:artisanDashboard.artisan")}{tUI("artisan:artisanDashboard.manageYourProfilesHere")}</p>
          </div>
        </header>
        <div className="artisan-dashboard-layout">
          <div className="cr-artisan-nav-shell" data-expanded={menuOpen}>
            <button type="button" className="cr-artisan-nav-toggle" aria-expanded={menuOpen} aria-controls="cr-artisan-nav" onClick={() => setMenuOpen(value => !value)}>{tUI("artisan:artisanDashboard.artisanMenu")}{" "}<ChevronDown size={18} /></button>
          <nav id="cr-artisan-nav" className="artisan-dashboard-nav" aria-label={tUI("artisan:artisanDashboard.dashboardNavigation")}>
            {sections().map(({ to, end, label, icon: Icon }) => (
              <NavLink state={SMOOTH_SCROLL_STATE} to={to} end={end} key={to} onClick={() => setMenuOpen(false)}>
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
