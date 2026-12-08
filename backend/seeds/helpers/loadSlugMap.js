// HELPER: TẠO MAP LIÊN KẾT SLUG VÀ OBJECTID giúp tối ưu truy vấn

//1. Truy vấn dữ liệu và chuyển thành Map
const loadSlugMap = async (Model, filter = {}) => {
  const documents = await Model.find(filter).select("_id slug").lean();

  return new Map(documents.map((item) => [item.slug, item._id]));
};

//2. Lấy ObjectId từ Map và kiểm tra tồn tại
const getRequiredId = (map, slug, modelName) => {
  const id = map.get(slug);

  if (!id) {
    throw new Error(`Không tìm thấy ${modelName} có slug: ${slug}`);
  }
  return id;
};

module.exports = {
  loadSlugMap,
  getRequiredId,
};
