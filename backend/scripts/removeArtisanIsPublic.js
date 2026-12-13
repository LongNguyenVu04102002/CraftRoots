// A1: Chỉ xóa field isPublic cũ trong collection artisans. Mặc định chỉ đếm.
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--apply")) {
    throw new Error("Cách dùng: node scripts/removeArtisanIsPublic.js [--apply]");
  }
  const apply = args.includes("--apply");
  await connectDB();
  const collection = mongoose.connection.db.collection("artisans");
  const filter = { isPublic: { $exists: true } };
  const count = await collection.countDocuments(filter);
  console.log(`Số hồ sơ còn field isPublic: ${count}`);
  if (!apply) {
    console.log("Chế độ kiểm tra: chưa thay đổi dữ liệu. Thêm --apply sau khi backup.");
    return;
  }
  const result = await collection.updateMany(filter, { $unset: { isPublic: "" } });
  console.log(`Đã xóa field khỏi ${result.modifiedCount} hồ sơ.`);
  console.log(`Số hồ sơ còn field: ${await collection.countDocuments(filter)}`);
}

main().catch((error) => {
  console.error("Migration thất bại:", error.message);
  process.exitCode = 1;
}).finally(async () => { await mongoose.disconnect(); });
