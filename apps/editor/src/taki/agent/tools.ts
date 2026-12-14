import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {z} from 'zod'
import {buildDesign,startDesign} from '../../../../../mcp/recipe'
import {DesignDoc} from '../../doc/design'
import {writeTavlaFile} from '../../export/tavlaFile'
import {textFitsBox,fitInBox} from '../../canvas/tidy'
import {catalog,fieldLabel,initialValues,loadPack,buildCard,validateCardFields,type Card,type Style} from '../catalog'
import {emptyFilters,findCards,coverUrl} from '../browse'

const styleSchema=z.enum(['base','aurora','ink']).default('base')
const templateId=z.string().min(1).max(180).describe('Exact TAKI template key returned by search_templates.')
const byKey=new Map(catalog.map(card=>[card.key,card]))
function findCard(id:string){const c=byKey.get(id);if(!c)throw Error('Mã mẫu không tồn tại. Hãy dùng search_templates.');return c}
async function definition(c:Card,style:Style){
  const pack=await loadPack(c),def=pack[style]
  if(!def)throw Error('Kiểu phối không có cho mẫu này.')
  return def
}
function info(c:Card){return {id:c.key,name:c.name,group:c.group,width:c.w,height:c.h,pages:c.pages,styles:c.key.startsWith('cv:')?['base','aurora','ink']:['base']}}
const textResult=(value:unknown)=>({content:[{type:'text' as const,text:JSON.stringify(value)}]})
type Save=(blob:Blob,title:string,signal:AbortSignal)=>Promise<{path:string;uri:string}>
const edits=z.array(z.object({id:z.string().regex(/^p[1-9]\d*-e[1-9]\d*$/),text:z.string().trim().min(1).max(2000)}).strict()).max(150)
const fields=z.record(z.string().max(80),z.string().trim().min(1).max(500))
export function localServer(save:Save){
  const server=new McpServer({name:'taki-design',version:'2.11.0'},{instructions:'Search the local TAKI catalogue, inspect a template, then create a fresh editable project. Report its local path. Use field keys for bound text and layer IDs for fixed copy.'})
  server.registerTool('search_templates',{
    title:'Tìm mẫu TAKI',description:'Search the local design catalogue in Vietnamese or English. Empty query lists the catalogue. Results are paginated.',
    inputSchema:{query:z.string().max(200).default(''),source:z.enum(['vn','ot','cv','hycanvas']).optional(),offset:z.number().int().min(0).max(catalog.length).default(0),limit:z.number().int().min(1).max(30).default(8)},
    annotations:{readOnlyHint:true,openWorldHint:false}
  },({query,source,offset,limit})=>{
    const filters=emptyFilters();if(source)filters.source=[source]
    const matches=findCards(query,'',filters)
    return textResult({total:matches.length,offset,templates:matches.slice(offset,offset+limit).map(info)})
  })
  server.registerTool('get_template',{
    title:'Xem mẫu và trường điền',description:'Inspect a template style, its field keys, sample values and editable text layer IDs. Optionally include its local cover image.',
    inputSchema:{templateId,style:styleSchema,preview:z.boolean().default(false)},
    annotations:{readOnlyHint:true,openWorldHint:false}
  },async ({templateId:id,style,preview})=>{
    const card=findCard(id),def=await definition(card,style),defaults=initialValues(card)
    const design=startDesign({v:1,start:{template:def.id},ops:[]},{template:def})
    const result=textResult({...info(card),style,fields:card.fields.map(key=>({key,label:fieldLabel(card,key),sample:defaults[key]})),
      pages:design.pages.map(p=>({id:p.id,name:p.name,textLayers:p.elements.flatMap(e=>e.type==='text'?[{id:e.id,text:e.text,pattern:e.takiPattern??null}]:[])}))})
    if(!preview)return result
    const res=await fetch(coverUrl(card,style))
    if(!res.ok)throw Error('Thiếu ảnh bìa mẫu.')
    const blob=await res.blob()
    const data=await new Promise<string>((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>fail(Error('Không đọc được ảnh bìa.'));r.readAsDataURL(blob)})
    return {content:[...result.content,{type:'image' as const,mimeType:'image/webp',data}]}
  })
  server.registerTool('create_design',{
    title:'Tạo tệp thiết kế TAKI',description:'Create a new editable .takidesign file in the local TAKI Agent output folder. Omitted fields retain their sample values. Only unbound text layers can be changed with textEdits.',
    inputSchema:{templateId,style:styleSchema,title:z.string().trim().min(1).max(150),fields:fields.default({}),textEdits:edits.default([])},
    annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false}
  },async ({templateId:id,style,title,fields:values,textEdits},extra)=>{
    const card=findCard(id),def=await definition(card,style)
    for(const key of Object.keys(values))if(!card.fields.includes(key))throw Error('Trường không thuộc mẫu: '+key)
    const defaults=initialValues(card),filled={...defaults,...values}
    validateCardFields(card,filled)
    const ops=textEdits.map(e=>({op:'set_text' as const,id:e.id,text:e.text,fit:'none' as const}))
    const draft=buildDesign({v:1,start:{template:def.id},ops},{template:def})
    const replacements=new Map(textEdits.map(e=>[e.id,e.text]))
    if(replacements.size!==textEdits.length)throw Error('Có lớp chữ bị sửa hai lần.')
    for(const p of draft.pages)for(const e of p.elements){
      if(replacements.has(e.id)&&e.type==='text'&&e.takiPattern)throw Error('Lớp '+e.id+' dùng biến. Hãy điền fields theo get_template.')
    }
    extra.signal.throwIfAborted()
    const built=await buildCard(card,style,filled),s=built.snapshot
    s.meta.title=title
    const warnings:string[]=[], resetInlineFormatting:string[]=[]
    draft.pages.forEach((page,pi)=>page.elements.forEach((layer,li)=>{
      const el=s.elements[s.pages[s.pageOrder[pi]].elementIds[li]]
      if(el.type!=='text'||layer.type!=='text')return
      if(replacements.has(layer.id)&&layer.text!==el.text){
        if(el.runs?.length)resetInlineFormatting.push(layer.id)
        el.text=layer.text;delete el.runs
        el.fontSize=fitInBox(el,true)
      }
      if((replacements.has(layer.id)||el.takiPattern)&&!textFitsBox(el,true))warnings.push(layer.id)
    }))
    const doc=new DesignDoc()
    try{
      doc.load(s,built.assets)
      const blob=await writeTavlaFile(doc);extra.signal.throwIfAborted()
      const file=await save(blob,title,extra.signal)
      return textResult({...file,title,templateId:id,style,pages:s.pageOrder.length,bytes:blob.size,
        sampleFields:card.fields.filter(k=>!Object.hasOwn(values,k)),checkTextFit:warnings,resetInlineFormatting})
    }finally{doc.destroy()}
  })
  return server
}
