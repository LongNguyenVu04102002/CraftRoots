// Dùng cùng nội dung khi tạo mới và bổ sung vào dữ liệu demo cũ.
const content = require('../data/heritageContent');

function enrich(kind, item) {
  const extra = content[kind]?.[item.slug];
  if (!extra) throw new Error(`Thiếu nội dung mẫu: ${item.slug}`);
  const { steps, ...fields } = extra;
  if (steps && steps.length !== item.processSteps.length) {
    throw new Error(`Sai số bước mẫu: ${item.slug}`);
  }
  return {
    ...item,
    ...fields,
    ...(steps ? { processSteps: item.processSteps.map((step, i) => ({ ...step, description: steps[i] })) } : {}),
  };
}

// Chỉ thay mô tả seed cũ nguyên văn hoặc bổ sung trường còn trống.
// Điều kiện trong updateOne tránh ghi đè thay đổi xảy ra đồng thời.
async function refreshHeritage(Model, kind, originals) {
  const operations = [];
  for (const original of originals) {
    const { slug } = original;
    const extra = content[kind][slug];
    for (const [field, value] of Object.entries(extra)) {
      if (field === 'steps') continue;
      const empty = Array.isArray(value)
        ? [{ [field]: null }, { [field]: { $size: 0 } }]
        : [{ [field]: null }, { [field]: '' }];
      if (typeof original[field] === 'string' && original[field]) {
        empty.push({ [field]: original[field] });
      }
      // Không làm đổi updatedAt nếu đã có đúng nội dung mới.
      operations.push({ updateOne: {
        filter: { slug, isDeleted: false, $or: empty, [field]: { $ne: value },
          // Bỏ qua nội dung đã có bản dịch thủ công. Không đổi nguồn sau lưng Admin.
          [`translations.en.${field}`]: { $exists: false } },
        update: { $set: { [field]: value } },
      } });
    }
    if (extra.steps) {
      original.processSteps.forEach((step, i) => {
        operations.push({ updateOne: {
          filter: { slug, isDeleted: false, "translations.en.processSteps": { $exists: false }, processSteps: { $elemMatch: {
            title: step.title, order: step.order, description: { $in: [null, ''] },
          } } },
          update: { $set: { 'processSteps.$[step].description': extra.steps[i] } },
          arrayFilters: [{ 'step.title': step.title, 'step.order': step.order, 'step.description': { $in: [null, ''] } }],
        } });
      });
    }
  }
  if (operations.length) {
    const result = await Model.bulkWrite(operations, { ordered: false });
    console.log(`${Model.modelName}: bổ sung nội dung (${result.modifiedCount} thao tác cập nhật)`);
  }
}
module.exports = { enrich, refreshHeritage };
