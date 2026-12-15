const sharp = require("sharp");
const fs = require("fs/promises");
const path = require("path");
const { randomUUID } = require("crypto");

const allowedFormats = {
  jpeg: ".jpg",
  png: ".png",
  webp: ".webp",
  gif: ".gif",
};

const MAX_PIXELS = 16000000;

const uploadVillageImage = async (req, res) => {
  let savedFilePath = null;

  try {
    // 1. Kiểm tra có nhận được file không
    if (!req.file) {
      return res.status(400).json({
        success: false,
        code: "IMAGE_REQUIRED", message: "Vui lòng chọn ảnh.",
      });
    }

    // 2. Kiểm tra và xử lý nội dung ảnh
    let metadata;
    let processedImage;

    try {
      metadata = await sharp(req.file.buffer, {
        limitInputPixels: MAX_PIXELS,
      }).metadata();

      const frames = metadata.pages || 1;

      const frameHeight = metadata.pageHeight || metadata.height;

      const totalPixels = metadata.width * frameHeight * frames;

      if (
        !allowedFormats[metadata.format] ||
        !metadata.width ||
        !frameHeight ||
        totalPixels > MAX_PIXELS
      ) {
        return res.status(400).json({
          success: false,
          code: "IMAGE_INVALID_OR_LARGE", message: "Ảnh không hợp lệ hoặc kích thước quá lớn.",
        });
      }

      // 3. Giải mã và mã hóa lại hình ảnh
      const image = sharp(req.file.buffer, {
        limitInputPixels: MAX_PIXELS,
        animated: frames > 1,
        failOn: "warning",
      });

      // Xử lý hướng ảnh tĩnh theo EXIF
      if (frames === 1) {
        image.rotate();
      }

      processedImage = await image.toFormat(metadata.format).toBuffer();
    } catch {
      return res.status(400).json({
        success: false,
        code: "IMAGE_FILE_INVALID", message: "File ảnh không hợp lệ.",
      });
    }

    // 4. Giới hạn dung lượng ảnh sau xử lý
    if (processedImage.length > 5 * 1024 * 1024) {
      return res.status(413).json({
        success: false,
        code: "IMAGE_PROCESSED_TOO_LARGE", message: "Ảnh sau xử lý vượt quá 5 MB.",
      });
    }

    // 5. Tạo thư mục lưu ảnh
    const uploadDirectory = path.join(__dirname, "..", "uploads");

    await fs.mkdir(uploadDirectory, {
      recursive: true,
    });

    // 6. Tạo tên file dựa vào định dạng thật
    const filename = `${randomUUID()}${allowedFormats[metadata.format]}`;

    savedFilePath = path.join(uploadDirectory, filename);

    // 7. Lưu ảnh đã được xử lý
    await fs.writeFile(savedFilePath, processedImage);

    // 8. Giữ nguyên cấu trúc URL hiện tại
    const url = `${req.protocol}://${req.get("host")}/uploads/${filename}`;

    return res.status(201).json({
      success: true,
      url,
    });
  } catch (error) {
    console.error("Upload image error:", error);

    if (savedFilePath) {
      await fs.unlink(savedFilePath).catch(() => {});
    }

    return res.status(500).json({
      success: false,
      code: "IMAGE_UPLOAD_FAILED", message: "Lỗi server khi tải ảnh lên.",
    });
  }
};

module.exports = { uploadVillageImage };
