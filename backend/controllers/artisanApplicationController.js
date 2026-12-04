const User = require("../models/User");
const {
  validateArtisanApplication,
  validateReviewArtisanApplication,
} = require("../services/validationService");

//USER: gửi đơn đăng ký thành ARTISAN
const applyForArtisan = async (req, res) => {
  try {
    //1. Lấy userId từ middleware authenticate
    const userId = req.user._id;
    //2. Validate dữ liệu đầu vào
    const error = validateArtisanApplication(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error,
      });
    }
    //3. Lấy dữ liệu đã kiểm tra
    const { introduction, experienceYears, evidenceUrls = [] } = req.body;
    //4. Thời gian gửi đơn
    const now = new Date();
    //5. Tìm USER đủ điều kiện và cập nhật đơn
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        role: "USER",
        accountStatus: "ACTIVE",
        // Chỉ cho phép gửi lần đầu hoặc gửi lại khi bị từ chối
        $or: [
          {
            "artisanApplication.status": {
              $in: ["NOT_REQUESTED", "REJECTED"],
            },
          },
          {
            "artisanApplication.status": {
              $exists: false,
            },
          },
        ],
      },
      {
        $set: {
          //Trạng thái đơn
          "artisanApplication.status": "PENDING",
          //Thông tin đăng ký
          "artisanApplication.introduction": introduction.trim(),
          "artisanApplication.experienceYears": experienceYears,
          "artisanApplication.evidenceUrls": evidenceUrls.map((url) =>
            url.trim(),
          ),
          // Thời gian gửi
          "artisanApplication.submittedAt": now,
          // Xóa thông tin xét duyệt của đơn trước
          "artisanApplication.reviewNote": "",
          "artisanApplication.reviewedAt": null,
          "artisanApplication.reviewedBy": null,
        },
      },
      { new: true, runValidators: true },
    ).select("fullName email role artisanApplication");
    // 6. Không tìm thấy tài khoản đủ điều kiện
    if (!updatedUser) {
      return res.status(409).json({
        success: false,
        message:
          "Tài khoản không đủ điều kiện gửi đơn hoặc đã có đơn chờ xét duyệt",
      });
    }
    // 7. Trả kết quả thành công
    return res.status(201).json({
      success: true,
      message: "Gửi đơn đăng ký nghệ nhân thành công",
      data: {
        artisanApplication: updatedUser.artisanApplication,
      },
    });
  } catch (error) {
    console.error("Apply For Artisan Error:", error);

    return res.status(500).json({
      success: false,
      message: "Lỗi server khi gửi đơn đăng ký nghệ nhân",
    });
  }
};
// USER: Xem trạng thái đơn đăng ký nghệ nhân của mình
const getMyArtisanApplication = async (req, res) => {
  try {
    //1. Lấy User từ middleware authenticate
    const user = req.user;
    //2. Lấy thông tin đơn đăng ký
    const application = user.artisanApplication;
    //3. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Lấy thông tin đơn đăng ký thành công",
      data: {
        role: user.role,

        artisanApplication: application || {
          status: "NOT_REQUESTED",
        },

        artisanAccess: {
          source: user.artisanAccess?.source ?? null,
          grantedAt: user.artisanAccess?.grantedAt ?? null,
        },
      },
    });
  } catch (error) {
    console.error("Get My Artisan Application Error:", error);

    return res.status(500).json({
      success: false,
      message: "Lỗi server khi lấy thông tin đơn đăng ký",
    });
  }
};

// ARTISAN: cập nhật thông tin nghề trong hồ sơ đăng ký đã được duyệt.
const updateArtisanProfile = async (req, res) => {
  try {
    const error = validateArtisanApplication(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const { introduction, experienceYears, evidenceUrls = [] } = req.body;
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        role: "ARTISAN",
        accountStatus: "ACTIVE",
        "artisanApplication.status": "APPROVED",
      },
      {
        $set: {
          "artisanApplication.introduction": introduction.trim(),
          "artisanApplication.experienceYears": experienceYears,
          "artisanApplication.evidenceUrls": evidenceUrls.map((url) => url.trim()),
        },
      },
      { new: true, runValidators: true },
    ).select("artisanApplication");

    if (!updatedUser) {
      return res.status(409).json({
        success: false,
        message: "Chỉ nghệ nhân đã được duyệt hồ sơ mới có thể cập nhật hồ sơ nghề",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Cập nhật hồ sơ nghệ nhân thành công",
      data: { artisanApplication: updatedUser.artisanApplication },
    });
  } catch (error) {
    console.error("Update Artisan Profile Error:", error);
    return res.status(500).json({ success: false, message: "Lỗi server khi cập nhật hồ sơ nghệ nhân" });
  }
};

// ADMIN: Lấy danh sách đơn đăng ký nghệ nhân
const getArtisanApplications = async (req, res) => {
  try {
    //1. Phân trang
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      20,
      Math.max(1, parseInt(req.query.limit, 10) || 10),
    );
    const skip = (page - 1) * limit;
    //2. Lọc theo trạng thái đơn
    const status =
      req.query.status === undefined ? "PENDING" : req.query.status;
    if (
      typeof status !== "string" ||
      !["PENDING", "APPROVED", "REJECTED", "ALL"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Trạng thái lọc không hợp lệ",
      });
    }
    // 3. Tạo điều kiện tìm kiếm
    const filter =
      status === "ALL"
        ? {
            "artisanApplication.status": {
              $in: ["PENDING", "APPROVED", "REJECTED"],
            },
          }
        : {
            "artisanApplication.status": status,
          };
    // 4. Lấy danh sách đơn
    const applications = await User.find(filter)
      .select(
        "fullName email phone avatarUrl role accountStatus artisanApplication createdAt",
      )
      .sort({
        "artisanApplication.submittedAt": -1,
        _id: -1,
      })
      .skip(skip)
      .limit(limit)
      .lean();
    // 5. Đếm tổng số đơn thỏa điều kiện
    const total = await User.countDocuments(filter);
    // 6. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Lấy danh sách đơn đăng ký thành công",
      data: {
        applications,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("Get Artisan Applications Error:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi server khi lấy danh sách đơn đăng ký",
    });
  }
};
// ADMIN: Duyệt hoặc từ chối đơn đăng ký nghệ nhân
const reviewArtisanApplication = async (req, res) => {
  try {
    // 1. Lấy ID USER từ URL
    const { userId } = req.params;

    // 2. Validate ObjectId
    if (!/^[0-9a-fA-F]{24}$/.test(userId)) {
      return res.status(400).json({
        success: false,
        message: "ID tài khoản không hợp lệ",
      });
    }
    // 3. Validate request body
    const error = validateReviewArtisanApplication(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error,
      });
    }
    // 4. Lấy dữ liệu đã validate
    const { decision, reviewNote = "" } = req.body;
    const now = new Date();
    // 5. Tạo dữ liệu cần cập nhật
    const updates = {
      "artisanApplication.status": decision,
      "artisanApplication.reviewNote": reviewNote.trim(),
      "artisanApplication.reviewedAt": now,
      "artisanApplication.reviewedBy": req.user._id,
    };
    // Duyệt thành công => đồng thời cấp Role ARTISAN
    if (decision === "APPROVED") {
      updates.role = "ARTISAN";

      // Lưu thông tin cấp quyền nghệ nhân
      updates.artisanAccess = {
        source: "APPLICATION",
        grantedAt: now,
        grantedBy: req.user._id,
        grantNote: reviewNote.trim(),
      };
    }
    // 6. Cập nhật có điều kiện
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        role: "USER",
        accountStatus: "ACTIVE",
        "artisanApplication.status": "PENDING",
      },
      {
        $set: updates,
      },
      {
        new: true,
        runValidators: true,
      },
    ).select(
      "fullName email role accountStatus artisanApplication artisanAccess",
    );
    //7. Không cập nhật được
    if (!updatedUser) {
      const exists = await User.exists({ _id: userId });
      if (!exists) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy tài khoản",
        });
      }
      return res.status(409).json({
        success: false,
        message:
          "Đơn không còn ở trạng thái PENDING hoặc tài khoản không đủ điều kiện xét duyệt",
      });
    }
    // 8. Thành công
    return res.status(200).json({
      success: true,
      message:
        decision === "APPROVED"
          ? "Duyệt đơn nghệ nhân thành công"
          : "Từ chối đơn nghệ nhân thành công",
      data: {
        user: updatedUser,
      },
    });
  } catch (error) {
    console.error("Review Artisan Application Error:", error);

    return res.status(500).json({
      success: false,
      message: "Lỗi server khi xét duyệt đơn nghệ nhân",
    });
  }
};

module.exports = {
  applyForArtisan,
  getMyArtisanApplication,
  updateArtisanProfile,
  getArtisanApplications,
  reviewArtisanApplication,
};
