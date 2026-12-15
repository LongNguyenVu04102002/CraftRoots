const express = require("express");
const router = express.Router();

//Middleware xác thực và phân quyền
const { authenticate, authorize } = require("../middlewares/authMiddleware");

// Lấy hàm từ userController.js hiện tại
const {
  getAllUsers,
  getUserById,
  changeUserStatus,
  changeUserRole,
} = require("../controllers/userController");

// ADMIN: Lấy danh sách tài khoản
router.get("/", authenticate, authorize("ADMIN"), getAllUsers);
// ADMIN: Lấy chi tiết người dùng theo ID
router.get("/:id", authenticate, authorize("ADMIN"), getUserById);
// ADMIN: Khóa/mở khóa tài khoản
router.patch("/:id/status", authenticate, authorize("ADMIN"), changeUserStatus);
// ADMIN: Thay đổi role
router.patch("/:id/role", authenticate, authorize("ADMIN"), changeUserRole);

module.exports = router;
