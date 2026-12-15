import { translateApiError, apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { getLocale } from "../../i18n/locale.js";
import RichTextEditor from "../../components/richtext/RichTextEditor";
import { plainRichText, MAX_RICH_TEXT } from "../../components/richtext/richText";
// Nghệ nhân gửi đề xuất và theo dõi lịch sử. Không dùng API CRUD của Admin.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Trash2, ArrowLeft, ImagePlus } from 'lucide-react';
import { contributionService as service } from '../../services/contributionService';
import { artifactImageUrl } from '../../services/artifactService';
import { regionService } from '../../services/regionService';
import { locationService } from '../../services/locationService';
import Loading from '../../components/Loading';

const base = '/artisan/contributions';
const labels = () => ({ PENDING: uiI18n.t("artisan:contributionForm.pendingReview"), APPROVED: uiI18n.t("artisan:applicationTimeline.approved"), REJECTED: uiI18n.t("artisan:applicationTimeline.reject") });
const kind = () => ({ CRAFT: uiI18n.t("navbar:crafts"), ARTIFACT: uiI18n.t("navbar:artifacts"), VILLAGE: uiI18n.t("navbar:villages") });
const errText = e => translateApiError(e, "", "artisan:contributionForm.unableToCompleteTheRequest");
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))', gap: 14, alignItems: 'start' };
const row = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' };
const control = { width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '10px 12px', border: '1px solid var(--border, #e5d5c5)', borderRadius: 9, font: 'inherit', background: 'var(--card-bg, #fff)', color: 'inherit' };
const blank = () => ({ name: '', slug: '', regionId: '', province: '', commune: '', address: '', mainImage: '', directoryId: '', villageIds: [], craftId: '', villageId: '', artisanName: '', period: '', dimensions: '', description: '', history: '', culturalMeaning: '', technique: '', materials: [], tools: [], sourceReferences: [], processSteps: [], images: [] });
const clean = list => [...new Set(list.map(s => s.trim()).filter(Boolean))];
// Inline validation for craft, artifact and village proposals.
const errorColor = '#dc2626';
const invalidControl = (invalid, extra = {}) => ({ ...control, ...extra, ...(invalid ? { borderColor: errorColor } : {}) });
const message = (key, params) => uiI18n.t(`artisan:contributionForm.${key}`, params);
const hasText = value => String(value ?? '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim().length > 0;
const validFile = file => !!file && ['image/jpeg','image/png','image/webp','image/gif'].includes(file.type) && file.size > 0 && file.size <= 5*1024*1024;
const validImage = value => typeof value === 'string' ? /^\/uploads\/[a-z0-9._-]+$/i.test(value) : validFile(value);
function contributionErrors(form, craft, options) {
    const errors = {};
    const required = (key, max = 150) => {
        if (!hasText(form[key])) errors[key] = message('validationRequired');
        else if (form[key].trim().length > max) errors[key] = message('validationMaxLength', { max });
    };
    const choice = (key, rows) => {
        if (!rows.some(item => String(item._id) === String(form[key]))) errors[key] = message('validationSelect');
    };
    required('name');
    if (craft) {
        choice('directoryId', options.directories);
        if (!form.villageIds.length || form.villageIds.length > 100 || form.villageIds.some(id => !options.villages.some(v => String(v._id) === String(id)))) errors.villageIds = message('validationVillages');
    } else {
        choice('craftId', options.crafts);
        choice('villageId', options.villages);
        ['artisanName', 'period', 'dimensions'].forEach(key => required(key));
    }
    for (const key of craft ? ['description','history'] : ['description','culturalMeaning','technique']) {
        if (!hasText(plainRichText(form[key]))) errors[key] = message('validationRequired');
        else if (form[key].length > MAX_RICH_TEXT) errors[key] = message('validationMaxLength', { max: MAX_RICH_TEXT });
    }
    const entries = (key, max, maxLength) => {
        const values = form[key];
        if (!values.length || values.length > max) errors[key] = message('validationList', { max });
        values.forEach((value, i) => {
            if (!hasText(value)) errors[`${key}.${i}`] = message('validationRequired');
            else if (value.trim().length > maxLength) errors[`${key}.${i}`] = message('validationMaxLength', { max: maxLength });
        });
    };
    entries('materials', 50, 200);
    entries('sourceReferences', 30, 2048);
    if (craft) {
        entries('tools', 50, 200);
        if (!form.processSteps.length || form.processSteps.length > 30) errors.processSteps = message('validationList', { max: 30 });
        form.processSteps.forEach((step, i) => {
            for (const [key,max] of [['title',150],['description',20000]]) {
                if (!hasText(step[key])) errors[`processSteps.${i}.${key}`] = message('validationRequired');
                else if (step[key].trim().length > max) errors[`processSteps.${i}.${key}`] = message('validationMaxLength', { max });
            }
            if (!validImage(step.imageUrl)) errors[`processSteps.${i}.imageUrl`] = message('validationImage');
        });
    }
    if (!form.images.length || form.images.length > 8 || form.images.some(value => !validImage(value))) errors.images = message('validationImages');
    return errors;
}
function villageErrors(form, options, provinces, wards) {
    const errors = {};
    for (const [key,max] of [['name',150],['address',500]]) {
        if (!hasText(form[key])) errors[key] = message('validationRequired');
        else if (form[key].trim().length > max) errors[key] = message('validationMaxLength', { max });
    }
    if (!options.regions.some(item => String(item._id) === String(form.regionId))) errors.regionId = message('validationSelect');
    for (const [key, rows] of [['province',provinces],['commune',wards]]) {
        if (!hasText(form[key]) || !rows.some(item => item.name === form[key])) errors[key] = message('validationSelect');
        else if (form[key].length > 120) errors[key] = message('validationMaxLength', { max: 120 });
    }
    for (const key of ['description','history']) {
        if (!hasText(plainRichText(form[key]))) errors[key] = message('validationRequired');
        else if (form[key].length > MAX_RICH_TEXT) errors[key] = message('validationMaxLength', { max: MAX_RICH_TEXT });
    }
    if (!validImage(form.mainImage)) errors.mainImage = message('validationImage');
    return errors;
}
function InlineError({ error }) {
    return error ? <small role="alert" style={{ display:'block', color:errorColor, fontSize:13, fontWeight:500, lineHeight:1.4, marginTop:4 }}>{error}</small> : null;
}
const requiredLabel = label => label.endsWith('*') ? label : `${label} *`;
function Field({ label, children, error }) {
    useTranslation(["artisan", "common", "auth", "navbar"]);
    return <label style={{ display: 'grid', gap: 6, minWidth: 0, fontWeight: 600 }}>{label}{children}<InlineError error={error}/></label>; }
function Entries({ title, values, change, max = 50, maxLength = 200, description, placeholder, required = false, errors = {}, fieldKey, addLabel = uiI18n.t("artisan:contributionForm.addEntry") }) {
    const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

    return <section className="form-card" style={{ margin: 0, minWidth: 0 }}>
        <h3>{required ? requiredLabel(title) : title}</h3><small>{values.length}/{max}{" "}{tUI("artisan:contributionForm.entries")}</small>
        {description && <p style={{fontSize:13,color:"var(--text-muted)"}}>{description}</p>}
        <div style={{ display: 'grid', gap: 8, maxHeight: 260, overflowY: 'auto', margin: '10px 0' }}>
            {values.map((v, i) => <div key={i}>
                <div style={{ display: 'flex', gap: 8 }}>
                    <input style={invalidControl(errors[`${fieldKey}.${i}`], {flex:"1 1 0"})} aria-invalid={!!errors[`${fieldKey}.${i}`]} aria-label={`${title} ${i + 1}`} placeholder={placeholder} maxLength={maxLength} value={v} onChange={e => change(values.map((x,j) => j === i ? e.target.value : x))}/>
                    <button type="button" className="btn-outline" aria-label={uiI18n.t("artisan:contributionForm.removeEntryV1", { v1: i + 1 })} onClick={() => change(values.filter((_,j) => j !== i))}><Trash2 size={16}/></button>
                </div>
                <InlineError error={errors[`${fieldKey}.${i}`]}/>
            </div>)}
        </div>
        <button className="btn-outline" type="button" disabled={values.length >= max} onClick={() => change([...values, ''])}><Plus size={16}/> {addLabel}</button>
        <InlineError error={errors[fieldKey]}/>
    </section>;
}
function Preview({ value }) {
    const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

    const [src, setSrc] = useState('');
    useEffect(() => {
        if (typeof value === 'string') { setSrc(artifactImageUrl(value)); return; }
        if (!value) { setSrc(''); return; }
        const url = URL.createObjectURL(value); setSrc(url);
        return () => URL.revokeObjectURL(url);
    }, [value]);
    return src ? <img src={src} alt={tUI("artisan:contributionForm.contributionImage")} style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', borderRadius: 8 }}/> : null;
}
function History() {
    const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

    const [items, setItems] = useState([]), [loading, setLoading] = useState(true), [error, setError] = useApiErrorState(''), [filter, setFilter] = useState(''), [page, setPage] = useState(1);
    async function load() { setLoading(true); setError(''); try { setItems(await service.getMine()); } catch(e) { setError(apiErrorInfo(e, "", "")); } finally { setLoading(false); } }
    useEffect(() => { load(); }, []);
    const filtered = items.filter(x => !filter || x.status === filter);
    const pages = Math.max(1, Math.ceil(filtered.length / 5)), p = Math.min(page, pages);
    return <div className="artisan-contributions-content">
        <h1>{tUI("artisan:artisanDashboard.myContributions")}</h1><p>{tUI("artisan:contributionForm.submitNewProfilesAndTrackAdministratorReviewResults")}</p>
        <div style={{ ...row, marginBottom: 18 }}><Link className="btn-primary" to={`${base}/village/create`}><Plus size={16}/>{" "}{tUI("artisan:contributionForm.proposeACraftVillage")}</Link><Link className="btn-outline" to={`${base}/craft/create`}><Plus size={16}/>{" "}{tUI("artisan:contributionForm.proposeACraft")}</Link><Link className="btn-outline" to={`${base}/artifact/create`}><Plus size={16}/>{" "}{tUI("artisan:contributionForm.proposeAnArtifact")}</Link></div>
        <div style={{ ...grid, marginBottom: 16 }}>{Object.entries(labels()).map(([k,v]) => <div className="form-card" key={k} style={{ margin: 0 }}><small>{v}</small><h2>{items.filter(x => x.status === k).length}</h2></div>)}</div>
        <div style={{ ...row, marginBottom: 16 }}><select style={{ ...control, width: 200 }} value={filter} onChange={e => {setFilter(e.target.value);setPage(1);}}><option value="">{tUI("artisan:contributionForm.allStatuses")}</option>{Object.entries(labels()).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select><button className="btn-outline" onClick={load}>{tUI("artisan:contributionForm.reload")}</button></div>
        {error && <p className="alert-error" role="alert">{error}</p>}
        {loading ? <Loading/> : <>
            {filtered.length === 0 && <p>{tUI("artisan:contributionForm.noMatchingContributionsYet")}</p>}
            {filtered.slice((p-1)*5,p*5).map(x => <article key={x._id} className="form-card" style={{ marginBottom: 12, overflowWrap: 'anywhere' }}>
                <div style={{ ...row, justifyContent: 'space-between' }}><h3>{x.payload?.name}</h3><strong style={{ color: x.status === 'APPROVED' ? '#166534' : x.status === 'REJECTED' ? '#b42318' : '#a16207' }}>{labels()[x.status]}</strong></div>
                <p>{kind()[x.type]} · {new Date(x.createdAt).toLocaleString(getLocale())}</p>
                <p>{plainRichText(x.payload?.description) || uiI18n.t("artisan:contributionForm.noDescriptionYet")}</p>
                {x.reviewNote && <p><strong>{uiI18n.t("artisan:contributionForm.adminNotes")}</strong> {x.reviewNote}</p>}
                {x.status === 'APPROVED' && x.targetId && (x.type === 'VILLAGE' ? <Link className="btn-outline" to={`/villages/${x.payload?.slug}`}>{uiI18n.t("artisan:contributionForm.viewPublicProfile")}</Link> : <Link className="btn-outline" to={`${x.type === 'CRAFT' ? '/crafts' : '/artifacts'}/${x.targetId}`}>{uiI18n.t("artisan:contributionForm.viewPublicProfile")}</Link>)}
            </article>)}
            <div style={row}><button className="btn-outline" disabled={p===1} onClick={()=>setPage(p-1)}>{tUI("common:pagination.previous")}</button><span>{tUI("artisan:contributionForm.page")}{" "}{p}/{pages}</span><button className="btn-outline" disabled={p===pages} onClick={()=>setPage(p+1)}>{tUI("common:pagination.next")}</button></div>
        </>}
    </div>;
}
function SubmitForm({ type }) {
    const { t: tUI } = useTranslation(["artisan", "common", "auth", "navbar"]);

    const navigate = useNavigate(), craft = type === 'CRAFT', village = type === 'VILLAGE';
    const [form, setForm] = useState(blank), [options, setOptions] = useState({ directories: [], villages: [], crafts: [], regions: [] }), [provinces, setProvinces] = useState([]), [wards, setWards] = useState([]), [loading, setLoading] = useState(true), [optionsError, setOptionsError] = useApiErrorState(''), [error, setError] = useApiErrorState(''), [busy, setBusy] = useState(false), [progress, setProgress] = useState(''), [villageSearch,setVillageSearch]=useState('');
    const [submitted, setSubmitted] = useState(false);
    const [imageIssue, setImageIssue] = useState('');
    const [coverIssue, setCoverIssue] = useState('');
    // Lưu lỗi slug từ API riêng với validation dữ liệu phía client.
    const [slugError, setSlugError] = useState(null);
    const slugRef = useRef(null);
    const currentErrors = () => village ? villageErrors(form, options, provinces, wards) : contributionErrors(form, craft, options);
    const errors = submitted ? currentErrors() : {};
    if (slugError) errors.slug = translateApiError(slugError);
    useEffect(() => {
        if (!slugError || busy || !slugRef.current) return;
        slugRef.current.focus({ preventScroll: true });
        slugRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [slugError, busy]);
    const lock = useRef(false), inputRef = useRef(null);
    const set = (k,v) => {
        // Nếu slug tự sinh từ tên, đổi tên cũng phải xóa lỗi slug cũ.
        if (k === 'slug' || (k === 'name' && !form.slug.trim())) setSlugError(null);
        setForm(prev => ({ ...prev, [k]: v }));
    };
    async function load() { setLoading(true); setOptionsError(''); try {
        const [directories, villages, crafts, regions] = await Promise.all([craft || type === 'ARTIFACT' ? service.getDirectories() : Promise.resolve([]),craft || type === 'ARTIFACT' ? service.getVillages() : Promise.resolve([]), type === 'ARTIFACT' ? service.getCrafts() : Promise.resolve([]), village ? regionService.getPublic() : Promise.resolve([])]);
        const roots = new Set(directories.filter(d=>!d.parentId).map(d=>String(d._id)));
        const active = directories.filter(d=>!d.parentId || roots.has(String(d.parentId?._id || d.parentId)));
        const ids = new Set(active.map(d=>String(d._id)));
        setOptions({ directories: active, villages, crafts: crafts.filter(c=>ids.has(String(c.directoryId?._id || c.directoryId))), regions });
    } catch(e) { setOptionsError(apiErrorInfo(e, "", "")); } finally { setLoading(false); } }
    useEffect(() => { load(); }, []);
    useEffect(() => { if (!village || !form.regionId) { setProvinces([]); return; } const controller = new AbortController(); locationService.getProvinces({ regionId: form.regionId }, { signal: controller.signal }).then(rows => { if (!controller.signal.aborted) setProvinces(rows); }).catch(e => { if (!controller.signal.aborted) setOptionsError(apiErrorInfo(e, "", "")); }); return () => controller.abort(); }, [village, form.regionId]);
    useEffect(() => { if (!village || !form.province) { setWards([]); return; } const controller = new AbortController(); locationService.getWards({ province: form.province }, { signal: controller.signal }).then(rows => { if (!controller.signal.aborted) setWards(rows); }).catch(e => { if (!controller.signal.aborted) setOptionsError(apiErrorInfo(e, "", "")); }); return () => controller.abort(); }, [village, form.province]);
    const input = (key,label,max=150,required=false) => <Field key={key} label={required ? requiredLabel(label) : label} error={errors[key]}><input ref={key === 'slug' ? slugRef : undefined} style={invalidControl(errors[key])} aria-invalid={!!errors[key]} maxLength={max} required={required} value={form[key]} onChange={e=>set(key,e.target.value)}/></Field>;
    const area = (key,label,required=false) => <div key={key} style={{display:"grid",gap:6,minWidth:0,gridColumn:"1 / -1"}}><strong>{required ? requiredLabel(label) : label}</strong><div aria-invalid={!!errors[key]} style={errors[key]?{outline:`1px solid ${errorColor}`,borderRadius:8}:undefined}><RichTextEditor label={label} disabled={busy} value={form[key]} onChange={html=>set(key,html)}/></div><InlineError error={errors[key]}/></div>;
    const select = (key,label,rows,required=false) => <Field label={required ? requiredLabel(label) : label} error={errors[key]}><select style={invalidControl(errors[key])} aria-invalid={!!errors[key]} required={required} value={form[key]} onChange={e=>set(key,e.target.value)}><option value="">{required?uiI18n.t("artisan:contributionForm.pleaseSelect"):uiI18n.t("artisan:applicationDetails.unknown")}</option>{rows.map(x=><option key={x._id} value={x._id}>{x.name}</option>)}</select></Field>;
    function choose(e) {
        const files=Array.from(e.target.files||[]); e.target.value='';
        if (!files.length) return;
        const valid=files.filter(validFile);
        setImageIssue(valid.length!==files.length || form.images.length+valid.length>8 ? 'selectUpTo8JpgPngWebpOrGifImages' : '');
        set('images',[...form.images,...valid].slice(0,8));
    }
    function setStep(i, patch) { setForm(prev=>({...prev, processSteps:prev.processSteps.map((x,j)=>j===i?{...x,...patch}:x)})); }
    async function submit(e) {
        e.preventDefault(); if(lock.current||loading||optionsError) return; setError('');
        setSubmitted(true);
        if (Object.keys(currentErrors()).length || (village && coverIssue)) return;
        setSlugError(null);
        lock.current=true;setBusy(true);
        try {
            const images=[...form.images], steps=form.processSteps.map(({ imageIssue: _issue, ...step })=>step);
            for(let i=0;i<images.length;i++) if(typeof images[i]!=='string') {setProgress(uiI18n.t("artisan:contributionForm.uploadingImageV1V2", { v1: i+1, v2: images.length })); images[i]=await service.upload(images[i]);set('images',[...images]);}
            if(craft) for(let i=0;i<steps.length;i++) if(steps[i].imageUrl && typeof steps[i].imageUrl!=='string') {setProgress(uiI18n.t("artisan:contributionForm.uploadingStepV1Image", { v1: i+1 }));steps[i].imageUrl=await service.upload(steps[i].imageUrl);setStep(i,{imageUrl:steps[i].imageUrl});}
            const payload={ name:form.name, slug:form.slug, description:form.description };
            if(village) {
                let mainImage = form.mainImage;
                if (mainImage && typeof mainImage !== 'string') { setProgress(uiI18n.t("artisan:contributionForm.uploadingCoverImage")); mainImage = await service.upload(mainImage); set('mainImage',mainImage); }
                Object.assign(payload,{ regionId:form.regionId, province:form.province, commune:form.commune, address:form.address, history:form.history, mainImage });
            } else {
                Object.assign(payload,{ materials:clean(form.materials), images, sourceReferences:clean(form.sourceReferences) });
                if(craft) Object.assign(payload,{directoryId:form.directoryId,villageIds:form.villageIds,history:form.history,tools:clean(form.tools),processSteps:steps});
                else Object.assign(payload,{craftId:form.craftId,villageId:form.villageId||null,artisanName:form.artisanName,period:form.period,dimensions:form.dimensions,culturalMeaning:form.culturalMeaning,technique:form.technique});
            }
            if(new TextEncoder().encode(JSON.stringify({type,payload})).length>95000) throw new Error(uiI18n.t("artisan:contributionForm.profileIsTooLongShortenItBeforeSubmitting"));
            setProgress(uiI18n.t("artisan:contributionForm.submittingContribution"));await service.create(type,payload);navigate(base,{replace:true});
        } catch(e) {
            const info = apiErrorInfo(e, "", "");
            if (['VILLAGE_SLUG_CONFLICT', 'SLUG_CONFLICT', 'CONTRIBUTION_SLUG_EXISTS', 'SLUG_GENERATION_FAILED'].includes(info.code)) {
                setSlugError(info);
            } else {
                setError(info);
                window.scrollTo(0,0);
            }
        } finally {lock.current=false;setBusy(false);setProgress('');}
    }
    return <div className="container page-wrap">
        <button type="button" className="btn-outline" disabled={busy} onClick={()=>navigate(base)}><ArrowLeft size={16}/>{" "}{tUI("artisan:contributionForm.backToContributions")}</button>
        <h1>{tUI(village ? "artisan:contributionForm.newVillage" : craft ? "artisan:contributionForm.newCraft" : "artisan:contributionForm.newArtifact")}</h1><p>{tUI("artisan:contributionForm.theProfileWillOnlyBePublicAfterAdministratorApproval")}</p>
        {error&&<p className="alert-error" role="alert">{error}</p>}
        {optionsError&&<div className="alert-error">{optionsError} <button className="btn-outline" onClick={load}>{tUI("artisan:contributionForm.reload")}</button></div>}
        {loading ? <Loading/> : <form onSubmit={submit} noValidate><fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
            <section className="form-card"><h2>{tUI("artisan:contributionForm.basicInformation")}</h2><div style={grid}>
                {input('name',tUI(village ? "artisan:contributionForm.villageName" : craft ? "artisan:contributionForm.craftName" : "artisan:contributionForm.artifactName"),150,true)}{input('slug',tUI("artisan:contributionForm.slugGeneratedIfBlank"),200)}
                {village ? <>
                    <Field label={requiredLabel(tUI("artisan:contributionForm.region"))} error={errors.regionId}><select style={invalidControl(errors.regionId)} aria-invalid={!!errors.regionId} required value={form.regionId} onChange={e=>setForm(prev=>({...prev,regionId:e.target.value,province:'',commune:''}))}><option value="">{tUI("artisan:contributionForm.selectRegion")}</option>{options.regions.map(region=><option key={region._id} value={region._id}>{region.name}</option>)}</select></Field>
                    <Field label={requiredLabel(tUI("artisan:contributionForm.provinceCity"))} error={errors.province}><select style={invalidControl(errors.province)} aria-invalid={!!errors.province} required disabled={!form.regionId} value={form.province} onChange={e=>setForm(prev=>({...prev,province:e.target.value,commune:''}))}><option value="">{form.regionId?tUI("artisan:contributionForm.selectProvinceCity"):tUI("artisan:contributionForm.selectARegionFirst")}</option>{provinces.map(item=><option key={item.code||item.name} value={item.name}>{item.name}</option>)}</select></Field>
                    <Field label={requiredLabel(tUI("artisan:contributionForm.communeWard"))} error={errors.commune}><select style={invalidControl(errors.commune)} aria-invalid={!!errors.commune} required disabled={!form.province} value={form.commune} onChange={e=>set('commune',e.target.value)}><option value="">{tUI("artisan:contributionForm.selectCommuneWard")}</option>{wards.map(item=><option key={item.code||item.name} value={item.name}>{item.name}</option>)}</select></Field>
                    {input('address',tUI("artisan:contributionForm.streetAddress"),500,true)}
                </> : craft?select('directoryId',tUI("artisan:contributionForm.craftGroup"),options.directories,true):select('craftId',tUI("artisan:contributionForm.craft"),options.crafts,true)}
                {!craft&&!village&&<>{select('villageId',tUI("artisan:contributionForm.craftVillageRequired"),options.villages,true)}{input('artisanName',tUI("artisan:contributionForm.artisanName"),150,true)}{input('period',tUI("artisan:contributionForm.datePeriod"),150,true)}{input('dimensions',tUI("artisan:contributionForm.dimensions"),150,true)}</>}
            </div>
                {craft&&<section style={{marginTop:16}}><h3>{requiredLabel(tUI("artisan:contributionForm.relatedCraftVillage"))}</h3><input style={control} placeholder={tUI("artisan:contributionForm.findCraftVillages")} value={villageSearch} onChange={e=>setVillageSearch(e.target.value)}/><p>{tUI("artisan:contributionForm.selected")}{" "}{form.villageIds.length}{" "}{tUI("common:items.village")}</p><div style={{maxHeight:200,overflowY:'auto',display:'grid',gap:8,...(errors.villageIds?{border:`1px solid ${errorColor}`,borderRadius:8,padding:8}:{})}}>{options.villages.filter(v=>v.name?.toLowerCase().includes(villageSearch.toLowerCase())).map(v=><label key={v._id} style={row}><input type="checkbox" checked={form.villageIds.includes(v._id)} onChange={()=>set('villageIds',form.villageIds.includes(v._id)?form.villageIds.filter(id=>id!==v._id):[...form.villageIds,v._id])}/>{v.name}</label>)}</div><InlineError error={errors.villageIds}/></section>}
            </section>
            <section className="form-card"><h2>{tUI("artisan:contributionForm.profileContent")}</h2><div style={grid}>{area('description',tUI("artisan:contributionForm.description"),true)}{craft||village?area('history',tUI("artisan:contributionForm.originsAndHistory"),true): <>{area('culturalMeaning',tUI("artisan:contributionForm.culturalSignificance"),true)}{area('technique',tUI("artisan:contributionForm.craftingTechniques"),true)}</>}</div></section>
            {!village&&<div style={{...grid,marginBottom:16}}><Entries title={tUI("artisan:contributionForm.materials")} values={form.materials} required errors={errors} fieldKey="materials" change={v=>set('materials',v)}/>{craft&&<Entries title={tUI("artisan:contributionForm.toolsUsed")} values={form.tools} required errors={errors} fieldKey="tools" change={v=>set('tools',v)}/>}</div>}
            {craft&&<section className="form-card"><h2>{requiredLabel(tUI("artisan:contributionForm.craftingProcess"))}</h2>{form.processSteps.map((s,i)=><div key={i} style={{border:'1px solid var(--border,#ddd)',borderRadius:10,padding:12,marginBottom:10,display:'grid',gap:8}}><div style={{...row,justifyContent:'space-between'}}><strong>{uiI18n.t("artisan:contributionForm.step")}{" "}{i+1}</strong><button className="btn-outline" type="button" onClick={()=>set('processSteps',form.processSteps.filter((_,j)=>j!==i))}><Trash2 size={16}/>{" "}{uiI18n.t("artisan:contributionForm.removeStep")}</button></div><Field label={uiI18n.t("artisan:contributionForm.stepName")} error={errors[`processSteps.${i}.title`]}><input style={invalidControl(errors[`processSteps.${i}.title`])} aria-invalid={!!errors[`processSteps.${i}.title`]} required maxLength={150} value={s.title} onChange={e=>setStep(i,{title:e.target.value})}/></Field><Field label={requiredLabel(uiI18n.t("artisan:contributionForm.stepDescription"))} error={errors[`processSteps.${i}.description`]}><textarea style={invalidControl(errors[`processSteps.${i}.description`])} aria-invalid={!!errors[`processSteps.${i}.description`]} rows={3} maxLength={20000} value={s.description} onChange={e=>setStep(i,{description:e.target.value})}/></Field><Field label={requiredLabel(uiI18n.t("artisan:contributionForm.illustration"))} error={s.imageIssue ? message(s.imageIssue) : errors[`processSteps.${i}.imageUrl`]}><input style={invalidControl(s.imageIssue || errors[`processSteps.${i}.imageUrl`])} aria-invalid={!!(s.imageIssue || errors[`processSteps.${i}.imageUrl`])} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{const f=e.target.files?.[0];if(f&&!validFile(f))setStep(i,{imageIssue:"invalidStepImageMaximum5Mb"});else if(f)setStep(i,{imageUrl:f,imageIssue:""});e.target.value='';}}/></Field>{s.imageUrl&&<div style={{maxWidth:160}}><Preview value={s.imageUrl}/><button type="button" className="btn-outline" onClick={()=>setStep(i,{imageUrl:'',imageIssue:''})}>{uiI18n.t("artisan:contributionForm.removeImage")}</button></div>}</div>)}<button type="button" className="btn-outline" disabled={form.processSteps.length>=30} onClick={()=>set('processSteps',[...form.processSteps,{title:'',description:'',imageUrl:''}])}><Plus size={16}/>{" "}{tUI("artisan:contributionForm.addStep")}</button><InlineError error={errors.processSteps}/></section>}
            {!village&&<div style={{marginBottom:16}}>
                <Entries
                    title={tUI("artisan:contributionForm.references")}
                    values={form.sourceReferences}
                    required errors={errors} fieldKey="sourceReferences"
                    change={v=>set('sourceReferences',v)}
                    max={30}
                    maxLength={2048}
                    placeholder={tUI("artisan:contributionForm.eGBookTitleArticleOrHttps")}
                    description={tUI("artisan:contributionForm.requiredReferencesHelp")}
                    addLabel={tUI("artisan:contributionForm.addReference")}
                />
            </div>}
            {village ? <section className="form-card"><h2>{tUI("artisan:contributionForm.villageCoverImage")}</h2><Field label={requiredLabel(tUI("artisan:contributionForm.villageCoverImage"))} error={coverIssue ? message(coverIssue) : errors.mainImage}><input style={invalidControl(coverIssue || errors.mainImage)} aria-invalid={!!(coverIssue || errors.mainImage)} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{const file=e.target.files?.[0];if(file&&!validFile(file))setCoverIssue('invalidImageMaximum5Mb');else if(file){setCoverIssue('');set('mainImage',file);}e.target.value='';}}/></Field>{form.mainImage&&<div style={{maxWidth:220,marginTop:12}}><Preview value={form.mainImage}/><button type="button" className="btn-outline" onClick={()=>{setCoverIssue('');set('mainImage','');}}>{tUI("artisan:contributionForm.removeImage")}</button></div>}</section> : <section className="form-card"><h2>{tUI("artisan:contributionForm.profileImages")}{form.images.length}/8) *</h2><p>{tUI("artisan:contributionForm.theFirstImageIsTheCoverEachImageMayBe")}</p><input ref={inputRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={choose}/><div style={{...grid,gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,150px),1fr))'}}>{form.images.map((v,i)=><div key={i}><Preview value={v}/><div style={row}>{i===0?<small>{uiI18n.t("common:avatar")}</small>:<button className="btn-outline" type="button" onClick={()=>set('images',[v,...form.images.filter((_,j)=>j!==i)])}>{uiI18n.t("artisan:contributionForm.setAsCover")}</button>}<button type="button" className="btn-outline" aria-label={uiI18n.t("artisan:contributionForm.removeImage")} onClick={()=>{setImageIssue('');set('images',form.images.filter((_,j)=>j!==i));}}><Trash2 size={16}/></button></div></div>)}{form.images.length<8&&<button type="button" className="btn-outline" style={errors.images || imageIssue ? {borderColor:errorColor}:undefined} aria-invalid={!!(errors.images || imageIssue)} onClick={()=>inputRef.current.click()}><ImagePlus size={20}/>{" "}{tUI("artisan:contributionForm.addImage")}</button>}</div><InlineError error={imageIssue ? message(imageIssue) : errors.images}/></section>}
            <div style={{...row,justifyContent:'flex-end'}}><button type="button" className="btn-outline" onClick={()=>navigate(base)}>{tUI("common:cancel")}</button><button type="submit" className="btn-primary" disabled={!!optionsError||loading}>{tUI("artisan:contributionForm.submitForReview")}</button></div>
        </fieldset>{busy&&<p role="status">{progress}</p>}</form>}
    </div>;
}
export default function ContributionForm({ type }) {
    useTranslation(["artisan", "common", "auth", "navbar"]);
    return type ? <SubmitForm key={type} type={type}/> : <History/>; }
