const express = require("express");
const router = express.Router();

const { authenticate, authorize } = require("../middlewares/authMiddleware");
const { adminImageUploadLimiter } = require("../middlewares/rateLimitMiddleware");
const uploadVillageImageMiddleware = require("../middlewares/uploadMiddleware");
const { uploadVillageImage } = require("../controllers/uploadController");

router.post(
  "/",
  authenticate,
  authorize("ADMIN"),
  adminImageUploadLimiter,
  uploadVillageImageMiddleware,
  uploadVillageImage,
);

module.exports = router;
