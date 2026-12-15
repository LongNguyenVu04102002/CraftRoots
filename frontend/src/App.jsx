// COMPONENT GỐC
// Nhiệm vụ: kết hợp bộ định tuyến và các thành phần giao diện cấp cao.

import React from "react";
import AppRoutes from "./routes/AppRoutes";
import NavigationScroll from "./components/motion/NavigationScroll";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { FavoriteProvider } from "./contexts/FavoriteContext";
import "./styles/Favorites.css";
//AuthProvider bao quanh tất cả routes, nên:
//Navbar đọc được user.
//ProtectedRoute đọc được user.
//Login cập nhật được user sau khi đăng nhập.
//Profile cập nhật được user sau khi chỉnh sửa.
function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FavoriteProvider>
          <NavigationScroll />
          <AppRoutes />
        </FavoriteProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
