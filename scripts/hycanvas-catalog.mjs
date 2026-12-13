import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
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
fs.copyFileSync(path.join(root,'apps/editor/src/taki/HyCanvas.tsx'),path.join(out,'source','HyCanvas.tsx.txt'))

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
const catalog=[]
for(const {template,file} of seed){
  const {id,title,categories,tags,style,format}=template
  const pages=file.pages.map(p=>({name:p.name,background:paint(p.background),layers:p.children.flatMap(n=>flatten(n))}))
  const names=new Map(template.fillableFields.map(f=>[f.nodeId,f.label]))
  for(const p of pages)for(const n of p.layers)if(names.has(n.id)){
    n.name=names.get(n.id)
    if(n.type==='text'){
      const key='field_'+template.fillableFields.findIndex(f=>f.nodeId===n.id)
      n.takiPattern='{{'+key+'}}'
    }
  }
  const item={id,title,categories,tags:[...tags,...style.styleTags],width:format.width,height:format.height,count:pages.length}
  fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(pages))
  fs.writeFileSync(path.join(out,id+'.cover.json'),JSON.stringify(pages[0]))
  fs.copyFileSync(path.join(upstream,'scripts/templates',id+'.json'),path.join(out,'source',id+'.json'))
  catalog.push(item)
}
if(catalog.length!==140||catalog.reduce((n,t)=>n+t.count,0)!==538)throw Error('Unexpected HyCanvas catalog')
fs.writeFileSync(path.join(out,'catalog.json'),JSON.stringify(catalog))
console.log('HyCanvas: 140 templates, 538 pages')
