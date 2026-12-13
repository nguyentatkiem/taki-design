import {useMemo,useState} from 'react'
import {useEditor} from '../editor/Editor'
import {sourceNames} from './catalog-index'
import {findCards,coverUrl,emptyFilters} from './browse'
import {type Card} from './catalog'
import {TemplateDetail} from './TemplateDetail'
import {insertPages} from './insert-pages'

export function CatalogPanel(){
  const editor=useEditor()
  const [query,setQuery]=useState(''), [limit,setLimit]=useState(24)
  const [card,setCard]=useState<Card|null>(null)
  const [source,setSource]=useState('')
  const matches=useMemo(()=>findCards(query,'',{...emptyFilters(),source:source?[source]:[]}),[query,source])
  return <>
    <label>Tìm mẫu<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}}/></label>
    <label>Nguồn mẫu<select aria-label="Nguồn mẫu để chèn" value={source} onChange={e=>{setSource(e.target.value);setLimit(24)}}>
      <option value="">Tất cả nguồn</option>{Object.entries(sourceNames).map(([key,name])=><option key={key} value={key}>{name}</option>)}
    </select></label>
    <p aria-live="polite">{matches.length} mẫu</p>
    <div className="tk-insert-grid">{matches.slice(0,limit).map(c=><button key={c.key} title={c.name} onClick={()=>setCard(c)}>
      <img alt="" loading="lazy" src={coverUrl(c)}/><span>{c.name}</span></button>)}</div>
    {matches.length>limit&&<button onClick={()=>setLimit(limit+24)}>Xem thêm mẫu</button>}
    {card&&<TemplateDetail key={card.key} card={card} onRelated={setCard} onClose={()=>setCard(null)}
      onCreate={id=>{location.hash='/d/'+id}} onInsert={async(build)=>{
        const target=editor.state.activePageId
        if(!target)throw Error('Hãy chọn trang đích.')
        const {snapshot,assets}=await build()
        const count=insertPages(editor,snapshot,assets,target)
        setCard(null)
        editor.toast('Đã chèn '+count+' trang từ mẫu')
      }}/>}
  </>
}
