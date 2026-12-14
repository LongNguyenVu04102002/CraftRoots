// Offline tests: isolate translation logic, do not connect to MongoDB.
// Rich text sanitizer is mocked here; run existing richText.test.js with dependencies installed.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=path.resolve(__dirname,'../..');
const js=value=>JSON.parse(JSON.stringify(value));
let sanitized=0;
const mod={exports:{}};
vm.runInNewContext(fs.readFileSync(path.join(base,'backend/utils/heritageTranslations.js'),'utf8'),{module:mod,require:name=>{
  if(name==='./richText')return {cleanRichText(value){sanitized++; if(typeof value!=='string'||value.length>20000)throw Error('invalid');return value.trim();}};
  throw Error(name);
}});
const {prepareTranslations,schemaFields}=mod.exports;
const source={name:'Bình sen',description:'Mô tả',translations:{en:{name:'Lotus vase',description:'Description'}}};
const FE={window:{confirm:()=>true}};
vm.runInNewContext(fs.readFileSync(path.join(base,'frontend/src/i18n/heritageData.js'),'utf8').replace(/^import .*;\s*$/gm,'').replace(/export (const|function) /g,'$1 ')+'\nObject.assign(this,{translationFormData,prepareTranslationForm,localizeHeritage,heritageSearchText,bilingualTags,updateTranslatedSteps,translationFields});',FE);
const t=key=>key;

test('Five models have optional English fields, without identifiers',()=>{
  for(const kind of Object.keys(FE.translationFields)){
    const schema=schemaFields(kind);
    assert.deepEqual(Object.keys(schema),Object.keys(FE.translationFields[kind]));
    assert.ok(!('slug' in schema));
    assert.ok(!('isPublished' in schema));
    assert.ok(Object.values(schema).every(v=>!v.required));
  }
});
test('Legacy record and create with no English',()=>assert.deepEqual(js(prepareTranslations('Artifact',{name:'Bình'})),{en:{}}));
test('Manual translation validated and rich field passed to sanitizer',()=>{
  const before=sanitized;
  assert.deepEqual(js(prepareTranslations('Artifact',{name:'Bình',translations:{en:{name:' Vase ',description:'<p>Pottery</p>'}}})),{en:{name:'Vase',description:'<p>Pottery</p>'}});
  assert.ok(sanitized>before);
});
test('Unrelated edit preserves English',()=>assert.deepEqual(js(prepareTranslations('Artifact',{images:['/uploads/new.webp']},source)),source.translations));
test('Old English is cleared only for changed source field',()=>assert.deepEqual(js(prepareTranslations('Artifact',{name:'Bình mai',translations:source.translations},source)),{en:{description:'Description'}}));
test('New English supplied alongside new Vietnamese is kept',()=>assert.deepEqual(js(prepareTranslations('Artifact',{name:'Bình mai',translations:{en:{name:'Apricot blossom vase'}}},source)),{en:{name:'Apricot blossom vase',description:'Description'}}));
test('Explicitly empty EN field clears it, omitted field preserved',()=>assert.deepEqual(js(prepareTranslations('Artifact',{translations:{en:{name:''}}},source)),{en:{description:'Description'}}));
test('Reject forbidden keys, incorrect type, oversize, and unsupported language',()=>{
  for(const translations of [{en:{slug:'bad'}},{en:{name:42}},{en:{name:'a'.repeat(151)}},{en:{materials:[7]}},{fr:{name:'a'}},{en:{description:null}}]) assert.throws(()=>prepareTranslations('Artifact',{translations}),/Invalid English translation/);
});
test('Array translation invalidated when Vietnamese list changes',()=>{
  const old={materials:['Đất'],translations:{en:{materials:['Clay']}}};
  assert.deepEqual(js(prepareTranslations('Craft',{materials:['Tre']},old)),{en:{}});
});
const craft={processSteps:[{_id:'a',title:'Nhào',description:'Nhào đất',imageUrl:'a'},{_id:'b',title:'Nung',description:'Nung gốm',imageUrl:'b'}],translations:{en:{processSteps:[{title:'Knead',description:'Knead clay'},{title:'Fire',description:'Fire pottery'}]}}};
test('Reorder process steps follows persistent step ID',()=>{
  const old=craft.processSteps;
  const value=prepareTranslations('Craft',{processSteps:[old[1],old[0]]},craft);
  assert.equal(value.en.processSteps[0].title,'Fire');assert.equal(value.en.processSteps[1].title,'Knead');
});
test('Source step edit clears only changed part, step image ignored',()=>{
  const old=craft.processSteps;
  const value=prepareTranslations('Craft',{processSteps:[{...old[0],title:'Trộn',imageUrl:'new'},old[1]]},craft);
  assert.equal(value.en.processSteps[0].title,'');assert.equal(value.en.processSteps[0].description,'Knead clay');
});
test('Frontend fallback works for legacy data, partial translation and related object',()=>{
  const raw={...source,_id:'1',slug:'binh-sen',craftId:{_id:'2',name:'Gốm',translations:{en:{name:'Pottery'}}}};
  assert.equal(FE.localizeHeritage(raw,'en').name,'Lotus vase');
  assert.equal(FE.localizeHeritage(raw,'en').craftId.name,'Pottery');
  assert.equal(FE.localizeHeritage(raw,'en')._id,'1');
  assert.equal(FE.localizeHeritage(raw,'vi').name,'Bình sen');
  assert.equal(FE.localizeHeritage({name:'Cũ'},'en').name,'Cũ');
  assert.equal(raw.name,'Bình sen');
});
test('Bilingual search and tags contain both language values',()=>{
  const raw={name:'Gốm',materials:['Đất'],translations:{en:{name:'Pottery',materials:['Clay']}}};
  const en=FE.localizeHeritage(raw,'en');
  assert.match(FE.heritageSearchText(en),/Gốm/);assert.match(FE.heritageSearchText(en),/Pottery/);
  assert.deepEqual(js(FE.bilingualTags(en,'materials')),['Đất','Clay']);
});
test('Form warns, cancellation does not produce a payload, confirm clears only stale translation',()=>{
  const form={...source,...FE.translationFormData('Artifact',source),name:'Bình mai'};
  FE.window.confirm=()=>false;assert.equal(FE.prepareTranslationForm('Artifact',form,t),null);
  FE.window.confirm=()=>true;const result=FE.prepareTranslationForm('Artifact',form,t);
  assert.equal(result.translations.en.name,'');assert.equal(result.translations.en.description,'Description');assert.equal(result.translationOriginal,undefined);
  assert.equal(form.translations.en.name,'Lotus vase');
});
test('Frontend reorder preserves translations and backend accepts them',()=>{
  const form={...craft,...FE.translationFormData('Craft',craft)};
  const moved=FE.updateTranslatedSteps(form,[craft.processSteps[1],craft.processSteps[0]]);
  const payload=FE.prepareTranslationForm('Craft',moved,t);
  assert.equal(payload.translations.en.processSteps[0].title,'Fire');
  assert.equal(prepareTranslations('Craft',payload,craft).en.processSteps[1].title,'Knead');
});
test('New source step has no old translation',()=>{
  const form={...craft,...FE.translationFormData('Craft',craft)};
  const added=FE.updateTranslatedSteps(form,[...form.processSteps,{title:'Trang trí'}]);
  assert.equal(added.translations.en.processSteps[2].title,'');
});
