import { useMemo } from "react";
import { useTranslation } from "react-i18next";

export const translationFields = {
  Region: { name: 120, description: "rich" },
  Village: { name: 160, description: "rich", history: "rich", address: 500 },
  CraftDirectory: { name: 100, description: 20000 },
  Craft: { name: 150, description: "rich", history: "rich", materials: "list", tools: "list", processSteps: "steps" },
  Artifact: { name: 150, description: "rich", culturalMeaning: "rich", technique: "rich", period: 150, dimensions: 150, materials: "list" },
};
const str = value => typeof value === "string" ? value.trim() : "";
const list = value => Array.isArray(value) ? value.map(str).filter(Boolean) : [];
const steps = value => Array.isArray(value) ? value.map(s => ({ title: str(s?.title), description: str(s?.description) })) : [];
const canonical = (type, value) => type === "list" ? list(value) : type === "steps" ? steps(value) : str(value);
const same = (type, a, b) => JSON.stringify(canonical(type, a)) === JSON.stringify(canonical(type, b));
const has = (type, value) => type === "list" ? list(value).length > 0 : !!str(value);

// Snapshot riêng của form để nhận biết bản dịch cũ. Không gửi snapshot lên API.
export function translationFormData(kind, row) {
  const fields = translationFields[kind];
  const en = Object.fromEntries(Object.entries(fields).map(([key,type]) => [key, canonical(type, row?.translations?.en?.[key])]));
  const source = Object.fromEntries(Object.entries(fields).map(([key,type]) => [key, canonical(type, row?.[key])]));
  return { translations: { en }, translationOriginal: { source, en, stepIds: (row?.processSteps || []).map(step=>String(step._id || "")) } };
}

export function prepareTranslationForm(kind, form, t) {
  const { translationOriginal, translations, ...payload } = form;
  const en = {};
  const stale = [];
  for (const [key,type] of Object.entries(translationFields[kind])) {
    const value = canonical(type, translations?.en?.[key]);
    const old = canonical(type, translationOriginal?.en?.[key]);
    if (type === "steps") {
      const oldSource = steps(translationOriginal?.source?.[key]);
      const current = steps(form[key]);
      en[key] = current.map((step, i) => Object.fromEntries(["title","description"].map(k => {
        const v = value[i]?.[k] || "";
        const id = form.processSteps[i]?._id;
        const oldIndex = id ? (translationOriginal?.stepIds || []).indexOf(String(id)) : (translationOriginal?.stepIds?.[i] ? -1 : i);
        if (translationOriginal && v && oldSource[oldIndex]?.[k] !== step[k] && v === old[oldIndex]?.[k]) {
          stale.push(`${t("admin:heritageTranslation.fields.processSteps")} ${i+1} — ${t(`admin:heritageTranslation.fields.${k}`)}`);
          return [k, ""];
        }
        return [k,v];
      })));
      continue;
    }
    if (translationOriginal && has(type,value) && !same(type,translationOriginal.source[key],form[key]) && same(type,old,value)) {
      stale.push(t(`admin:heritageTranslation.fields.${key}`));
      en[key] = canonical(type, undefined);
    } else en[key] = value;
  }
  if (stale.length && !window.confirm(`${t("admin:heritageTranslation.confirmClear")}\n\n${stale.join("\n")}`)) return null;
  return { ...payload, translations: { en } };
}

// Chỉ đổi bản hiển thị; state gốc và ID không đổi. Không gọi API khi đổi ngôn ngữ.
export function localizeHeritage(row, language) {
  if (Array.isArray(row)) return row.map(x => localizeHeritage(x, language));
  if (!row || typeof row !== "object") return row;
  const result = { ...row };
  const en = row.translations?.en || {};
  const english = language === "en";
  for (const key of ["name","description","history","address","culturalMeaning","technique","period","dimensions"]) {
    if (english && str(en[key])) result[key] = en[key];
  }
  for (const key of ["materials","tools"]) {
    if (english && list(en[key]).length) result[key] = en[key];
  }
  if (Array.isArray(row.processSteps) && english) result.processSteps = row.processSteps.map((s,i) => ({ ...s, title: str(en.processSteps?.[i]?.title) || s.title, description: str(en.processSteps?.[i]?.description) || s.description }));
  for (const key of ["regionId","directoryId","villageId","villageIds","craftId","parentId","craft","directory","parent","villages"]) {
    if (row[key] && typeof row[key] === "object") result[key] = localizeHeritage(row[key], language);
  }
  if (row.craftName !== undefined && result.craftId?.name) result.craftName = result.craftId.name;
  if (row.regionName !== undefined && result.regionId?.name) result.regionName = result.regionId.name;
  // Giữ dữ liệu gốc để tìm kiếm cả hai ngôn ngữ và duy trì bộ lọc cũ.
  Object.defineProperty(result, "_original", { value: row, enumerable: false });
  return result;
}
export function useLocalizedHeritage(value) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage || i18n.language;
  return useMemo(() => localizeHeritage(value, language), [value, language]);
}
export function heritageSearchText(row) {
  const original = row?._original || row || {};
  const en = original.translations?.en || {};
  const keys = ["name","description","history","culturalMeaning","technique","address","period","dimensions","materials","tools"];
  return keys.flatMap(key => [original[key],en[key]]).flat().filter(x=>typeof x === "string").join(" ");
}
export function bilingualTags(row, key) {
  const original = row?._original || row || {};
  return [...new Set([...list(original[key]), ...list(original.translations?.en?.[key])])];
}

// Reorder translations alongside source steps, using reference or persistent ID.
export function updateTranslatedSteps(form, nextSteps) {
  const oldSteps = form.processSteps || [];
  const oldEn = form.translations?.en?.processSteps || [];
  const used = new Set();
  const indices = nextSteps.map(step => {
    const index = oldSteps.findIndex((old,i) => !used.has(i) && (old === step || (step._id && String(step._id) === String(old._id))));
    if (index >= 0) used.add(index);
    return index;
  });
  // New unsaved steps have no Mongo ID. An edited one is the only unmatched
  // item at the same position when the total number of steps is unchanged.
  if (oldSteps.length === nextSteps.length) indices.forEach((v,i)=>{
    if (v < 0 && !used.has(i)) { indices[i]=i; used.add(i); }
  });
  return { ...form, processSteps: nextSteps, translations: { en: { ...form.translations?.en, processSteps: indices.map(i => i >= 0 ? oldEn[i] || {title:"",description:""} : {title:"",description:""}) } } };
}
