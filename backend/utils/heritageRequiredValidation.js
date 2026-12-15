// Kiểm tra hồ sơ trước khi ghi DB. Không thay đổi schema dùng chung hoặc seed.
const { cleanRichText } = require('./richText');
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasText = value => typeof value === 'string' && value.replace(/[\u200B-\u200D\uFEFF]/g, '').trim().length > 0;
const idValid = value => typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value);
const slugify = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const uploadedImage = value => /^\/uploads\/[a-z0-9._-]+$/i.test(value);
// Admin được giữ ảnh cũ dạng HTTP(S), /path hoặc uploads/ như giao diện hiện tại.
function adminImage(value) {
    if (/^https?:\/\//i.test(value)) {
        try { const url = new URL(value); return !!url.hostname && !url.username && !url.password; } catch { return false; }
    }
    return (/^\/?uploads\//i.test(value) || /^\/(?!\/)/.test(value)) && !/[\\\r\n]/.test(value);
}
function validateHeritage(type, body, { contribution = false } = {}) {
    const errors = {};
    const data = isObject(body) ? { ...body } : {};
    const fail = (key, message) => { errors[key] = message; };
    const text = (key, label, max, value = data[key]) => {
        if (!hasText(value) || value.trim().length > max) fail(key, `${label} không được để trống${Number.isFinite(max) ? ` (tối đa ${max} ký tự)` : ""}.`);
    };
    const rich = (key, label) => {
        try { data[key] = cleanRichText(data[key], label, true); }
        catch (error) { fail(key, error.message); }
    };
    const id = (key, label) => { if (!idValid(data[key])) fail(key, `Vui lòng chọn ${label} hợp lệ.`); };
    const list = (key, label, max, maxLength, image = false) => {
        const values = data[key];
        if (!Array.isArray(values) || !values.length || values.length > max) {
            fail(key, Number.isFinite(max) ? `Vui lòng nhập từ 1 đến ${max} mục ${label}.` : `Vui lòng nhập ít nhất 1 mục ${label}.`); return;
        }
        values.forEach((value, index) => {
            const field = `${key}.${index}`;
            text(field, `${label} ${index + 1}`, maxLength, value);
            if (image && hasText(value) && !(contribution ? uploadedImage : adminImage)(value.trim())) fail(field, `${label} ${index + 1} không hợp lệ.`);
        });
    };
    if (!isObject(body)) fail('body', 'Dữ liệu gửi lên phải là object.');
    text('name', type === 'DIRECTORY' ? 'Tên nhóm nghề' : 'Tên', type === 'DIRECTORY' ? 100 : 150);
    // Slug có thể bỏ trống; chỉ kiểm tra giá trị hệ thống sẽ lưu.
    if (!own(data, 'slug') || data.slug === null || (typeof data.slug === 'string' && !data.slug.trim())) {
        if (hasText(data.name)) data.slug = slugify(data.name);
    }
    if (!errors.name && (!hasText(data.slug) || data.slug.trim().length > 200 || (contribution && !slugify(data.slug)))) fail('slug', 'Không tạo được Slug hợp lệ từ tên hoặc Slug đã nhập.');
    if (type === 'DIRECTORY') {
        text('description', 'Mô tả nhóm nghề', 20000);
        if (!Number.isInteger(data.sortOrder) || data.sortOrder < 0) fail('sortOrder', 'Thứ tự hiển thị phải là số nguyên không âm.');
        if (data.parentId !== undefined && data.parentId !== null && data.parentId !== '') id('parentId', 'nhóm nghề cha');
        // API hiện tại dùng parentId để phân biệt nhóm chính/con; position là tùy chọn.
        if (data.position !== undefined && !['main', 'sub'].includes(data.position)) fail('position', 'Vị trí nhóm nghề không hợp lệ.');
        if (data.position === 'sub' && !idValid(data.parentId)) fail('parentId', 'Vui lòng chọn nhóm nghề cha.');
        if (data.position === 'main' && data.parentId) fail('parentId', 'Nhóm nghề chính không được có nhóm cha.');
        if (own(data, 'isActive') && typeof data.isActive !== 'boolean') fail('isActive', 'Trạng thái hiển thị không hợp lệ.');
        return { data, errors };
    }
    rich('description', 'Mô tả');
    // Admin hiện không giới hạn số nguyên liệu/công cụ. Giữ giới hạn cũ của đề xuất.
    list('materials', 'Nguyên liệu', contribution ? 50 : Infinity, contribution ? 200 : Infinity);
    list('sourceReferences', 'Nguồn tham khảo', 30, 2048);
    list('images', 'Hình ảnh', 8, 2048, true);
    if (type === 'CRAFT') {
        id('directoryId', 'nhóm nghề');
        if (!Array.isArray(data.villageIds) || !data.villageIds.length || (contribution && data.villageIds.length > 100) || data.villageIds.some(value => !idValid(value))) fail('villageIds', 'Vui lòng chọn danh sách làng nghề hợp lệ (ít nhất 1 làng).');
        rich('history', 'Lịch sử');
        list('tools', 'Công cụ', contribution ? 50 : Infinity, contribution ? 200 : Infinity);
        if (!Array.isArray(data.processSteps) || !data.processSteps.length || data.processSteps.length > 30) fail('processSteps', 'Vui lòng nhập từ 1 đến 30 bước chế tác.');
        else data.processSteps.forEach((step, index) => {
            const key = `processSteps.${index}`;
            if (!isObject(step)) { fail(key, 'Bước chế tác không hợp lệ.'); return; }
            text(`${key}.title`, `Tên bước ${index + 1}`, 150, step.title);
            text(`${key}.description`, `Mô tả bước ${index + 1}`, 20000, step.description);
            if (!hasText(step.imageUrl) || step.imageUrl.trim().length > 2048 || !(contribution ? uploadedImage : adminImage)(step.imageUrl.trim())) fail(`${key}.imageUrl`, `Vui lòng chọn ảnh hợp lệ cho bước ${index + 1}.`);
        });
        if (!contribution && own(data, 'isPublished') && typeof data.isPublished !== 'boolean') fail('isPublished', 'Trạng thái công khai không hợp lệ.');
    } else if (type === 'ARTIFACT') {
        id('craftId', 'nghề thủ công'); id('villageId', 'làng nghề');
        text('artisanName', 'Tên nghệ nhân', 150); text('period', 'Niên đại', 150); text('dimensions', 'Kích thước', 150);
        rich('culturalMeaning', 'Ý nghĩa văn hóa'); rich('technique', 'Kỹ thuật chế tác');
    }
    return { data, errors };
}
const invalid = result => Object.keys(result.errors).length > 0;
const validationResponse = result => ({ success: false, code: 'VALIDATION_FAILED', message: Object.values(result.errors)[0], errors: result.errors });
// Kiểm tra dữ liệu sau cập nhật, không bắt client gửi lại tất cả field trong PUT.
// Các ID lấy từ DB được chuyển thành string; không ép kiểu dữ liệu thô do client gửi.
function mergeExisting(document, body, fields) {
    const existing = document.toObject();
    for (const key of ['directoryId', 'parentId', 'villageId']) if (existing[key] != null) existing[key] = String(existing[key]);
    if (Array.isArray(existing.villageIds)) existing.villageIds = existing.villageIds.map(String);
    const merged = {};
    for (const key of fields) merged[key] = own(body, key) ? body[key] : existing[key];
    return merged;
}
const statusOnly = (body, key) => isObject(body) && Object.keys(body).length === 1 && own(body, key);
module.exports = { validateHeritage, invalid, validationResponse, mergeExisting, statusOnly, isObject, own };
