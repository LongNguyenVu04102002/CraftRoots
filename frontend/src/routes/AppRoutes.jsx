// KHAI BÁO ĐƯỜNG DẪN FRONTEND
// Khai báo URL và trang tương ứng; sau này bổ sung bảo vệ route theo vai trò.
import { Routes, Route, Navigate } from "react-router-dom";

import ProtectedRoute from "../components/ProtectedRoute";
import AdminLayout from "../layouts/AdminLayout";
import AuthLayout from "../layouts/AuthLayout";
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPassword from "../pages/auth/ResetPassword";

import Profile from "../pages/auth/Profile";
import ApplyArtisan from "../pages/artisan/ApplyArtisan";
import MainLayout from "../layouts/MainLayout";

import Home from "../pages/home/Home";
import VillageList from "../pages/villages/VillageList";
import VillageDetail from "../pages/villages/VillageDetail";
import ManageRegions from "../pages/admin/ManageRegions";
import ManageVillages from "../pages/admin/ManageVillages";

import ManageUsers from "../pages/admin/ManageUsers";
import ManageArtisanApplications from "../pages/admin/ManageArtisanApplications";
import Dashboard from "../pages/admin/Dashboard";
import ManageCrafts from "../pages/admin/ManageCrafts";
import CraftList from "../pages/crafts/CraftList";
import CraftDetail from "../pages/crafts/CraftDetail";
import ManageCraftDirectories from "../pages/admin/ManageCraftDirectories";
// Trang thông báo không đủ quyền
const Forbidden = () => {
  return <h2>403 - Bạn không có quyền truy cập</h2>;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      {/* 1. Authentication */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      {/* 3. Giao diện tra cứu làng nghề */}
      <Route element={<MainLayout />}>
        {/* 2. Trang yêu cầu đăng nhập */}
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
        </Route>
        {/* Trang đăng ký nghệ nhân */}
        <Route element={<ProtectedRoute allowedRoles={["USER", "ARTISAN"]} />}>
          <Route path="/artisan-application" element={<ApplyArtisan />} />
        </Route>
        {/* Trang chủ */}
        <Route path="/user" element={<Home basePath="/user" />} />
        <Route path="/artisan" element={<Home basePath="/artisan" />} />
        <Route path="/adminuser" element={<Home basePath="/adminuser" />} />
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
        {/* Đường dẫn chung từ Navbar */}
        <Route path="/crafts" element={<CraftList craftPath="/crafts" />} />
        {/* USER */}
        <Route
          path="/user/crafts"
          element={<CraftList craftPath="/user/crafts" />}
        />
        {/* ARTISAN */}
        <Route
          path="/artisan/crafts"
          element={<CraftList craftPath="/artisan/crafts" />}
        />
        {/* ADMIN - Giao diện người dùng */}
        <Route
          path="/adminuser/crafts"
          element={<CraftList craftPath="/adminuser/crafts" />}
        />
        {/* CHI TIẾT NGHỀ THỦ CÔNG */}
        <Route
          path="/crafts/:id"
          element={
            <CraftDetail craftPath="/crafts" villagePath="/user/villages" />
          }
        />
        {/* USER */}
        <Route
          path="/user/crafts/:id"
          element={
            <CraftDetail
              craftPath="/user/crafts"
              villagePath="/user/villages"
            />
          }
        />
        {/* ARTISAN */}
        <Route
          path="/artisan/crafts/:id"
          element={
            <CraftDetail
              craftPath="/artisan/crafts"
              villagePath="/artisan/villages"
            />
          }
        />
        {/* ADMIN - Giao diện công khai */}
        <Route
          path="/adminuser/crafts/:id"
          element={
            <CraftDetail
              craftPath="/adminuser/crafts"
              villagePath="/adminuser/villages"
            />
          }
        />
      </Route>

      {/* 4. Chuyển hướng nếu nhập URL số ít */}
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
      {/* 5. Khu vực quản trị - chỉ ADMIN */}
      <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />

          <Route path="regions" element={<ManageRegions />} />

          <Route path="villages" element={<ManageVillages />} />
          {/*<Route*/}
          {/*    path="craft-directories"*/}
          {/*    element={<ManageCraftDirectories />}*/}
          {/*/>*/}
          {/* Danh sách nghề thủ công */}
          <Route path="crafts" element={<ManageCrafts />} />

          {/* Thêm nghề thủ công */}
          <Route
            path="crafts/create"
            element={<ManageCrafts mode="create" />}
          />

          {/* Cập nhật nghề thủ công */}
          <Route
            path="crafts/:id/update"
            element={<ManageCrafts mode="update" />}
          />
          <Route path="users" element={<ManageUsers />} />
          <Route
            path="artisan-applications"
            element={<ManageArtisanApplications />}
          />
        </Route>
      </Route>

      {/* 6. Xử lý lỗi */}
      <Route path="/403" element={<Forbidden />} />

      {/*<Route path="*" element={<Navigate to="/login" replace />} /> */}
    </Routes>
  );
};

export default AppRoutes;
