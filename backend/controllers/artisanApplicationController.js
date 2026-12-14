const mongoose = require("mongoose");
const { parsePagination } = require("../utils/pagination");

const User = require("../models/User");
const Artisan = require("../models/Artisan");

const {
  validateArtisanApplication,
  validateReviewArtisanApplication,
} = require("../services/validationService");

const {
  createOrRestoreArtisanProfile,
  rejectOverdueArtisanChanges,
} = require("../services/artisanService");
// Kiểm tra tài khoản hiện đang bị thu hồi quyền nghệ nhân
const hasRevokedArtisanAccess = (user) => {
  return (
    user.role === "USER" &&
    Boolean(
      user.artisanRevokedAt ||
      user.artisanAccess?.source ||
      user.artisanAccess?.grantedAt ||
      user.artisanApplication?.status === "APPROVED",
    )
  );
};

// Điều kiện tài khoản chưa từng được cấp quyền nghệ nhân
const neverGrantedArtisanFilter = {
  artisanRevokedAt: null,
  "artisanAccess.source": null,
  "artisanAccess.grantedAt": null,
};
//USER: gửi đơn đăng ký thành ARTISAN
const applyForArtisan = async (req, res) => {
  try {
    //1. Lấy userId từ middleware authenticate
    const userId = req.user._id;
    //2. Validate dữ liệu đầu vào
    const error = validateArtisanApplication(req.body, true);
    if (error) {
      return res.status(400).json({
        success: false,
        ...error,
      });
    }
    //3. Lấy dữ liệu đã kiểm tra
    const { introduction, experienceYears, evidenceUrls = [] } = req.body;
    const currentApplicationStatus = req.user.artisanApplication?.status ?? "NOT_REQUESTED";
    const isSupplement = currentApplicationStatus === "CHANGES_REQUESTED";
    // Không cho ghi đè đơn đang chờ duyệt hoặc đã bổ sung.
    if (!["NOT_REQUESTED", "REJECTED", "CHANGES_REQUESTED"].includes(currentApplicationStatus)) {
      return res.status(409).json({ success: false, code: "APPLICATION_NOT_ELIGIBLE", message: "Tài khoản không đủ điều kiện gửi đơn hoặc đã có đơn chờ xét duyệt" });
    }
    if (isSupplement && req.user.artisanApplication?.correctionDeadline <= new Date()) {
      await rejectOverdueArtisanChanges();
      return res.status(409).json({ success: false, code: "APPLICATION_REVISION_EXPIRED", message: "Đã quá hạn 2 ngày để bổ sung đơn" });
    }
    //4. Thời gian gửi đơn
    const now = new Date();
    //5. Tìm USER đủ điều kiện và cập nhật đơn
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        role: "USER",
        accountStatus: "ACTIVE",
        //Chặn người từng bị thu hồi quyền
        ...neverGrantedArtisanFilter,
        ...(currentApplicationStatus === "NOT_REQUESTED"
          ? {
              $or: [
                { "artisanApplication.status": "NOT_REQUESTED" },
                { "artisanApplication.status": { $exists: false } },
              ],
            }
          : { "artisanApplication.status": currentApplicationStatus }),
        ...(isSupplement
          ? { "artisanApplication.correctionDeadline": { $gt: new Date() } }
          : {}),
      },
      {
        $set: {
          //Trạng thái đơn
          "artisanApplication.status": isSupplement ? "SUPPLEMENTED" : "PENDING",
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
          "artisanApplication.correctionDeadline": null,
        },
      },
      { new: true, runValidators: true },
    ).select("fullName email role artisanApplication");
    // 6. Không tìm thấy tài khoản đủ điều kiện
    if (!updatedUser) {
      const currentUser = await User.findById(userId)
        .select("role artisanRevokedAt artisanAccess artisanApplication.status")
        .lean();
      // Tài khoản đã bị thu hồi quyền nghệ nhân
      if (currentUser && hasRevokedArtisanAccess(currentUser)) {
        return res.status(409).json({
          success: false,
          code: "ARTISAN_ACCESS_REVOKED",
          message:
            "Bạn đã bị thu hồi quyền nghệ nhân. Vui lòng liên hệ quản trị viên để được xem xét cấp lại quyền.",
        });
      }
      return res.status(409).json({
        success: false,
        code: "APPLICATION_NOT_ELIGIBLE", message:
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
      code: "APPLICATION_SUBMIT_FAILED", message: "Lỗi server khi gửi đơn đăng ký nghệ nhân",
    });
  }
};

// USER: Xem trạng thái đơn đăng ký nghệ nhân của mình
const getMyArtisanApplication = async (req, res) => {
  try {
    await rejectOverdueArtisanChanges();
    //1. Lấy User từ middleware authenticate
    const user = await User.findById(req.user._id)
      .select("role artisanRevokedAt artisanAccess artisanApplication")
      .lean();
    if (!user) {
      return res.status(404).json({ success: false, code: "ACCOUNT_NOT_FOUND", message: "Không tìm thấy tài khoản" });
    }
    //2. Lấy thông tin đơn đăng ký
    const application = user.artisanApplication;
    //3. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Lấy thông tin đơn đăng ký thành công",
      data: {
        role: user.role,

        isArtisanRevoked: hasRevokedArtisanAccess(user),
        artisanRevokedAt: user.artisanRevokedAt ?? null,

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
      code: "APPLICATION_LOAD_FAILED", message: "Lỗi server khi lấy thông tin đơn đăng ký",
    });
  }
};

// ADMIN: Lấy danh sách đơn đăng ký nghệ nhân
const getArtisanApplications = async (req, res) => {
  try {
    //1. Phân trang
    const pagination = parsePagination(req.query, {
      defaultLimit: 10,
      maxLimit: 20,
    });
    if (!pagination) {
      return res.status(400).json({
        success: false,
        code: "PAGINATION_INVALID", message: "Tham số phân trang không hợp lệ.",
      });
    }
    const { page, limit, skip } = pagination;
    //2. Lọc theo trạng thái đơn
    await rejectOverdueArtisanChanges();
    const status =
      req.query.status === undefined ? "PENDING" : req.query.status;
    if (
      typeof status !== "string" ||
      !["PENDING", "CHANGES_REQUESTED", "SUPPLEMENTED", "APPROVED", "REJECTED", "ALL"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        code: "STATUS_FILTER_INVALID", message: "Trạng thái lọc không hợp lệ",
      });
    }
    // 3. Tạo điều kiện tìm kiếm
    const filter =
      status === "ALL"
        ? {
            "artisanApplication.status": {
              $in: ["PENDING", "CHANGES_REQUESTED", "SUPPLEMENTED", "APPROVED", "REJECTED"],
            },
          }
        : {
            "artisanApplication.status": status,
          };
    // 4. Lấy danh sách, tổng số đơn và thống kê đồng thời
    const statuses = ["PENDING", "CHANGES_REQUESTED", "SUPPLEMENTED", "APPROVED", "REJECTED"];
    const [applications, total, grouped] = await Promise.all([
      User.find(filter)
        .select(
          "fullName email phone avatarUrl role accountStatus artisanApplication createdAt",
        )
        .sort({
          "artisanApplication.submittedAt": -1,
          _id: -1,
        })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
      User.aggregate([
        { $match: { "artisanApplication.status": { $in: statuses } } },
        { $group: { _id: "$artisanApplication.status", count: { $sum: 1 } } },
      ]),
    ]);
    const statistics = Object.fromEntries(statuses.map(value => [value, 0]));
    for (const row of grouped) statistics[row._id] = row.count;
    statistics.total = statuses.reduce((sum, value) => sum + statistics[value], 0);
    // 6. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Lấy danh sách đơn đăng ký thành công",
      data: {
        applications,
        statistics,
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
      code: "APPLICATION_LIST_FAILED", message: "Lỗi server khi lấy danh sách đơn đăng ký",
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
        code: "ACCOUNT_ID_INVALID", message: "ID tài khoản không hợp lệ",
      });
    }
    // 3. Validate request body
    const error = validateReviewArtisanApplication(req.body, true);
    if (error) {
      return res.status(400).json({
        success: false,
        ...error,
      });
    }
    // 4. Lấy dữ liệu đã validate
    const { decision, reviewNote = "" } = req.body;
    await rejectOverdueArtisanChanges();
    const now = new Date();
    // 5. Tạo dữ liệu cần cập nhật
    const updates = {
      "artisanApplication.status": decision === "REQUEST_CHANGES" ? "CHANGES_REQUESTED" : decision,
      "artisanApplication.reviewNote": reviewNote.trim(),
      "artisanApplication.reviewedAt": now,
      "artisanApplication.reviewedBy": req.user._id,
      "artisanApplication.correctionDeadline": decision === "REQUEST_CHANGES"
        ? new Date(now.getTime() + 48 * 60 * 60 * 1000)
        : null,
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
    // 6. Cập nhật User và Artisan trong cùng Transaction
    let updatedUser = null;

    await mongoose.connection.transaction(async (session) => {
      // 6.1. Cập nhật tài khoản và trạng thái đơn
      updatedUser = await User.findOneAndUpdate(
        {
          _id: userId,
          role: "USER",
          accountStatus: "ACTIVE",
          "artisanApplication.status": { $in: ["PENDING", "SUPPLEMENTED"] },

          // Không được cấp lại quyền thông qua duyệt đơn
          ...(decision === "APPROVED" ? neverGrantedArtisanFilter : {}),
        },
        {
          $set: updates,
        },
        {
          new: true,
          runValidators: true,
          session,
        },
      ).select(
        "fullName email avatarUrl role accountStatus artisanApplication artisanAccess",
      );

      // Không tìm thấy tài khoản đủ điều kiện
      if (!updatedUser) return;

      // 6.2. Chỉ tạo hồ sơ Artisan khi duyệt đơn
      if (decision === "APPROVED") {
        const existingProfile = await Artisan.exists({
          userId: updatedUser._id,
        }).session(session);

        if (existingProfile) {
          const error = new Error(
            "Tài khoản đã có hồ sơ nghệ nhân. Vui lòng sử dụng chức năng cấp lại quyền",
          );

          error.code = "ARTISAN_PROFILE_EXISTS";
          throw error;
        }

        // Tạo hồ sơ Artisan trong cùng Transaction
        await createOrRestoreArtisanProfile(updatedUser, session);
      }
    });
    //7. Không cập nhật được
    if (!updatedUser) {
      const exists = await User.exists({ _id: userId });
      if (!exists) {
        return res.status(404).json({
          success: false,
          code: "ACCOUNT_NOT_FOUND", message: "Không tìm thấy tài khoản",
        });
      }
      return res.status(409).json({
        success: false,
        code: "APPLICATION_REVIEW_CONFLICT", message:
          "Đơn không còn ở trạng thái PENDING hoặc tài khoản không đủ điều kiện xét duyệt",
      });
    }
    // 8. Thành công
    return res.status(200).json({
      success: true,
      message:
        decision === "APPROVED"
          ? "Duyệt đơn nghệ nhân thành công"
          : decision === "REQUEST_CHANGES"
            ? "Đã yêu cầu bổ sung đơn nghệ nhân"
            : "Từ chối đơn nghệ nhân thành công",
      data: {
        user: updatedUser,
      },
    });
  } catch (error) {
    // Tài khoản đã có hồ sơ nghệ nhân
    if (error.code === "ARTISAN_PROFILE_EXISTS") {
      return res.status(409).json({
        success: false,
        code: "ARTISAN_PROFILE_EXISTS", message: error.message,
      });
    }
    console.error("Review Artisan Application Error:", error);

    return res.status(500).json({
      success: false,
      code: "APPLICATION_REVIEW_FAILED", message: "Lỗi server khi xét duyệt đơn nghệ nhân",
    });
  }
};

module.exports = {
  applyForArtisan,
  getMyArtisanApplication,
  getArtisanApplications,
  reviewArtisanApplication,
};
