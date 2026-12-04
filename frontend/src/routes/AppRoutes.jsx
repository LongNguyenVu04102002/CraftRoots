// KHAI BÁO ĐƯỜNG DẪN FRONTEND
// Khai báo URL và trang tương ứng; sau này bổ sung bảo vệ route theo vai trò.
import { Routes, Route, Navigate } from "react-router-dom";

import ProtectedRoute from "../components/ProtectedRoute";
import AdminLayout from "../layouts/AdminLayout";

import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import Profile from "../pages/auth/Profile";

import MainLayout from "../layouts/MainLayout";

import Home from "../pages/home/Home";
import VillageList from "../pages/villages/VillageList";
import VillageDetail from "../pages/villages/VillageDetail";
import ManageRegions from "../pages/admin/ManageRegions";
import ManageVillages from "../pages/admin/ManageVillages";

import Dashboard from "../pages/admin/Dashboard";
import ManageCrafts from "../pages/admin/ManageCrafts";
import CraftList from "../pages/crafts/CraftList";
import CraftDetail from "../pages/crafts/CraftDetail";

import ManageArtifacts from "../pages/admin/ManageArtifacts";
import ArtifactList from "../pages/artifacts/ArtifactList";
import ArtifactDetail from "../pages/artifacts/ArtifactDetail";
import ManageCraftDirectories from "../pages/admin/ManageCraftDirectories";
// Trang thông báo không đủ quyền
const Forbidden = () => {
  return <h2>403 - Bạn không có quyền truy cập</h2>;
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* 1. Authentication */}
      <Route path="/" element={<Navigate to="/login" replace />} />

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* 3. Giao diện tra cứu làng nghề */}
      <Route element={<MainLayout />}>
        {/* 2. Trang yêu cầu đăng nhập */}
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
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
          <Route
              path="/crafts"
              element={<CraftList craftPath="/crafts" />}
          />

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

          // Đường dẫn công khai
          <Route
              path="/crafts/:id"
              element={
                  <CraftDetail
                      craftPath="/crafts"
                      villagePath="/user/villages"
                  />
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

          {/* TRA CỨU HIỆN VẬT */}

          <Route
              path="/artifacts"
              element={<ArtifactList />}
          />

          <Route
              path="/artifacts/:id"
              element={<ArtifactDetail />}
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
        {/* 5. KHU VỰC QUẢN TRỊ - CHỈ ADMIN */}
        <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>

            <Route path="/admin" element={<AdminLayout />}>

                {/* Tổng quan */}
                <Route index element={<Dashboard />} />

                {/* Quản lý vùng miền */}
                <Route
                    path="regions"
                    element={<ManageRegions />}
                />

                {/* Quản lý làng nghề */}
                <Route
                    path="villages"
                    element={<ManageVillages />}
                />

                {/* ==============================
            QUẢN LÝ NGHỀ THỦ CÔNG
        ============================== */}

                {/* Danh sách nghề */}
                <Route
                    path="crafts"
                    element={<ManageCrafts />}
                />

                {/* Thêm nghề */}
                <Route
                    path="crafts/create"
                    element={<ManageCrafts mode="create" />}
                />

                {/* Cập nhật nghề */}
                <Route
                    path="crafts/:id/update"
                    element={<ManageCrafts mode="update" />}
                />

                {/* ==============================
            QUẢN LÝ HIỆN VẬT
        ============================== */}

                {/* Danh sách hiện vật */}
                <Route
                    path="artifacts"
                    element={<ManageArtifacts />}
                />

                {/* Thêm hiện vật */}
                <Route
                    path="artifacts/create"
                    element={<ManageArtifacts mode="create" />}
                />

                {/* Cập nhật hiện vật */}
                <Route
                    path="artifacts/:id/update"
                    element={<ManageArtifacts mode="update" />}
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
