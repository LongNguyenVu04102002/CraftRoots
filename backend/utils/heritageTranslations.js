const { cleanRichText } = require('./richText');

// Chỉ nội dung tự nhiên được dịch; không dịch ID, slug, quan hệ, ảnh hoặc trạng thái.
const fields = {
  Region: { name: 120, description: 'rich' },
  Village: { name: 160, description: 'rich', history: 'rich', address: 500 },
  CraftDirectory: { name: 100, description: 20000 },
  Craft: { name: 150, description: 'rich', history: 'rich', materials: 'list', tools: 'list', processSteps: 'steps' },
  Artifact: { name: 150, description: 'rich', culturalMeaning: 'rich', technique: 'rich', period: 150, dimensions: 150, materials: 'list' },
};
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);
const plain = value => value?.toObject ? value.toObject() : value;
const str = value => typeof value === 'string' ? value.trim() : '';
const list = value => Array.isArray(value) ? value.map(str).filter(Boolean) : [];
const steps = value => Array.isArray(value) ? value.map(s => ({ title: str(s?.title), description: str(s?.description) })) : [];
const canonical = (type, value) => type === 'list' ? list(value) : type === 'steps' ? steps(value) : str(value);
const same = (type, a, b) => JSON.stringify(canonical(type, a)) === JSON.stringify(canonical(type, b));
const has = (type, value) => type === 'steps' ? steps(value).some(s => s.title || s.description) : type === 'list' ? list(value).length > 0 : !!str(value);
const invalid = () => Object.assign(new Error('Invalid English translation'), { status: 400, code: 'TRANSLATION_INVALID' });
function checkedString(value, max) {
  if (typeof value !== 'string' || value.trim().length > max) throw invalid();
  return value.trim();
}
function validate(type, value, key) {
  if (type === 'rich') {
    if (typeof value !== 'string') throw invalid();
    try { return cleanRichText(value, key); } catch { throw invalid(); }
  }
  if (type === 'list') {
    if (!Array.isArray(value) || value.length > 100) throw invalid();
    return value.map(v => checkedString(v, 200)).filter(Boolean);
  }
  if (type === 'steps') {
    if (!Array.isArray(value) || value.length > 200) throw invalid();
    return value.map(v => {
      if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !['title','description'].includes(k))) throw invalid();
      return { title: checkedString(v.title ?? '', 500), description: checkedString(v.description ?? '', 20000) };
    });
  }
  return checkedString(value, type);
}
function schemaFields(kind) {
  return Object.fromEntries(Object.entries(fields[kind]).map(([key,type]) => [key,
    type === 'steps' ? { type: [{ _id: false, title: { type: String, trim: true, maxlength: 500 }, description: { type: String, trim: true, maxlength: 20000 } }], default: undefined } :
    type === 'list' ? { type: [{ type: String, trim: true, maxlength: 200 }], default: undefined } :
    { type: String, trim: true, maxlength: type === 'rich' ? 20000 : type },
  ]));
}
// Request chỉ được phép gửi các trường EN đã khai báo. Bỏ qua trường không gửi;
// nếu VI đổi mà EN vẫn là bản cũ, bỏ riêng bản dịch lỗi thời.
function prepareTranslations(kind, body, previous) {
  const config = fields[kind];
  const prior = plain(previous?.translations?.en) || {};
  let incoming = {};
  if (own(body, 'translations')) {
    const tr = body.translations;
    if (!tr || typeof tr !== 'object' || Array.isArray(tr) || Object.keys(tr).some(k => k !== 'en')) throw invalid();
    incoming = tr.en ?? {};
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming) || Object.keys(incoming).some(k => !own(config,k))) throw invalid();
  }
  const en = {};
  for (const [key,type] of Object.entries(config)) {
    const old = canonical(type, prior[key]);
    let next = own(incoming,key) ? validate(type,incoming[key],key) : old;
    if (type === 'steps') {
      const oldRows = Array.isArray(previous?.[key]) ? previous[key] : [];
      const newRows = own(body,key) ? body[key] : oldRows;
      const oldSource = steps(oldRows);
      const newSource = steps(newRows);
      if (own(incoming,key) && next.length > newSource.length) throw invalid();
      next = newSource.map((source,i) => {
        const id = newRows[i]?._id;
        const oldIndex = id ? oldRows.findIndex(s => String(s._id) === String(id)) : (oldRows[i]?._id ? -1 : i);
        const oldTranslation = old[oldIndex] || {};
        const translation = (own(incoming,key) ? next[i] : oldTranslation) || {};
        return Object.fromEntries(['title','description'].map(k => [k,
          previous && oldSource[oldIndex]?.[k] !== source[k] && str(translation[k]) === str(oldTranslation[k]) ? '' : str(translation[k])
        ]));
      });
    } else if (previous && own(body,key) && !same(type,previous[key],body[key]) && same(type,old,next)) {
      next = canonical(type, undefined);
    }
    if (has(type,next)) en[key] = next;
  }
  return { en };
}
module.exports = { fields, schemaFields, prepareTranslations };
