const express = require("express");
const { authenticate, authorize } = require("../middlewares/authMiddleware");
const { getOverview } = require("../controllers/dashboardController");

const router = express.Router();
router.use(authenticate, authorize("ADMIN"));
router.get("/overview", getOverview);

module.exports = router;
