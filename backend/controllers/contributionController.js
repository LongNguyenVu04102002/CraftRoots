const { validateHeritage, invalid, validationResponse } = require("../utils/heritageRequiredValidation");
const { cleanRichText } = require('../utils/richText');
const mongoose = require('mongoose');
const Contribution = require('../models/Contribution');
const Craft = require('../models/Craft');
const Artifact = require('../models/Artifact');
const CraftDirectory = require('../models/CraftDirectory');
const Village = require('../models/Village');
const Region = require('../models/Region');
// Chỉ lỗi nghiệp vụ do Controller tạo mới được trả thông báo chi tiết.
const businessError = Symbol('businessError');
const problem = (status, message, code, params) => Object.assign(new Error(message), { status, code, params, [businessError]: true });
const idValid = x => typeof x === 'string' && /^[0-9a-f]{24}$/i.test(x);
const live = { isDeleted: { $ne: true }, isPublished: true };
const slugify = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
function text(value, max, label, required = false) {
    if (value === undefined && !required) return '';
    if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw problem(400, `${label} không hợp lệ (tối đa ${max} ký tự).`, "CONTRIBUTION_FIELD_INVALID", { field: label, max });
    return value.trim();
}
function rich(value, label, required = false) {
    try { return cleanRichText(value, label, required); }
    catch (error) { throw problem(400, error.message, error.code || "VALIDATION_FAILED", error.params); }
}
function strings(value, count, max, label) {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > count) throw problem(400, `${label}: tối đa ${count} mục.`, "CONTRIBUTION_LIST_LIMIT", { field: label, max: count });
    return [...new Set(value.map(x => text(x, max, label)).filter(Boolean))];
}
function imagePath(value) {
    return /^\/uploads\/[a-z0-9._-]+$/i.test(value); // chỉ ảnh qua API upload của dự án
}
function readPayload(type, body) {
    if (!['CRAFT', 'ARTIFACT', 'VILLAGE'].includes(type) || !body || typeof body !== 'object' || Array.isArray(body)) throw problem(400, 'Loại đề xuất hoặc dữ liệu không hợp lệ.', "CONTRIBUTION_TYPE_INVALID");
    // Dùng cả khi gửi đề xuất và khi Admin duyệt; không đổi quy tắc VILLAGE.
    if (type === 'CRAFT' || type === 'ARTIFACT') {
        const checked = validateHeritage(type, body, { contribution: true });
        if (invalid(checked)) {
            const response = validationResponse(checked);
            throw Object.assign(problem(400, response.message, response.code), { errors: response.errors });
        }
        body = checked.data;
    }
    const name = text(body.name, 150, 'Tên', true);
    const slug = slugify(text(body.slug, 200, 'Slug') || name);
    if (!slug) throw problem(400, 'Không tạo được slug hợp lệ.', "SLUG_GENERATION_FAILED");
    const data = { name, slug, description: rich(body.description, 'Mô tả'), materials: strings(body.materials, 50, 200, 'Nguyên liệu'), images: strings(body.images, 8, 2048, 'Ảnh'), sourceReferences: strings(body.sourceReferences, 30, 2048, 'Nguồn tư liệu') };
    if (data.images.some(x => !imagePath(x))) throw problem(400, 'Đường dẫn ảnh không hợp lệ.', "IMAGE_URL_INVALID");
    if (type === 'VILLAGE') {
        if (!idValid(body.regionId)) throw problem(400, 'Vui lòng chọn vùng miền.', "REGION_SELECTION_REQUIRED");
        const mainImage = text(body.mainImage, 2048, 'Ảnh đại diện');
        if (mainImage && !imagePath(mainImage)) throw problem(400, 'Đường dẫn ảnh đại diện không hợp lệ.', "MAIN_IMAGE_INVALID");
        Object.assign(data, {
            regionId: body.regionId,
            province: text(body.province, 120, 'Tỉnh/thành phố', true),
            commune: text(body.commune, 120, 'Xã/phường'),
            address: text(body.address, 500, 'Địa chỉ'),
            history: rich(body.history, 'Lịch sử'),
            mainImage,
            description: rich(body.description, 'Mô tả', true),
        });
        delete data.materials;
        delete data.images;
        delete data.sourceReferences;
    } else if (type === 'CRAFT') {
        if (!idValid(body.directoryId)) throw problem(400, 'Vui lòng chọn nhóm nghề.', "DIRECTORY_SELECTION_REQUIRED");
        const villageIds = body.villageIds ?? [];
        if (!Array.isArray(villageIds) || villageIds.length > 100 || villageIds.some(x => !idValid(x))) throw problem(400, 'Danh sách làng nghề không hợp lệ.', "VILLAGE_LIST_INVALID");
        const steps = body.processSteps ?? [];
        if (!Array.isArray(steps) || steps.length > 30) throw problem(400, 'Tối đa 30 bước chế tác.', "PROCESS_STEP_LIMIT");
        Object.assign(data, { directoryId: body.directoryId, villageIds: [...new Set(villageIds)], history: rich(body.history, 'Lịch sử'), tools: strings(body.tools, 50, 200, 'Công cụ'), processSteps: steps.map((step, i) => {
                if (!step || typeof step !== 'object' || Array.isArray(step)) throw problem(400, 'Bước chế tác không hợp lệ.', "PROCESS_STEP_INVALID");
                const imageUrl = text(step.imageUrl, 2048, 'Ảnh bước');
                if (imageUrl && !imagePath(imageUrl)) throw problem(400, 'Ảnh bước chế tác không hợp lệ.', "PROCESS_IMAGE_INVALID");
                return { title: text(step.title, 150, 'Tên bước', true), description: text(step.description, 20000, 'Mô tả bước'), imageUrl, order: i + 1 };
            }) });
    } else {
        if (!idValid(body.craftId)) throw problem(400, 'Vui lòng chọn nghề thủ công.', "CRAFT_SELECTION_REQUIRED");
        if (body.villageId != null && body.villageId !== '' && !idValid(body.villageId)) throw problem(400, 'Làng nghề không hợp lệ.', "VILLAGE_INVALID");
        Object.assign(data, { craftId: body.craftId, villageId: body.villageId || null });
        for (const key of ['artisanName', 'period', 'dimensions']) data[key] = text(body[key], 150, key);
        for (const key of ['culturalMeaning', 'technique']) data[key] = rich(body[key], key);
    }
    return data; // isPublished, isDeleted, submittedBy, status... không bao giờ được sao chép từ client.
}
const querySession = (query, session) => session ? query.session(session) : query;
async function checkDirectory(id, session) {
    const dir = await querySession(CraftDirectory.findOne({ _id: id, isActive: true }), session).select('_id parentId').lean();
    if (!dir) throw problem(409, 'Nhóm nghề không còn hoạt động.', "DIRECTORY_INACTIVE");
    if (dir.parentId && !(await querySession(CraftDirectory.exists({ _id: dir.parentId, isActive: true, parentId: null }), session))) throw problem(409, 'Nhóm nghề cha không còn hoạt động.', "PARENT_DIRECTORY_INACTIVE");
}
async function validateRelations(type, data, session) {
    if (type === 'VILLAGE') {
        const region = await querySession(Region.exists({ _id: data.regionId, isPublished: true, isDeleted: false }), session);
        if (!region) throw problem(409, 'Vùng miền không còn hoạt động hoặc chưa công khai.', "REGION_UNAVAILABLE");
        if (await querySession(Village.exists({ slug: data.slug }), session)) throw problem(409, 'Slug làng nghề đã tồn tại, hãy chọn slug khác.', "VILLAGE_SLUG_CONFLICT");
        return;
    }
    const ids = type === 'CRAFT' ? data.villageIds : data.villageId ? [data.villageId] : [];
    if (ids.length && await querySession(Village.countDocuments({ _id: { $in: ids }, ...live }), session) !== ids.length) throw problem(409, 'Có làng nghề không tồn tại hoặc chưa công khai.', "VILLAGES_UNAVAILABLE");
    if (type === 'CRAFT') await checkDirectory(data.directoryId, session);
    else {
        const craft = await querySession(Craft.findOne({ _id: data.craftId, ...live }), session).select('_id directoryId').lean();
        if (!craft) throw problem(409, 'Nghề liên quan không tồn tại hoặc chưa công khai.', "RELATED_CRAFT_UNAVAILABLE");
        await checkDirectory(craft.directoryId, session);
    }
    const Model = type === 'CRAFT' ? Craft : Artifact;
    if (await querySession(Model.exists({ slug: data.slug }), session)) throw problem(409, 'Slug đã tồn tại, hãy chọn slug khác.', "SLUG_CONFLICT");
}
const safe = fn => async (req, res, next) => {
    try { await fn(req, res); }
    catch (e) {
        if (res.headersSent) return next(e);
        if (e?.code === 11000) return res.status(409).json({ success: false, code: "CONTRIBUTION_SLUG_EXISTS", message: 'Slug đã tồn tại hoặc bị trùng trong lúc duyệt.' });
        if (e?.name === 'ValidationError' || e?.name === 'CastError') return res.status(400).json({ success: false, code: "CONTRIBUTION_INVALID", message: 'Dữ liệu đề xuất không hợp lệ.' });
        if (e?.[businessError] && e.status >= 400 && e.status < 500) return res.status(e.status).json({ success: false, message: e.message, code: e.code, params: e.params, ...(e.errors ? { errors: e.errors } : {}) });
        return next(e);
    }
};
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const createContribution = safe(async (req, res) => {
    const { type, payload } = req.body || {};
    const data = readPayload(type, payload);
    await validateRelations(type, data);
    const row = await Contribution.create({ submittedBy: req.user._id, type, payload: data, status: 'PENDING' });
    ok(res, row, 201);
});
const getMine = safe(async (req, res) => ok(res, await Contribution.find({ submittedBy: req.user._id }).sort({ createdAt: -1 }).lean()));
const getAll = safe(async (req, res) => {
    const rows = await Contribution.find().populate('submittedBy', 'fullName').populate('reviewedBy', 'fullName').sort({ createdAt: -1 }).lean();
    const ids = key => [...new Set(rows.flatMap(r => { const value = r.payload?.[key]; return Array.isArray(value) ? value : [value]; }).filter(idValid))];
    const [directories, crafts, villages, regions] = await Promise.all([
        CraftDirectory.find({ _id: { $in: ids('directoryId') } }).select('name').lean(),
        Craft.find({ _id: { $in: ids('craftId') } }).select('name').lean(),
        Village.find({ _id: { $in: [...new Set([...ids('villageId'), ...ids('villageIds')])] } }).select('name').lean(),
        Region.find({ _id: { $in: ids('regionId') } }).select('name').lean(),
    ]);
    const map = list => new Map(list.map(x => [String(x._id), x.name]));
    const d = map(directories), c = map(crafts), v = map(villages), regionNames = map(regions);
    ok(res, rows.map(r => ({ ...r, relationLabels: { directory: d.get(r.payload?.directoryId), craft: c.get(r.payload?.craftId), village: v.get(r.payload?.villageId), region: regionNames.get(r.payload?.regionId), villages: (Array.isArray(r.payload?.villageIds) ? r.payload.villageIds : []).map(id => v.get(id) || id) } })));
});
// MongoDB Atlas replica set: transaction bảo đảm không tạo trùng khi 2 Admin cùng duyệt,
// và không có hồ sơ chính thức nếu cập nhật trạng thái đề xuất thất bại.
const review = safe(async (req, res) => {
    const id = req.params.id;
    if (!idValid(id)) throw problem(400, 'ID đề xuất không hợp lệ.', "CONTRIBUTION_ID_INVALID");
    const { decision, reviewNote } = req.body || {};
    if (!['APPROVED', 'REJECTED'].includes(decision)) throw problem(400, 'Quyết định không hợp lệ.', "DECISION_INVALID");
    const note = text(reviewNote, 1000, 'Ghi chú', decision === 'REJECTED');
    const metadata = { status: decision, reviewNote: note, reviewedBy: req.user._id, reviewedAt: new Date() };
    if (decision === 'REJECTED') {
        const row = await Contribution.findOneAndUpdate({ _id: id, status: 'PENDING' }, { $set: metadata }, { new: true, runValidators: true });
        if (!row) throw problem(409, 'Đề xuất không tồn tại hoặc đã được xét duyệt.', "CONTRIBUTION_REVIEW_CONFLICT");
        return ok(res, row);
    }
    let result;
    await mongoose.connection.transaction(async session => {
        // Ghi trạng thái trước trong transaction để tranh chấp cùng một đề xuất bị phát hiện.
        const row = await Contribution.findOneAndUpdate({ _id: id, status: 'PENDING' }, { $set: metadata }, { new: true, session, runValidators: true });
        if (!row) throw problem(409, 'Đề xuất không tồn tại hoặc đã được xét duyệt.', "CONTRIBUTION_REVIEW_CONFLICT");
        const data = readPayload(row.type, row.payload);
        await validateRelations(row.type, data, session);
        const Model = row.type === 'CRAFT' ? Craft : row.type === 'ARTIFACT' ? Artifact : Village;
        const [target] = await Model.create([{ ...data, isPublished: true, isDeleted: false }], { session });
        // Source hiện tại Village không khai báo craftIds; Craft.villageIds là liên kết chính.
        // Nếu nhóm bổ sung craftIds về sau, đồng bộ trong cùng transaction.
        if (row.type === 'CRAFT' && Village.schema.path('craftIds') && data.villageIds.length) {
            await Village.updateMany({ _id: { $in: data.villageIds } }, { $addToSet: { craftIds: target._id } }, { session });
        }
        row.targetId = target._id;
        await row.save({ session });
        result = row;
    });
    ok(res, result);
});
module.exports = { createContribution, getMine, getAll, review };
