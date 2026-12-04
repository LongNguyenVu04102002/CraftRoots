// ROUTES USER
// Khai báo URL API tài khoản và gắn từng URL với hàm trong userController.
const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middlewares/authMiddleware");
const {
  getMe,
  updateProfile,
  changePassword,
  uploadAvatar,
} = require("../controllers/userController");
// Middleware nhận file Avatar
const avatarUploadMiddleware = require("../middlewares/avatarUploadMiddleware");
// đơn đăng ký Artisan
const {
  applyForArtisan,
  getMyArtisanApplication,
  updateArtisanProfile,
} = require("../controllers/artisanApplicationController");
//API lấy thông tin tài khoản đang đăng nhập
router.get("/me", authenticate, getMe);

//API cập nhật tài khoản
router.patch("/me", authenticate, updateProfile);

//API đổi mật khẩu
router.patch("/me/password", authenticate, changePassword);

//API upload ảnh đại diện
router.post("/me/avatar", authenticate, avatarUploadMiddleware, uploadAvatar);

// USER: Gửi đơn đăng ký trở thành nghệ nhân
router.post(
  "/me/artisan-application",
  authenticate,
  authorize("USER"),
  applyForArtisan,
);
// USER/ARTISAN: Xem đơn đăng ký của chính mình
router.get("/me/artisan-application", authenticate, getMyArtisanApplication);
// ARTISAN: cập nhật hồ sơ nghề đã được duyệt; không thay đổi quyền hoặc trạng thái đơn.
router.patch(
  "/me/artisan-profile",
  authenticate,
  authorize("ARTISAN"),
  updateArtisanProfile,
);

module.exports = router;
