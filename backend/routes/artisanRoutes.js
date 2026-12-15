const express = require("express");
const { authenticate, authorize } = require("../middlewares/authMiddleware");
const {
  getMyArtisanProfile,
  updateMyArtisanProfile,
  getAdminArtisanProfiles,
  reviewArtisanProfile,
  updateAdminArtisanProfile,
} = require("../controllers/artisanController");

const artisanRouter = express.Router();
artisanRouter.use(authenticate, authorize("ARTISAN"));
artisanRouter.get("/profile", getMyArtisanProfile);
artisanRouter.put("/profile", updateMyArtisanProfile);

const adminRouter = express.Router();
adminRouter.use(authenticate, authorize("ADMIN"));
adminRouter.get("/", getAdminArtisanProfiles);
adminRouter.patch("/:userId/review", reviewArtisanProfile);
adminRouter.patch("/:userId", updateAdminArtisanProfile);

module.exports = { artisanRouter, adminRouter };
