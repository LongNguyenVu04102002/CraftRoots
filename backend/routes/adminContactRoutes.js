const express = require("express");

const {
  getContacts,
  replyContact,
} = require("../controllers/contactController");

const { authenticate, authorize } = require("../middlewares/authMiddleware");

const router = express.Router();

// Tất cả API bên dưới chỉ dành cho ADMIN
router.use(authenticate, authorize("ADMIN"));

//1. Lấy danh sách liên hệ
router.get("/", getContacts);

//2. Gửi phản hồi liên hệ
router.patch("/:id/reply", replyContact);

module.exports = router;
