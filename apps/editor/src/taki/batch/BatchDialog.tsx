import {lazy,Suspense,useEffect, useMemo, useRef, useState} from 'react'
import type {DesignDoc} from '../../doc/design'
import type {Asset,DesignSnapshot} from '../../doc/types'
import {renderPageBlob,type AssetReader} from '../../export/render'
import {ensureFont} from '../../fonts/fonts'
import {createIndependentDesign, persistDesignNow} from '../../io/designs'
import {uploadIndex,type UploadInfo} from '../../io/uploads'
import {downloadUploadCatalog} from './upload-catalog'
import {builtInLooks, indexLooks} from '../photo-looks'
import {usePhotoLooks} from '../use-photo-looks'
import {Modal} from '../Modal'
import {checkRange,editTableRow,mapRows, serial, type Field, type Selection, type RowProblem, type Table, type TextFormat,type Values,type CropPosition} from './data'
import {findFields, prepareBatch} from './prepare'
import {indexPhotos,photoProblem,rowPhotos,type PhotoRef} from './photos'
import {checkFileNames,exportRows,problemReport,type BatchFormat} from './output'
import {canSaveFolder,exportParts,newBatchFolder,savePart} from './parts'
import {download} from '../download'
import {ColumnAssistant} from './ColumnAssistant'
import {RowEditor} from './RowEditor'
import {InputList, emptyInput, type Input} from './InputList'
import './batch.css'

const ReviewOutput=lazy(()=>import('../next/ReviewOutput'))

type Props = { doc: DesignDoc; active?: string | null; onClose: () => void; onCreated: (id: string) => void }
type Output = BatchFormat | 'project'
const message = (e: unknown) => e instanceof Error ? e.message : 'Hãy kiểm tra dữ liệu rồi thử lại.'

function Preview({doc, snapshot, page}: {doc: AssetReader; snapshot: DesignSnapshot; page: string}) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true, current = ''
    setUrl('')
    setFailed(false)
    const timer = setTimeout(async () => {
      const {width, height} = snapshot.meta
      try {
        const blob = await renderPageBlob(doc, snapshot, page, {type: 'png', scale: Math.min(1, 1250 / Math.max(width, height))})
        if (live) {
          current = URL.createObjectURL(blob)
          setUrl(current)
        }
      } catch { if (live) setFailed(true) }
    }, 50)
    return () => { live = false; clearTimeout(timer); if (current) URL.revokeObjectURL(current) }
  }, [doc, snapshot, page])
  return <div className="batch-paper">
    {url ? <img src={url} alt="Bản xem trước thiết kế"/> :
      <span role="status">{failed ? 'Không thể hiển thị trang này.' : 'Đang dựng trang…'}</span>}
  </div>
}

function guessColumns(fields: Field[], table: Table, single: boolean): Selection {
  const first = fields.find(f => f.key === 'recipient_name') ?? fields.find(f => !f.optional)
  return Object.fromEntries(fields.map(field => {
    const match = single ? (field === first ? table.headers[0] : undefined) :
      table.headers.find(h => [field.key, field.label.toLowerCase()].includes(h.toLowerCase()))
    const column = match ? ':' + match : field.optional ? '' : 'fixed'
    return [field.key, {column, value: ''}]
  }))
}

const emptyAssets=new Map<string,Asset>()
const cropLabels:Record<CropPosition,string>={center:'Giữa',top:'Trên',bottom:'Dưới',left:'Trái',right:'Phải',
  topLeft:'Trên trái',topRight:'Trên phải',bottomLeft:'Dưới trái',bottomRight:'Dưới phải'}

export function BatchDialog({doc, active, onClose, onCreated}: Props) {
  const source = useMemo(() => doc.toSnapshot(), [doc])
  const [onePage, setOnePage] = useState(Boolean(active))
  const pages = useMemo(() => onePage && active ? [active] : source.pageOrder, [active, onePage, source])
  const {fields, required, extra, bindings} = useMemo(() => findFields(source, pages), [source, pages])
  const [fontsReady, setFontsReady] = useState(false)
  const [input, setInput] = useState(emptyInput)
  const [review,setReview]=useState(false)
  const [table, setTable] = useState<Table>()
  const [choices, setChoices] = useState<Selection>({})
  const [allowBlank, setAllowBlank] = useState(false)
  const [start, setStart] = useState(1)
  const [row, setRow] = useState(0)
  const [page, setPage] = useState(0)
  const [output, setOutput] = useState<Output>('zip')
  const [busy, setBusy] = useState<'exporting' | 'saving' | 'checking' | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [success, setSuccess] = useState(false)
  const job = useRef<AbortController | null>(null)
  const previous = useRef<string>('')
  const [partSize,setPartSize] = useState(0)
  const [completed,setCompleted] = useState(0)
  const [partEnd,setPartEnd] = useState(0)
  const [scanProblems,setScanProblems] = useState<RowProblem[]>([])
  const folder = useRef<FileSystemDirectoryHandle|null>(null)

  useEffect(() => {
    let live = true
    const layers = Object.values(source.elements)
    Promise.all(layers.map(el => el.type === 'text' ? ensureFont(el.fontFamily, el.fontWeight, el.italic) : null))
      .then(() => { if (live) setFontsReady(true) })
    return () => { live = false; job.current?.abort() }
  }, [source])

  function clearFeedback() {
    setError('')
    setStatus('')
    setSuccess(false)
  }
  function resetExport() {
    clearFeedback()
    setCompleted(0)
    folder.current=null
    setScanProblems([])
  }
  function showMapping(next: Input, parsed: Table) {
    const signature = JSON.stringify([pages, next.separator, parsed.headers])
    if (previous.current !== signature) setChoices(guessColumns(fields, parsed, next.separator === 'names'))
    previous.current = signature
    setInput(next)
    setAllowBlank(false)
    setRow(0)
    setPage(0)
    setTable(parsed)
    resetExport()
  }
  function editInput(nextBatch = false) {
    if (nextBatch) {
      setStart(start + (table?.rows.length ?? 0))
      setInput({...emptyInput, separator: input.separator})
    }
    setTable(undefined)
    setRow(0)
    setPage(0)
    resetExport()
  }
  const [pattern,setPattern]=useState('')
  const [files,setFiles]=useState<File[]>([])
  const [useLibrary,setUseLibrary]=useState(false)
  const [libraryVersion,setLibraryVersion]=useState(0)
  const [library,setLibrary]=useState<UploadInfo[]>()
  const [libraryError,setLibraryError]=useState('')
  const hasImageFields=fields.some(field=>field.kind==='image')
  const savedLooks=usePhotoLooks(hasImageFields)
  const looks=useMemo(()=>indexLooks(savedLooks.items),[savedLooks.items])
  const loadingLooks=savedLooks.pending&&fields.some(f=>f.kind==='look'&&choices[f.key]?.column)
  const libraryEnabled=hasImageFields&&useLibrary
  useEffect(()=>{
    if(!libraryEnabled)return
    let live=true
    uploadIndex().then(items=>{if(live){setLibrary(items);setLibraryError('')}}).catch(()=>{
      if(live)setLibraryError('Không đọc được kho Tải lên. Hãy cập nhật danh mục hoặc chọn ảnh từ máy.')
    })
    return ()=>{live=false}
  },[libraryEnabled,libraryVersion])
  function changeLibrary(enabled:boolean){
    setLibrary(undefined);setLibraryError('');setUseLibrary(enabled);setLibraryVersion(v=>v+1);resetExport()
  }
  const photos=useMemo(()=>indexPhotos(files,libraryEnabled?library:undefined),[files,libraryEnabled,library])
  const cache=useMemo(()=>new Map<PhotoRef,Asset>(),[photos])
  const [loaded,setLoaded]=useState<{record:Values;assets?:Map<string,Asset>;error?:string}>()
  const loadingLibrary=libraryEnabled&&!library
  const checked=useMemo(()=>{
    if(!table||!fontsReady)return null
    const mapped=mapRows(table,fields,choices,allowBlank,looks)
    for(const [i,record] of mapped.values.entries()){
      for(const field of fields){
        if(loadingLibrary||field.kind!=='image'||!record[field.key]?.trim())continue
        const problem=photoProblem(record[field.key],photos)
        if(problem) mapped.problems.push({row:i,field:field.label,reason:problem})
      }
    }
    try{
      const naming=output==='zip'?checkFileNames(table,pattern):undefined
      if(naming) mapped.problems.push(...naming.problems)
      checkRange(start,mapped.values.length,0,0)
      if(output==='project')checkRange(start,mapped.values.length,pages.length,pages.reduce((n,id)=>n+source.pages[id].elementIds.length,0))
      return {mapped,names:naming?.names}
    }catch(e){return {mapped,issue:message(e)}}
  },[table,fontsReady,fields,choices,allowBlank,looks,loadingLibrary,photos,pattern,output,start,pages,source])
  const mapped=checked?.mapped
  const record=mapped?.values[row]
  const needsPhoto=!!record&&fields.some(f=>f.kind==='image'&&record[f.key]?.trim())
  const rowInvalid=mapped?.problems.some(p=>p.row===row)
  useEffect(()=>{
    if(!record||!needsPhoto||rowInvalid||loadingLibrary)return
    let live=true
    rowPhotos(record,fields,photos,cache)
      .then(assets=>{if(live)setLoaded({record,assets})})
      .catch(e=>{if(live)setLoaded({record,error:message(e)})})
    return ()=>{live=false}
  },[record,needsPhoto,rowInvalid,loadingLibrary,fields,photos,cache])
  const currentPhoto=loaded?.record===record?loaded:undefined
  const photoError=currentPhoto?.error
  const previewAssets=currentPhoto?.assets??emptyAssets
  const waitingForPhoto=needsPhoto&&!currentPhoto?.assets
  function reader(assets:Map<string,Asset>):AssetReader{
    const byId=new Map([...assets.values()].map(a=>[a.id,a]))
    return {getAsset:id=>byId.get(id!)??doc.getAsset(id)}
  }
  const previewDoc=useMemo(()=>reader(previewAssets),[doc,previewAssets])
  const preview=useMemo(()=>{
    if(!record||mapped?.issues.length||rowInvalid||waitingForPhoto)return {}
    try{return {value:prepareBatch(source,pages,bindings,[record],start+row,previewAssets,choices,looks)}}
    catch(e){return {issue:message(e)}}
  },[record,mapped,source,pages,bindings,start,row,previewAssets,choices,looks,rowInvalid,waitingForPhoto])
  const prepared=preview.value
  const rowCount=table?.rows.length??0,total=pages.length*rowCount
  const view=prepared?.snapshot??source,viewId=prepared?view.pageOrder[page]:pages[page]
  const problems=useMemo(()=>{
    const items=[...(mapped?.problems??[]),...scanProblems]
    return items.sort((a,b)=>a.row-b.row)
  },[mapped,scanProblems])
  const badRows=useMemo(()=>[...new Set(problems.map(p=>p.row))],[problems])
  const selectedProblem=problems.find(p=>p.row===row)??problems[0]
  const issue=(libraryEnabled&&libraryError)||checked?.issue||mapped?.issues[0]||preview.issue||(photoError&&table?'Dòng '+table.lines[row]+' · '+photoError:'')||
    (selectedProblem&&table?'Dòng '+table.lines[selectedProblem.row]+' · '+selectedProblem.field+' · '+selectedProblem.reason:'')
  const valid=Boolean(prepared&&!loadingLibrary&&!loadingLooks&&!issue&&!badRows.length&&!prepared.overflow.length)
  const split=output!=='project' && partSize>0
  const finished=split && completed===rowCount && rowCount>0

  const [trial,setTrial]=useState(false)
  const [samples,setSamples]=useState<{line:number;src?:string;error?:string}[]>([])
  useEffect(()=>{
    if(!trial||!mapped||!table||loadingLibrary||loadingLooks)return
    let live=true
    const urls:string[]=[]
    setSamples([])
    async function renderSamples(){
      for(const [i,values] of mapped!.values.slice(0,3).entries()){
        if(!live)return
        const line=table!.lines[i]
        try{
          const issue=mapped!.issues[0]??mapped!.problems.find(p=>p.row===i)?.reason
          if(issue)throw Error(issue)
          const assets=await rowPhotos(values,fields,photos,cache)
          const built=prepareBatch(source,pages,bindings,[values],start+i,assets,choices,looks)
          const blob=await renderPageBlob(reader(assets),built.snapshot,built.snapshot.pageOrder[page],{type:'png',scale:Math.min(1,340/Math.max(source.meta.width,source.meta.height))})
          if(!live)return
          const src=URL.createObjectURL(blob);urls.push(src)
          setSamples(s=>[...s,{line,src,error:built.overflow.length?'Chữ tràn khung':undefined}])
        }catch(e){if(live)setSamples(s=>[...s,{line,error:message(e)}])}
      }
    }
    void renderSamples()
    return ()=>{live=false;urls.forEach(u=>URL.revokeObjectURL(u))}
  },[trial,mapped,table,loadingLibrary,loadingLooks,fields,photos,cache,pages,bindings,looks,start,page,source,choices])
  async function checkAll() {
    if (!table || !mapped || job.current || loadingLibrary || loadingLooks) return
    const controller=new AbortController()
    job.current=controller
    clearFeedback()
    setBusy('checking')
    setProgress(0)
    const found:RowProblem[]=[]
    const invalid=new Set(mapped.problems.map(p=>p.row))
    try {
      for (const [i,values] of mapped.values.entries()) {
        controller.signal.throwIfAborted()
        if (!invalid.has(i)) {
          try {
            const assets=await rowPhotos(values,fields,photos,cache)
            const result=prepareBatch(source,pages,bindings,[values],start+i,assets,choices,looks)
            if (result.overflow.length) found.push({row:i,field:'Văn bản',reason:'Chữ quá dài so với khung.'})
          } catch(e) { found.push({row:i,field:'Dữ liệu',reason:message(e)}) }
        }
        setProgress(i+1)
        if (i%8===0) await new Promise(resolve=>setTimeout(resolve,0))
      }
      controller.signal.throwIfAborted()
      setScanProblems(found)
      const errors=[...mapped.problems,...found].sort((a,b)=>a.row-b.row)
      if (errors.length) setRow(errors[0].row)
      setStatus('Đã kiểm tra '+rowCount+' bản · '+new Set(errors.map(e=>e.row)).size+' bản cần sửa.')
    } catch(e) {setStatus(controller.signal.aborted?'Đã hủy kiểm tra.':message(e))}
    finally {job.current=null;setBusy(null)}
  }

  async function run(toFolder=false) {
    if (!prepared || !mapped || !table || !valid || finished || job.current) return
    const controller = new AbortController()
    job.current = controller
    clearFeedback()
    setProgress(0)
    try {
      const rows=mapped.values, lines=table.lines
      const exportCache=output==='project'?new Map(cache):cache
      async function* generate(first=0,end=rows.length){
        for(let i=first;i<end;i++){
          const values=rows[i]
          controller.signal.throwIfAborted()
          let assets:Map<string,Asset>
          let result:ReturnType<typeof prepareBatch>
          try {
            assets=await rowPhotos(values,fields,photos,exportCache,output==='project'?Infinity:8)
            result=prepareBatch(source,pages,bindings,[values],start+i,assets,choices,looks)
            if(result.overflow.length)throw Error('Chữ quá dài. Hãy sửa nội dung hoặc khung chữ.')
          } catch(e) {
            if(controller.signal.aborted)throw e
            setRow(i)
            setScanProblems(previous=>[...previous.filter(p=>p.row!==i),{row:i,field:'Dữ liệu',reason:message(e)}])
            throw Error('Dòng '+lines[i]+' · '+message(e))
          }
          yield {snapshot:result.snapshot,doc:reader(assets),assets}
        }
      }
      if (output === 'project') {
        setBusy('saving')
        if(active)await persistDesignNow(doc)
        const assets=new Map(doc.assets.entries())
        const combined:DesignSnapshot={...prepared.snapshot,meta:{...prepared.snapshot.meta,title:source.meta.title+' · '+serial(start)+'–'+serial(start+rowCount-1),takiBatch:{start,pagesPerRow:pages.length}},pageOrder:[],pages:{},elements:{}}
        let done=0
        for await(const item of generate()){
          for(const asset of item.assets.values())assets.set(asset.id,asset)
          combined.pageOrder.push(...item.snapshot.pageOrder)
          Object.assign(combined.pages,item.snapshot.pages)
          Object.assign(combined.elements,item.snapshot.elements)
          setProgress(++done*pages.length)
          if(done%8===0)await new Promise(resolve=>setTimeout(resolve,0))
        }
        controller.signal.throwIfAborted()
        const id=await createIndependentDesign(combined,[...assets.values()])
        onCreated(id)
      } else {
        setBusy('exporting')
        if (toFolder && !folder.current) folder.current=await newBatchFolder()
        const destination=toFolder?folder.current:null
        const renderPart=(first:number,end:number)=>{
          setProgress(first*pages.length)
          setPartEnd(end*pages.length)
          const metadata={...source,meta:{...source.meta,takiBatch:{start:start+first,pagesPerRow:pages.length}}}
          return exportRows(metadata,(end-first)*pages.length,generate(first,end),output,controller.signal,
            n=>setProgress(first*pages.length+n),checked?.names?.slice(first,end),
            (blob,name)=>savePart(destination,blob,name,controller.signal))
        }
        if (split) {
          const saved=await exportParts({offset:completed,count:rowCount,limit:partSize,all:toFolder,
            signal:controller.signal,exportPart:renderPart,onSaved:(end,limit)=>{
              setCompleted(end)
              setPartSize(limit)
              setSuccess(end===rowCount)
              setStatus('Đã xuất '+end+'/'+rowCount+' bản'+(destination?' vào '+destination.name:'')+'.')
            }})
          if (!saved) setStatus('Đã hủy lưu. Có thể xuất lại phần này.')
        } else if (await renderPart(0,rowCount)) {
          setSuccess(true)
          setStatus('Đã xuất ' + total + ' trang · ' + serial(start) + '–' + serial(start + rowCount - 1))
        } else setStatus('Đã hủy lưu tệp.')
      }
    } catch (e) {
      if (controller.signal.aborted || (e instanceof DOMException && e.name==='AbortError')) setStatus('Đã hủy xuất. Danh sách vẫn ở đây để thử lại.')
      else setError(message(e))
    } finally {
      setBusy(null)
      job.current = null
    }
  }

  const extraText=extra.filter(f=>!f.kind)
  function fieldInput(field: Field) {
    if (!table) return null
    const {key, label, optional} = field
    const choice = choices[key]
    function update(patch: Partial<typeof choice>) {
      setChoices({...choices, [key]: {...choice, ...patch}})
      setAllowBlank(false)
      resetExport()
    }
    if (field.kind === 'look') {
      const selected=choice.column==='fixed'?'look:'+choice.value:choice.column
      return <div className="batch-field" key={key}>
        <label><span title={label}>{label}</span>
          <select aria-label={label} value={selected} onChange={e=>{
            const v=e.target.value
            update(v.startsWith('look:')?{column:'fixed',value:v.slice(5)}:{column:v,value:''})
          }}>
            <option value="">Giữ hiệu ứng của mẫu</option>
            <optgroup label="Theo cột dữ liệu">{table.headers.map(h=><option key={h} value={':'+h}>{h}</option>)}</optgroup>
            {savedLooks.items.length>0&&<optgroup label="Hiệu ứng của tôi">{savedLooks.items.map(look=>
              <option key={look.name} value={'look:'+look.name}>{look.name}</option>)}</optgroup>}
            <optgroup label="Hiệu ứng có sẵn">{builtInLooks.map(look=>
              <option key={look.name} value={'look:'+look.name}>{look.name}</option>)}</optgroup>
          </select>
        </label>
        {choice.column.startsWith(':')&&<small>{record?.[key]?.trim()||'Giữ hiệu ứng của mẫu'} · Điền tên hiệu ứng vào cột đã chọn. Ô trống giữ hiệu ứng của mẫu.</small>}
      </div>
    }
    const value = record?.[key]
    const format = choice.format??{}
    const setFormat=(patch:TextFormat)=>update({format:{...format,...patch}})
    return <div className="batch-field" key={key}>
      <label><span title={label}>{label}</span>
        <select aria-label={label} value={choice.column} onChange={e => update({column: e.target.value})}>
          {optional && <option value="">Giữ nguyên</option>}
          {table.headers.map(h => <option key={h} value={':' + h}>{h}</option>)}
          <option value="fixed">Giá trị chung</option>
        </select>
      </label>
      {choice.column === 'fixed' ? <input aria-label={'Giá trị chung · ' + label} value={choice.value} maxLength={500}
        placeholder="Nhập nội dung cho cả lô" onChange={e => update({value: e.target.value})}/> :
        choice.column && <span className="batch-value" title={value}>{value || 'Ô trống'}</span>}
      {field.kind==='image'&&choice.column&&<label>Vị trí cắt ảnh<select aria-label={'Vị trí cắt · '+label} value={choice.crop??'center'}
        onChange={e=>update({crop:e.target.value as CropPosition})}>
        {Object.entries(cropLabels).map(([key,name])=><option key={key} value={key}>{name}</option>)}
      </select></label>}
      {field.kind==='color'&&choice.column&&<small>Ví dụ #1756F5. Màu áp dụng cho các trang của bản ghi này.</small>}
      {!field.kind && choice.column && <details className="batch-transform"><summary>Định dạng · {label}</summary>
        <label>Kiểu chữ<select aria-label={'Kiểu chữ · '+label} value={format.casing??'original'}
          onChange={e=>setFormat({casing:e.target.value as TextFormat['casing']})}>
          <option value="original">Giữ nguyên</option><option value="upper">CHỮ HOA</option>
          <option value="lower">chữ thường</option><option value="title">Viết hoa đầu từ</option>
        </select></label>
        <div className="tk-pair"><label>Tiền tố<input aria-label={'Tiền tố · '+label} maxLength={120} value={format.prefix??''}
          onChange={e=>setFormat({prefix:e.target.value})}/></label>
        <label>Hậu tố<input aria-label={'Hậu tố · '+label} maxLength={120} value={format.suffix??''}
          onChange={e=>setFormat({suffix:e.target.value})}/></label></div>
        <label className="batch-blank"><input type="checkbox" checked={!!format.trim}
          onChange={e=>setFormat({trim:e.target.checked})}/>Bỏ khoảng trắng hai đầu</label>
        {choice.column==='fixed'&&<span className="batch-value">{value||'Ô trống'}</span>}
        <button onClick={()=>update({format:undefined})}>Xóa định dạng trường này</button>
      </details>}
    </div>
  }
  if(review&&table)return <Suspense fallback={<p>Đang mở đối chiếu…</p>}><ReviewOutput initialTable={table} close={()=>setReview(false)}/></Suspense>
  return <Modal wide title="Tạo hàng loạt" onClose={() => { if (!busy) onClose() }}>
    <div className="batch-workspace" onKeyDown={e => e.stopPropagation()}>
      <div className="batch-stage">
        <div className="batch-caption">
          <strong>{source.meta.title}</strong>
          <span>{source.meta.width} × {source.meta.height} px</span>
        </div>
        {rowInvalid&&table?<div className="batch-paper"><span role="status">Sửa dữ liệu ở dòng {table.lines[row]} để xem trước.</span></div>
          :waitingForPhoto?<div className="batch-paper"><span role="status">{photoError||libraryError?'Kiểm tra ảnh của dòng này.':'Đang đọc ảnh…'}</span></div>
          :<Preview doc={previewDoc} snapshot={view} page={viewId}/>}
        <div className="batch-pager">
          {table && <><button aria-label="Bản trước" disabled={row === 0 || !!busy} onClick={() => setRow(row - 1)}>‹</button>
            <select aria-label="Xem bản ghi" value={row} disabled={!!busy} onChange={e => setRow(Number(e.target.value))}>
              {table.rows.map((_, i) => <option key={i} value={i}>Bản {serial(start + i)} · Dòng {table.lines[i]}</option>)}
            </select>
            <button aria-label="Bản sau" disabled={row === rowCount - 1 || !!busy} onClick={() => setRow(row + 1)}>›</button></>}
          {pages.length > 1 && <select aria-label="Xem trang" value={page} onChange={e => setPage(+e.target.value)}>
            {pages.map((id, i) => <option key={id} value={i}>Trang {i + 1} / {pages.length}</option>)}
          </select>}
          {!table && pages.length === 1 && <span>Trang mẫu</span>}
        </div>
      </div>
      {!table ? <InputList draft={input} fields={fields} pageCount={active ? source.pageOrder.length : 0}
        onePage={onePage} onScope={single => { setOnePage(single); setPage(0) }} onReady={showMapping}/> :
      <fieldset className="batch-mapping" disabled={!!busy}>
        <div className="batch-summary"><strong>{rowCount} bản · {total} trang</strong>
          <button onClick={() => editInput()}>Sửa danh sách</button></div>
        <p title={input.name}>{input.name || 'Danh sách đã dán'} · {table.headers.length} cột</p>
        <ColumnAssistant fields={fields} headers={table.headers} choices={choices} apply={pairs=>{
          const next={...choices};for(const [key,h] of Object.entries(pairs))next[key]={...next[key],column:':'+h,value:''}
          setChoices(next);setAllowBlank(false);resetExport()
        }}/>
        <button disabled={!mapped||loadingLibrary||loadingLooks} aria-expanded={trial} onClick={()=>setTrial(!trial)}>{trial?'Đóng bản thử':'Chạy thử 3 dòng đầu'}</button>
        {trial&&<div className="batch-trials" aria-live="polite">{!samples.length?'Đang dựng bản thử…':samples.map(s=><figure key={s.line}>{s.src&&<img src={s.src} alt={'Bản thử dòng '+s.line}/>}<figcaption>Dòng {s.line} {s.error&&' · '+s.error}</figcaption></figure>)}</div>}
        <label>Số bắt đầu<input type="number" value={start || ''} min="1" max="999999" onChange={e => { setStart(Number(e.target.value)); resetExport() }}/></label>
        <div className="batch-column-title"><strong>Nội dung trên mẫu</strong><strong>Cột dữ liệu</strong></div>
        {!required.length && <p>Chọn cột cho từng lớp chữ cần thay. Các lớp còn lại giữ nguyên nội dung.</p>}
        {required.map(fieldInput)}
        {extra.filter(f=>f.kind).map(fieldInput)}
        {hasImageFields&&savedLooks.error&&<p role="alert">{savedLooks.error} <button onClick={()=>{resetExport();savedLooks.refresh()}}>Đọc lại hiệu ứng</button></p>}
        {extraText.length > 0 && (required.length ? <details><summary>Các lớp chữ khác ({extraText.length})</summary>{extraText.map(fieldInput)}</details> : extraText.map(fieldInput))}
        {hasImageFields&&<div>
          <label>Ảnh theo dữ liệu<input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={e=>{setFiles(Array.from(e.target.files??[]));resetExport()}}/></label>
          <label>Chọn thư mục ảnh<input type="file" multiple ref={el=>{el?.setAttribute('webkitdirectory','')}} onChange={e=>{setFiles(Array.from(e.target.files??[]));resetExport()}}/></label>
          <small>{files.length} tệp đã chọn cho lô này.</small>
          <label className="batch-blank"><input type="checkbox" checked={useLibrary} onChange={e=>changeLibrary(e.target.checked)}/>Dùng thêm ảnh trong kho Tải lên</label>
          {libraryEnabled&&<div className="batch-library">
            <small>{library?library.length+' ảnh trong kho':libraryError?'Chưa đọc được danh mục':'Đang đọc danh mục ảnh…'}</small>
            <button onClick={()=>changeLibrary(true)}>Cập nhật danh mục ảnh</button>
            {!!library?.length&&<button onClick={()=>void downloadUploadCatalog(library).catch(e=>setError(message(e)))}>Tải danh mục ảnh CSV</button>}
            <small>Điền tên ảnh hoặc mã ảnh từ danh mục vào Excel. Nếu cùng tên, tệp đã chọn cho lô được ưu tiên.</small>
          </div>}</div>}
        {output==='zip'&&<label>Tên tệp PNG<input placeholder="{MaHocVien}-{HoTen}" value={pattern} onChange={e=>{setPattern(e.target.value);resetExport()}}/></label>}
        {mapped && mapped.blanks > 0 && <label className="batch-blank"><input type="checkbox" checked={allowBlank}
          onChange={e => { setAllowBlank(e.target.checked); resetExport() }}/>Cho phép để trống {mapped.blanks} ô</label>}
        <div className="batch-checks">
          <RowEditor key={row} table={table} row={row} onApply={cells=>{
            if(cells.every((cell,i)=>cell===table.rows[row][i]))return
            const edited=editTableRow(table,row,cells,input.separator)
            setTable(edited.table)
            setInput({...input,raw:edited.raw,sourceLines:table.lines})
            if(row<completed) {
              resetExport()
              setStatus('Đã sửa bản thuộc phần đã xuất. Lượt xuất mới bắt đầu từ bản đầu.')
            } else {
              clearFeedback()
              setScanProblems(old=>old.filter(p=>p.row!==row))
            }
          }}/>
          <button disabled={loadingLibrary||loadingLooks||!mapped||!!mapped.issues.length||!!checked?.issue} onClick={checkAll}>Kiểm tra toàn bộ</button>
          {badRows.length>0 && <><label>Dòng cần sửa<select value={badRows.includes(row)?row:''} onChange={e=>setRow(+e.target.value)}>
            <option value="" disabled>Chọn trong {badRows.length} dòng</option>
            {badRows.map(i=><option key={i} value={i}>Dòng {table.lines[i]}</option>)}</select></label>
            <button onClick={async()=>{
              try { await download(new Blob([problemReport(table,problems)],{type:'text/csv;charset=utf-8'}),'TAKI-loi-du-lieu.csv') }
              catch(e){setError(message(e))}
            }}>Tải danh sách lỗi CSV</button></>}
        </div>
        {!!prepared?.overflow.length && <p role="alert">Chữ quá dài ở dòng {table.lines[row]}. Rút gọn nội dung hoặc nới rộng khung chữ.</p>}
        {!!prepared?.reduced.length && <button className="batch-note" onClick={() => setRow(row)}>
          Đã thu nhỏ chữ ở bản đang xem để vừa khung.</button>}
        {issue && <p role="alert">{issue}</p>}
        {output!=='project'&&<div className="batch-parts">
          <label className="batch-blank"><input type="checkbox" checked={split} onChange={e=>{resetExport();setPartSize(e.target.checked?50:0)}}/>Chia thành nhiều tệp</label>
          {split&&<><label>Số bản tối đa mỗi tệp<input type="number" min={1} max={1000} value={partSize}
            onChange={e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=1&&n<=1000){setPartSize(n);clearFeedback()}}}/></label>
            <p>{completed}/{rowCount} bản đã xuất{!finished?' · Phần kế tiếp '+serial(start+completed)+'–'+serial(start+Math.min(rowCount,completed+partSize)-1):''}</p>
            {completed>0&&<button onClick={resetExport}>Xuất lại từ đầu</button>}</>}
        </div>}
      </fieldset>}
    </div>
    {table && <div className="batch-footer"><button disabled={!!busy} onClick={()=>setReview(true)}>Đối chiếu tệp đã xuất</button>
      {busy ? <><progress max={busy==='checking'?rowCount:total} value={progress}/><span>{busy==='checking'?'Đang kiểm tra '+progress+' / '+rowCount:
        busy==='exporting' && progress===partEnd ? 'Đang đóng gói…' : 'Đang xuất '+progress+' / '+total}</span>
        <button onClick={() => job.current?.abort()}>{busy==='checking'?'Hủy kiểm tra':'Hủy xuất'}</button></> :
      <><div className="batch-result">
        {error ? <span role="alert">{error}</span> : <span role="status">{status || (valid ? rowCount + ' bản hợp lệ' : 'Kiểm tra cột dữ liệu')}</span>}
        {(success||finished) && <button onClick={() => editInput(true)}>Nhập lô tiếp theo</button>}
      </div>
      <select aria-label="Đầu ra" value={output} disabled={!!busy} onChange={e => { setOutput(e.target.value as Output); resetExport() }}>
        <option value="zip">Ảnh PNG · ZIP</option><option value="pdf">PDF nhiều trang</option><option value="project">Dự án chỉnh sửa được</option>
      </select>
      {split&&canSaveFolder()&&<button disabled={!valid||finished} onClick={()=>void run(true)}>{folder.current?'Tiếp tục lưu vào thư mục':'Lưu các phần vào thư mục'}</button>}
      <button className="tk-primary" disabled={!valid || finished || !!busy} onClick={() => void run()}>
        {busy ? 'Đang tạo…' : output === 'project' ? 'Tạo dự án mới' : split ? 'Tải phần tiếp theo' : output === 'pdf' ? 'Xuất PDF' : 'Xuất ZIP'}</button></>}
    </div>}
  </Modal>
}
