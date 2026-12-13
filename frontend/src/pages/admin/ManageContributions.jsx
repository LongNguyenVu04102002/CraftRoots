import RichTextContent from "../../components/richtext/RichTextContent";
import AdminStatCard from "../../components/admin/AdminStatCard";
import { ClipboardCheck, Clock, CheckCircle2, XCircle } from "lucide-react";
import { useToast } from "../../contexts/ToastContext";
// ADMIN kiểm duyệt hồ sơ do nghệ nhân gửi. Không cấp quyền CRUD Admin cho ARTISAN.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { contributionService as service } from '../../services/contributionService';
import { artifactImageUrl } from '../../services/artifactService';
import Loading from '../../components/Loading';
const statusLabels={PENDING:'Chờ duyệt',APPROVED:'Đã duyệt',REJECTED:'Từ chối'};
const types={VILLAGE:'Làng nghề',CRAFT:'Nghề thủ công',ARTIFACT:'Hiện vật'};
const row={display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'};
const control={width:'100%',minWidth:0,boxSizing:'border-box',padding:'10px 12px',border:'1px solid var(--border,#ddd)',borderRadius:9,font:'inherit'};
const fold=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').trim();
const errorText=e=>e?.response?.data?.message||e.message||'Không thể xử lý đề xuất.';
function Detail({ item }) {
    const p=item.payload||{}, labels=item.relationLabels||{};
    const lines=[['Tên',p.name],['Slug',p.slug],['Vùng miền',labels.region||p.regionId],['Tỉnh/thành phố',p.province],['Xã/phường',p.commune],['Địa chỉ',p.address],['Nhóm nghề',labels.directory||p.directoryId],['Nghề liên quan',labels.craft||p.craftId],['Làng nghề',labels.village||p.villageId],['Làng nghề liên quan',labels.villages?.join(', ')||p.villageIds?.join(', ')],['Nghệ nhân',p.artisanName],['Niên đại',p.period],['Kích thước',p.dimensions],['Mô tả',p.description],['Lịch sử',p.history],['Ý nghĩa văn hóa',p.culturalMeaning],['Kỹ thuật',p.technique],['Nguyên liệu',p.materials?.join(', ')],['Công cụ',p.tools?.join(', ')],['Nguồn tư liệu',p.sourceReferences?.join('\n')]];
    return <div style={{overflowWrap:'anywhere'}}>
        {lines.filter(([,v])=>v).map(([k,v])=><div key={k} style={{marginBottom:12}}><strong>{k}</strong>{['Mô tả','Lịch sử','Ý nghĩa văn hóa','Kỹ thuật'].includes(k) ? <RichTextContent value={v}/> : <div style={{whiteSpace:'pre-wrap'}}>{v}</div>}</div>)}
        {!!p.processSteps?.length&&<><h3>Quy trình chế tác</h3>{p.processSteps.map((s,i)=><div key={i} style={{marginBottom:10}}><strong>{i+1}. {s.title}</strong><p style={{whiteSpace:'pre-wrap'}}>{s.description}</p>{s.imageUrl&&<img src={artifactImageUrl(s.imageUrl)} alt={`Bước ${i+1}`} style={{maxWidth:200,width:'100%',borderRadius:8}}/>}</div>)}</>}
        {!!p.mainImage&&<><h3>Ảnh đại diện làng nghề</h3><img src={artifactImageUrl(p.mainImage)} alt={p.name} style={{maxWidth:260,width:'100%',borderRadius:8}}/></>}
        {!!p.images?.length&&<><h3>Hình ảnh hồ sơ</h3><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,150px),1fr))',gap:10}}>{p.images.map((url,i)=><img key={i} src={artifactImageUrl(url)} alt={`Ảnh ${i+1}`} style={{width:'100%',aspectRatio:'4/3',objectFit:'cover',borderRadius:8}}/>)}</div></>}
        {item.reviewedAt&&<p>Đã xử lý: {new Date(item.reviewedAt).toLocaleString('vi-VN')} — {item.reviewedBy?.fullName||'Admin'}</p>}
        {item.reviewNote&&<p><strong>Ghi chú:</strong> {item.reviewNote}</p>}
        {item.status==='APPROVED'&&item.targetId&&(item.type==='VILLAGE'?<Link className="btn-outline" to="/admin/villages">Quản lý làng nghề</Link>:<Link className="btn-outline" to={`/admin/${item.type==='CRAFT'?'crafts':'artifacts'}/${item.targetId}/update`}>Quản lý hồ sơ chính thức</Link>)}
    </div>;
}
export default function ManageContributions(){
  const { showToast } = useToast();
    const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[status,setStatus]=useState('PENDING'),[type,setType]=useState(''),[search,setSearch]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState(null),[decision,setDecision]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false);
    const lock=useRef(false);
    async function load(){setLoading(true);setError('');try{setItems(await service.getAll());}catch(e){setError(errorText(e));}finally{setLoading(false);}}
    useEffect(()=>{load();},[]);
    const filtered=items.filter(x=>(!status||x.status===status)&&(!type||x.type===type)&&fold(`${x.payload?.name||''} ${x.submittedBy?.fullName||''}`).includes(fold(search)));
    const pages=Math.max(1,Math.ceil(filtered.length/5)),p=Math.min(page,pages);
    const chosen=items.find(x=>x._id===selected);
    function open(x){setSelected(x._id);setDecision('');setNote('');setError('');}
    async function confirm(e){e.preventDefault();if(lock.current||!chosen||chosen.status!=='PENDING'||!decision)return;setError('');if(decision==='REJECTED'&&!note.trim()){setError('Vui lòng nhập lý do từ chối.');return;}lock.current=true;setBusy(true);try{await service.review(chosen._id,decision,note.trim());showToast({ title: decision==='APPROVED'?'Đã duyệt và tạo hồ sơ chính thức.':'Đã từ chối đề xuất.' });setSelected(null);setDecision('');setNote('');await load();}catch(e){setError(errorText(e));}finally{lock.current=false;setBusy(false);}}
    return <div className="admin-page admin-heritage-page">
        <div className="admin-page-heading"><div><h1>Kiểm duyệt đóng góp</h1><p>Xem và xử lý đề xuất làng nghề, nghề thủ công, hiện vật từ nghệ nhân.</p></div></div>
        <div className="admin-stat-grid" style={{ "--admin-stat-columns": 4 }}>
          <AdminStatCard label="Tổng đóng góp" value={loading ? "…" : items.length} icon={ClipboardCheck} selected={status === ""} onClick={() => { setStatus(""); setPage(1); }} />
          <AdminStatCard label="Chờ duyệt" value={loading ? "…" : items.filter(x=>x.status==='PENDING').length} icon={Clock} tone="warning" selected={status === "PENDING"} onClick={() => { setStatus("PENDING"); setPage(1); }} />
          <AdminStatCard label="Đã duyệt" value={loading ? "…" : items.filter(x=>x.status==='APPROVED').length} icon={CheckCircle2} tone="success" selected={status === "APPROVED"} onClick={() => { setStatus("APPROVED"); setPage(1); }} />
          <AdminStatCard label="Từ chối" value={loading ? "…" : items.filter(x=>x.status==='REJECTED').length} icon={XCircle} tone="danger" selected={status === "REJECTED"} onClick={() => { setStatus("REJECTED"); setPage(1); }} />
        </div>
        {error&&<p className="alert-error" role="alert">{error}</p>}
        {chosen&&<section className="form-card" style={{marginBottom:16}}><div style={{...row,justifyContent:'space-between'}}><h2>Chi tiết đề xuất</h2><button className="btn-outline" type="button" disabled={busy} onClick={()=>{setSelected(null);setDecision('');}}>Đóng</button></div><p><strong>Người gửi:</strong> {chosen.submittedBy?.fullName||'Tài khoản không còn tồn tại'} — {statusLabels[chosen.status]}</p><Detail item={chosen}/>
            {chosen.status==='PENDING'&&<form onSubmit={confirm} style={{borderTop:'1px solid var(--border,#ddd)',marginTop:16,paddingTop:16}}><fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}><h3>Quyết định của Admin</h3><div style={row}><label><input type="radio" name="decision" value="APPROVED" checked={decision==='APPROVED'} onChange={()=>setDecision('APPROVED')}/> Chấp nhận và công khai</label><label><input type="radio" name="decision" value="REJECTED" checked={decision==='REJECTED'} onChange={()=>setDecision('REJECTED')}/> Từ chối</label></div><label style={{display:'grid',gap:6,marginTop:12}}>Ghi chú {decision==='REJECTED'?'(bắt buộc)':'(không bắt buộc)'}<textarea style={control} rows={3} maxLength={1000} required={decision==='REJECTED'} value={note} onChange={e=>setNote(e.target.value)}/></label>{decision==='APPROVED'&&<p>Hồ sơ sẽ được thêm vào danh sách chính thức và công khai ngay nếu các liên kết vẫn hợp lệ.</p>}<button className="btn-primary" type="submit" disabled={!decision}>{busy?'Đang xử lý...':'Xác nhận xét duyệt'}</button></fieldset></form>}
        </section>}
        <section className="admin-filter-card admin-heritage-filters"><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,190px),1fr))',gap:10}}><input style={control} placeholder="Tìm tên hồ sơ, nghệ nhân..." value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/><select style={control} value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">Tất cả trạng thái</option>{Object.entries(statusLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><select style={control} value={type} onChange={e=>{setType(e.target.value);setPage(1);}}><option value="">Tất cả loại</option>{Object.entries(types).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><button type="button" className="btn-outline" disabled={busy||loading} onClick={load}>Tải lại</button></div></section>
        {loading?<Loading/>:<><div className="admin-table-wrapper admin-heritage-table-wrapper"><table role="table" data-responsive-table="true" className="admin-table"><thead role="rowgroup"><tr role="row">{['Tên hồ sơ','Loại','Người gửi','Ngày gửi','Trạng thái','Thao tác'].map(h=><th role="columnheader" scope="col" key={h} >{h}</th>)}</tr></thead><tbody role="rowgroup">{filtered.slice((p-1)*5,p*5).map(x=><tr role="row" key={x._id} >{[x.payload?.name,types[x.type],x.submittedBy?.fullName||'—',new Date(x.createdAt).toLocaleDateString('vi-VN'),statusLabels[x.status]].map((v,i)=><td role="cell" data-label={["Tên hồ sơ","Loại","Người gửi","Ngày gửi","Trạng thái"][i]} key={i} style={{overflowWrap:'anywhere'}}>{i===4?<span className={`admin-publication-badge admin-review-${x.status.toLowerCase()}`}>{v}</span>:v}</td>)}<td role="cell" data-label="Thao tác" data-mobile-wide="true"><button className="btn-outline" disabled={busy} onClick={()=>open(x)}>{x.status==='PENDING'?'Xét duyệt':'Xem'}</button></td></tr>)}</tbody></table>{!filtered.length&&<p style={{textAlign:'center',padding:20}}>Không có đề xuất phù hợp.</p>}</div><div className="admin-pagination admin-heritage-pagination"><span>{filtered.length} đề xuất · Trang {p}/{pages}</span><div className="admin-pagination-buttons"><button className="btn-outline" disabled={p===1} onClick={()=>setPage(p-1)}>Trước</button><button className="btn-outline" disabled={p===pages} onClick={()=>setPage(p+1)}>Sau</button></div></div></>}
    </div>;
}
