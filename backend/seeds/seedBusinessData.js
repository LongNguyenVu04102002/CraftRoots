//Tách riêng tránh việc file seed.js dài và khó quản lý
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { createHash } = require("crypto");

const User = require("../models/User");
const Contact = require("../models/Contact");

const users = require("./data/users");
const contacts = require("./data/contacts");

const seedByKey = require("./helpers/seedByKey");
const seedArtisans = require("./seedArtisans");

// I. SEED TÀI KHOẢN
const seedUsers = async () => {
  // 1. Lấy mật khẩu từ biến môi trường
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const userPassword = process.env.SEED_USER_PASSWORD;

  // 2. Kiểm tra mật khẩu
  for (const password of [adminPassword, userPassword]) {
    if (!password || password.length < 12 || bcrypt.truncates(password)) {
      throw new Error(
        "Mật khẩu Seed phải từ 12 ký tự và không vượt quá 72 byte",
      );
    }
  }

  if (adminPassword === userPassword) {
    throw new Error("Mật khẩu Admin và User Seed phải khác nhau");
  }

  // 3. Seed tài khoản và Hash Password
  await seedByKey(User, users, "email", async (item) => ({
    ...item,
    passwordHash: await bcrypt.hash(
      item.role === "ADMIN" ? adminPassword : userPassword,
      12,
    ),
  }));

  // 4. Lấy ID Admin để Seed Contact
  const admin = await User.findOne({
    email: "admin@craftroots.test",
    role: "ADMIN",
    accountStatus: "ACTIVE",
  })
    .select("_id")
    .lean();

  if (!admin) {
    throw new Error("Không tìm thấy Admin demo đang hoạt động");
  }

  return admin._id;
};
// Tạo ObjectId ổn định cho dữ liệu mẫu
const demoId = (key) => {
  const hex = createHash("sha256")
    .update(`craftroots-demo:${key}`)
    .digest("hex")
    .slice(0, 24);

  return new mongoose.Types.ObjectId(hex);
};
// II. SEED DỮ LIỆU LIÊN HỆ
const seedContacts = async (adminId) => {
  // 1. Chuyển seedKey thành ObjectId
  const contactData = contacts.map(({ seedKey, ...item }) => ({
    ...item,
    _id: demoId(seedKey),
  }));

  // 2. Bổ sung thông tin xử lý cho bản ghi mới
  await seedByKey(Contact, contactData, "_id", (item) => {
    if (item.status === "RESOLVED") {
      return {
        ...item,
        resolvedBy: adminId,
        resolvedAt: new Date(),
      };
    }

    return item;
  });
};
// III. THỰC THI SEED DỮ LIỆU NGHIỆP VỤ
const seedBusinessData = async () => {
  // Kiểm tra đúng database demo
  if (mongoose.connection.name !== "craftroots_demo") {
    throw new Error("Chỉ được Seed nghiệp vụ vào database craftroots_demo");
  }

  // 1. Seed tài khoản
  const adminId = await seedUsers();

  // 2. Seed liên hệ
  await seedContacts(adminId);

  // 3. Seed tài khoản và hồ sơ nghệ nhân mẫu
  await seedArtisans(adminId);
};

module.exports = seedBusinessData;
