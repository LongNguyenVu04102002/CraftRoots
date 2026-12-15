// XỬ LÝ NGHIỆP VỤ LIÊN HỆ
const Contact = require("../models/Contact");
const { parsePagination } = require("../utils/pagination");

const {
  validateContact,
  validateContactReply,
} = require("../services/validationService");
const { sendContactReplyEmail } = require("../services/emailService");
//I. Gửi Contact
const createContact = async (req, res) => {
  try {
    //1. Validate
    const errors = validateContact(req.body, true);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        code: "CONTACT_INVALID", message: "Dữ liệu liên hệ không hợp lệ",
        errors: Object.fromEntries(Object.entries(errors).map(([field, detail]) => [field, detail.message])),
        errorDetails: errors,
      });
    }
    //2. Lấy dữ liệu từ Frontend
    const { fullName, email, subject = "", message } = req.body;
    //3. Lưu Contact vào Mongodb
    const contact = await Contact.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      subject: subject.trim(),
      message: message.trim(),
    });
    //4. Trả kết quả thành công
    return res.status(201).json({
      success: true,
      message: "Gửi liên hệ thành công",
      data: {
        id: contact._id,
        status: contact.status,
        createdAt: contact.createdAt,
      },
    });
  } catch (error) {
    console.error("Create Contact Error:", error);
    return res.status(500).json({
      success: false,
      code: "CONTACT_SEND_FAILED", message: "Không thể gửi liên hệ. Vui lòng thử lại sau",
    });
  }
};
//II. ADMIN: Lấy danh sách Contact
const getContacts = async (req, res) => {
  try {
    //1. Nhận dữ liệu tìm kiếm và lọc
    const { search = "", status = "ALL" } = req.query;
    //2. Validate query
    if (
      typeof status !== "string" ||
      !["ALL", "PENDING", "RESOLVED"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        code: "STATUS_FILTER_INVALID", message: "Trạng thái lọc không hợp lệ",
      });
    }
    if (typeof search !== "string" || search.trim().length > 100) {
      return res.status(400).json({
        success: false,
        code: "SEARCH_INVALID", message: "Từ khóa tìm kiếm không hợp lệ",
      });
    }
    //3. Phân trang
    const pagination = parsePagination(req.query, {
      defaultLimit: 10,
      maxLimit: 10,
    });
    if (!pagination) {
      return res.status(400).json({
        success: false,
        code: "PAGINATION_INVALID", message: "Tham số phân trang không hợp lệ.",
      });
    }
    const { page: requestedPage, limit } = pagination;
    //4. Tạo điều kiện lọc
    const filter = {};
    if (status !== "ALL") {
      filter.status = status;
    }
    //5. Tạo điều kiện tìm kiếm
    const keyword = search.trim();
    if (keyword) {
      const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escapedKeyword, "i");
      //kết hợp 2 đk với nhau
      filter.$or = [{ fullName: regex }, { email: regex }, { subject: regex }];
    }

    //6. Đếm kết quả và thống kê tổng quan
    const [total, pending, resolved] = await Promise.all([
      Contact.countDocuments(filter),
      Contact.countDocuments({ status: "PENDING" }),
      Contact.countDocuments({ status: "RESOLVED" }),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const skip = (page - 1) * limit;

    //7. Lấy danh sách Contact
    const contacts = await Contact.find(filter)
      .populate("resolvedBy", "fullName")

      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    //8. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Lấy danh sách liên hệ thành công",
      data: {
        contacts,
        summary: {
          total: pending + resolved,
          pending,
          resolved,
        },
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      },
    });
  } catch (error) {
    console.error("Get Contacts Error:", error);

    return res.status(500).json({
      success: false,
      code: "CONTACT_LIST_FAILED", message: "Không thể lấy danh sách liên hệ",
    });
  }
};
//III. ADMIN: Phản hồi liên hệ
const replyContact = async (req, res) => {
  try {
    //1. Lấy id Contact
    const { id } = req.params;
    //2. kiểm tra ObjectId
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        code: "CONTACT_ID_INVALID", message: "ID liên hệ không hợp lệ",
      });
    }
    //3. Validate nội dung phản hồi
    const errors = validateContactReply(req.body, true);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        code: "CONTACT_REPLY_INVALID", message: "Dữ liệu phản hồi không hợp lệ",
        errors: Object.fromEntries(Object.entries(errors).map(([field, detail]) => [field, detail.message])),
        errorDetails: errors,
      });
    }

    const adminReply = req.body.adminReply.trim();
    //4. Khóa tạm thời liên hệ
    const contact = await Contact.findOneAndUpdate(
      {
        _id: id,
        status: "PENDING",
        replyInProgress: { $ne: true },
      },
      {
        $set: {
          replyInProgress: true,
        },
      },
      { new: true },
    );
    //5. Kiểm tra có lấy được quyền xử lý không
    if (!contact) {
      const exists = await Contact.exists({ _id: id });
      if (!exists) {
        return res.status(404).json({
          success: false,
          code: "CONTACT_NOT_FOUND", message: "Không tìm thấy liên hệ",
        });
      }
      return res.status(409).json({
        success: false,
        code: "CONTACT_ALREADY_HANDLED", message: "Liên hệ đang được xử lý hoặc đã được phản hồi",
      });
    }
    //5. Gửi Email phản hồi
    try {
      await sendContactReplyEmail({
        to: contact.email,
        fullName: contact.fullName,
        subject: contact.subject,
        adminReply,
      });
    } catch (error) {
      // Gửi email thất bại => mở khóa
      await Contact.updateOne(
        {
          _id: id,
          status: "PENDING",
        },
        {
          $set: {
            replyInProgress: false,
          },
        },
      );
      console.error("Contact Email Error:", error);

      return res.status(502).json({
        success: false,
        code: "CONTACT_EMAIL_UNCERTAIN", message:
          "Không thể xác nhận gửi email. Vui lòng kiểm tra trước khi thử lại",
      });
    }
    //7. Email đã được SMTP tiếp nhận
    const updatedContact = await Contact.findOneAndUpdate(
      { _id: id, status: "PENDING", replyInProgress: true },
      {
        $set: {
          adminReply,
          status: "RESOLVED",
          resolvedBy: req.user._id,
          resolvedAt: new Date(),
          replyInProgress: false,
        },
      },
      {
        new: true,
        runValidators: true,
      },
    ).populate("resolvedBy", "fullName");

    if (!updatedContact) {
      return res.status(409).json({
        success: false,
        code: "CONTACT_SYNC_FAILED", message: "Không thể đồng bộ trạng thái liên hệ. Vui lòng kiểm tra",
      });
    }

    //8. Trả kết quả thành công
    return res.status(200).json({
      success: true,
      message: "Gửi phản hồi thành công",
      data: {
        contact: updatedContact,
      },
    });
  } catch (error) {
    console.error("Reply Contact Error:", error);

    return res.status(500).json({
      success: false,
      code: "CONTACT_REPLY_FAILED", message: "Không thể xử lý phản hồi liên hệ",
    });
  }
};

module.exports = { createContact, getContacts, replyContact };
