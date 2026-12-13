// FILE KHỞI ĐỘNG BACKEND
// Nhiệm vụ:
// - Đọc cấu hình môi trường.
// - Khởi tạo Express.
// - Cấu hình middleware dùng chung.
// - Kết nối MongoDB thông qua config/db.js.
// - Đăng ký tất cả routes của dự án.
// - Khởi động server.

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const cookieParser = require("cookie-parser");
const errorHandler = require("./middlewares/errorMiddleware");

const connectDB = require("./config/db");
const Artisan = require("./models/Artisan");
const { rejectOverdueArtisanChanges } = require("./services/artisanService");
const app = express();

// 1. Middleware
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));

// 2. Static uploads
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
// 2.1 Ảnh dữ liệu mẫu(Kiểm tra folder uploads trước, ko có => static thứ 2)
app.use("/uploads", express.static(path.join(__dirname, "seeds", "images")));
// 3. AUTH
const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

// 4. USER
const userRoutes = require("./routes/userRoutes");
app.use("/api/users", userRoutes);

// FAVORITES
const favoriteRoutes = require("./routes/favoriteRoutes");
app.use("/api/favorites", favoriteRoutes);

// ADMIN USER
const adminUserRoutes = require("./routes/adminUserRoutes");
app.use("/api/admin/users", adminUserRoutes);

// 5. ADMIN ARTISAN APPLICATIONS
const adminArtisanApplicationRoutes = require("./routes/adminArtisanApplicationRoutes");
app.use("/api/admin/artisan-applications", adminArtisanApplicationRoutes);

// 5.1 HỒ SƠ NGHỆ NHÂN
const {
  artisanRouter,
  adminRouter: adminArtisanRouter,
} = require("./routes/artisanRoutes");
app.use("/api/artisan", artisanRouter);
app.use("/api/admin/artisans", adminArtisanRouter);

// 6. CRAFT DIRECTORY
const craftDirectoryRoutes = require("./routes/craftDirectoryRoutes");
app.use("/api/public/craft-directories", craftDirectoryRoutes);

// 7. CRAFTS
const {
  publicRouter: publicCraftRoutes,
  adminRouter: adminCraftRoutes,
} = require("./routes/craftRoutes");

app.use("/api/public/crafts", publicCraftRoutes);
app.use("/api/admin/crafts", adminCraftRoutes);

// 8. ARTIFACTS
const {
  publicRouter: publicArtifactRoutes,
  adminRouter: adminArtifactRoutes,
} = require("./routes/artifactRoutes");

app.use("/api/public/artifacts", publicArtifactRoutes);
app.use("/api/admin/artifacts", adminArtifactRoutes);

// ========================================
// ĐỀ XUẤT NGHỀ THỦ CÔNG VÀ HIỆN VẬT
// ========================================

const {
  artisanRouter: artisanContributionRoutes,
  adminRouter: adminContributionRoutes,
} = require("./routes/contributionRoutes");

// API dành cho nghệ nhân
app.use("/api/artisan/contributions", artisanContributionRoutes);

// API kiểm duyệt dành cho ADMIN
app.use("/api/admin/contributions", adminContributionRoutes);

// 9. VILLAGES
const villageRoutes = require("./routes/villageRoutes");
app.use("/api", villageRoutes);

// 10. REGIONS
const regionRoutes = require("./routes/regionRoutes");
app.use("/api", regionRoutes);

// 11. LOCATIONS
const locationRoutes = require("./routes/locationRoutes");
app.use("/api/locations", locationRoutes);

// 12. UPLOAD
const uploadRoutes = require("./routes/uploadRoutes");
app.use("/api/upload", uploadRoutes);

// 15. CONTACT
const contactRoutes = require("./routes/contactRoutes");
app.use("/api/contacts", contactRoutes);

// 16. ADMIN CONTACT
const adminContactRoutes = require("./routes/adminContactRoutes");
app.use("/api/admin/contacts", adminContactRoutes);

// 17. ADMIN DASHBOARD
const adminDashboardRoutes = require("./routes/adminDashboardRoutes");
app.use("/api/admin/dashboard", adminDashboardRoutes);

// 13. HEALTH CHECK
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CraftRoots Backend is running",
    timestamp: new Date(),
  });
});

// Xử lý lỗi tập trung: đăng ký sau tất cả routes.
app.use(errorHandler);

// 14. START SERVER
const startServer = async () => {
  try {
    await connectDB();
    await Artisan.init();

    await rejectOverdueArtisanChanges();
    const artisanExpiryTimer = setInterval(() => {
      rejectOverdueArtisanChanges().catch((error) =>
        console.error("Expire Artisan Change Requests Error:", error.message),
      );
    }, 60 * 1000);
    artisanExpiryTimer.unref();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`CraftRoots Backend running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Cannot start server:", error.message);
    process.exit(1);
  }
};

startServer();
