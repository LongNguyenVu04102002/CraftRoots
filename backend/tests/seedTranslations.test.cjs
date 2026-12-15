const test = require('node:test');
const assert = require('node:assert/strict');
const { planTranslations, withSeedTranslations, buildUpdate, backfillTranslations } = require('../seeds/helpers/seedTranslations');
const dictionary = require('../seeds/data/heritageTranslationsEn');
const sources = require('../seeds/data/heritageTranslationSources');
const { enrich } = require('../seeds/helpers/enrichHeritage');
const clone = x => JSON.parse(JSON.stringify(x));
const sample = (kind, index = 0) => {
  const base = clone(require('../seeds/data/' + kind)[index]);
  return ['villages','crafts','artifacts'].includes(kind) ? enrich(kind, base) : base;
};
for (const kind of Object.keys(dictionary.current)) {
  test(`${kind}: tất cả seed mới có bản dịch đúng số trường, không thay nguồn`, () => {
    const seeds = require('../seeds/data/' + kind);
    assert.equal(Object.keys(dictionary.current[kind]).length, seeds.length);
    for (let i=0; i<seeds.length; i++) {
      const row = sample(kind,i), original = clone(row);
      const output = withSeedTranslations(kind,row);
      assert.deepEqual(output.translations.en, dictionary.current[kind][row.slug]);
      const { translations, ...rest } = output;
      assert.deepEqual(rest, original);
      assert.deepEqual(row,original);
      assert.deepEqual(planTranslations(kind,output).set,{});
      const source = sources[kind][row.slug].current;
      assert.deepEqual(Object.keys(translations.en),Object.keys(source));
      for (const [key,value] of Object.entries(translations.en)) {
        if (Array.isArray(value)) assert.equal(value.length,source[key].length);
        else assert.ok(typeof value === 'string' && value.trim());
      }
    }
  });
}
test('seed cũ mô tả ngắn được dùng đúng bản dịch tương ứng', () => {
  for (const kind of ['villages','crafts','artifacts']) {
    for(const row of require('../seeds/data/'+kind)) {
      const plan = planTranslations(kind,row);
      assert.equal(plan.set.description,dictionary.legacy[kind][row.slug].description);
      if(kind==='artifacts') assert.equal(plan.set.culturalMeaning,dictionary.legacy[kind][row.slug].culturalMeaning);
      if(kind==='crafts') {
        assert.equal(plan.set.processSteps.length,row.processSteps.length);
        assert.ok(plan.set.processSteps.every(x=>x.title && !x.description));
      }
    }
  }
});
test('giữ bản dịch thủ công, bỏ qua nguồn VI đã thay đổi', () => {
  const row = sample('artifacts');
  row.translations = {en:{name:'Custom translation'}};
  row.description = 'Admin đã sửa mô tả';
  const plan = planTranslations('artifacts',row);
  assert.equal(plan.set.name,undefined);
  assert.equal(plan.set.description,undefined);
  assert.ok(plan.set.technique);
  assert.ok(plan.skipped.includes('description'));
  assert.ok(plan.preserved.includes('name'));
});
test('bổ sung bước còn thiếu, giữ bản dịch thủ công, không ghép sai khi đảo bước', () => {
  const row = sample('crafts');
  row.translations={en:{processSteps:[{title:'My heading',description:''}]}};
  const plan=planTranslations('crafts',row);
  assert.equal(plan.set.processSteps[0].title,'My heading');
  assert.ok(plan.set.processSteps[0].description);
  row.processSteps.reverse();
  assert.equal(planTranslations('crafts',row).set.processSteps,undefined);
});
test('filter cập nhật bảo vệ nội dung gốc, bản dịch hiện có, trạng thái và ID', () => {
  const row={...sample('regions'),_id:'abc',translations:{en:{name:''}}};
  const plan=planTranslations('regions',row);
  const {filter,update}=buildUpdate(row,plan,{isDeleted:{$ne:true}});
  assert.equal(filter._id,'abc');
  assert.deepEqual(filter.name,{$eq:row.name});
  assert.deepEqual(filter['translations.en.name'],{$eq:''});
  assert.deepEqual(filter['translations.en.description'],{$exists:false});
  assert.deepEqual(Object.keys(update.$set),['translations.en.name','translations.en.description']);
});
test('dry run không ghi; apply chỉ update không upsert; chạy lại không ghi thêm',async()=>{
  const rows=[{...sample('regions'),_id:'abc'}];let writes=0;
  const model={collection:{find(filter){assert.deepEqual(filter.isDeleted,{$ne:true});return {toArray:async()=>clone(rows)};},async updateOne(filter,update,options){assert.equal(options.upsert,false);assert.equal(filter._id,'abc');writes++;rows[0].translations={en:{...rows[0].translations?.en}};for(const [key,val] of Object.entries(update.$set)) rows[0].translations.en[key.split('.').at(-1)]=val;return {modifiedCount:1};}}};
  const dry=await backfillTranslations(model,'regions',{log:()=>{}});assert.equal(dry.planned,1);assert.equal(writes,0);
  const apply=await backfillTranslations(model,'regions',{apply:true,log:()=>{}});assert.equal(apply.updated,1);assert.equal(writes,1);
  const repeat=await backfillTranslations(model,'regions',{apply:true,log:()=>{}});assert.equal(repeat.planned,0);assert.equal(writes,1);
});
test('bỏ qua document có cấu trúc bản dịch không hợp lệ',()=>{
  const row={...sample('regions'),translations:null};
  assert.deepEqual(planTranslations('regions',row).set,{});
});
