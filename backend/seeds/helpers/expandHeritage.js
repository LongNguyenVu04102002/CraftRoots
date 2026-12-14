// Nâng cấp nội dung mẫu VI/EN theo từng trường, giữ dữ liệu Admin đã sửa.
const additions = require('../data/heritageContentExpanded');
const sources = require('../data/heritageTranslationSources');
const dictionary = require('../data/heritageTranslationsEn');
const content = require('../data/heritageContent');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const empty = v => v == null || (typeof v === 'string' && !v.trim());
const validParent = v => v === undefined || (v !== null && typeof v === 'object' && !Array.isArray(v));
const escape = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const paragraph = v => `<p>${escape(v)}</p>`;
function expandedPair(kind, slug, field) {
  const entry = additions[kind]?.[slug];
  const extra = entry?.[1]?.[field];
  if (!extra) return null;
  const vi = sources[kind][slug].current[field];
  const en = dictionary.current[kind][slug][field];
  if (!vi || !en) throw new Error(`Thiếu nội dung nguồn: ${kind}/${slug}/${field}`);
  const result = { vi: paragraph(vi) + paragraph(extra[0]), en: paragraph(en) + paragraph(extra[1]) };
  if (kind === 'villages' && field === 'history') {
    const links = entry[0].map((url, i) => `<a href="${escape(url)}">${i+1}</a>`).join(' · ');
    result.vi += `<p><strong>Tư liệu tham khảo (bối cảnh nghề):</strong> ${links}</p>`;
    result.en += `<p><strong>References (craft context):</strong> ${links}</p>`;
  }
  if (result.vi.length > 20000 || result.en.length > 20000) throw new Error(`Nội dung quá dài: ${slug}/${field}`);
  return result;
}
const refList = (kind, slug) => [...new Set([...(content[kind][slug].sourceReferences || []), ...additions[kind][slug][0]])];
function expandSeed(kind, row) {
  const entry = additions[kind]?.[row.slug];
  if (!entry) return row;
  const result = { ...row, translations: { ...row.translations, en: { ...row.translations?.en } } };
  for (const field of Object.keys(entry[1])) {
    const pair = expandedPair(kind, row.slug, field);
    result[field] = pair.vi;
    result.translations.en[field] = pair.en;
  }
  if (kind !== 'villages') result.sourceReferences = refList(kind, row.slug);
  return result;
}
function planContent(kind, row) {
  const entry = additions[kind]?.[row.slug];
  const set = {}, guard = {}, skipped = [], unchanged = [];
  if (!entry || row.isDeleted === true) return {set,guard,skipped,unchanged};
  if (!validParent(row.translations) || !validParent(row.translations?.en)) {
    skipped.push('translations (invalid structure)'); return {set,guard,skipped,unchanged};
  }
  const source = sources[kind][row.slug];
  const oldEn = dictionary.current[kind][row.slug];
  const legacyEn = dictionary.legacy[kind]?.[row.slug] || {};
  const prior = row.translations?.en || {};
  const guardValue = (obj, key) => own(obj,key) ? {$eq:obj[key]} : {$exists:false};
  let recognized = false;
  for (const field of Object.keys(entry[1])) {
    const pair = expandedPair(kind,row.slug,field);
    const vi = row[field], en = prior[field], enPath = `translations.en.${field}`;
    const isCurrent = vi === source.current[field];
    const isLegacy = own(source.legacy,field) && vi === source.legacy[field];
    const isMissing = empty(vi) && !own(source.legacy,field);
    const isExpanded = vi === pair.vi;
    // Không thay nguồn nếu bản EN là bản tự sửa; giữ nguyên cả cặp VI/EN.
    const sourceKnown = isCurrent || isLegacy || isMissing || isExpanded;
    const enKnown = empty(en) || (isCurrent && en === oldEn[field]) ||
      (isLegacy && own(legacyEn,field) && en === legacyEn[field]) ||
      (isExpanded && en === pair.en);
    if (!sourceKnown || !enKnown) { skipped.push(field); continue; }
    recognized = true;
    if (vi === pair.vi && en === pair.en) { unchanged.push(field); continue; }
    guard[field] = guardValue(row,field);
    guard[enPath] = guardValue(prior,field);
    if (vi !== pair.vi) set[field] = pair.vi;
    if (en !== pair.en) set[enPath] = pair.en;
  }
  // Chỉ thay danh sách nguồn nếu chưa có hoặc khớp danh sách mẫu cũ.
  // Nếu Admin đã bổ sung nguồn riêng thì giữ nguyên danh sách.
  if (kind !== 'villages' && recognized) {
    const refs = refList(kind,row.slug);
    const old = content[kind][row.slug].sourceReferences || [];
    const value = row.sourceReferences;
    if (same(value,refs)) unchanged.push('sourceReferences');
    else if (value == null || same(value,[]) || same(value,old)) {
      guard.sourceReferences = guardValue(row,'sourceReferences'); set.sourceReferences = refs;
    } else skipped.push('sourceReferences');
  }
  return {set,guard,skipped,unchanged};
}
function buildContentUpdate(row, plan) {
  return {filter:{_id:row._id,slug:row.slug,isDeleted:{$ne:true},...plan.guard,$and:[
    {$or:[{translations:{$exists:false}},{translations:{$type:'object'}}]},
    {$or:[{'translations.en':{$exists:false}},{'translations.en':{$type:'object'}}]},
  ]},update:{$set:plan.set}};
}
async function backfillContent(Model, kind, {apply=false,log=console.log}={}) {
  const slugs = Object.keys(additions[kind]);
  const rows = await Model.collection.find({slug:{$in:slugs},isDeleted:{$ne:true}}).toArray();
  const stats = {matched:rows.length,missing:slugs.length-rows.length,planned:0,fields:0,updated:0,conflicts:0,skipped:0,unchanged:0};
  for (const row of rows) {
    const plan = planContent(kind,row);
    const keys = Object.keys(plan.set);
    stats.skipped += plan.skipped.length; stats.unchanged += plan.unchanged.length;
    if (plan.skipped.length) log(`  ${row.slug}: giữ nguyên trường khác seed: ${plan.skipped.join(', ')}`);
    if (!keys.length) continue;
    stats.planned++; stats.fields+=keys.length;
    log(`  ${row.slug}: ${apply?'cập nhật':'dự kiến'} ${keys.join(', ')}`);
    if (!apply) continue;
    const {filter,update} = buildContentUpdate(row,plan);
    const result = await Model.collection.updateOne(filter,update,{upsert:false});
    if (result.modifiedCount) stats.updated++; else {stats.conflicts++; log(`  ${row.slug}: có thay đổi đồng thời, bỏ qua.`);}
  }
  log(`${kind}: ${JSON.stringify(stats)}`);
  return stats;
}
module.exports = { expandedPair, expandSeed, planContent, buildContentUpdate, backfillContent };
