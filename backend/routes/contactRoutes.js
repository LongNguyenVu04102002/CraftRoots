// ROUTES CONTACT
const express = require("express");

const { createContact } = require("../controllers/contactController");
const { contactLimiter } = require("../middlewares/rateLimitMiddleware");

const router = express.Router();

//API public gửi liên hệ
router.post("/", contactLimiter, createContact);

module.exports = router;
