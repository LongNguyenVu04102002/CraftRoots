// KHAI BÁO ĐƯỜNG DẪN FRONTEND
// Khai báo URL và trang tương ứng; sau này bổ sung bảo vệ route theo vai trò.

import { Routes, Route, Navigate } from "react-router-dom";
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

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      {/* 1. Authentication */}
      <Route element={<AuthLayout />}>
        {/* Chỉ cho phép khách truy cập */}
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Khôi phục mật khẩu */}
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      {/* 2. GIAO DIỆN TRA CỨU CÔNG KHAI */}
      <Route element={<MainLayout />}>
        <Route path="/favorites" element={<Favorites />} />
        {/* Trang yêu cầu đăng nhập */}
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
        </Route>

        <Route
          element={
            <ProtectedRoute allowedRoles={["ARTISAN"]} redirectRevokedArtisan />
          }
        >
          <Route path="/artisan/dashboard" element={<ArtisanDashboard />}>
            <Route index element={<ArtisanDashboardHome />} />
            <Route path="personal-profile" element={<Profile />} />
            <Route path="application" element={<ApplyArtisan />} />
            <Route path="artisan-profile" element={<ArtisanProfile />} />
            <Route path="contributions" element={<ContributionForm />} />
            <Route
              path="contributions/village/create"
              element={<ContributionForm type="VILLAGE" />}
            />
            <Route
              path="contributions/craft/create"
              element={<ContributionForm type="CRAFT" />}
            />
            <Route
              path="contributions/artifact/create"
              element={<ContributionForm type="ARTIFACT" />}
            />
          </Route>
        </Route>

        {/* Đường dẫn đăng ký cũ: điều hướng theo vai trò hiện tại. */}
        <Route path="/artisan/apply" element={<LegacyArtisanRoute />} />

        {/* NGHỆ NHÂN ĐÓNG GÓP HỒ SƠ */}

        <Route
          element={
            <ProtectedRoute allowedRoles={["ARTISAN"]} redirectRevokedArtisan />
          }
        >
          <Route
            path="/artisan/contributions"
            element={<Navigate to="/artisan/dashboard/contributions" replace />}
          />
          <Route
            path="/artisan/contributions/craft/create"
            element={
              <Navigate
                to="/artisan/dashboard/contributions/craft/create"
                replace
              />
            }
          />
          <Route
            path="/artisan/contributions/artifact/create"
            element={
              <Navigate
                to="/artisan/dashboard/contributions/artifact/create"
                replace
              />
            }
          />
          <Route
            path="/artisan/contributions/village/create"
            element={
              <Navigate
                to="/artisan/dashboard/contributions/village/create"
                replace
              />
            }
          />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={["USER", "ARTISAN"]} />}>
          <Route path="/artisan-application" element={<ApplyArtisan />} />
        </Route>

        {/* Trang chủ */}
        <Route path="/user" element={<Home basePath="/user" />} />
        <Route path="/artisan" element={<Home basePath="/artisan" />} />
        <Route path="/adminuser" element={<Home basePath="/adminuser" />} />
        {/* Trang liên hệ công khai */}
        <Route path="/contact" element={<Contact />} />
        {/* TRA CỨU LÀNG NGHỀ */}

        {/* USER */}
        <Route
          path="/user/villages"
          element={<VillageList villagePath="/user/villages" />}
        />
        <Route
          path="/user/villages/:slug"
          element={<VillageDetail backPath="/user/villages" />}
        />

        {/* ARTISAN */}
        <Route
          path="/artisan/villages"
          element={<VillageList artisanMode villagePath="/artisan/villages" />}
        />
        <Route
          path="/artisan/villages/:slug"
          element={<VillageDetail backPath="/artisan/villages" />}
        />

        {/* ADMIN - Giao diện tra cứu công khai */}
        <Route
          path="/adminuser/villages"
          element={<VillageList villagePath="/adminuser/villages" />}
        />
        <Route
          path="/adminuser/villages/:slug"
          element={<VillageDetail backPath="/adminuser/villages" />}
        />

        {/* TRA CỨU NGHỀ THỦ CÔNG */}
        <Route path="/crafts" element={<CraftList craftPath="/crafts" />} />
        <Route
          path="/user/crafts"
          element={<CraftList craftPath="/user/crafts" />}
        />
        <Route
          path="/artisan/crafts"
          element={<CraftList craftPath="/artisan/crafts" />}
        />
        <Route
          path="/adminuser/crafts"
          element={<CraftList craftPath="/adminuser/crafts" />}
        />
        {/* CHI TIẾT NGHỀ THỦ CÔNG */}
        <Route
          path="/crafts/:slug"
          element={
            <CraftDetail craftPath="/crafts" villagePath="/user/villages" />
          }
        />

        <Route
          path="/user/crafts/:slug"
          element={
            <CraftDetail
              craftPath="/user/crafts"
              villagePath="/user/villages"
            />
          }
        />

        <Route
          path="/artisan/crafts/:slug"
          element={
            <CraftDetail
              craftPath="/artisan/crafts"
              villagePath="/artisan/villages"
            />
          }
        />

        <Route
          path="/adminuser/crafts/:slug"
          element={
            <CraftDetail
              craftPath="/adminuser/crafts"
              villagePath="/adminuser/villages"
            />
          }
        />

        {/* TRA CỨU HIỆN VẬT */}
        <Route path="/artifacts" element={<ArtifactList />} />
        <Route path="/artifacts/:slug" element={<ArtifactDetail />} />

        {/* Trang lỗi dùng chung Header / Footer. */}
        <Route path="/403" element={<RouteError status={403} />} />
        <Route path="*" element={<RouteError status={404} />} />
      </Route>

      {/* 3. CHUYỂN HƯỚNG ĐƯỜNG DẪN */}
      <Route
        path="/artisan/village"
        element={<Navigate to="/artisan/villages" replace />}
      />
      <Route
        path="/adminuser/village"
        element={<Navigate to="/adminuser/villages" replace />}
      />
      <Route
        path="/villages"
        element={<Navigate to="/user/villages" replace />}
      />

      {/* 4. KHU VỰC QUẢN TRỊ - CHỈ ADMIN */}
      <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
        <Route path="/admin" element={<AdminLayout />}>
          {/* Tổng quan */}
          <Route index element={<Dashboard />} />

          {/* Quản lý vùng miền */}
          <Route path="regions" element={<ManageRegions />} />

          {/* Quản lý làng nghề */}
          <Route path="villages" element={<ManageVillages />} />

          {/* Tạo làng nghề */}
          <Route path="villages/create" element={<ManageVillages />} />

          {/* Quản lý nghề thủ công */}
          <Route path="crafts" element={<ManageCrafts />} />
          <Route
            path="crafts/create"
            element={<ManageCrafts mode="create" />}
          />
          <Route
            path="crafts/:id/update"
            element={<ManageCrafts mode="update" />}
          />

          {/* Quản lý hiện vật */}
          <Route path="artifacts" element={<ManageArtifacts />} />
          <Route
            path="artifacts/create"
            element={<ManageArtifacts mode="create" />}
          />
          <Route
            path="artifacts/:id/update"
            element={<ManageArtifacts mode="update" />}
          />

          {/* Kiểm duyệt đóng góp của nghệ nhân */}

          <Route path="contributions" element={<ManageContributions />} />
          {/* Quản lý người dùng */}
          <Route path="users" element={<ManageUsers />} />

          {/* Quản lý đơn đăng ký nghệ nhân */}
          <Route
            path="artisan-applications"
            element={<ManageArtisanApplications />}
          />
          <Route path="artisans" element={<ManageArtisans />} />
          {/* Quản lý liên hệ */}
          <Route path="contacts" element={<ManageContacts />} />
        </Route>
      </Route>
    </Routes>
  );
};

export default AppRoutes;
