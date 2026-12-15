// Xử lý lỗi hệ thống tập trung, không trả chi tiết kỹ thuật cho client.
const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const errorStatus = error?.statusCode ?? error?.status;
  const statusCode = Number.isInteger(errorStatus) &&
    errorStatus >= 400 && errorStatus <= 599 ? errorStatus : 500;

  // Không log body, cookie, token hoặc thông báo lỗi thô ở production.
  console.error("[API Error]", {
    method: req.method,
    status: statusCode,
    name: error?.name,
    code: error?.code,
  });
  if (process.env.NODE_ENV === "development") {
    console.error(error?.stack);
  }

  const messages = {
    400: "Dữ liệu yêu cầu không hợp lệ.",
    401: "Vui lòng đăng nhập.",
    403: "Bạn không có quyền thực hiện thao tác này.",
    404: "Không tìm thấy tài nguyên.",
    409: "Dữ liệu bị trùng hoặc xung đột.",
    413: "Dữ liệu gửi lên vượt quá dung lượng cho phép.",
    429: "Bạn đã gửi quá nhiều yêu cầu.",
  };
  if (statusCode === 400 && error?.code === "TRANSLATION_INVALID") {
    return res.status(400).json({ success: false, code: "TRANSLATION_INVALID", message: "Bản dịch tiếng Anh không hợp lệ hoặc vượt giới hạn." });
  }
  return res.status(statusCode).json({
    success: false,
    code: statusCode >= 500 ? "HTTP_500" : [400, 401, 403, 404, 409, 413, 429].includes(statusCode) ? `HTTP_${statusCode}` : "REQUEST_FAILED", message: statusCode >= 500
      ? "Lỗi máy chủ. Vui lòng thử lại sau."
      : messages[statusCode] || "Không thể xử lý yêu cầu.",
  });
};

module.exports = errorHandler;
