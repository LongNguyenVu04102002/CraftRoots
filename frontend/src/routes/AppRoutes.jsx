// KHAI BÁO ĐƯỜNG DẪN FRONTEND
// Khai báo URL và trang tương ứng; sau này bổ sung bảo vệ route theo vai trò.

import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import GuestRoute from "../components/GuestRoute";
import ProtectedRoute from "../components/ProtectedRoute";
import LegacyArtisanRoute from "../components/LegacyArtisanRoute";
import RouteError from "../pages/errors/RouteError";
import AdminLayout from "../layouts/AdminLayout";

import AuthLayout from "../layouts/AuthLayout";

import MainLayout from "../layouts/MainLayout";

// AUTH

import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPassword from "../pages/auth/ResetPassword";

import Profile from "../pages/auth/Profile";

// ARTISAN
import ApplyArtisan from "../pages/artisan/ApplyArtisan";
import ArtisanDashboard, {
  ArtisanDashboardHome,
} from "../pages/artisan/ArtisanDashboard";
import ArtisanProfile from "../pages/artisan/ArtisanProfile";

// HOME
import Home from "../pages/home/Home";

// VILLAGES
import VillageList from "../pages/villages/VillageList";
import VillageDetail from "../pages/villages/VillageDetail";

// CRAFTS
import CraftList from "../pages/crafts/CraftList";
import CraftDetail from "../pages/crafts/CraftDetail";

// ARTIFACTS
import ManageArtifacts from "../pages/admin/ManageArtifacts";
import ArtifactList from "../pages/artifacts/ArtifactList";
import ArtifactDetail from "../pages/artifacts/ArtifactDetail";

// ADMIN
import ManageRegions from "../pages/admin/ManageRegions";
import ManageVillages from "../pages/admin/ManageVillages";
import ManageUsers from "../pages/admin/ManageUsers";
import ManageArtisanApplications from "../pages/admin/ManageArtisanApplications";
import ManageArtisans from "../pages/admin/ManageArtisans";
import Dashboard from "../pages/admin/Dashboard";
import ManageCrafts from "../pages/admin/ManageCrafts";
import ContributionForm from "../pages/artisan/ContributionForm";

import ManageContributions from "../pages/admin/ManageContributions";
import ManageContacts from "../pages/admin/ManageContacts";
// CONTACT
import Contact from "../pages/contact/Contact";
//FAVORITES
import Favorites from "../pages/favorites/Favorites";

// Chuyển hướng bookmark cũ, không bỏ query, hash hoặc tín hiệu cuộn trang.
function LegacyRedirect({ from, to = "" }) {
  const { pathname, search, hash, state } = useLocation();
  const destination = `${to}${pathname.slice(from.length)}` || "/";
  return <Navigate to={{ pathname: destination, search, hash }} replace state={state} />;
}

// Các URL công khai cũ không trùng với chức năng quản trị mới.
const legacyPublicRoutes = [
  ...["/user", "/adminuser"].flatMap(prefix => [
    [prefix, prefix],
    ...["crafts", "villages", "artifacts", "contact"].map(page => [`${prefix}/${page}`, prefix]),
    ...["crafts", "villages", "artifacts"].map(page => [`${prefix}/${page}/:slug`, prefix]),
  ]),
  ...["crafts", "villages", "artifacts", "contact"].map(page => [`/artisan/${page}`, "/artisan"]),
  ...["crafts", "villages", "artifacts"].map(page => [`/artisan/${page}/:slug`, "/artisan"]),
  // /admin/crafts, /admin/villages, /admin/artifacts giờ là trang quản lý.
  ...["crafts", "villages", "artifacts"].map(page => [`/admin/${page}/:slug`, "/admin"]),
  ["/admin/contact", "/admin"],
];
const artisanSections = [
  "personal-profile", "application", "artisan-profile", "contributions",
  "contributions/village/create", "contributions/craft/create", "contributions/artifact/create",
];
const adminSections = [
  "regions", "villages", "villages/create", "crafts", "crafts/create", "crafts/:id/update",
  "artifacts", "artifacts/create", "artifacts/:id/update", "contributions", "users",
  "artisan-applications", "artisans", "contacts",
];

const AppRoutes = () => (
  <Routes>
    {/* Xác thực */}
    <Route element={<AuthLayout />}>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
    </Route>

    {/* Một cổng công khai cho mọi vai trò. */}
    <Route element={<MainLayout />}>
      <Route path="/" element={<Home />} />
      <Route path="/crafts" element={<CraftList />} />
      <Route path="/crafts/:slug" element={<CraftDetail />} />
      <Route path="/villages" element={<VillageList />} />
      <Route path="/villages/:slug" element={<VillageDetail />} />
      <Route path="/artifacts" element={<ArtifactList />} />
      <Route path="/artifacts/:slug" element={<ArtifactDetail />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/favorites" element={<Favorites />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<Profile />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={["USER", "ARTISAN"]} />}>
        <Route path="/artisan-application" element={<ApplyArtisan />} />
      </Route>

      {/* Giữ MainLayout và cơ chế thu hồi quyền Artisan như trước. */}
      <Route element={<ProtectedRoute allowedRoles={["ARTISAN"]} redirectRevokedArtisan />}>
        <Route path="/artisan" element={<ArtisanDashboard />}>
          <Route index element={<LegacyRedirect from="/artisan" to="/artisan/dashboard" />} />
          <Route path="dashboard" element={<ArtisanDashboardHome />} />
          <Route path="personal-profile" element={<Profile />} />
          <Route path="application" element={<ApplyArtisan />} />
          <Route path="artisan-profile" element={<ArtisanProfile />} />
          <Route path="contributions" element={<ContributionForm />} />
          <Route path="contributions/village/create" element={<ContributionForm type="VILLAGE" />} />
          <Route path="contributions/craft/create" element={<ContributionForm type="CRAFT" />} />
          <Route path="contributions/artifact/create" element={<ContributionForm type="ARTIFACT" />} />
        </Route>
        {artisanSections.map(section => (
          <Route key={section} path={`/artisan/dashboard/${section}`} element={<LegacyRedirect from="/artisan/dashboard" to="/artisan" />} />
        ))}
      </Route>
      <Route path="/artisan/apply" element={<LegacyArtisanRoute />} />
      <Route path="/403" element={<RouteError status={403} />} />
      <Route path="*" element={<RouteError status={404} />} />
    </Route>

    {/* URL công khai cũ; route tĩnh quản trị được ưu tiên hơn :slug. */}
    {legacyPublicRoutes.map(([path, from]) => (
      <Route key={path} path={path} element={<LegacyRedirect from={from} />} />
    ))}
    <Route path="/artisan/village" element={<LegacyRedirect from="/artisan/village" to="/villages" />} />
    <Route path="/admin/village" element={<LegacyRedirect from="/admin/village" to="/villages" />} />

    {/* AdminLayout dùng chung; dashboard là một trang ngang cấp. */}
    <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<LegacyRedirect from="/admin" to="/admin/dashboard" />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="regions" element={<ManageRegions />} />
        <Route path="villages" element={<ManageVillages />} />
        <Route path="villages/create" element={<ManageVillages />} />
        <Route path="crafts" element={<ManageCrafts />} />
        <Route path="crafts/create" element={<ManageCrafts mode="create" />} />
        <Route path="crafts/:id/update" element={<ManageCrafts mode="update" />} />
        <Route path="artifacts" element={<ManageArtifacts />} />
        <Route path="artifacts/create" element={<ManageArtifacts mode="create" />} />
        <Route path="artifacts/:id/update" element={<ManageArtifacts mode="update" />} />
        <Route path="contributions" element={<ManageContributions />} />
        <Route path="users" element={<ManageUsers />} />
        <Route path="artisan-applications" element={<ManageArtisanApplications />} />
        <Route path="artisans" element={<ManageArtisans />} />
        <Route path="contacts" element={<ManageContacts />} />
      </Route>
      {adminSections.map(section => (
        <Route key={section} path={`/admin/dashboard/${section}`} element={<LegacyRedirect from="/admin/dashboard" to="/admin" />} />
      ))}
    </Route>
  </Routes>
);

export default AppRoutes;
