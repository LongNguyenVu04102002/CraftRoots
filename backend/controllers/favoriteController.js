const mongoose = require("mongoose");

const Favorite = require("../models/Favorite");
const Village = require("../models/Village");
const Craft = require("../models/Craft");
const Artifact = require("../models/Artifact");

const { publicFilter, activeDirectoryIds } = require("./artifactController");

// ========================================
// I. HÀM DÙNG CHUNG
// ========================================

const TYPES = ["VILLAGE", "CRAFT", "ARTIFACT"];

const MODELS = {
  VILLAGE: Village,
  CRAFT: Craft,
  ARTIFACT: Artifact,
};

// Kiểm tra loại nội dung và ID
const isValidTarget = (item) => {
  return TYPES.includes(item?.targetType) &&
    typeof item?.targetId === "string" &&
    /^[a-f0-9]{24}$/i.test(item.targetId) &&
    mongoose.Types.ObjectId.isValid(item.targetId);
};
// Kiểm tra danh sách gửi lên
const isValidList = (items) =>
  Array.isArray(items) && items.length <= 100 && items.every(isValidTarget);

// Lấy danh sách yêu thích theo tài khoản
const findFavorites = (userId) => {
  return Favorite.find({ user: userId })
    .select("targetType targetId -_id")
    .sort({ createdAt: -1 })
    .lean();
};
// Lấy thông tin các nội dung vẫn đang công khai
const findPublicItems = async (items) => {
  const results = await Promise.all(
    TYPES.map(async (type) => {
      const ids = items
        .filter((item) => item.targetType === type)
        .map((item) => item.targetId);

      if (!ids.length) return [];

      let filter = {
        isPublished: true,
        isDeleted: false,
      };

      if (type === "CRAFT") {
        filter.directoryId = {
          $in: await activeDirectoryIds(),
        };
      }

      if (type === "ARTIFACT") {
        filter = await publicFilter();
      }

      const rows = await MODELS[type]
        .find({
          ...filter,
          _id: { $in: ids },
        })
        .select("name slug mainImage images translations.en.name")
        .lean();

      return rows.map((row) => ({
        targetType: type,
        targetId: String(row._id),
        name: row.name,
        translations: row.translations,
        slug: row.slug,
        image: row.mainImage || row.images?.[0] || "",
      }));
    }),
  );

  return results.flat();
};

//Thêm yêu thích nếu chưa tồn tại
const saveFavorite = async (userId, item) => {
  const filter = {
    user: userId,
    targetType: item.targetType,
    targetId: item.targetId,
  };
  try {
    await Favorite.updateOne(
      filter,
      { $setOnInsert: filter },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
};

// ========================================
// II. LẤY DANH SÁCH YÊU THÍCH
// ========================================
const getFavorites = async (req, res, next) => {
  try {
    const data = await findFavorites(req.user._id);

    return res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

// ========================================
// III. THÊM YÊU THÍCH
// ========================================
const addFavorite = async (req, res, next) => {
  try {
    const item = {
      targetType: req.params.type,
      targetId: req.params.id,
    };
    if (!isValidTarget(item)) {
      return res.status(400).json({
        success: false,
        code: "FAVORITE_INVALID", message: "Dữ liệu yêu thích không hợp lệ",
      });
    }
    const items = await findPublicItems([item]);

    if (!items.length) {
      return res.status(404).json({
        success: false,
        code: "FAVORITE_CONTENT_UNAVAILABLE", message: "Nội dung không tồn tại hoặc chưa công khai",
      });
    }
    await saveFavorite(req.user._id, item);
    return res.json({
      success: true,
      message: "Đã thêm vào yêu thích",
      data: await findFavorites(req.user._id),
    });
  } catch (error) {
    next(error);
  }
};
// ========================================
// IV. BỎ YÊU THÍCH
// ========================================
const removeFavorite = async (req, res, next) => {
  try {
    const item = {
      targetType: req.params.type,
      targetId: req.params.id,
    };
    if (!isValidTarget(item)) {
      return res.status(400).json({
        success: false,
        code: "DATA_INVALID", message: "Dữ liệu không hợp lệ",
      });
    }
    await Favorite.deleteOne({
      user: req.user._id,
      ...item,
    });

    return res.json({
      success: true,
      message: "Đã bỏ yêu thích",
      data: await findFavorites(req.user._id),
    });
  } catch (error) {
    next(error);
  }
};

// ========================================
// V. ĐỒNG BỘ YÊU THÍCH TỪ GUEST
// ========================================

const mergeFavorites = async (req, res, next) => {
  try {
    const { items } = req.body;

    if (!isValidList(items)) {
      return res.status(400).json({
        success: false,
        code: "FAVORITE_LIST_INVALID", message: "Danh sách yêu thích không hợp lệ",
      });
    }

    const publicItems = await findPublicItems(items);

    for (const item of publicItems) {
      await saveFavorite(req.user._id, item);
    }

    return res.json({
      success: true,
      data: await findFavorites(req.user._id),
    });
  } catch (error) {
    next(error);
  }
};

// ========================================
// VI. LẤY THÔNG TIN NỘI DUNG CÔNG KHAI
// ========================================

const resolveFavorites = async (req, res, next) => {
  try {
    const { items } = req.body;

    if (!isValidList(items)) {
      return res.status(400).json({
        success: false,
        code: "LIST_INVALID", message: "Danh sách không hợp lệ",
      });
    }

    const data = await findPublicItems(items);

    return res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFavorites,
  addFavorite,
  removeFavorite,
  mergeFavorites,
  resolveFavorites,
};
