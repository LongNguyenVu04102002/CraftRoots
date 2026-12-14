const profiles = require('../data/artifactProfiles');
const seeds = new Map(require('../data/artifacts').map(a => [a.slug,a]));
const own = (o,k) => Object.prototype.hasOwnProperty.call(o || {},k);
const exact = (o,k) => own(o,k) ? { $eq:o[k] } : { $exists:false };
const empty = v => v == null || (typeof v === 'string' && !v.trim());
const validParent = v => v === undefined || (v !== null && typeof v === 'object' && !Array.isArray(v));

// Chỉ điền trường trống; nếu một nửa của cặp VI/EN đã được sửa thì giữ cả cặp.
function planProfile(row) {
  const p = profiles[row.slug], seed = seeds.get(row.slug);
  const set = {}, guard = {}, skipped = [];
  if (!p || row.isDeleted === true || row.name !== seed.name || !validParent(row.translations) || !validParent(row.translations?.en)) return {set,guard,skipped:['record']};
  const en = row.translations?.en || {};
  if (empty(row.artisanName)) { set.artisanName=p.artisanName; guard.artisanName=exact(row,'artisanName'); }
  else if (row.artisanName !== p.artisanName) skipped.push('artisanName');
  for (const field of ['period','dimensions']) {
    const path = `translations.en.${field}`;
    if ((!empty(row[field]) && row[field] !== p[field]) || (!empty(en[field]) && en[field] !== p.en[field])) { skipped.push(field); continue; }
    if (empty(row[field])) set[field]=p[field];
    if (empty(en[field])) set[path]=p.en[field];
    if (own(set,field) || own(set,path)) { guard[field]=exact(row,field); guard[path]=exact(en,field); }
  }
  return {set,guard,skipped};
}
function withArtifactProfiles(row) {
  const p = profiles[row.slug];
  if (!p) return row;
  return {...row, artisanName:p.artisanName,period:p.period,dimensions:p.dimensions, translations:{...row.translations,en:{...row.translations?.en,...p.en}}};
}
function matchesRelations(row, craftMap, villageMap) {
  const seed=seeds.get(row.slug);
  if (!seed || !craftMap.has(seed.craftSlug) || !villageMap.has(seed.villageSlug)) return false;
  return String(row.craftId)===String(craftMap.get(seed.craftSlug)) && String(row.villageId)===String(villageMap.get(seed.villageSlug));
}
function buildUpdate(row, plan) {
  return {filter:{_id:row._id,slug:row.slug,name:row.name,craftId:row.craftId,villageId:row.villageId,isDeleted:{$ne:true},...plan.guard,$and:[
    {$or:[{translations:{$exists:false}},{translations:{$type:'object'}}]},
    {$or:[{'translations.en':{$exists:false}},{'translations.en':{$type:'object'}}]},
  ]},update:{$set:plan.set}};
}
async function backfillArtifactProfiles(Model, craftMap, villageMap, {apply=false,log=console.log}={}) {
  const slugs=Object.keys(profiles);
  const rows=await Model.collection.find({slug:{$in:slugs},isDeleted:{$ne:true}}).toArray();
  const stats={matched:rows.length,missing:slugs.length-rows.length,planned:0,fields:0,updated:0,skipped:0,conflicts:0};
  for (const row of rows) {
    if (!matchesRelations(row,craftMap,villageMap)) { stats.skipped++; log(`  ${row.slug}: bỏ qua vì quan hệ khác seed hoặc không còn tồn tại`); continue; }
    const plan=planProfile(row), keys=Object.keys(plan.set);
    stats.skipped+=plan.skipped.length;
    if(plan.skipped.length) log(`  ${row.slug}: giữ nguyên ${plan.skipped.join(', ')}`);
    if(!keys.length) continue;
    stats.planned++; stats.fields+=keys.length;
    log(`  ${row.slug}: ${apply?'cập nhật':'dự kiến'} ${keys.join(', ')}`);
    if(!apply) continue;
    const {filter,update}=buildUpdate(row,plan);
    const result=await Model.collection.updateOne(filter,update,{upsert:false});
    if(result.modifiedCount) stats.updated++; else {stats.conflicts++; log(`  ${row.slug}: dữ liệu đã thay đổi, bỏ qua`);}
  }
  log(`Hiện vật: ${JSON.stringify(stats)}`); return stats;
}
module.exports={planProfile,withArtifactProfiles,matchesRelations,buildUpdate,backfillArtifactProfiles};
