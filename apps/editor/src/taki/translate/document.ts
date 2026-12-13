import type { DesignSnapshot, Element, TableElement, TextElement } from '../../doc/types'
import { tableTracks } from '../../doc/table-tracks'
import { textFitsBox } from '../../canvas/tidy'
import { hasWords, keepsData, protectedRanges, variable } from './language'

export interface Entry {
  key:string; id:string; page:string; pageIndex:number; label:string; source:string
  kind:'text'|'pattern'|'cell'|'chartTitle'|'chartLabel'|'series'; a:number; b:number
}
export interface Draft {text:string; checked:boolean; origin:'catalog'|'browser'|'user'|'missing'}
type Choices = Record<string,Draft>
const simpleField = /^\{\{\s*([\w.-]+)\s*\}\}$/

// Read a field pattern back against its displayed value. Ambiguous matches
// are left alone, since the original field values cannot safely be inferred.
function boundValues(pattern:string,display:string) {
  const fields=[...pattern.matchAll(variable)], result=new Map<string,string>()
  let at=0, offset=0
  for (let i=0;i<fields.length;i++) {
    const field=fields[i], before=pattern.slice(offset,field.index)
    if (!display.startsWith(before,at)) return null
    at+=before.length;offset=field.index!+field[0].length
    const next=pattern.slice(offset,fields[i+1]?.index)
    if (!next && i+1<fields.length) return null
    let end=display.length
    if(next){
      end=i===fields.length-1 ? display.length-next.length : display.indexOf(next,at)
      if(end<at || !display.startsWith(next,end))return null
      if(i+1<fields.length && display.indexOf(next,end+next.length)!==-1)return null
    }
    const value=display.slice(at,end), name=field[0].slice(2,-2).trim()
    if(result.has(name)&&result.get(name)!==value)return null
    result.set(name,value);at=end
  }
  return display.slice(at)===pattern.slice(offset)?result:null
}

// Canvix TranslateDialog collects editable text and table cells across pages.
// TAKI stores grouped children as ordinary IDs in DesignDoc's page order.
export function collectEntries(s:DesignSnapshot, pages:string[]) {
  const out:Entry[]=[]
  for(const page of pages){
    const pageIndex=s.pageOrder.indexOf(page)+1
    for(const id of s.pages[page]?.elementIds??[]){
      const el=s.elements[id]
      if(!el || el.locked || el.hidden)continue
      function add(kind:Entry['kind'],a:number,b:number,source:string,label:string){
        if(source && hasWords(source))out.push({key:JSON.stringify([id,kind,a,b]),id,page,pageIndex,kind,a,b,source,label})
      }
      if(el.type==='text'){
        const pattern=el.takiPattern
        const pure=pattern?.match(simpleField)
        if(pure && !/^q_/i.test(pure[1]))continue
        if(pattern && !pure && [...pattern.matchAll(variable)].length){
          if(!el.runs?.length && boundValues(pattern,el.text))add('pattern',0,0,pattern,el.name||'Lớp chữ có biến')
          continue
        }
        const bounds=new Set([0,el.text.length])
        for(const run of el.runs??[])for(const n of [run.start,run.end])if(n>0&&n<el.text.length)bounds.add(n)
        // A style boundary can fall inside a URL or field name. Isolate its
        // complete token so neither half is offered to the translation engine.
        const splitTokens=el.runs?.length ? protectedRanges(el.text).filter(t=>[...bounds].some(n=>n>t.start&&n<t.end)) : []
        for(const t of splitTokens){bounds.add(t.start);bounds.add(t.end)}
        const edges=[...bounds].sort((a,b)=>a-b)
        for(let i=1;i<edges.length;i++){
          if(splitTokens.some(t=>edges[i-1]>=t.start&&edges[i]<=t.end))continue
          add('text',edges[i-1],edges[i],el.text.slice(edges[i-1],edges[i]),el.name||(edges.length>2?'Đoạn có định dạng':'Lớp chữ'))
        }
      }else if(el.type==='table'){
        el.cells.forEach((line,r)=>line.forEach((v,c)=>add('cell',r,c,v,`Ô bảng · hàng ${r+1}, cột ${c+1}`)))
      }else if(el.type==='chart'){
        if(el.title)add('chartTitle',0,0,el.title,'Tiêu đề biểu đồ')
        if(!el.sourceTableId){
          el.labels.forEach((v,i)=>add('chartLabel',i,0,v,'Nhãn biểu đồ'))
          el.series.forEach((v,i)=>add('series',i,0,v.name,'Tên chuỗi số liệu'))
        }
      }
    }
  }
  return out
}

let meter:CanvasRenderingContext2D|null=null
function cellOverflows(el:TableElement,r:number,c:number,value:string){
  const column=tableTracks(el.cols,el.w,el.columnWidths)[c], row=tableTracks(el.rows,el.h,el.rowHeights)[r]
  if(!column||!row)return true
  meter??=document.createElement('canvas').getContext('2d')
  const lines=value.split('\n')
  if(!meter)return true
  meter.font=`${r===0?600:400} ${el.fontSize}px "${el.fontFamily}", sans-serif`
  return (1+(lines.length-1)*1.1)*el.fontSize>row.size+1 ||
    lines.some(line=>meter!.measureText(line).width>column.size-Math.min(16,column.size*.1))
}

export function makeChanges(snapshot:DesignSnapshot,entries:Entry[],drafts:Choices){
  const groups=new Map<string,Entry[]>(), warnings=new Set<string>(), invalid=new Set<string>()
  const patches:Record<string,Partial<Element>>=Object.create(null)
  let count=0
  for(const e of entries){
    const d=drafts[e.key]
    if(!d?.checked||d.text===e.source)continue
    if(!d.text.trim() || !keepsData(e.source,d.text)){invalid.add(e.key);continue}
    const group=groups.get(e.id)??[];group.push(e);groups.set(e.id,group);count++
  }
  for(const [id,group] of groups){
    const el=snapshot.elements[id]
    const value=(e:Entry)=>drafts[e.key].text
    if(el.type==='text'){
      const first=group[0], patch:Partial<TextElement>={}
      if(first.kind==='pattern'){
        const values=boundValues(first.source,el.text)
        if(!values){invalid.add(first.key);continue}
        patch.takiPattern=value(first)
        patch.text=patch.takiPattern.replace(variable,token=>values.get(token.slice(2,-2).trim())??token)
      }else{
        const sorted=group.slice().sort((a,b)=>a.a-b.a)
        let cursor=0, text=''
        for(const e of sorted){text+=el.text.slice(cursor,e.a)+value(e);cursor=e.b}
        patch.text=text+el.text.slice(cursor)
        if(el.takiPattern!==undefined)patch.takiPattern=el.takiPattern
        if(el.runs?.length){
          const remap=(at:number)=>at+sorted.reduce((delta,e)=>delta+(e.b<=at?value(e).length-(e.b-e.a):0),0)
          patch.runs=el.runs.map(run=>({...run,start:remap(run.start),end:remap(run.end)}))
        }
      }
      if(!keepsData(el.text,patch.text)){group.forEach(e=>invalid.add(e.key));continue}
      if(!textFitsBox({...el,...patch},true))group.forEach(e=>warnings.add(e.key))
      patches[id]=patch
    }else if(el.type==='table'){
      const cells=el.cells.map(row=>row.slice())
      for(const e of group){cells[e.a][e.b]=value(e);if(cellOverflows(el,e.a,e.b,value(e)))warnings.add(e.key)}
      patches[id]={cells}
    }else if(el.type==='chart'){
      const patch:Partial<typeof el>={}
      for(const e of group){
        if(e.kind==='chartTitle')patch.title=value(e)
        if(e.kind==='chartLabel'){patch.labels??=[...el.labels];patch.labels[e.a]=value(e)}
        if(e.kind==='series'){patch.series??=[...el.series];patch.series[e.a]={...el.series[e.a],name:value(e)}}
      }
      patches[id]=patch
    }
  }
  return {patches,warnings,invalid,count}
}
