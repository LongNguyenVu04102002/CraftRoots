const { sanitizeRichFields } = require("../utils/richText");
const express = require("express");

const {
    getPublicArtifacts,
    getPublicArtifact,
    getAdminArtifacts,
    getAdminArtifact,
    createArtifact,
    updateArtifact,
    deleteArtifact
} = require("../controllers/artifactController");

const {
    authenticate,
    authorize
} = require("../middlewares/authMiddleware");

// API dành cho người dùng
const publicRouter = express.Router();

publicRouter.get("/", getPublicArtifacts);
publicRouter.get("/:key", getPublicArtifact);

// API dành cho ADMIN
const adminRouter = express.Router();

adminRouter.use(authenticate, authorize("ADMIN"));

adminRouter.get("/", getAdminArtifacts);
adminRouter.get("/:id", getAdminArtifact);
adminRouter.post("/", sanitizeRichFields(["description", "culturalMeaning", "technique"]), createArtifact);
adminRouter.put("/:id", sanitizeRichFields(["description", "culturalMeaning", "technique"]), updateArtifact);
adminRouter.delete("/:id", deleteArtifact);

module.exports = {
    publicRouter,
    adminRouter
};