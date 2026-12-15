const express = require("express");
const router = express.Router();

const { authenticate, authorize } = require("../middlewares/authMiddleware");

const {
  getFavorites,
  addFavorite,
  removeFavorite,
  mergeFavorites,
  resolveFavorites,
} = require("../controllers/favoriteController");

// Guest cũng được lấy thông tin nội dung công khai
router.post("/resolve", resolveFavorites);

// Các API phía dưới yêu cầu đăng nhập
router.use(authenticate, authorize("USER", "ARTISAN"));

router.get("/", getFavorites);

router.post("/merge", mergeFavorites);

router.put("/:type/:id", addFavorite);

router.delete("/:type/:id", removeFavorite);

module.exports = router;
