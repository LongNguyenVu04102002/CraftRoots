const test=require('node:test');
const assert=require('node:assert/strict');
const {expandedPair,expandSeed,planContent,buildContentUpdate,backfillContent}=require('../seeds/helpers/expandHeritage');
const {enrich}=require('../seeds/helpers/enrichHeritage');
const {withSeedTranslations,planTranslations}=require('../seeds/helpers/seedTranslations');
const data=require('../seeds/data/heritageContentExpanded');
const clone=o=>JSON.parse(JSON.stringify(o));
const old=(k,i=0)=>withSeedTranslations(k,enrich(k,clone(require('../seeds/data/'+k)[i])));
function applySet(row,set){for(const [path,v] of Object.entries(set)){const keys=path.split('.');let o=row;for(const k of keys.slice(0,-1))o=o[k]??={};o[keys.at(-1)]=clone(v);}return row;}
for(const [kind,entries] of Object.entries(data))test(`${kind}: coverage, rich text, new seed, paired update and repeat`,()=>{
 const seeds=require('../seeds/data/'+kind);assert.equal(seeds.length,Object.keys(entries).length);
 for(let i=0;i<seeds.length;i++){
  const row=old(kind,i), original=clone(row), next=expandSeed(kind,row), plan=planContent(kind,row);
  assert.deepEqual(row,original);assert.equal(next.slug,row.slug);
  for(const field of Object.keys(entries[row.slug][1])){
   assert.ok(next[field].length>row[field].length);assert.ok(next.translations.en[field].length>row.translations.en[field].length);
   assert.ok(next[field].startsWith('<p>'));assert.ok(next[field].length<=20000);assert.ok(next.translations.en[field].length<=20000);
   assert.deepEqual(plan.set[field],next[field]);assert.deepEqual(plan.set['translations.en.'+field],next.translations.en[field]);
  }
  assert.deepEqual(applySet(clone(row),plan.set),next);assert.deepEqual(planContent(kind,next).set,{});
  if(kind!=='villages')assert.ok(next.sourceReferences.every(s=>s.startsWith('https://')));
  else assert.ok(next.history.includes('href="https://'));
  if(kind==='crafts')assert.deepEqual(next.processSteps,row.processSteps);
 }
});
test('preserves edited VI or edited EN independently of other fields',()=>{
 const row=old('artifacts');row.description='Admin VI';row.translations.en.culturalMeaning='Admin EN';
 const plan=planContent('artifacts',row);assert.ok(plan.skipped.includes('description'));assert.ok(plan.skipped.includes('culturalMeaning'));assert.ok(plan.set.technique);assert.ok(!plan.set.description);assert.ok(!plan.set.culturalMeaning);
});
test('old short seed upgrades; missing EN restored for expanded VI',()=>{
 for(const k of Object.keys(data)){
  const legacy=clone(require('../seeds/data/'+k)[0]);const plan=planContent(k,legacy);assert.ok(plan.set.description);assert.ok(plan.set['translations.en.description']);
  const expanded=expandSeed(k,old(k));delete expanded.translations.en.description;
  assert.equal(planTranslations(k,expanded).set.description,expandedPair(k,expanded.slug,'description').en);
  assert.equal(planContent(k,expanded).set['translations.en.description'],expandedPair(k,expanded.slug,'description').en);
 }
});
test('unknown slug, deleted, malformed parent ignored; custom references preserved',()=>{
 const row=old('artifacts');assert.deepEqual(planContent('artifacts',{...row,slug:'not-seed'}).set,{});
 assert.deepEqual(planContent('artifacts',{...row,isDeleted:true}).set,{});
 assert.deepEqual(planContent('artifacts',{...row,translations:null}).set,{});
 row.sourceReferences=['https://example.org/admin'];assert.ok(!planContent('artifacts',row).set.sourceReferences);
});
test('write guard matches prior source and translation, no unrelated fields',()=>{
 const row={...old('villages'),_id:'abc'};const plan=planContent('villages',row);const {filter,update}=buildContentUpdate(row,plan);
 assert.equal(filter._id,'abc');assert.equal(filter.slug,row.slug);assert.deepEqual(filter.isDeleted,{$ne:true});
 assert.deepEqual(filter.description,{$eq:row.description});assert.deepEqual(filter['translations.en.description'],{$eq:row.translations.en.description});
 assert.ok(!('name' in update.$set));assert.ok(!('mainImage' in update.$set));
});
test('dry-run never writes; apply no upsert; repeat idempotent',async()=>{
 const rows=[{...old('villages'),_id:'abc'}];let writes=0;
 const model={collection:{find(filter){assert.deepEqual(filter.isDeleted,{$ne:true});return {toArray:async()=>clone(rows)};},async updateOne(filter,update,options){assert.equal(options.upsert,false);assert.equal(filter._id,'abc');writes++;applySet(rows[0],update.$set);return {modifiedCount:1};}}};
 assert.equal((await backfillContent(model,'villages',{log:()=>{}})).planned,1);assert.equal(writes,0);
 assert.equal((await backfillContent(model,'villages',{apply:true,log:()=>{}})).updated,1);assert.equal(writes,1);
 assert.equal((await backfillContent(model,'villages',{apply:true,log:()=>{}})).planned,0);assert.equal(writes,1);
});
