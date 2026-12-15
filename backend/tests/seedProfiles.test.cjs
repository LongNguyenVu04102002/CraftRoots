const test=require('node:test');
const assert=require('node:assert/strict');
const {planProfile,withArtifactProfiles,matchesRelations,buildUpdate,backfillArtifactProfiles}=require('../seeds/helpers/seedProfiles');
const fixtures=require('../seeds/data/artisansAdditional');
const artifacts=require('../seeds/data/artifacts');
const profiles=require('../seeds/data/artifactProfiles');
const rules=require('../constants/validationRules');
const crafts=require('../seeds/data/crafts');
const villages=require('../seeds/data/villages');
const allArtisans=require('../seeds/data/artisans');
const craftMap=new Map(crafts.map((c,i)=>[c.slug,'craft-'+i]));
const villageMap=new Map(villages.map((v,i)=>[v.slug,'village-'+i]));
const clone=o=>JSON.parse(JSON.stringify(o));
const row=()=>({...clone(artifacts[0]),_id:'id',craftId:craftMap.get(artifacts[0].craftSlug),villageId:villageMap.get(artifacts[0].villageSlug)});
function applySet(r,set){for(const [path,value] of Object.entries(set)){const keys=path.split('.');let o=r;for(const k of keys.slice(0,-1))o=o[k]??={};o[keys.at(-1)]=value;}return r;}
test('15 new fictional artisans, valid names/bios/relations, no duplicate email',()=>{
 assert.equal(fixtures.length,15);assert.equal(allArtisans.length,22);assert.equal(new Set(allArtisans.map(a=>a.email)).size,22);
 for(const f of fixtures){assert.match(f.email,/@craftroots\.test$/);assert.match(f.fullName,rules.NAME_REGEX);assert.ok(f.fullName.length<=rules.NAME_MAX_LENGTH);assert.ok(f.bio.length<=rules.INTRODUCTION_MAX_LENGTH);assert.ok(f.bio.length>=rules.INTRODUCTION_MIN_LENGTH);assert.match(f.bio,/hư cấu/);assert.equal(f.status,'VERIFIED');assert.ok(villageMap.has(f.villageSlug));if(f.craftSlug)assert.ok(crafts.find(c=>c.slug===f.craftSlug).villageSlugs.includes(f.villageSlug));assert.ok(Number.isInteger(f.years)&&f.years>=0&&f.years<=80);}
 assert.equal(new Set(fixtures.map(f=>f.villageSlug)).size,15);assert.equal(new Set(fixtures.map(f=>f.craftSlug).filter(Boolean)).size,10);
});
test('all 12 artifact profiles, bounded field length and both languages',()=>{
 assert.equal(Object.keys(profiles).length,artifacts.length);
 for(const a of artifacts){const p=withArtifactProfiles({...a,translations:{en:{name:'old English'}}});assert.match(p.artisanName,/demo/);assert.match(p.period,/demo/);assert.match(p.translations.en.period,/demo/);assert.equal(p.translations.en.name,'old English');for(const v of [p.artisanName,p.period,p.dimensions,p.translations.en.period,p.translations.en.dimensions])assert.ok(v.length<=150&&v.length>0);assert.equal(p.slug,a.slug);}
});
test('old seed missing profile fields updated; repeated plan is empty',()=>{
 const r=row(),p=planProfile(r);assert.equal(Object.keys(p.set).length,5);assert.deepEqual(planProfile(applySet(r,p.set)).set,{});
});
test('custom VI or EN and unrelated fields preserved',()=>{
 const r={...row(),artisanName:'Admin name',period:'Admin date',translations:{en:{dimensions:'Admin size',name:'Admin EN'}}};const p=planProfile(r);assert.deepEqual(p.set,{});assert.deepEqual(p.skipped,['artisanName','period','dimensions']);
});
test('missing EN restored only for known VI',()=>{
 const r=withArtifactProfiles(row());delete r.translations.en.period;const p=planProfile(r);assert.deepEqual(p.set,{'translations.en.period':profiles[r.slug].en.period});
});
test('unknown, renamed, deleted, malformed records skipped',()=>{
 const r=row();for(const change of [{slug:'unknown'},{name:'changed'},{isDeleted:true},{translations:null},{translations:{en:[]}}])assert.deepEqual(planProfile({...r,...change}).set,{});
});
test('changed/missing relationships skipped',()=>{
 const r=row();assert.ok(matchesRelations(r,craftMap,villageMap));assert.ok(!matchesRelations({...r,craftId:'other'},craftMap,villageMap));assert.ok(!matchesRelations(r,new Map(),villageMap));
});
test('guard protects every changed field and identity',()=>{
 const r=row();const {filter,update}=buildUpdate(r,planProfile(r));assert.equal(filter._id,r._id);assert.equal(filter.name,r.name);assert.equal(filter.craftId,r.craftId);assert.deepEqual(filter.artisanName,{$exists:false});assert.deepEqual(filter['translations.en.period'],{$exists:false});assert.ok(!('name' in update.$set));assert.ok(!('images' in update.$set));
});
test('dry run does not write, apply preserves other fields, rerun is no-op',async()=>{
 const rows=[{...row(),images:['original'],translations:{en:{description:'old'}}}];let writes=0;
 const model={collection:{find(){return {toArray:async()=>clone(rows)};},async updateOne(filter,update,options){assert.equal(filter._id,'id');assert.equal(options.upsert,false);writes++;applySet(rows[0],update.$set);return {modifiedCount:1};}}};
 const options={log:()=>{}};assert.equal((await backfillArtifactProfiles(model,craftMap,villageMap,options)).planned,1);assert.equal(writes,0);assert.equal((await backfillArtifactProfiles(model,craftMap,villageMap,{...options,apply:true})).updated,1);assert.equal(writes,1);assert.deepEqual(rows[0].images,['original']);assert.equal(rows[0].translations.en.description,'old');assert.equal((await backfillArtifactProfiles(model,craftMap,villageMap,{...options,apply:true})).planned,0);assert.equal(writes,1);
});
