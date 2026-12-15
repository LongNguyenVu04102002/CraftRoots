const mongoose = require("mongoose");

const favoriteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetType: {
      type: String,
      enum: ["VILLAGE", "CRAFT", "ARTIFACT"],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "favorites",
  },
);
// Không cho phép một tài khoản yêu thích trùng nội dung
favoriteSchema.index({ user: 1, targetType: 1, targetId: 1 }, { unique: true });
module.exports = mongoose.model("Favorite", favoriteSchema);
