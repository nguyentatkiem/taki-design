import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {withCatalogModules} from './catalog-input.mjs'
import {execFileSync} from 'node:child_process'

const root=fileURLToPath(new URL('../',import.meta.url))
const upstream=path.join(root,'vendor/hycanvas')
const pin='e3852a72f6c51c387b0d41377e8952084834af8c'
const out=path.join(root,'apps/editor/pilot-public/hycanvas')
if(!fs.existsSync(path.join(upstream,'backend/internal/templates/seed.json')))
  execFileSync('git',['submodule','update','--init','--depth','1','--','vendor/hycanvas'],{cwd:root,stdio:'inherit'})
if(execFileSync('git',['rev-parse','HEAD'],{cwd:upstream,encoding:'utf8'}).trim()!==pin) throw Error('HyCanvas source revision mismatch')
fs.mkdirSync(path.join(out,'source'),{recursive:true})
for(const name of ['LICENSE','NOTICE','TRADEMARKS.md','THIRD_PARTY.md','COMMERCIAL.md'])
  fs.copyFileSync(path.join(upstream,name),path.join(out,'source',name+'.txt'))

const stockLicenses=execFileSync('git',['ls-tree','-r','--name-only',pin,'backend/internal/stock/library'],{cwd:upstream,encoding:'utf8'}).split('\n').filter(p=>p.endsWith('/LICENSE.txt'))
for(const file of stockLicenses){
  const text=execFileSync('git',['show',pin+':'+file],{cwd:upstream})
  fs.writeFileSync(path.join(out,'source',path.basename(path.dirname(file))+'-LICENSE.txt'),text)
}
fs.copyFileSync(fileURLToPath(import.meta.url),path.join(out,'source','adapter.mjs.txt'))
fs.copyFileSync(path.join(root,'apps/editor/src/taki/catalog.ts'),path.join(out,'source','catalog.ts.txt'))

const translations=JSON.parse(fs.readFileSync(path.join(root,'scripts/catalog/hycanvas.vi.json'),'utf8'))
fs.copyFileSync(path.join(root,'scripts/catalog/hycanvas.vi.json'),path.join(out,'source','hycanvas.vi.json'))
function translated(table,key){
  const value=translations[table][key]
  if(typeof value!=='string'||!value.trim())throw Error('Missing Vietnamese '+table+': '+key)
  return value
}

const round=n=>Number(n.toFixed(3))
function color(value){
  const c=value?.srgb
  if(!c)return 'transparent'
  return '#'+[c.r,c.g,c.b,...(c.a<1?[c.a]:[])].map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')
}
function paint(value){
  if(value?.type==='gradient')return {type:value.gradient==='radial'?'radial':'linear',angle:value.angle??0,
    stops:value.stops.map(s=>({offset:s.position,color:color(s.color)}))}
  return {type:'solid',color:color(value?.color)}
}
const identity={x:0,y:0,scale:1,angle:0}
function point(t,x,y){
  const a=t.angle*Math.PI/180
  return [t.x+t.scale*(x*Math.cos(a)-y*Math.sin(a)),t.y+t.scale*(x*Math.sin(a)+y*Math.cos(a))]
}
function flatten(n,parent=identity,alpha=1,groupId){
  const t=n.transform
  const [x,y]=point(parent,t.x,t.y)
  if(Math.abs(t.scaleX-t.scaleY)>1e-5)throw Error('Nonuniform scale in '+n.id)
  const m={x,y,scale:parent.scale*t.scaleX,angle:parent.angle+t.rotation}
  const opacity=round(alpha*n.opacity)
  if(n.type==='group')return n.children.flatMap(c=>flatten(c,m,opacity,groupId??n.id))
  let w=n.size.width*m.scale,h=n.size.height*m.scale
  const [cx,cy]=point(m,n.size.width/2,n.size.height/2)
  const base={id:n.id,x:round(cx-w/2),y:round(cy-h/2),w:round(w),h:round(h),rotation:m.angle,opacity,groupId,name:n.name}
  if(n.type==='text'){
    const paras=n.content,run=paras[0].runs[0],style=run.style,size=style.fontSize
    return [{...base,type:'text',text:paras.map(p=>p.runs.map(r=>r.text).join('')).join('\n'),fontFamily:style.fontFamily,
      fontSize:round(size*m.scale),fontWeight:style.axes?.wght??400,italic:style.fontStyle==='Italic',color:color(style.fill?.color),
      uppercase:style.case==='upper',align:paras[0].style.align,lineHeight:style.lineHeight?.value??1.2,letterSpacing:round((style.letterSpacing??0)*1000/size)}]
  }
  if(n.type==='chart')return [{...base,type:'chart',kind:n.chartType==='line'?'line':'column',labels:n.categories,series:n.series.map(s=>({...s,color:color(s.color)})),showLegend:n.style?.legend?.show,showValues:n.style?.valueLabels}]
  if(n.type==='frame')return [{...base,type:'image',name:n.name??'Khung ảnh'}]
  const fill=paint(n.fills?.[0]),stroke=n.stroke?{color:color(n.stroke.fill?.color),width:round(n.stroke.width*m.scale),dash:'solid'}:null
  if(n.type==='shape')return [{...base,type:'shape',shape:n.shape,fill,stroke,radius:round((n.cornerRadius?.topLeft??0)*m.scale)}]
  if(n.type!=='path')throw Error('Unsupported node '+n.type)
  const contours=[n,...(n.contours??[])].filter(c=>c.segments?.length)
  const coords=contours.flatMap(c=>c.segments.flatMap(s=>[s,s.cIn,s.cOut].filter(Boolean).map(p=>point(m,p.x,p.y))))
  const left=Math.min(...coords.map(p=>p[0])),top=Math.min(...coords.map(p=>p[1]))
  w=Math.max(0.01,Math.max(...coords.map(p=>p[0]))-left)
  h=Math.max(0.01,Math.max(...coords.map(p=>p[1]))-top)
  const xy=p=>{const [px,py]=point(m,p.x,p.y);return round(px-left)+' '+round(py-top)}
  const d=contours.map(c=>{
    const s=c.segments,edge=(a,b)=>a.cOut||b.cIn?'C'+xy(a.cOut??a)+' '+xy(b.cIn??b)+' '+xy(b):'L'+xy(b)
    let v='M'+xy(s[0])
    for(let i=1;i<s.length;i++)v+=edge(s[i-1],s[i])
    if(c.closed)v+=edge(s.at(-1),s[0])+'Z'
    return v
  }).join('')
  return [{...base,x:round(left),y:round(top),w:round(w),h:round(h),rotation:0,type:'shape',shape:'path',path:d,w0:round(w),h0:round(h),fill,stroke}]
}

const seed=JSON.parse(fs.readFileSync(path.join(upstream,'backend/internal/templates/seed.json')))
// Use the same native factories as the editor so previews, inserts and MCP read identical packs.
const factories=await withCatalogModules(vite=>vite.ssrLoadModule('/src/doc/factory.ts'))
const groups={business:'Kinh doanh',education:'Giáo dục',events:'Sự kiện',food:'Ẩm thực',marketing:'Marketing',personal:'Cá nhân',presentations:'Trình chiếu',print:'Ấn phẩm in',quotes:'Trích dẫn',social:'Mạng xã hội'}
const industries={business:'business',education:'education',events:'events',food:'food',marketing:'business',personal:'community'}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const cards=[],quick={}
const packs=path.join(out,'packs')
fs.mkdirSync(packs,{recursive:true})
function nativeLayer(node){
  if(node.type==='text')return factories.makeText(node)
  if(node.type==='shape')return factories.makeShape(node.shape,node)
  if(node.type==='image')return factories.makeImage(node)
  if(node.type==='chart')return factories.makeChart(node.kind,node)
  throw Error('Unsupported layer '+node.type)
}
for(const {template,file} of seed){
  const {id,title,categories,tags,style,format}=template
  const key='hycanvas:'+id, name=translated('titles',id)
  const fieldSpecs=new Map(template.fillableFields.map((f,i)=>[f.nodeId,{key:'q_hc_'+sha(id).slice(0,12)+'_'+i,label:translated('labels',f.label)}]))
  const defaults=[]
  const pages=file.pages.map(p=>({
    name:p.name,background:paint(p.background),elements:p.children.flatMap(n=>flatten(n)).map(node=>{
      const field=fieldSpecs.get(node.id)
      if(field){
        node.name=field.label
        if(node.type==='text'){
          node.takiPattern='{{'+field.key+'}}'
          defaults.push({...field,value:node.text,source:node.text})
        }
      }
      return nativeLayer(node)
    })
  }))
  const group=groups[categories[0]]
  const definition={id:key,name,category:group,width:format.width,height:format.height,pages}
  const payload=JSON.stringify({base:definition}),pack=sha(payload)
  fs.writeFileSync(path.join(packs,pack+'.json'),payload)
  fs.copyFileSync(path.join(upstream,'scripts/templates',id+'.json'),path.join(out,'source',id+'.json'))
  quick[key]=defaults
  cards.push({key,name,original:title,slug:id,group,w:format.width,h:format.height,pages:pages.length,
    layers:pages.reduce((n,p)=>n+p.elements.length,0),fields:defaults.map(f=>f.key),pack,
    industries:[...new Set(categories.map(c=>industries[c]).filter(Boolean))],
    tags:[...categories.flatMap(c=>[c,groups[c]]),...tags,...style.styleTags]})
}
if(cards.length!==140||cards.reduce((n,t)=>n+t.pages,0)!==538||cards.reduce((n,t)=>n+t.fields.length,0)!==919)throw Error('Unexpected HyCanvas catalog')
const target=path.join(root,'apps/editor/src/taki/generated')
fs.mkdirSync(target,{recursive:true})
fs.writeFileSync(path.join(target,'hycanvas.json'),JSON.stringify({cards,quick}))
const currentPacks=new Set(cards.map(c=>c.pack+'.json'))
for(const file of fs.readdirSync(packs))if(!currentPacks.has(file)&&/^[0-9a-f]{64}\.json$/.test(file))fs.unlinkSync(path.join(packs,file))
// Remove files produced by the 2.3 gallery when upgrading an existing checkout.
for(const card of cards)for(const suffix of ['.json','.cover.json'])fs.rmSync(path.join(out,card.slug+suffix),{force:true})
fs.rmSync(path.join(out,'catalog.json'),{force:true})
fs.rmSync(path.join(out,'source','HyCanvas.tsx.txt'),{force:true})
console.log('HyCanvas: 140 templates, 538 pages, 919 editable fields')
