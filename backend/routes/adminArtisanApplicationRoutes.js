const express = require("express");
const router = express.Router();

const { authenticate, authorize } = require("../middlewares/authMiddleware");

const {
  getArtisanApplications,
  reviewArtisanApplication,
} = require("../controllers/artisanApplicationController");

// Tất cả API trong router này chỉ dành cho ADMIN
router.use(authenticate, authorize("ADMIN"));

// 1. ADMIN: Xem danh sách đơn
router.get("/", getArtisanApplications);

// 2. ADMIN: Duyệt hoặc từ chối đơn
router.patch("/:userId/review", reviewArtisanApplication);

module.exports = router;
