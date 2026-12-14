// Không cần API dịch. Chỉ dùng các bản dịch được viết sẵn theo slug.
const dictionary = require('../data/heritageTranslationsEn');
const sources = require('../data/heritageTranslationSources');
const { expandedPair } = require('./expandHeritage');
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);
const text = value => typeof value === 'string' ? value.trim() : '';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hasTranslation = value => Array.isArray(value) ? value.length > 0 : typeof value === 'string' ? !!value.trim() : value != null;
const sourceMatches = (value, expected) => expected !== undefined && same(value, expected);
const validParent = value => value === undefined || (value !== null && typeof value === 'object' && !Array.isArray(value));

// Chỉ thêm phần còn thiếu; giữ nguyên nguồn, các field không liên quan và bản dịch có sẵn.
function planTranslations(kind, row) {
  const en = dictionary.current[kind]?.[row.slug];
  const source = sources[kind]?.[row.slug];
  const prior = row.translations?.en || {};
  const set = {}, guard = {}, skipped = [], preserved = [];
  if (!en || !source) return { set, guard, skipped, preserved };
  if (!validParent(row.translations) || !validParent(row.translations?.en)) {
    return { set, guard, skipped: ['translations (invalid structure)'], preserved };
  }
  for (const [field, translated] of Object.entries(en)) {
    if (field === 'processSteps') {
      // Dùng order + title để xác định thứ tự seed. Không ghép bản dịch nhầm bước.
      const current = row.processSteps;
      const expected = source.current.processSteps;
      const old = prior.processSteps;
      if (!Array.isArray(current) || current.length !== expected.length ||
          !current.every((s,i) => s.title === expected[i].title && s.order === expected[i].order) ||
          (old != null && (!Array.isArray(old) || old.length > current.length || old.some(s => !s || typeof s !== 'object' || Array.isArray(s))))) {
        skipped.push(field); continue;
      }
      let changed = false;
      const next = current.map((s,i) => {
        const existing = old?.[i] || {};
        const result = { ...existing };
        for (const key of ['title','description']) {
          if (hasTranslation(existing[key])) { preserved.push(`${field}.${i}.${key}`); continue; }
          if (sourceMatches(s[key], expected[i][key]) && text(translated[i][key])) {
            result[key] = translated[i][key]; changed = true;
          } else if (text(s[key])) skipped.push(`${field}.${i}.${key}`);
        }
        return { title: '', description: '', ...result };
      });
      if (changed) { set[field] = next; guard[field] = current; }
      continue;
    }
    if (hasTranslation(prior[field])) { preserved.push(field); continue; }
    const expanded = expandedPair(kind, row.slug, field);
    if (expanded && sourceMatches(row[field], expanded.vi)) {
      set[field] = expanded.en; guard[field] = row[field];
    } else if (sourceMatches(row[field], source.current[field])) {
      set[field] = translated; guard[field] = row[field];
    } else if (sourceMatches(row[field], source.legacy[field]) && own(dictionary.legacy[kind]?.[row.slug], field)) {
      set[field] = dictionary.legacy[kind][row.slug][field]; guard[field] = row[field];
    } else skipped.push(field);
  }
  return { set, guard, skipped, preserved };
}

// Seed mới: gắn EN ngay khi tạo document. Không thay đổi dữ liệu VI hay các khóa quan hệ.
function withSeedTranslations(kind, row) {
  const { set } = planTranslations(kind, row);
  return { ...row, translations: { ...row.translations, en: { ...row.translations?.en, ...set } } };
}

const exact = (obj, key) => own(obj,key) ? { $eq: obj[key] } : { $exists: false };
function buildUpdate(row, plan, activeFilter) {
  const filter = { _id: row._id, slug: row.slug, ...activeFilter };
  const $set = {};
  for (const [field, value] of Object.entries(plan.set)) {
    const path = `translations.en.${field}`;
    // So sánh lại cả nguồn lẫn đích để không ghi đè Admin sửa đồng thời.
    filter[field] = { $eq: plan.guard[field] };
    filter[path] = exact(row.translations?.en, field);
    $set[path] = value;
  }
  // Ngăn thay đổi kiểu của object cha giữa thời điểm đọc và ghi.
  filter.$and = [
    { $or: [{ translations: { $exists: false } }, { translations: { $type: 'object' } }] },
    { $or: [{ 'translations.en': { $exists: false } }, { 'translations.en': { $type: 'object' } }] },
  ];
  return { filter, update: { $set } };
}

async function backfillTranslations(Model, kind, { apply = false, log = console.log } = {}) {
  const activeFilter = kind === 'craftDirectories' ? { isActive: { $ne: false } } : { isDeleted: { $ne: true } };
  const slugs = Object.keys(dictionary.current[kind]);
  // Native collection: đọc đúng BSON gốc (không sinh default hoặc ID mới khi đọc).
  // Các giá trị ghi chỉ đến từ dictionary cố định, không đến từ request người dùng.
  const rows = await Model.collection.find({ slug: { $in: slugs }, ...activeFilter }).toArray();
  const stats = { matched: rows.length, missing: slugs.length - rows.length, planned: 0, fields: 0, updated: 0, conflicts: 0, skipped: 0, preserved: 0 };
  for (const row of rows) {
    const plan = planTranslations(kind, row);
    stats.skipped += plan.skipped.length;
    stats.preserved += plan.preserved.length;
    if (plan.skipped.length) log(`  ${row.slug}: bỏ qua nguồn khác seed hoặc không hợp lệ: ${plan.skipped.join(', ')}`);
    const keys = Object.keys(plan.set);
    if (!keys.length) continue;
    stats.planned++;
    stats.fields += keys.length;
    log(`  ${row.slug}: ${apply ? 'cập nhật' : 'dự kiến'} ${keys.join(', ')}`);
    if (!apply) continue;
    const { filter, update } = buildUpdate(row, plan, activeFilter);
    const result = await Model.collection.updateOne(filter, update, { upsert: false });
    if (result.modifiedCount) stats.updated++;
    else { stats.conflicts++; log(`  ${row.slug}: dữ liệu đã thay đổi, bỏ qua.`); }
  }
  log(`${kind}: ${JSON.stringify(stats)}`);
  return stats;
}
module.exports = { planTranslations, withSeedTranslations, buildUpdate, backfillTranslations };
