// Đối tượng	    Quy tắc
// Danh mục nghề	seed-directory-[slug].webp
// Làng nghề	    seed-village-[slug].webp
// Nghề thủ công	seed-craft-[slug].webp
// Hiện vật	        seed-artifact-[slug].webp

const fs = require("fs");
const path = require("path");

//Folder chứa hình ảnh mẫu
const imageDirectory = path.join(__dirname, "..", "images");
//Các định dạng ảnh hỗ trợ
const extensions = ["webp", "jpg", "jpeg", "png"];

//Helper bổ sung ảnh cho dữ liệu mẫu
const seedImages = async (Model, data, field, prefix, filter = {}) => {
  //1. Kiểm tra folder ảnh
  if (!fs.existsSync(imageDirectory)) {
    console.log("Chưa có thư mục ảnh Seed");
    return;
  }
  //2. Đọc danh sách tên file 1 lần
  const files = new Set(
    fs
      .readdirSync(imageDirectory, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name),
  );

  const operations = [];
  //3. Tìm ảnh tương ứng với slug
  for (const { slug } of data) {
    const fileName = extensions
      .map((ext) => `seed-${prefix}-${slug}.${ext}`)
      .find((name) => files.has(name));
    //Chưa có ảnh thì bỏ qua
    if (!fileName) continue;
    //Đường dẫn ảnh được lưu vào DB
    const imageUrl = `/uploads/${fileName}`;
    //Crart và Artifact lưu ảnh dạng Array
    const isArray = field === "images";
    //Chỉ cập nhật field chưa có ảnh
    const emptyImageFilter = isArray
      ? [{ [field]: null }, { [field]: { $size: 0 } }]
      : [{ [field]: null }, { [field]: "" }];

    //4. Chuẩn bị thao tác cập nhật
    operations.push({
      updateOne: {
        filter: {
          ...filter,
          slug,
          $or: emptyImageFilter,
        },
        update: {
          $set: {
            [field]: isArray ? [imageUrl] : imageUrl,
          },
        },
      },
    });
  }
  // 5. Không có ảnh phù hợp thì kết thúc
  if (operations.length === 0) {
    console.log(`${Model.modelName}: Chưa có ảnh Seed phù hợp`);
    return;
  }
  // 6. Gom các thao tác cập nhật
  const result = await Model.bulkWrite(operations);
  console.log(
    `${Model.modelName}: Bổ sung ảnh cho ${result.modifiedCount} bản ghi`,
  );
};

module.exports = seedImages;
