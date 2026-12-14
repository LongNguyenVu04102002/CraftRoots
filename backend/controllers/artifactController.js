const { prepareTranslations } = require("../utils/heritageTranslations");
const Artifact = require("../models/Artifact");
const Craft = require("../models/Craft");
const CraftDirectory = require("../models/CraftDirectory");
const Village = require("../models/Village");

const idValid = (id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
// Chỉ lỗi nghiệp vụ do Controller tạo mới được trả thông báo chi tiết.
const businessError = Symbol("businessError");
const problem = (status, message, code, params) =>
  Object.assign(new Error(message), { status, code, params, [businessError]: true });
const normalizeSlug = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const live = { isDeleted: { $ne: true } };
const textLimits = {
  name: 150,
  slug: 200,
  artisanName: 150,
  period: 150,
  dimensions: 150,
  description: 20000,
  culturalMeaning: 20000,
  technique: 20000,
};
const arrayLimits = {
  materials: [50, 200],
  images: [8, 2048],
  sourceReferences: [30, 2048],
};
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
function readBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw problem(400, "Dữ liệu không hợp lệ.", "INVALID_DATA");
  const data = {};
  for (const [key, max] of Object.entries(textLimits))
    if (own(body, key)) {
      if (typeof body[key] !== "string" || body[key].trim().length > max)
        throw problem(400, `${key}: nội dung không hợp lệ hoặc quá dài.`, "FIELD_TEXT_INVALID", { field: key });
      data[key] = body[key].trim();
    }
  for (const [key, [count, max]] of Object.entries(arrayLimits))
    if (own(body, key)) {
      if (
        !Array.isArray(body[key]) ||
        body[key].length > count ||
        body[key].some((x) => typeof x !== "string" || x.trim().length > max)
      )
        throw problem(
          400,
          `${key}: danh sách không hợp lệ (tối đa ${count} mục).`, "FIELD_LIST_INVALID", { field: key, max: count },
        );
      data[key] = [...new Set(body[key].map((x) => x.trim()).filter(Boolean))];
    }
  if (
    data.images?.some(
      (x) =>
        !/^https?:\/\/[^\s]+$/i.test(x) &&
        !/^\/uploads\/[a-z0-9._-]+$/i.test(x),
    )
  )
    throw problem(400, "Đường dẫn ảnh không hợp lệ.", "IMAGE_URL_INVALID");
  if (own(body, "craftId")) {
    if (!idValid(body.craftId))
      throw problem(400, "Vui lòng chọn nghề thủ công hợp lệ.", "CRAFT_SELECTION_INVALID");
    data.craftId = body.craftId;
  }
  if (own(body, "villageId")) {
    if (
      body.villageId !== null &&
      body.villageId !== "" &&
      !idValid(body.villageId)
    )
      throw problem(400, "Làng nghề không hợp lệ.", "VILLAGE_INVALID");
    data.villageId = body.villageId || null;
  }
  if (own(body, "isPublished")) {
    if (typeof body.isPublished !== "boolean")
      throw problem(400, "Trạng thái công khai không hợp lệ.", "PUBLICATION_INVALID");
    data.isPublished = body.isPublished;
  }
  return data;
}
// Chỉ nhóm chính hoặc nhóm con có cha đang hoạt động được công khai.
async function activeDirectoryIds() {
  const rows = await CraftDirectory.find({ isActive: true })
    .select("_id parentId")
    .lean();
  const roots = new Set(
    rows.filter((x) => !x.parentId).map((x) => String(x._id)),
  );
  return rows
    .filter((x) => !x.parentId || roots.has(String(x.parentId)))
    .map((x) => x._id);
}
async function publicFilter() {
  const [dirs, villages] = await Promise.all([
    activeDirectoryIds(),
    Village.find({ ...live, isPublished: true }).distinct("_id"),
  ]);
  const crafts = await Craft.find({
    ...live,
    isPublished: true,
    directoryId: { $in: dirs },
  }).distinct("_id");
  return {
    ...live,
    isPublished: true,
    craftId: { $in: crafts },
    $or: [{ villageId: null }, { villageId: { $in: villages } }],
  };
}
async function validateRelations(data) {
  const craft = await Craft.findOne({ _id: data.craftId, ...live })
    .select("_id isPublished directoryId")
    .lean();
  if (!craft) throw problem(400, "Nghề thủ công không tồn tại hoặc đã bị xóa.", "CRAFT_GONE");
  let village = null;
  if (data.villageId) {
    village = await Village.findOne({ _id: data.villageId, ...live })
      .select("_id isPublished")
      .lean();
    if (!village) throw problem(400, "Làng nghề không tồn tại hoặc đã bị xóa.", "VILLAGE_GONE");
  }
  if (data.isPublished) {
    const dirs = await activeDirectoryIds();
    if (
      !craft.isPublished ||
      !dirs.some((x) => String(x) === String(craft.directoryId))
    )
      throw problem(
        409,
        "Chỉ được công khai hiện vật khi nghề và nhóm nghề đang công khai.", "ARTIFACT_PUBLICATION_DEPENDENCY",
      );
    if (village && !village.isPublished)
      throw problem(409, "Làng nghề liên quan chưa công khai.", "RELATED_VILLAGE_HIDDEN");
  }
}
const populate = (q) =>
  q
    .populate("craftId", "name slug translations.en.name translations.en.address isPublished directoryId")
    .populate("villageId", "name slug translations.en.name translations.en.address province isPublished");
const safe = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (res.headersSent) return next(e);
    if (e?.code === 11000)
      return res
        .status(409)
        .json({
          success: false,
          code: "ARTIFACT_SLUG_EXISTS", message:
            "Đường dẫn hiện vật đã tồn tại. Hãy chọn tên hoặc slug khác.",
        });
    if (e?.name === "ValidationError" || e?.name === "CastError")
      return res
        .status(400)
        .json({ success: false, code: "ARTIFACT_INVALID", message: "Dữ liệu hiện vật không hợp lệ." });
    if (e?.[businessError] && e.status >= 400 && e.status < 500)
      return res.status(e.status).json({ success: false, message: e.message, code: e.code, params: e.params });
    return next(e);
  }
};
const respond = (res, data, code = 200, message) =>
  res
    .status(code)
    .json({ success: true, ...(message ? { message } : {}), data });
const getPublicArtifacts = safe(async (req, res) =>
  respond(
    res,
    await populate(Artifact.find(await publicFilter()))
      .sort({ createdAt: -1, _id: -1 })
      .select("-technique -sourceReferences")
      .lean(),
  ),
);
const getPublicArtifact = safe(async (req, res) => {
  const key = req.params.key;
  // Hỗ trợ cả link theo slug cũ từ Home và link theo ID.
  const filter = await publicFilter();
  const row = await populate(
    Artifact.findOne({
      $and: [
        filter,
        idValid(key) ? { $or: [{ _id: key }, { slug: key }] } : { slug: key },
      ],
    }),
  ).lean();
  if (!row) throw problem(404, "Không tìm thấy hiện vật công khai.", "PUBLIC_ARTIFACT_NOT_FOUND");
  return respond(res, row);
});
const getAdminArtifacts = safe(async (req, res) => {
  const [rows, filter] = await Promise.all([
    populate(Artifact.find(live)).sort({ createdAt: -1, _id: -1 }).lean(),
    publicFilter(),
  ]);
  // Phân biệt trạng thái đã lưu và khả năng xuất hiện thực tế.
  const publicIds = new Set(
    (await Artifact.find(filter).distinct("_id")).map(String),
  );
  respond(
    res,
    rows.map((row) => ({
      ...row,
      isVisiblePublicly: publicIds.has(String(row._id)),
    })),
  );
});
const getAdminArtifact = safe(async (req, res) => {
  if (!idValid(req.params.id)) throw problem(400, "ID hiện vật không hợp lệ.", "ARTIFACT_ID_INVALID");
  const row = await populate(
    Artifact.findOne({ _id: req.params.id, ...live }),
  ).lean();
  if (!row) throw problem(404, "Không tìm thấy hiện vật.", "ARTIFACT_NOT_FOUND");
  respond(res, row);
});
const createArtifact = safe(async (req, res) => {
  const data = readBody(req.body);
  if (!data.name || !data.craftId)
    throw problem(400, "Tên hiện vật và nghề thủ công là bắt buộc.", "ARTIFACT_FIELDS_REQUIRED");
  data.slug = normalizeSlug(data.slug || data.name);
  if (!data.slug)
    throw problem(400, "Không tạo được đường dẫn, hãy nhập slug hợp lệ.", "ARTIFACT_SLUG_REQUIRED");
  await validateRelations(data);
  data.translations = prepareTranslations("Artifact", { ...data, ...(own(req.body, "translations") ? { translations: req.body.translations } : {}) });
  const row = await Artifact.create(data);
  respond(res, row, 201, "Thêm hiện vật thành công.");
});
const updateArtifact = safe(async (req, res) => {
  if (!idValid(req.params.id)) throw problem(400, "ID hiện vật không hợp lệ.", "ARTIFACT_ID_INVALID");
  const data = readBody(req.body);
  const row = await Artifact.findOne({ _id: req.params.id, ...live });
  if (!row) throw problem(404, "Không tìm thấy hiện vật.", "ARTIFACT_NOT_FOUND");
  if (own(data, "name") && !data.name)
    throw problem(400, "Tên hiện vật không được để trống.", "ARTIFACT_NAME_REQUIRED");
  if (own(data, "slug")) {
    data.slug = normalizeSlug(data.slug || data.name || row.name);
    if (!data.slug) throw problem(400, "Đường dẫn không hợp lệ.", "SLUG_INVALID");
  }
  // Luôn cho phép ngừng công khai, kể cả liên kết cũ đã bị xóa.
  const hideOnly = Object.keys(data).length === 1 && data.isPublished === false;
  if (!hideOnly)
    await validateRelations({
      craftId: row.craftId,
      villageId: row.villageId,
      isPublished: row.isPublished,
      ...data,
    });
  data.translations = prepareTranslations("Artifact", { ...data, ...(own(req.body, "translations") ? { translations: req.body.translations } : {}) }, row);
  row.set(data);
  await row.save();
  respond(res, row, 200, "Cập nhật hiện vật thành công.");
});
const deleteArtifact = safe(async (req, res) => {
  if (!idValid(req.params.id)) throw problem(400, "ID hiện vật không hợp lệ.", "ARTIFACT_ID_INVALID");
  const row = await Artifact.findOneAndUpdate(
    { _id: req.params.id, ...live },
    { $set: { isDeleted: true, isPublished: false } },
    { new: true },
  )
    .select("_id")
    .lean();
  if (!row) throw problem(404, "Không tìm thấy hiện vật.", "ARTIFACT_NOT_FOUND");
  respond(res, null, 200, "Xóa hiện vật thành công.");
});
module.exports = {
  getPublicArtifacts,
  getPublicArtifact,
  getAdminArtifacts,
  getAdminArtifact,
  createArtifact,
  updateArtifact,
  deleteArtifact,
};
module.exports.publicFilter = publicFilter;
module.exports.activeDirectoryIds = activeDirectoryIds;
