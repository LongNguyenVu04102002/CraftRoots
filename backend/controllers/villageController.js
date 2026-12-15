const { prepareTranslations } = require("../utils/heritageTranslations");
const Village = require("../models/Village");
const { parsePagination } = require("../utils/pagination");
const Region = require("../models/Region");
const { stripProvincePrefix } = require("../data/vietnamLocations");

const escapeRegex = (text = "") =>
  text.toString().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const slugify = (text = "") =>
  text
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/(^-|-$)/g, "");

const buildProvinceFilter = (province = "") => {
  const baseName = stripProvincePrefix(province);
  if (!baseName) return undefined;
  return new RegExp(
    `^\\s*(?:TP(?:\\.\\s*|\\s+)|Thành phố\\s+|Tỉnh\\s+)?${escapeRegex(baseName)}\\s*$`,
    "i",
  );
};

const stripCommunePrefix = (commune = "") =>
  commune
    .toString()
    .normalize("NFC")
    .trim()
    .replace(/^(?:Xã|Phường|Thị trấn|TT\.?)\s+/i, "")
    .trim();

const buildCommuneFilter = (commune = "") => {
  const baseName = stripCommunePrefix(commune);
  if (!baseName) return undefined;
  return new RegExp(
    `^\\s*(?:Xã\\s+|Phường\\s+|Thị trấn\\s+|TT\\.?\\s*)?${escapeRegex(baseName)}\\s*$`,
    "i",
  );
};

const buildSearchConditions = (search = "") => {
  const keyword = escapeRegex(search.toString().normalize("NFC").trim());
  if (!keyword) return null;
  const regex = new RegExp(keyword, "i");
  return [
    { name: regex },
    { description: regex },
    { history: regex },
    { "translations.en.name": regex },
    { "translations.en.description": regex },
    { "translations.en.history": regex },
    { "translations.en.address": regex },
    { province: regex },
    { commune: regex },
  ];
};

const buildVillageQueryFilter = (
  { search, regionId, province, commune },
  baseFilter = {},
) => {
  const filter = { ...baseFilter };

  if (regionId) {
    filter.regionId = regionId;
  }

  const provinceFilter = province ? buildProvinceFilter(province) : undefined;
  if (provinceFilter) {
    filter.province = provinceFilter;
  }

  const communeFilter = commune ? buildCommuneFilter(commune) : undefined;
  if (communeFilter) {
    filter.commune = communeFilter;
  }

  const searchOr = buildSearchConditions(search);
  if (searchOr) {
    filter.$or = searchOr;
  }

  return filter;
};

// ======================================
// PUBLIC: LẤY DANH SÁCH VILLAGE
// ======================================

const getPublicVillages = async (req, res, next) => {
  try {
    const {
      search,
      regionId,
      province,
      commune,
    } = req.query;

    const pagination = parsePagination(req.query, {
      defaultLimit: 10,
      maxLimit: 1000,
    });
    if (!pagination) {
      return res.status(400).json({
        success: false,
        code: "PAGINATION_INVALID", message: "Tham số phân trang không hợp lệ.",
      });
    }
    const { page, limit, skip } = pagination;

    const filter = buildVillageQueryFilter(
      { search, regionId, province, commune },
      { isPublished: true, isDeleted: false },
    );

    const [villages, total] = await Promise.all([
      Village.find(filter)
        .populate("regionId", "name slug translations.en.name translations.en.address")
        .sort({ _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Village.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: villages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getPublicVillageBySlug = async (req, res, next) => {
  try {
    const village = await Village.findOne({
      slug: req.params.slug,
      isPublished: true,
      isDeleted: false,
    })
      .populate("regionId", "name slug translations.en.name translations.en.address")
      .lean();

    if (!village) {
      return res
        .status(404)
        .json({ success: false, code: "VILLAGE_NOT_FOUND", message: "Village not found" });
    }

    return res.status(200).json({ success: true, data: village });
  } catch (error) {
    return next(error);
  }
};

// ======================================
// ADMIN: LẤY TẤT CẢ VILLAGE
// ======================================

const getAllVillages = async (req, res, next) => {
  try {
    const {
      search,
      regionId,
      province,
      commune,
      isPublished,
    } = req.query;

    const pagination = parsePagination(req.query, {
      defaultLimit: 10,
      maxLimit: 1000,
    });
    if (!pagination) {
      return res.status(400).json({
        success: false,
        code: "PAGINATION_INVALID", message: "Tham số phân trang không hợp lệ.",
      });
    }
    const { page, limit, skip } = pagination;

    const baseFilter = { isDeleted: false };
    if (isPublished !== undefined) {
      baseFilter.isPublished = isPublished === "true";
    }

    const filter = buildVillageQueryFilter(
      { search, regionId, province, commune },
      baseFilter,
    );

    const [villages, total] = await Promise.all([
      Village.find(filter)
        .populate("regionId", "name slug translations.en.name translations.en.address")
        .sort({ _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Village.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: villages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================
// ADMIN: LẤY CHI TIẾT VILLAGE
// ======================================

const getVillageById = async (req, res, next) => {
  try {
    const village = await Village.findOne({
      _id: req.params.id,
      isDeleted: false,
    })
      .populate("regionId", "name slug translations.en.name translations.en.address")
      .lean();

    if (!village) {
      return res.status(404).json({
        success: false,
        code: "VILLAGE_NOT_FOUND", message: "Village not found",
      });
    }

    res.status(200).json({
      success: true,
      data: village,
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================
// ADMIN: THÊM VILLAGE
// ======================================

const createVillage = async (req, res, next) => {
  try {
    const {
      name,
      slug,
      regionId,
      province,
      commune,
      address,
      history,
      description,
      mainImage,
      isPublished,
    } = req.body;

    // Kiểm tra Region tồn tại
    const region = await Region.exists({
      _id: regionId,
      isDeleted: false,
    });

    if (!region) {
      return res.status(404).json({
        success: false,
        code: "REGION_NOT_FOUND", message: "Region not found",
      });
    }

    // Kiểm tra tên làng nghề và tự tạo slug nếu để trống
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        code: "VILLAGE_NAME_REQUIRED", message: "Village name is required",
      });
    }

    const finalSlug = slugify(slug && slug.trim() ? slug : name);
    if (!finalSlug) {
      return res.status(400).json({
        success: false,
        code: "VILLAGE_SLUG_INVALID", message: "Invalid village slug",
      });
    }

    // Kiểm tra slug trùng
    const existingVillage = await Village.exists({ slug: finalSlug });

    if (existingVillage) {
      return res.status(400).json({
        success: false,
        code: "VILLAGE_SLUG_EXISTS", message: "Village slug already exists",
      });
    }

    const village = await Village.create({
      translations: prepareTranslations("Village", req.body),
      name,
      slug: finalSlug,
      regionId,
      province,
      commune,
      address,
      history,
      description,
      mainImage,
      isPublished,
    });

    res.status(201).json({
      success: true,
      message: "Create village successfully",
      data: village,
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================
// ADMIN: CẬP NHẬT VILLAGE
// ======================================

const updateVillage = async (req, res, next) => {
  try {
    const village = await Village.findOne({
      _id: req.params.id,
      isDeleted: false,
    });

    if (!village) {
      return res.status(404).json({
        success: false,
        code: "VILLAGE_NOT_FOUND", message: "Village not found",
      });
    }

    const translations = prepareTranslations("Village", req.body, village);

    const updateData = { ...req.body };

    // Không cho cập nhật các trường quản lý hệ thống
    delete updateData._id;
    delete updateData.isDeleted;
    delete updateData.createdAt;
    delete updateData.updatedAt;

    // Kiểm tra Region nếu có thay đổi
    if (updateData.regionId) {
      const region = await Region.exists({
        _id: updateData.regionId,
        isDeleted: false,
      });

      if (!region) {
        return res.status(404).json({
          success: false,
          code: "REGION_NOT_FOUND", message: "Region not found",
        });
      }
    }

    // Chuẩn hóa / tự sinh slug nếu để trống và kiểm tra trùng
    if (updateData.slug !== undefined) {
      const rawSlug = updateData.slug.toString().trim();
      updateData.slug = slugify(rawSlug || updateData.name || village.name);
    } else if (updateData.name !== undefined) {
      updateData.slug = slugify(updateData.name);
    }

    if (updateData.slug !== undefined) {
      if (!updateData.slug) {
        return res.status(400).json({
          success: false,
          code: "VILLAGE_SLUG_INVALID", message: "Invalid village slug",
        });
      }

      const existingVillage = await Village.exists({
        slug: updateData.slug,
        _id: { $ne: req.params.id },
      });

      if (existingVillage) {
        return res.status(400).json({
          success: false,
          code: "VILLAGE_SLUG_EXISTS", message: "Village slug already exists",
        });
      }
    }

    delete updateData.translations;
    Object.assign(village, updateData);
    village.translations = translations;

    await village.save();

    res.status(200).json({
      success: true,
      message: "Update village successfully",
      data: village,
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================
// ADMIN: ẨN / HIỆN VILLAGE
// ======================================

const changeVillageStatus = async (req, res, next) => {
  try {
    const { isPublished } = req.body;

    if (typeof isPublished !== "boolean") {
      return res.status(400).json({
        success: false,
        code: "PUBLISHED_BOOLEAN_REQUIRED", message: "isPublished must be true or false",
      });
    }

    const village = await Village.findOneAndUpdate(
      {
        _id: req.params.id,
        isDeleted: false,
      },
      {
        isPublished,
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!village) {
      return res.status(404).json({
        success: false,
        code: "VILLAGE_NOT_FOUND", message: "Village not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Change village status successfully",
      data: village,
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================
// ADMIN: XÓA MỀM VILLAGE
// ======================================

const deleteVillage = async (req, res, next) => {
  try {
    const village = await Village.findOneAndUpdate(
      {
        _id: req.params.id,
        isDeleted: false,
      },
      {
        isDeleted: true,
        isPublished: false,
      },
      {
        new: true,
      },
    ).lean();

    if (!village) {
      return res.status(404).json({
        success: false,
        code: "VILLAGE_NOT_FOUND", message: "Village not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Delete village successfully",
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================
// EXPORT CONTROLLERS
// ======================================

module.exports = {
  getPublicVillages,
  getPublicVillageBySlug,
  getAllVillages,
  getVillageById,
  createVillage,
  updateVillage,
  changeVillageStatus,
  deleteVillage,
};
