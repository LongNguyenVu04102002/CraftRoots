// HELPER: SEED DỮ LIỆU THEO TRƯỜNG ĐỊNH DANH
const seedByKey = async (Model, data, key, prepare = (item) => item) => {
  // 1. Kiểm tra dữ liệu Seed
  if (!Array.isArray(data)) {
    throw new Error(`${Model.modelName}: Dữ liệu phải là một mảng`);
  }

  // Không có dữ liệu thì bỏ qua
  if (data.length === 0) {
    return;
  }

  // Lấy danh sách giá trị cần kiểm tra
  const keys = data.map((item) => {
    const value = item?.[key];

    if (value == null || String(value).trim() === "") {
      throw new Error(`${Model.modelName}: Thiếu trường định danh ${key}`);
    }

    return value;
  });

  //  Kiểm tra khóa trùng trong dữ liệu mẫu
  if (new Set(keys.map(String)).size !== keys.length) {
    throw new Error(`${Model.modelName}: Dữ liệu Seed bị trùng ${key}`);
  }

  // 2. Đảm bảo index đã được khởi tạo
  await Model.init();
  //3. Tìm tất cả bản ghi đã tồn tại
  const existing = await Model.find({
    [key]: { $in: keys },
  })
    .select(key)
    .lean();
  //4. Lưu các giá trị đã tồn tại vào Set
  const existingKeys = new Set(existing.map((item) => String(item[key])));
  //5. Lọc những bản ghi chưa tồn tại
  const newItems = data.filter((item) => !existingKeys.has(String(item[key])));
  //6. Tạo các bản ghi mới
  if (newItems.length > 0) {
    const documents = await Promise.all(newItems.map((item) => prepare(item)));
    await Model.insertMany(documents);
  }
  console.log(
    `${Model.modelName}: Tạo mới ${newItems.length}, ` +
      `bỏ qua ${data.length - newItems.length}`,
  );
};
module.exports = seedByKey;
