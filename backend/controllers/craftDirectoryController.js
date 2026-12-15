const { validateHeritage, invalid, validationResponse, mergeExisting, statusOnly, isObject, own } = require("../utils/heritageRequiredValidation");
const { prepareTranslations } = require("../utils/heritageTranslations");
const mongoose = require("mongoose");
const CraftDirectory = require("../models/CraftDirectory");
const Craft = require("../models/Craft");

// ==================================================
// HÀM HỖ TRỢ
// ==================================================

// Kiểm tra ID MongoDB
const isValidId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

// Xử lý lỗi dùng chung
const handleError = (res, next, error) => {
  if (res.headersSent) return next(error);

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      code: "DIRECTORY_SLUG_EXISTS", message: "Đường dẫn của nhóm nghề đã tồn tại",
    });
  }

  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      code: "DIRECTORY_INVALID", message: "Dữ liệu nhóm nghề không hợp lệ.",
    });
  }

  return next(error);
};

// ==================================================
// 1. PUBLIC: LẤY DANH SÁCH DANH MỤC ĐANG HOẠT ĐỘNG
// ==================================================

const getPublicCraftDirectories = async (req, res, next) => {
  try {
    const directories = await CraftDirectory.find({
      isActive: true,
    })
        .sort({ sortOrder: 1, name: 1 })
        .select("-__v")
        .lean();

    return res.status(200).json({
      success: true,
      message: "Lấy danh sách danh mục thành công",
      data: directories,
    });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// ==================================================
// 2. ADMIN: LẤY TẤT CẢ DANH MỤC
// ==================================================

const getAdminCraftDirectories = async (req, res, next) => {
  try {
    const directories = await CraftDirectory.find()
        .populate("parentId", "name translations.en.name")
        .sort({ sortOrder: 1, name: 1 })
        .select("-__v")
        .lean();

    return res.status(200).json({
      success: true,
      message: "Lấy danh sách danh mục quản trị thành công",
      data: directories,
    });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// ==================================================
// 3. ADMIN: THÊM DANH MỤC
// ==================================================

const createCraftDirectory = async (req, res, next) => {
  try {
    const checked = validateHeritage("DIRECTORY", req.body);
    if (invalid(checked)) return res.status(400).json(validationResponse(checked));
    req.body = checked.data;
    const { name, slug, description, imageUrl, parentId, sortOrder } = req.body;

    // Kiểm tra dữ liệu bắt buộc
    if (
        typeof name !== "string" ||
        !name.trim() ||
        typeof slug !== "string" ||
        !slug.trim()
    ) {
      return res.status(400).json({
        success: false,
        code: "DIRECTORY_FIELDS_REQUIRED", message: "Tên và đường dẫn nhóm nghề không được để trống",
      });
    }

    // Nếu thêm nhóm nghề trực thuộc
    if (parentId) {
      if (!isValidId(parentId)) {
        return res.status(400).json({
          success: false,
          code: "PARENT_DIRECTORY_ID_INVALID", message: "ID nhóm nghề cấp trên không hợp lệ",
        });
      }

      const parent = await CraftDirectory.findById(parentId)
          .select("_id isActive parentId")
          .lean();

      if (!parent) {
        return res.status(404).json({
          success: false,
          code: "PARENT_DIRECTORY_NOT_FOUND", message: "Nhóm nghề cấp trên không tồn tại",
        });
      }

      // Không thêm vào nhóm đã ẩn
      if (!parent.isActive) {
        return res.status(400).json({
          success: false,
          code: "PARENT_DIRECTORY_HIDDEN", message: "Nhóm nghề cấp trên đang bị ẩn",
        });
      }

      // Chỉ cho phép tối đa hai cấp
      if (parent.parentId) {
        return res.status(400).json({
          success: false,
          code: "DIRECTORY_DEPTH_LIMIT_CREATE", message:
              "Không thể tạo thêm nhóm trực thuộc. " +
              "Hệ thống chỉ hỗ trợ tối đa hai cấp nhóm nghề.",
        });
      }
    }

    const newDirectory = await CraftDirectory.create({
      translations: prepareTranslations("CraftDirectory", req.body),
      name: name.trim(),
      slug: slug.trim(),
      description,
      imageUrl,
      parentId: parentId || null,
      sortOrder: sortOrder ?? 0,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Thêm nhóm nghề thành công",
      data: newDirectory,
    });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// ==================================================
// 4. ADMIN: CẬP NHẬT DANH MỤC
// ==================================================

const updateCraftDirectory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        code: "DIRECTORY_ID_INVALID", message: "ID nhóm nghề không hợp lệ",
      });
    }

    const directory = await CraftDirectory.findById(id);

    if (!directory) {
      return res.status(404).json({
        success: false,
        code: "DIRECTORY_NOT_FOUND", message: "Không tìm thấy nhóm nghề",
      });
    }

    if (!isObject(req.body)) return res.status(400).json(validationResponse(validateHeritage("DIRECTORY", req.body)));
    if (!statusOnly(req.body, "isActive")) {
      const fields = ["name", "slug", "description", "parentId", "sortOrder", "isActive"];
      const merged = mergeExisting(directory, req.body, fields);
      if (own(req.body, "position")) merged.position = req.body.position;
      const checked = validateHeritage("DIRECTORY", merged);
      if (invalid(checked)) return res.status(400).json(validationResponse(checked));
      for (const key of fields) if (own(req.body, key)) req.body[key] = checked.data[key];
      if (!directory.slug) req.body.slug = checked.data.slug;
    }

    const { name, slug, description, imageUrl, parentId, sortOrder, isActive } =
        req.body;

    const translations = prepareTranslations("CraftDirectory", req.body, directory);

    // Kiểm tra trạng thái gửi lên
    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        code: "VISIBILITY_INVALID", message: "Trạng thái hiển thị không hợp lệ",
      });
    }

    // Xác định nhóm cấp trên sau khi cập nhật
    const nextParentId =
        parentId !== undefined ? parentId || null : directory.parentId;

    // Xác định trạng thái sau khi cập nhật
    const nextIsActive = isActive !== undefined ? isActive : directory.isActive;

    const parentChanged =
        String(nextParentId || "") !== String(directory.parentId || "");

    // ==========================================
    // KIỂM TRA NHÓM NGHỀ CẤP TRÊN
    // ==========================================

    if (nextParentId) {
      if (!isValidId(nextParentId)) {
        return res.status(400).json({
          success: false,
          code: "PARENT_DIRECTORY_ID_INVALID", message: "ID nhóm nghề cấp trên không hợp lệ",
        });
      }

      // Không được chọn chính mình
      if (directory._id.equals(nextParentId)) {
        return res.status(400).json({
          success: false,
          code: "DIRECTORY_SELF_PARENT", message: "Không thể chọn chính nhóm nghề này làm nhóm cấp trên",
        });
      }

      const parent = await CraftDirectory.findById(nextParentId)
          .select("_id isActive parentId")
          .lean();

      if (!parent) {
        return res.status(404).json({
          success: false,
          code: "PARENT_DIRECTORY_NOT_FOUND", message: "Nhóm nghề cấp trên không tồn tại",
        });
      }

      // Không cho chuyển vào nhóm đã ẩn
      // hoặc khôi phục khi nhóm cấp trên đang ẩn
      if (!parent.isActive && (parentChanged || nextIsActive)) {
        return res.status(400).json({
          success: false,
          code: "PARENT_DIRECTORY_RESTORE_REQUIRED", message:
              "Nhóm nghề cấp trên đang bị ẩn. " +
              "Vui lòng khôi phục nhóm cấp trên trước.",
        });
      }

      // Không cho tạo cấp thứ ba
      if (parent.parentId) {
        return res.status(400).json({
          success: false,
          code: "DIRECTORY_DEPTH_LIMIT", message: "Hệ thống chỉ hỗ trợ tối đa hai cấp nhóm nghề",
        });
      }

      // Nhóm đang chứa các nhóm trực thuộc
      // không thể chuyển thành nhóm cấp dưới
      const childCount = await CraftDirectory.countDocuments({
        parentId: id,
      });

      if (childCount > 0) {
        return res.status(409).json({
          success: false,
          code: "DIRECTORY_HAS_CHILDREN", message:
              "Nhóm nghề này đang chứa các nhóm trực thuộc. " +
              "Không thể chuyển thành nhóm cấp dưới.",
          data: {
            childCount,
          },
        });
      }
    }

    // ==========================================
    // KIỂM TRA KHI ẨN NHÓM NGHỀ
    // ==========================================

    if (!nextIsActive) {
      const activeChildCount = await CraftDirectory.countDocuments({
        parentId: id,
        isActive: true,
      });

      if (activeChildCount > 0) {
        return res.status(409).json({
          success: false,
          code: "DIRECTORY_HIDE_CHILDREN", params: { count: activeChildCount }, message:
              `Không thể ẩn nhóm nghề vì còn ` +
              `${activeChildCount} nhóm trực thuộc đang hoạt động. ` +
              "Vui lòng ẩn các nhóm trực thuộc trước.",
          data: {
            activeChildCount,
          },
        });
      }
    }

    // ==========================================
    // CẬP NHẬT DỮ LIỆU
    // ==========================================

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          code: "DIRECTORY_NAME_REQUIRED", message: "Tên nhóm nghề không được để trống",
        });
      }

      directory.name = name.trim();
    }

    if (slug !== undefined) {
      if (typeof slug !== "string" || !slug.trim()) {
        return res.status(400).json({
          success: false,
          code: "DIRECTORY_SLUG_REQUIRED", message: "Đường dẫn nhóm nghề không được để trống",
        });
      }

      directory.slug = slug.trim();
    }

    if (description !== undefined) {
      directory.description = description;
    }

    if (imageUrl !== undefined) {
      directory.imageUrl = imageUrl;
    }

    if (parentId !== undefined) {
      directory.parentId = nextParentId;
    }

    if (sortOrder !== undefined) {
      directory.sortOrder = sortOrder;
    }

    if (isActive !== undefined) {
      directory.isActive = isActive;
    }

    directory.translations = translations;
    await directory.save();

    return res.status(200).json({
      success: true,
      message: "Cập nhật nhóm nghề thành công",
      data: directory,
    });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// ==================================================
// 5. ADMIN: ẨN DANH MỤC
// ==================================================

const deleteCraftDirectory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        code: "DIRECTORY_ID_INVALID", message: "ID nhóm nghề không hợp lệ",
      });
    }

    const directory = await CraftDirectory.findById(id);

    if (!directory) {
      return res.status(404).json({
        success: false,
        code: "DIRECTORY_NOT_FOUND", message: "Không tìm thấy nhóm nghề",
      });
    }

    // Kiểm tra nhóm trực thuộc đang hoạt động
    const activeChildCount = await CraftDirectory.countDocuments({
      parentId: id,
      isActive: true,
    });

    if (activeChildCount > 0) {
      return res.status(409).json({
        success: false,
        code: "DIRECTORY_HIDE_NAMED_CHILDREN", params: { name: directory.name, count: activeChildCount }, message:
            `Không thể ẩn nhóm nghề "${directory.name}" ` +
            `vì còn ${activeChildCount} nhóm trực thuộc đang hoạt động. ` +
            "Vui lòng ẩn các nhóm trực thuộc trước.",
        data: {
          activeChildCount,
        },
      });
    }

    // Chỉ ẩn, không xóa dữ liệu
    directory.isActive = false;

    await directory.save();

    return res.status(200).json({
      success: true,
      message: "Ẩn nhóm nghề thành công",
      data: directory,
    });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// ==================================================
// 6. ADMIN: XÓA VĨNH VIỄN DANH MỤC
// ==================================================

const permanentlyDeleteCraftDirectory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        code: "DIRECTORY_ID_INVALID", message: "ID nhóm nghề không hợp lệ",
      });
    }

    const directory = await CraftDirectory.findById(id).select("_id name").lean();

    if (!directory) {
      return res.status(404).json({
        success: false,
        code: "DIRECTORY_NOT_FOUND", message: "Không tìm thấy nhóm nghề",
      });
    }

    // Kiểm tra tất cả dữ liệu liên quan
    const [craftCount, childCount] = await Promise.all([
      Craft.countDocuments({
        directoryId: id,
      }),

      CraftDirectory.countDocuments({
        parentId: id,
      }),
    ]);

    // Chặn xóa nếu còn dữ liệu liên kết
    if (craftCount > 0 || childCount > 0) {
      return res.status(409).json({
        success: false,
        code: "DIRECTORY_DELETE_IN_USE", params: { name: directory.name, craftCount: craftCount, childCount: childCount }, message:
            `Không thể xóa nhóm nghề "${directory.name}" ` +
            `vì còn ${craftCount} nghề thủ công và ` +
            `${childCount} nhóm nghề trực thuộc. ` +
            "Vui lòng chuyển dữ liệu sang nhóm khác trước khi xóa.",
        data: {
          craftCount,
          childCount,
        },
      });
    }

    // Xóa vĩnh viễn
    const deletedDirectory = await CraftDirectory.findByIdAndDelete(id).select("_id").lean();

    if (!deletedDirectory) {
      return res.status(404).json({
        success: false,
        code: "DIRECTORY_GONE", message: "Nhóm nghề không còn tồn tại",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Xóa nhóm nghề vĩnh viễn thành công",
    });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// ==================================================
// EXPORT TẤT CẢ CHỨC NĂNG
// ==================================================

module.exports = {
  getPublicCraftDirectories,
  getAdminCraftDirectories,
  createCraftDirectory,
  updateCraftDirectory,
  deleteCraftDirectory,
  permanentlyDeleteCraftDirectory,
};
