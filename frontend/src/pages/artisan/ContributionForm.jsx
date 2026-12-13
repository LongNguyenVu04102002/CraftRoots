import RichTextEditor from "../../components/richtext/RichTextEditor";
import { richTextError, plainRichText } from "../../components/richtext/richText";
// Nghệ nhân gửi đề xuất và theo dõi lịch sử. Không dùng API CRUD của Admin.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Trash2, ArrowLeft, ImagePlus } from 'lucide-react';
import { contributionService as service } from '../../services/contributionService';
import { artifactImageUrl } from '../../services/artifactService';
import { regionService } from '../../services/regionService';
import { locationService } from '../../services/locationService';
import Loading from '../../components/Loading';

const base = '/artisan/dashboard/contributions';
const labels = { PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' };
const kind = { CRAFT: 'Nghề thủ công', ARTIFACT: 'Hiện vật', VILLAGE: 'Làng nghề' };
const errText = e => e?.response?.data?.message || e.message || 'Không thể thực hiện yêu cầu.';
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))', gap: 14, alignItems: 'start' };
const row = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' };
const control = { width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '10px 12px', border: '1px solid var(--border, #e5d5c5)', borderRadius: 9, font: 'inherit', background: 'var(--card-bg, #fff)', color: 'inherit' };
const blank = () => ({ name: '', slug: '', directoryId: '', villageIds: [], craftId: '', villageId: '', artisanName: '', period: '', dimensions: '', description: '', history: '', culturalMeaning: '', technique: '', materials: [], tools: [], sourceReferences: [], processSteps: [], images: [] });
const clean = list => [...new Set(list.map(s => s.trim()).filter(Boolean))];
function Field({ label, children }) { return <label style={{ display: 'grid', gap: 6, minWidth: 0, fontWeight: 600 }}>{label}{children}</label>; }
function Entries({ title, values, change, max = 50, maxLength = 200, description, placeholder, addLabel = "Thêm mục" }) {
    return <section className="form-card" style={{ margin: 0, minWidth: 0 }}>
        <h3>{title}</h3><small>{values.length}/{max} mục</small>
        {description && <p style={{fontSize:13,color:"var(--text-muted)"}}>{description}</p>}
        <div style={{ display: 'grid', gap: 8, maxHeight: 260, overflowY: 'auto', margin: '10px 0' }}>
            {values.map((v, i) => <div key={i} style={{ display: 'flex', gap: 8 }}>
                <input style={{...control,flex:"1 1 0"}} aria-label={`${title} ${i + 1}`} placeholder={placeholder} maxLength={maxLength} value={v} onChange={e => change(values.map((x,j) => j === i ? e.target.value : x))}/>
                <button type="button" className="btn-outline" aria-label={`Xóa mục ${i + 1}`} onClick={() => change(values.filter((_,j) => j !== i))}><Trash2 size={16}/></button>
            </div>)}
        </div>
        <button className="btn-outline" type="button" disabled={values.length >= max} onClick={() => change([...values, ''])}><Plus size={16}/> {addLabel}</button>
    </section>;
}
function Preview({ value }) {
    const [src, setSrc] = useState('');
    useEffect(() => {
        if (typeof value === 'string') { setSrc(artifactImageUrl(value)); return; }
        if (!value) { setSrc(''); return; }
        const url = URL.createObjectURL(value); setSrc(url);
        return () => URL.revokeObjectURL(url);
    }, [value]);
    return src ? <img src={src} alt="Ảnh đề xuất" style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', borderRadius: 8 }}/> : null;
}
function History() {
    const [items, setItems] = useState([]), [loading, setLoading] = useState(true), [error, setError] = useState(''), [filter, setFilter] = useState(''), [page, setPage] = useState(1);
    async function load() { setLoading(true); setError(''); try { setItems(await service.getMine()); } catch(e) { setError(errText(e)); } finally { setLoading(false); } }
    useEffect(() => { load(); }, []);
    const filtered = items.filter(x => !filter || x.status === filter);
    const pages = Math.max(1, Math.ceil(filtered.length / 5)), p = Math.min(page, pages);
    return <div className="artisan-contributions-content">
        <h1>Đóng góp của tôi</h1><p>Gửi hồ sơ mới và theo dõi kết quả kiểm duyệt của Admin.</p>
        <div style={{ ...row, marginBottom: 18 }}><Link className="btn-primary" to={`${base}/village/create`}><Plus size={16}/> Đề xuất làng nghề</Link><Link className="btn-outline" to={`${base}/craft/create`}><Plus size={16}/> Đề xuất nghề</Link><Link className="btn-outline" to={`${base}/artifact/create`}><Plus size={16}/> Đề xuất hiện vật</Link></div>
        <div style={{ ...grid, marginBottom: 16 }}>{Object.entries(labels).map(([k,v]) => <div className="form-card" key={k} style={{ margin: 0 }}><small>{v}</small><h2>{items.filter(x => x.status === k).length}</h2></div>)}</div>
        <div style={{ ...row, marginBottom: 16 }}><select style={{ ...control, width: 200 }} value={filter} onChange={e => {setFilter(e.target.value);setPage(1);}}><option value="">Tất cả trạng thái</option>{Object.entries(labels).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select><button className="btn-outline" onClick={load}>Tải lại</button></div>
        {error && <p className="alert-error" role="alert">{error}</p>}
        {loading ? <Loading/> : <>
            {filtered.length === 0 && <p>Chưa có đề xuất nào phù hợp.</p>}
            {filtered.slice((p-1)*5,p*5).map(x => <article key={x._id} className="form-card" style={{ marginBottom: 12, overflowWrap: 'anywhere' }}>
                <div style={{ ...row, justifyContent: 'space-between' }}><h3>{x.payload?.name}</h3><strong style={{ color: x.status === 'APPROVED' ? '#166534' : x.status === 'REJECTED' ? '#b42318' : '#a16207' }}>{labels[x.status]}</strong></div>
                <p>{kind[x.type]} · {new Date(x.createdAt).toLocaleString('vi-VN')}</p>
                <p>{plainRichText(x.payload?.description) || 'Chưa có mô tả.'}</p>
                {x.reviewNote && <p><strong>Ghi chú Admin:</strong> {x.reviewNote}</p>}
                {x.status === 'APPROVED' && x.targetId && (x.type === 'VILLAGE' ? <Link className="btn-outline" to={`/artisan/villages/${x.payload?.slug}`}>Xem hồ sơ công khai</Link> : <Link className="btn-outline" to={`${x.type === 'CRAFT' ? '/crafts' : '/artifacts'}/${x.targetId}`}>Xem hồ sơ công khai</Link>)}
            </article>)}
            <div style={row}><button className="btn-outline" disabled={p===1} onClick={()=>setPage(p-1)}>Trước</button><span>Trang {p}/{pages}</span><button className="btn-outline" disabled={p===pages} onClick={()=>setPage(p+1)}>Sau</button></div>
        </>}
    </div>;
}
function SubmitForm({ type }) {
    const navigate = useNavigate(), craft = type === 'CRAFT', village = type === 'VILLAGE';
    const [form, setForm] = useState(blank), [options, setOptions] = useState({ directories: [], villages: [], crafts: [], regions: [] }), [provinces, setProvinces] = useState([]), [wards, setWards] = useState([]), [loading, setLoading] = useState(true), [optionsError, setOptionsError] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [progress, setProgress] = useState(''), [villageSearch,setVillageSearch]=useState('');
    const lock = useRef(false), inputRef = useRef(null);
    const set = (k,v) => setForm(prev => ({ ...prev, [k]: v }));
    async function load() { setLoading(true); setOptionsError(''); try {
        const [directories, villages, crafts, regions] = await Promise.all([craft ? service.getDirectories() : Promise.resolve([]),craft || type === 'ARTIFACT' ? service.getVillages() : Promise.resolve([]), type === 'ARTIFACT' ? service.getCrafts() : Promise.resolve([]), village ? regionService.getPublic() : Promise.resolve([])]);
        const roots = new Set(directories.filter(d=>!d.parentId).map(d=>String(d._id)));
        const active = directories.filter(d=>!d.parentId || roots.has(String(d.parentId?._id || d.parentId)));
        const ids = new Set(active.map(d=>String(d._id)));
        setOptions({ directories: active, villages, crafts: crafts.filter(c=>ids.has(String(c.directoryId?._id || c.directoryId))), regions });
    } catch(e) { setOptionsError(errText(e)); } finally { setLoading(false); } }
    useEffect(() => { load(); }, []);
    useEffect(() => { if (!village || !form.regionId) { setProvinces([]); return; } const controller = new AbortController(); locationService.getProvinces({ regionId: form.regionId }, { signal: controller.signal }).then(rows => { if (!controller.signal.aborted) setProvinces(rows); }).catch(e => { if (!controller.signal.aborted) setOptionsError(errText(e)); }); return () => controller.abort(); }, [village, form.regionId]);
    useEffect(() => { if (!village || !form.province) { setWards([]); return; } const controller = new AbortController(); locationService.getWards({ province: form.province }, { signal: controller.signal }).then(rows => { if (!controller.signal.aborted) setWards(rows); }).catch(e => { if (!controller.signal.aborted) setOptionsError(errText(e)); }); return () => controller.abort(); }, [village, form.province]);
    const input = (key,label,max=150,required=false) => <Field key={key} label={label}><input style={control} maxLength={max} required={required} value={form[key]} onChange={e=>set(key,e.target.value)}/></Field>;
    const area = (key,label,required=false) => <div key={key} style={{display:"grid",gap:6,minWidth:0,gridColumn:"1 / -1"}}><strong>{label}{required?" *":""}</strong><RichTextEditor label={label} disabled={busy} value={form[key]} onChange={html=>set(key,html)}/></div>;
    const select = (key,label,rows,required=false) => <Field label={label}><select style={control} required={required} value={form[key]} onChange={e=>set(key,e.target.value)}><option value="">{required?'Vui lòng chọn':'Không xác định'}</option>{rows.map(x=><option key={x._id} value={x._id}>{x.name}</option>)}</select></Field>;
    const validFile = file => ['image/jpeg','image/png','image/webp','image/gif'].includes(file.type) && file.size>0 && file.size<=5*1024*1024;
    function choose(e) { const files=Array.from(e.target.files||[]);e.target.value='';setError('');const valid=files.filter(validFile);if(valid.length!==files.length || form.images.length+valid.length>8) setError('Chỉ chọn tối đa 8 ảnh JPG, PNG, WEBP, GIF, mỗi ảnh tối đa 5 MB.');set('images',[...form.images,...valid].slice(0,8)); }
    function setStep(i, patch) { setForm(prev=>({...prev, processSteps:prev.processSteps.map((x,j)=>j===i?{...x,...patch}:x)})); }
    async function submit(e) {
        e.preventDefault(); if(lock.current||loading||optionsError) return; setError('');
        const validation = richTextError(form, craft||village ? ['description','history'] : ['description','culturalMeaning','technique'], village?['description']:[]);
        if(validation) {setError(validation);return;}
        lock.current=true;setBusy(true);
        try {
            const images=[...form.images], steps=form.processSteps.map(x=>({...x}));
            for(let i=0;i<images.length;i++) if(typeof images[i]!=='string') {setProgress(`Đang tải ảnh ${i+1}/${images.length}...`); images[i]=await service.upload(images[i]);set('images',[...images]);}
            if(craft) for(let i=0;i<steps.length;i++) if(steps[i].imageUrl && typeof steps[i].imageUrl!=='string') {setProgress(`Đang tải ảnh bước ${i+1}...`);steps[i].imageUrl=await service.upload(steps[i].imageUrl);setStep(i,{imageUrl:steps[i].imageUrl});}
            const payload={ name:form.name, slug:form.slug, description:form.description };
            if(village) {
                let mainImage = form.mainImage;
                if (mainImage && typeof mainImage !== 'string') { setProgress('Đang tải ảnh đại diện...'); mainImage = await service.upload(mainImage); }
                Object.assign(payload,{ regionId:form.regionId, province:form.province, commune:form.commune, address:form.address, history:form.history, mainImage });
            } else {
                Object.assign(payload,{ materials:clean(form.materials), images, sourceReferences:clean(form.sourceReferences) });
                if(craft) Object.assign(payload,{directoryId:form.directoryId,villageIds:form.villageIds,history:form.history,tools:clean(form.tools),processSteps:steps});
                else Object.assign(payload,{craftId:form.craftId,villageId:form.villageId||null,artisanName:form.artisanName,period:form.period,dimensions:form.dimensions,culturalMeaning:form.culturalMeaning,technique:form.technique});
            }
            if(new TextEncoder().encode(JSON.stringify({type,payload})).length>95000) throw new Error('Hồ sơ quá dài. Hãy rút ngắn nội dung để gửi.');
            setProgress('Đang gửi đề xuất...');await service.create(type,payload);navigate(base,{replace:true});
        } catch(e) {setError(errText(e));window.scrollTo(0,0);} finally {lock.current=false;setBusy(false);setProgress('');}
    }
    return <div className="container page-wrap">
        <button type="button" className="btn-outline" disabled={busy} onClick={()=>navigate(base)}><ArrowLeft size={16}/> Quay lại đề xuất</button>
        <h1>Đề xuất {village ? 'làng nghề' : craft?'nghề thủ công':'hiện vật'} mới</h1><p>Hồ sơ chỉ xuất hiện công khai sau khi được Admin chấp nhận.</p>
        {error&&<p className="alert-error" role="alert">{error}</p>}
        {optionsError&&<div className="alert-error">{optionsError} <button className="btn-outline" onClick={load}>Tải lại</button></div>}
        {loading ? <Loading/> : <form onSubmit={submit}><fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
            <section className="form-card"><h2>Thông tin cơ bản</h2><div style={grid}>
                {input('name',`Tên ${village?'làng nghề':craft?'nghề':'hiện vật'} *`,150,true)}{input('slug','Đường dẫn (tự động nếu để trống)',200)}
                {village ? <>
                    <Field label="Vùng miền *"><select style={control} required value={form.regionId} onChange={e=>setForm(prev=>({...prev,regionId:e.target.value,province:'',commune:''}))}><option value="">Chọn vùng miền</option>{options.regions.map(region=><option key={region._id} value={region._id}>{region.name}</option>)}</select></Field>
                    <Field label="Tỉnh / Thành phố *"><select style={control} required disabled={!form.regionId} value={form.province} onChange={e=>setForm(prev=>({...prev,province:e.target.value,commune:''}))}><option value="">{form.regionId?'Chọn tỉnh/thành phố':'Chọn vùng miền trước'}</option>{provinces.map(item=><option key={item.code||item.name} value={item.name}>{item.name}</option>)}</select></Field>
                    <Field label="Xã / Phường"><select style={control} disabled={!form.province} value={form.commune} onChange={e=>set('commune',e.target.value)}><option value="">Chọn xã/phường</option>{wards.map(item=><option key={item.code||item.name} value={item.name}>{item.name}</option>)}</select></Field>
                    {input('address','Địa chỉ cụ thể',500)}
                </> : craft?select('directoryId','Nhóm nghề *',options.directories,true):select('craftId','Nghề thủ công *',options.crafts,true)}
                {!craft&&!village&&<>{select('villageId','Làng nghề (không bắt buộc)',options.villages)}{input('artisanName','Tên nghệ nhân')}{input('period','Niên đại / thời kỳ')}{input('dimensions','Kích thước')}</>}
            </div>
                {craft&&<section style={{marginTop:16}}><h3>Làng nghề liên quan</h3><input style={control} placeholder="Tìm làng nghề" value={villageSearch} onChange={e=>setVillageSearch(e.target.value)}/><p>Đã chọn {form.villageIds.length} làng nghề</p><div style={{maxHeight:200,overflowY:'auto',display:'grid',gap:8}}>{options.villages.filter(v=>v.name?.toLowerCase().includes(villageSearch.toLowerCase())).map(v=><label key={v._id} style={row}><input type="checkbox" checked={form.villageIds.includes(v._id)} onChange={()=>set('villageIds',form.villageIds.includes(v._id)?form.villageIds.filter(id=>id!==v._id):[...form.villageIds,v._id])}/>{v.name}</label>)}</div></section>}
            </section>
            <section className="form-card"><h2>Nội dung hồ sơ</h2><div style={grid}>{area('description','Mô tả',village)}{craft||village?area('history','Lịch sử hình thành'): <>{area('culturalMeaning','Ý nghĩa văn hóa')}{area('technique','Kỹ thuật chế tác')}</>}</div></section>
            {!village&&<div style={{...grid,marginBottom:16}}><Entries title="Nguyên liệu" values={form.materials} change={v=>set('materials',v)}/>{craft&&<Entries title="Công cụ sử dụng" values={form.tools} change={v=>set('tools',v)}/>}</div>}
            {craft&&<section className="form-card"><h2>Quy trình chế tác</h2>{form.processSteps.map((s,i)=><div key={i} style={{border:'1px solid var(--border,#ddd)',borderRadius:10,padding:12,marginBottom:10,display:'grid',gap:8}}><div style={{...row,justifyContent:'space-between'}}><strong>Bước {i+1}</strong><button className="btn-outline" type="button" onClick={()=>set('processSteps',form.processSteps.filter((_,j)=>j!==i))}><Trash2 size={16}/> Xóa bước</button></div><Field label="Tên bước *"><input style={control} required maxLength={150} value={s.title} onChange={e=>setStep(i,{title:e.target.value})}/></Field><Field label="Mô tả bước"><textarea style={control} rows={3} maxLength={20000} value={s.description} onChange={e=>setStep(i,{description:e.target.value})}/></Field><Field label="Ảnh minh họa"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{const f=e.target.files?.[0];if(f&&!validFile(f))setError('Ảnh bước không hợp lệ (tối đa 5 MB).');else if(f)setStep(i,{imageUrl:f});e.target.value='';}}/></Field>{s.imageUrl&&<div style={{maxWidth:160}}><Preview value={s.imageUrl}/><button type="button" className="btn-outline" onClick={()=>setStep(i,{imageUrl:''})}>Bỏ ảnh</button></div>}</div>)}<button type="button" className="btn-outline" disabled={form.processSteps.length>=30} onClick={()=>set('processSteps',[...form.processSteps,{title:'',description:'',imageUrl:''}])}><Plus size={16}/> Thêm bước</button></section>}
            {!village&&<div style={{marginBottom:16}}>
                <Entries
                    title="Nguồn tư liệu tham khảo"
                    values={form.sourceReferences}
                    change={v=>set('sourceReferences',v)}
                    max={30}
                    maxLength={2048}
                    placeholder="Ví dụ: Tên sách, bài viết hoặc https://..."
                    description="Nhập từng tên sách, bài viết, tài liệu hoặc đường dẫn website. Nếu muốn người dùng mở được liên kết, hãy nhập URL http:// hoặc https:// thành một mục riêng. Không bắt buộc."
                    addLabel="Thêm nguồn tư liệu"
                />
            </div>}
            {village ? <section className="form-card"><h2>Ảnh đại diện làng nghề</h2><Field label="Chọn ảnh (không bắt buộc)"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{const file=e.target.files?.[0];if(file&&!validFile(file))setError('Ảnh không hợp lệ (tối đa 5 MB).');else if(file)set('mainImage',file);e.target.value='';}}/></Field>{form.mainImage&&<div style={{maxWidth:220,marginTop:12}}><Preview value={form.mainImage}/><button type="button" className="btn-outline" onClick={()=>set('mainImage','')}>Bỏ ảnh</button></div>}</section> : <section className="form-card"><h2>Hình ảnh hồ sơ ({form.images.length}/8)</h2><p>Ảnh đầu tiên là ảnh đại diện. Mỗi ảnh tối đa 5 MB.</p><input ref={inputRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={choose}/><div style={{...grid,gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,150px),1fr))'}}>{form.images.map((v,i)=><div key={i}><Preview value={v}/><div style={row}>{i===0?<small>Ảnh đại diện</small>:<button className="btn-outline" type="button" onClick={()=>set('images',[v,...form.images.filter((_,j)=>j!==i)])}>Đặt đại diện</button>}<button type="button" className="btn-outline" aria-label="Bỏ ảnh" onClick={()=>set('images',form.images.filter((_,j)=>j!==i))}><Trash2 size={16}/></button></div></div>)}{form.images.length<8&&<button type="button" className="btn-outline" onClick={()=>inputRef.current.click()}><ImagePlus size={20}/> Thêm ảnh</button>}</div></section>}
            <div style={{...row,justifyContent:'flex-end'}}><button type="button" className="btn-outline" onClick={()=>navigate(base)}>Hủy</button><button type="submit" className="btn-primary" disabled={!!optionsError||loading}>Gửi xét duyệt</button></div>
        </fieldset>{busy&&<p role="status">{progress}</p>}</form>}
    </div>;
}
export default function ContributionForm({ type }) { return type ? <SubmitForm key={type} type={type}/> : <History/>; }
