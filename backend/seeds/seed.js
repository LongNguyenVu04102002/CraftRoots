// Điều phối thứ tự tạo dữ liệu

//1. Đọc biến môi trường
require("dotenv").config();

const mongoose = require("mongoose");

//2. Import cấu hình kết nối
const connectDB = require("../config/db");
//3. Import Models
const Region = require("../models/Region");
const CraftDirectory = require("../models/CraftDirectory");
const Village = require("../models/Village");
const Craft = require("../models/Craft");
const Artifact = require("../models/Artifact");
//4. Import Data mẫu
const regions = require("./data/regions");
const craftDirectories = require("./data/craftDirectories");
const villages = require("./data/villages");
const crafts = require("./data/crafts");
const artifacts = require("./data/artifacts");
//5. Import helpers
const seedBySlug = require("./helpers/seedBySlug");
const { loadSlugMap, getRequiredId } = require("./helpers/loadSlugMap");
const seedImages = require("./helpers/seedImages");

const seedBusinessData = require("./seedBusinessData");
const { enrich, refreshHeritage } = require("./helpers/enrichHeritage");
const { withSeedTranslations } = require("./helpers/seedTranslations");
const { expandSeed } = require("./helpers/expandHeritage");
const { withArtifactProfiles } = require("./helpers/seedProfiles");
//6. Thực hiện Seed
const seed = async () => {
  try {
    //Chỉ chạy khi có cấu hình db Seed riêng
    if (!process.env.SEED_MONGO_URI) {
      throw new Error("Chưa cấu hình SEED_MONGO_URI");
    }
    //Kết nối database demo
    await connectDB(process.env.SEED_MONGO_URI, { dbName: "craftroots_demo" });
    //Kiểm tra database trước khi gửi data
    if (mongoose.connection.name !== "craftroots_demo") {
      throw new Error("Database Seed không hợp lệ");
    }
    console.log("Bắt đầu seed dữ liệu.....");

    //Tạo dữ liệu theo thứ tự
    //1. Tạo data seed khu vực
    await seedBySlug(Region, regions.map(item => withSeedTranslations("regions", item)));
    //2. Tạo data danh mục thủ công
    await seedBySlug(CraftDirectory, craftDirectories.map(item => withSeedTranslations("craftDirectories", item)));

    // SEED LÀNG NGHỀ
    // Lấy Map các vùng miền chưa bị xóa
    const regionMap = await loadSlugMap(Region, {
      isDeleted: false,
    });

    // Chuẩn bị dữ liệu làng nghề
    const villageData = villages.map((item) => expandSeed("villages", withSeedTranslations("villages", enrich("villages", item)))).map(({ regionSlug, ...item }) => {
      return {
        ...item,
        regionId: getRequiredId(regionMap, regionSlug, "Region"),
        isPublished: true,
      };
    });
    // Tạo dữ liệu làng nghề
    await seedBySlug(Village, villageData);

    //SEED NGHỀ THỦ CÔNG
    // Lấy đồng thời danh mục nghề và làng nghề(vì nó quan hệ với cả 2)
    // Promise.all thực hiện 2 truy vấn cùng lúc sẽ giúp tăng tốc độ truy vấn
    const [directoryMap, villageMap] = await Promise.all([
      loadSlugMap(CraftDirectory, {
        isActive: true,
        parentId: null,
      }),

      loadSlugMap(Village, {
        isDeleted: false,
        isPublished: true,
      }),
    ]);

    // Chuyển slug thành ObjectId
    const craftData = crafts.map((item) => expandSeed("crafts", withSeedTranslations("crafts", enrich("crafts", item)))).map(({ directorySlug, villageSlugs, ...item }) => {
      return {
        ...item,

        directoryId: getRequiredId(
          directoryMap,
          directorySlug,
          "CraftDirectory",
        ),

        villageIds: villageSlugs.map((slug) =>
          getRequiredId(villageMap, slug, "Village"),
        ),

        isPublished: true,
      };
    });
    // Tạo dữ liệu nghề thủ công
    await seedBySlug(Craft, craftData);
    // SEED HIỆN VẬT
    const craftMap = await loadSlugMap(Craft, {
      isDeleted: false,
      isPublished: true,
      directoryId: {
        $in: [...directoryMap.values()],
      },
    });
    // Chuyển slug thành ObjectId
    const artifactData = artifacts.map((item) => withArtifactProfiles(expandSeed("artifacts", withSeedTranslations("artifacts", enrich("artifacts", item))))).map(
      ({ craftSlug, villageSlug, ...item }) => {
        return {
          ...item,

          craftId: getRequiredId(craftMap, craftSlug, "Craft"),

          villageId: villageSlug
            ? getRequiredId(villageMap, villageSlug, "Village")
            : null,

          isPublished: true,
        };
      },
    );

    await seedBySlug(Artifact, artifactData);

    // Bổ sung nội dung cho bản ghi seed đã tồn tại (không ghi đè nội dung tự sửa).
    await refreshHeritage(Village, "villages", villages);
    await refreshHeritage(Craft, "crafts", crafts);
    await refreshHeritage(Artifact, "artifacts", artifacts);

    // 6. BỔ SUNG HÌNH ẢNH DỮ LIỆU MẪU
    await seedImages(
      CraftDirectory,
      craftDirectories,
      "imageUrl",
      "directory",
      { isActive: true },
    );
    await seedImages(Village, villages, "mainImage", "village", {
      isDeleted: false,
    });
    await seedImages(Craft, crafts, "images", "craft", { isDeleted: false });
    await seedImages(Artifact, artifacts, "images", "artifact", {
      isDeleted: false,
    });
    console.log("Seed dữ liệu thành công!");
    // 7. Seed tài khoản và liên hệ
    await seedBusinessData();
  } catch (error) {
    console.error("Seed thất bại:", error.message);
    process.exitCode = 1;
  } finally {
    // Đóng kết nối dù thành công hay thất bại
    await mongoose.disconnect();
  }
};

// 8. Chạy Seed
seed();
