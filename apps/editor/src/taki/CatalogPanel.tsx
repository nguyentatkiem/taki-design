import {useMemo,useState} from 'react'
import {useEditor} from '../editor/Editor'
import {findCards,coverUrl} from './browse'
import {type Card} from './catalog'
import {TemplateDetail} from './TemplateDetail'
import {insertPages} from './insert-pages'

export function CatalogPanel(){
  const editor=useEditor()
  const [query,setQuery]=useState(''), [limit,setLimit]=useState(24)
  const [card,setCard]=useState<Card|null>(null)
  const matches=useMemo(()=>findCards(query),[query])
  return <>
    <label>Tìm mẫu<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}}/></label>
    <p>{matches.length} mẫu</p>
    <div className="tk-insert-grid">{matches.slice(0,limit).map(c=><button key={c.key} title={c.name} onClick={()=>setCard(c)}>
      <img alt="" loading="lazy" src={coverUrl(c)}/><span>{c.name}</span></button>)}</div>
    {matches.length>limit&&<button onClick={()=>setLimit(limit+24)}>Xem thêm mẫu</button>}
    {card&&<TemplateDetail key={card.key} card={card} onRelated={setCard} onClose={()=>setCard(null)}
      onCreate={id=>{location.hash='/d/'+id}} onInsert={async(build,page)=>{
        const target=editor.state.activePageId
        if(!target)throw Error('Hãy chọn trang đích.')
        const {snapshot,assets}=await build()
        const count=insertPages(editor,snapshot,assets,target,page)
        setCard(null)
        editor.toast('Đã chèn '+count+' trang từ mẫu')
      }}/>}
  </>
}
