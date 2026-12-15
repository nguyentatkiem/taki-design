import {lazy,Suspense} from 'react'
const VisualSearch=lazy(()=>import('./VisualSearch'))
const OcrDialog=lazy(()=>import('./ocr/ImportDialog'))
const CampaignKitDialog=lazy(()=>import('./CampaignKitDialog'))
const BriefDialog=lazy(()=>import('./BriefDialog').then(m=>({default:m.BriefDialog})))
import {campaigns,type CampaignKind} from './campaign-presets'
import {PersonalTemplates} from './PersonalTemplates'
import {Projects,ProjectCard} from './Projects'
import {BrandsPanel} from './Brands'
import {Settings} from './Settings'
import {QuickCard} from './next/QuickCard'
import {memo,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createDesign,listDesigns,onDesignsChange,type DesignEntry} from '../io/designs'
import {db,changeSettingList} from '../io/db'
import {Icon} from '../ui/icons'
import {catalog,type Card} from './catalog'
import {industries,browseHash,coverUrl,emptyFilters,facetKeys,facets,findCards,groups,matchingCampaigns,suggestedNeeds,normalize,readBrowse,type BrowseState} from './browse'
import {CreatePanel,FilterPanel,KeysPanel,Updates,presets,updates} from './BrowsePanels'
import {BrowseSearch} from './BrowseSearch'
import {TemplateDetail} from './TemplateDetail'
import {OfflineButton} from './OfflineButton'
import {openProjectFile} from './files'
import {viewOf,rememberView} from './browse-viewport'
import {rememberGallery} from './return-to-gallery'

const nav = [['home','home','Trang chủ'],['templates','nav-templates','Kho mẫu'],['hycanvas','grid','Mẫu HyCanvas'],['team','folder','Làm việc nhóm'],['personal','layers','Mẫu của tôi'],['projects','folder','Dự án'],['favorites','heart','Yêu thích'],['brand','nav-brand','Bộ nhận diện'],['trash','trash','Thùng rác'],['settings','adjust','Cài đặt']] as const

const collectionLinks=[['Khóa học','present'],['Bán hàng','star'],['Trình chiếu','file'],['Tuyển dụng','users'],['Bài nhiều trang','layers'],['Thực đơn','image'],['Vé sự kiện','music'],['Phiếu quà tặng','heart'],['Danh thiếp','brand'],['Du lịch','sparkle']]
const featuredIds = ['ot:magazine-gloss-portrait','ot:food-menu-noodle-bar','ot:sports-run-club-poster','cv:certificate-completion-dark','ot:riso-cutflower-show']
const featured = featuredIds.map(key=>catalog.find(c=>c.key===key)!)
const quickGroups=['Bìa tạp chí','Chứng nhận','Trình chiếu']
const topics=['Chứng nhận','Thực đơn','Danh thiếp','Trình chiếu']
function go(hash:string, replace=false){
  if(location.hash===hash)return
  if(replace){history.replaceState(history.state,'',hash);window.dispatchEvent(new Event('hashchange'))}
  else location.hash=hash
}
const CatalogCard=memo(function CatalogCard({card,favorite,onOpen,onToggle}:{card:Card;favorite:boolean;onOpen:(c:Card)=>void;onToggle:(c:Card)=>void}){
  const [quick,setQuick]=useState(false)
  return <article className="tk-card v4-card" data-key={card.key}><button className="tk-card-main" onClick={()=>onOpen(card)}>
    <div className="tk-cover" style={{aspectRatio:card.w+"/"+card.h}}><img src={coverUrl(card)} alt="" loading="lazy" decoding="async"/>
      {card.pages>1&&<small>{card.pages} trang</small>}</div><strong>{card.name}</strong><span className="card-group">{card.group}</span></button>
    <button className="v4-peek" aria-label={'Xem nhanh '+card.name} onClick={()=>setQuick(true)}><Icon name="eye" size={15}/> Xem nhanh</button>
    {quick&&<QuickCard card={card} close={()=>setQuick(false)}/>}
    <button className="tk-heart" aria-label={'Yêu thích '+card.name} aria-pressed={favorite} onClick={()=>onToggle(card)}><Icon name="heart" size={14}/></button></article>
})
export function Gallery({hash}:{hash:string}){
  const state=useMemo(()=>readBrowse(hash),[hash]), {section,q,group,filters}=state
  const route=browseHash(state)
  const selectedId=new URLSearchParams(hash.split('?')[1]).get('m')
  const selected=catalog.find(c=>c.key===selectedId)
  const [panel,setPanel]=useState<''|'create'|'custom'|'brief'|'campaign'|'filters'|'updates'|'keys'|'ocr'|'visual'>('')
  const [campaignKind,setCampaignKind]=useState<CampaignKind>('training')
  const [favorites,setFavorites]=useState<string[]>([]),[read,setRead]=useState<string[]>([])
  const [projects,setProjects]=useState<DesignEntry[]>([]),[problem,setProblem]=useState(''),[busy,setBusy]=useState(false)
  const [last,setLast]=useState('')
  useEffect(()=>{let live=true;void db.get<string>('settings','taki:last-open-design').then(id=>{if(live)setLast(id??'')}).catch(()=>{});return()=>{live=false}},[section])
  const resumed=projects.find(p=>p.id===last)
  const [homeQuery,setHomeQuery]=useState('')
  const main=useRef<HTMLElement>(null), input=useRef<HTMLInputElement>(null), pending=useRef(false)
  const [importStatus,setImportStatus]=useState('')
  const detailOrigin=useRef(''), home=section==='home', isProjects=section==='projects'||section==='trash'
  const allowed=useMemo(()=>section==='favorites'?new Set(favorites):undefined,[section,favorites])
  const matches=useMemo(()=>findCards(q,group,filters,allowed),[q,group,filters,allowed])
  const visibleProjects=projects.filter(p=>normalize(q).split(' ').every(v=>normalize(p.title).includes(v)))
  const typed=home?homeQuery:q
  const suggestions=useMemo(()=>typed.trim()?findCards(typed,home?'':group,home?emptyFilters():filters,home?undefined:allowed).slice(0,5).map(c=>c.name):topics,[typed,home,group,filters,allowed])
  useEffect(()=>{
    let live=true
    const sync=()=>Promise.all([db.get<string[]>('settings','taki:favorites'),db.get<string[]>('settings','taki:news-read'),listDesigns(section==='trash')])
      .then(([f,r,p])=>{if(live){setFavorites(f??[]);setRead(r??[]);setProjects(p)}})
      .catch(()=>{if(live)setProblem('Không đọc được dữ liệu đã lưu trên thiết bị.')})
    void sync();const stop=onDesignsChange(sync);window.addEventListener('focus',sync)
    return()=>{live=false;stop();window.removeEventListener('focus',sync)}
  },[section])
  useEffect(()=>{document.title='TAKI DESIGN · '+(selected?.name??nav.find(([id])=>id===section)?.[2])},[section,selected])
  useLayoutEffect(()=>{
    const el=main.current
    if(!el)return
    el.scrollTop=viewOf(route).top
    let top=el.scrollTop
    const record=()=>{top=el.scrollTop}
    const save=()=>rememberView(route,{top})
    el.addEventListener('scroll',record)
    window.addEventListener('pagehide',save)
    return()=>{el.removeEventListener('scroll',record);window.removeEventListener('pagehide',save);save()}
  },[route])
  function update(patch:Partial<BrowseState>,replace=false){go(browseHash({...state,...patch}),replace)}
  function reset(){update({q:'',group:'',filters:emptyFilters()})}
  const showDetail=useCallback((c:Card)=>{
    const params=new URLSearchParams(route.split('?')[1]);params.set('m',c.key)
    if(!selected)detailOrigin.current=route
    go(route.split('?')[0]+'?'+params.toString(),!!selected)
  },[selected,route])
  function closeDetail(){
    if(detailOrigin.current===route){detailOrigin.current='';history.back()}else go(route,true)
  }
  function pickFile(office:boolean){
    if(!input.current)return
    input.current.accept=office?'.pptx,.pdf':'.takidesign,.opentempl,.tavla,.json,.pptx,.pdf'
    input.current.click()
  }
  function enter(id:string){rememberGallery(route);location.hash='/d/'+id}
  async function open(action:()=>Promise<string|null>){
    if(pending.current)return
    pending.current=true;setBusy(true);setProblem('')
    try {const id=await action();if(!id)throw Error('Tệp dự án không hợp lệ.');enter(id)}
    catch(e){setProblem(e instanceof Error?e.message:'Không thể mở dự án.')}
    finally{pending.current=false;setBusy(false);setImportStatus('')}
  }
  const toggle=useCallback(async(card:Card)=>{
    try{setFavorites(await changeSettingList('taki:favorites',[card.key],true))}
    catch{setProblem('Không lưu được lựa chọn yêu thích.')}
  },[])
  async function markRead(ids:string[]){
    try{setRead(await changeSettingList('taki:news-read',ids,false))}
    catch{setProblem('Không lưu được trạng thái thông báo.')}
  }
  function showPanel(next:typeof panel){setProblem('');setPanel(next)}
  function showCampaign(kind:CampaignKind){setCampaignKind(kind);showPanel('campaign')}
  const favoriteIds=useMemo(()=>new Set(favorites),[favorites])
  function cardGrid(list:Card[]){
    return <div className="tk-grid">{list.map(c=><CatalogCard key={c.key} card={c} favorite={favoriteIds.has(c.key)} onOpen={showDetail} onToggle={toggle}/>)}</div>
  }
  const search=<BrowseSearch key={section} value={typed} projects={isProjects} hero={home} suggestions={suggestions}
    onChange={v=>home?setHomeQuery(v):update({q:v},true)}
    onSubmit={v=>home?go(browseHash({section:'templates',q:v,group:'',filters:emptyFilters()})):update({q:v},true)}/>
  const facetCount=facetKeys.reduce((n,k)=>n+filters[k].length,0)
  const kits=section==='templates'&&!group&&!facetCount?matchingCampaigns(q):[]
  const narrowed=Boolean(q||group||facetCount)
  return <div className="tk-home"><aside className="tk-nav"><div className="tk-logo"><b>T</b> TAKI DESIGN</div>
    <button className="tk-primary" onClick={()=>showPanel('create')}>＋ Tạo thiết kế</button><nav>{nav.map(([id,icon,title])=><a href={id==='hycanvas'?'#/templates?source=hycanvas':'#/'+id} aria-current={(section==='templates'&&filters.source.length===1&&filters.source[0]==='hycanvas'?id==='hycanvas':section===id)?'page':undefined} key={id}><Icon name={icon} size={18}/>{title}</a>)}</nav>
    <button className="tk-import" disabled={busy} onClick={()=>pickFile(false)}><Icon name="upload" size={17}/> Mở tệp dự án</button>
    <button className="tk-import" disabled={busy} onClick={()=>pickFile(true)}><Icon name="present" size={17}/> Nhập PowerPoint / PDF</button>
    <button className="tk-import" disabled={busy} onClick={()=>showPanel('ocr')}><Icon name="text" size={17}/> Tách chữ từ ảnh và PDF</button>
    <input ref={input} hidden type="file" aria-label="Tệp cần mở" accept=".takidesign,.opentempl,.tavla,.json,.pptx,.pdf" onChange={e=>{
      const file=e.target.files?.[0];e.target.value=''
      if(file){setImportStatus('Đang đọc '+file.name+'…');void open(()=>openProjectFile(file,(n,total)=>setImportStatus('Đang nhập trang '+n+' / '+total)))}
    }}/>
    {busy&&importStatus&&<small role="status">{importStatus}</small>}
    <div className="tk-source"><OfflineButton/><a href="./credits.html" target="_blank" rel="noreferrer">Nguồn và ghi công ↗</a></div>
  </aside><main ref={main}><header className="browse-bar">{home||section==='brand'||section==='settings'?<strong>Không gian của tôi</strong>:search}
    <div className="browse-tools">{(home||section==='templates')&&<button className="visual-launch" title="Tìm mẫu bằng ảnh" aria-label="Tìm mẫu bằng ảnh" onClick={()=>showPanel('visual')}><Icon name="image" size={18}/><span>Tìm bằng ảnh</span></button>}<button aria-label="Phím tắt" title="Phím tắt" onClick={()=>showPanel('keys')}><Icon name="keyboard" size={18}/></button>
      <button aria-label="Thông báo" title="Thông báo" onClick={()=>showPanel('updates')}><Icon name="comment" size={17}/>{updates.some(u=>!read.includes(u.id))&&<i/>}</button></div></header>
    {problem&&!panel&&<p role="alert">{problem}</p>}
    {home?<>{resumed&&<a className="v4-resume" href={'#/d/'+resumed.id}><Icon name="history" size={19}/><span>Tiếp tục thiết kế <strong>{resumed.title}</strong></span><span aria-hidden="true">→</span></a>}<section className="home-hero"><div className="hero-shapes" aria-hidden="true"><i/><i/><i/></div><div className="hero-start"><span>TAKI DESIGN &nbsp; / &nbsp; 4.4.0</span><h1>Hôm nay bạn muốn thiết kế gì?</h1>{search}<div className="hero-actions"><a className="catalog-entry" href="#/templates"><Icon name="nav-templates" size={18}/>Mở kho {catalog.length} mẫu</a><button className="brief-launch" onClick={()=>showPanel('brief')}><Icon name="sparkle" size={18}/>Thiết kế từ mô tả</button> <button className="brief-launch" onClick={()=>showCampaign('training')}><Icon name="layers" size={18}/>Bộ chiến dịch</button></div></div>
        <a href="#/templates?source=vn" className="hero-examples" aria-label="Khám phá 316 mẫu Việt">
          {['class-1','menu-2','offer-1'].map(id=><img key={id} src={'./covers/vn-viet-'+id+'-base.webp'} alt=""/>)}
        </a></section>
      <section className="v4-journeys" aria-label="Bắt đầu theo công việc">{(['enrollment','launch','livestream','certificate'] as const).map((k,i)=><button key={k} onClick={()=>showCampaign(k)}><Icon name={['layers','grid','play','present'][i]} size={20}/><span>{['Tuyển sinh','Mở bán','Livestream','Cấp chứng nhận'][i]}</span></button>)}</section>
      <div className="format-bar">{presets.map(p=><button key={p.id} disabled={busy} onClick={()=>void open(()=>createDesign({meta:{title:p.label,width:p.w,height:p.h,formatId:p.id}}))}>
        <span><Icon name={p.icon} size={22}/></span>{p.label}</button>)}<button onClick={()=>showPanel('custom')}><span><Icon name="resize" size={21}/></span>Tùy chỉnh</button></div>
      {projects.length>0&&<section className="home-section"><header><h2>Thiết kế gần đây</h2>{resumed&&<a href={'#/d/'+resumed.id}>Tiếp tục sửa · {resumed.title}</a>}<a href="#/projects">Xem dự án →</a></header>
        <div className="tk-grid">{projects.slice(0,5).map(p=><ProjectCard key={p.id} entry={p}/>)}</div></section>}
      <section className="home-section vn-collection"><header><h2>Thiết kế cho doanh nghiệp Việt</h2>
        <a href="#/templates?source=vn">Xem 316 mẫu Việt →</a></header>
        <div className="collection-links">{collectionLinks.map(([name,icon])=>
          <a key={name} href={browseHash({section:'templates',q:'',group:name,filters:{...emptyFilters(),source:['vn']}})}>
            <Icon name={icon} size={15}/>{name}</a>)}</div>
        {cardGrid(['viet-class-1','viet-offer-5','viet-deck-3','viet-tips-7','viet-ticket-3'].map(id=>catalog.find(c=>c.key==='vn:'+id)!))}</section>
      <section className="home-section"><header><h2>Mẫu chuyên ngành mới</h2></header>
        {cardGrid(['nganh-2-1','nganh-5-4','nganh-8-6','nganh-13-7','nganh-17-9'].map(slug=>catalog.find(c=>c.slug===slug)!))}
      </section>
      <section className="home-section"><header><h2>Mẫu nổi bật</h2><a href="#/templates">Xem toàn bộ {catalog.length} mẫu →</a></header>{cardGrid(featured)}</section>
    </>:<><div className="tk-heading"><h1>{nav.find(([id])=>id===section)?.[2]}</h1>{section!=='brand'&&section!=='settings'&&section!=='personal'&&<small aria-live="polite">{isProjects?visibleProjects.length+' dự án':matches.length+' mẫu'+(kits.length?' · '+kits.length+' bộ chiến dịch':'')}</small>}{section==='templates'&&narrowed&&<a className="catalog-reset" href="#/templates">Xem toàn bộ {catalog.length} mẫu</a>}</div>
      {section==='personal'?<PersonalTemplates query={q} enter={enter}/>:section==='brand'?<BrandsPanel/>:section==='settings'?<Settings/>:isProjects?<Projects key={section} query={q} trash={section==='trash'}/>:<>
        <div className="browse-controls"><div className="group-scroll tk-chips"><button aria-pressed={!narrowed} onClick={reset}>Tất cả</button>
        <button aria-pressed={filters.content.includes('fields')} onClick={()=>update({group:'',filters:{...filters,content:filters.content.includes('fields')?[]:['fields']}})}>Điền nhanh</button>
        <button aria-pressed={filters.source.includes('vn')} onClick={()=>update({group:'',filters:{...filters,source:filters.source.includes('vn')?[]:['vn']}})}>Mẫu Việt</button>
        {quickGroups.map(g=><button key={g} aria-pressed={group===g} onClick={()=>update({group:group===g?'':g})}>{g}</button>)}
        <select className="all-topics" aria-label="Chủ đề khác" value={quickGroups.includes(group)?'':group}
          onChange={e=>update({group:e.target.value})}>
          <option value="">Chủ đề khác</option>
          {groups.filter(g=>!quickGroups.includes(g)).map(g=><option key={g}>{g}</option>)}
        </select></div>
        <select className="tk-industry" aria-label="Ngành nghề" value={filters.industry.length>1?'selected':filters.industry[0]??''}
          onChange={e=>update({filters:{...filters,industry:e.target.value?[e.target.value]:[]}})}>
          <option value="">Tất cả ngành nghề</option>
          {filters.industry.length>1&&<option disabled value="selected">{filters.industry.length} ngành đã chọn</option>}
          {Object.entries(industries).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
        <button className="filter-toggle"  onClick={()=>showPanel('filters')}><Icon name="adjust"/> Bộ lọc{facetCount>0?' ('+facetCount+')':''}</button></div>
        {facetCount>0&&<div className="active-filters">{facetKeys.flatMap(k=>filters[k].map(v=><button key={k+v} onClick={()=>update({filters:{...filters,[k]:filters[k].filter(x=>x!==v)}})}>{Object.entries(facets[k].choices).find(([id])=>id===v)?.[1]} ×</button>))}</div>}
        {section==='templates'&&!narrowed&&<div className="collection-links need-links" aria-label="Tìm theo nhu cầu">{suggestedNeeds.map(name=><button key={name} onClick={()=>update({q:name})}><Icon name="search" size={14}/>{name}</button>)}</div>}
        {kits.length>0&&<div className="collection-links need-links">{kits.map(kind=><button key={kind} onClick={()=>showCampaign(kind)}><Icon name="layers" size={16}/>Mở bộ {campaigns[kind].name}</button>)}</div>}
        {matches.length>0?cardGrid(matches):kits.length===0&&<div className="browse-empty"><Icon name={section==='favorites'?'heart':'search'} size={26}/><h3>{section==='favorites'&&!favorites.length?'Chưa có mẫu yêu thích':'Chưa có mẫu phù hợp'}</h3>
          {section==='favorites'&&!favorites.length?<a href="#/templates">Chọn mẫu trong kho →</a>:<button onClick={reset}>Xóa từ khóa và bộ lọc</button>}</div>}
      </>}</>}
  </main>
  {selected&&<TemplateDetail key={selected.key} card={selected} onClose={closeDetail} onRelated={showDetail} onCreate={enter}/>}
  {(panel==='create'||panel==='custom')&&<CreatePanel custom={panel==='custom'} busy={busy} error={problem} onClose={()=>{if(!busy)setPanel('')}} onCreate={(title,width,height,formatId)=>void open(()=>createDesign({meta:{title,width,height,formatId}}))}/>}
  {panel==='visual'&&<Suspense fallback={<p role="status">Đang mở…</p>}><VisualSearch cards={home?catalog:matches} close={()=>setPanel('')} open={c=>{setPanel('');showDetail(c)}}/></Suspense>}
  {panel==='ocr'&&<Suspense fallback={<p role="status">Đang mở công cụ…</p>}><OcrDialog close={()=>setPanel('')} open={enter}/></Suspense>}
  {panel==='campaign'&&<Suspense fallback={<p role="status">Đang mở…</p>}><CampaignKitDialog initialKind={campaignKind} close={()=>setPanel('')} open={enter}/></Suspense>}
  {panel==='brief'&&<Suspense fallback={<p role="status">Đang mở công cụ…</p>}><BriefDialog close={()=>setPanel('')} open={enter}/></Suspense>}
  {panel==='filters'&&<FilterPanel current={filters} count={f=>findCards(q,group,f,allowed).length} onClose={()=>setPanel('')} onApply={f=>{setPanel('');update({filters:f})}}/>}
  {panel==='keys'&&<KeysPanel onClose={()=>setPanel('')}/>}
  {panel==='updates'&&<Updates read={read} onRead={ids=>void markRead(ids)} onClose={()=>setPanel('')}/>}
  </div>
}
