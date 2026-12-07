// MODEL LIÊN HỆ
const mongoose = require("mongoose");

const contactSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, // regex check: huy@huy.vn là hợp lệ
    },
    subject: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ["PENDING", "RESOLVED"],
      default: "PENDING",
    },
    adminReply: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    //chống phản hồi trùng
    replyInProgress: {
      type: Boolean,
      default: false,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "contacts",
  },
);
contactSchema.index({ status: 1, createdAt: -1 }); // hỗ trợ pending và sắp xếp từ mới nhất đến cũ nhất

module.exports = mongoose.model("Contact", contactSchema);
