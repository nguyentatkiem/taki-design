import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomBytes,randomUUID,createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import * as Y from 'yjs'
import {encodePortable,readTavlaFile} from '../apps/editor/src/export/portable.ts'

const site=fileURLToPath(new URL('../dist/app/',import.meta.url))
const data=path.resolve(process.env.TAKI_TEAM_DATA||path.join(os.homedir(),'.taki-design-team'))
const limit=64*1024*1024
const hash=v=>createHash('sha256').update(v).digest('hex')
const key=()=>randomBytes(32).toString('hex')
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})}
fs.mkdirSync(data,{recursive:true,mode:0o700})
function atomic(name,bytes){
  const target=path.join(data,name),tmp=target+'.'+randomUUID()+'.tmp'
  try{fs.writeFileSync(tmp,bytes,{mode:0o600});fs.renameSync(tmp,target)}
  finally{fs.rmSync(tmp,{force:true})}
}
const indexPath=path.join(data,'workspace.json'),ownerPath=path.join(data,'owner.key')
if(!fs.existsSync(ownerPath))fs.writeFileSync(ownerPath,key(),{flag:'wx',mode:0o600})
const ownerKey=fs.readFileSync(ownerPath,'utf8').trim()
let state=fs.existsSync(indexPath)?JSON.parse(fs.readFileSync(indexPath)): {members:{},rooms:{}}
const commit=next=>{atomic('workspace.json',JSON.stringify(next));state=next}
const owner={id:'owner',name:'Chủ nhóm',role:'owner'}
function principal(req){
  const token=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if(!token)fail(401,'Mở liên kết mời để vào nhóm.')
  const digest=hash(token),member=digest===hash(ownerKey)?owner:state.members[digest]
  if(!member)fail(401,'Liên kết đã bị thu hồi hoặc không hợp lệ.')
  return member
}
function requireRole(member,roles){if(!roles.includes(member.role))fail(403,'Vai trò hiện tại không có quyền thực hiện thao tác này.')}
function json(res,data,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
async function body(req,max){
  const chunks=[];let size=0
  for await(const chunk of req){size+=chunk.length;if(size>max)fail(413,'Tệp vượt giới hạn cho phép.');chunks.push(chunk)}
  return Buffer.concat(chunks)
}
const archive=(id,rev)=>path.join(data,id+'-'+rev+'.takidesign')
function decode(bytes){try{const p=readTavlaFile(bytes);if(p)return p}catch{}fail(400,'Tệp thiết kế không hợp lệ.')}
async function merge(original,bytes,newRoomId){
  const doc=new Y.Doc()
  try{
    const media=new Map()
    if(original){
      const prev=decode(original);Y.applyUpdate(doc,prev.update)
      for(const m of prev.media)media.set(m.id,m.blob)
    }
    const incoming=decode(bytes)
    let changed=false;doc.on('update',()=>{changed=true})
    Y.applyUpdate(doc,incoming.update)
    if(newRoomId)doc.getMap('meta').set('id',newRoomId)
    const meta=doc.getMap('meta').toJSON(),pages=doc.getMap('pages').toJSON(),order=doc.getArray('pageOrder').toArray()
    if(!meta.id||typeof meta.title!=='string'||!(meta.width>0&&meta.width<=15000&&meta.height>0&&meta.height<=15000)||!order.length||order.length>250||order.some(id=>!pages[id]))fail(400,'Thiếu trang hoặc kích thước thiết kế không hợp lệ.')
    for(const m of incoming.media){
      const prev=media.get(m.id)
      if(prev&&(prev.size!==m.blob.size||!Buffer.from(await prev.arrayBuffer()).equals(Buffer.from(await m.blob.arrayBuffer()))))fail(409,'Hai tệp phương tiện trùng mã.')
      media.set(m.id,m.blob)
    }
    const refs=new Set([...Object.values(doc.getMap('elements').toJSON()).filter(e=>e.type==='video'),...Object.values(pages).flatMap(p=>p.audioTracks??[]),...(meta.soundtrack?[meta.soundtrack]:[])].map(e=>e.mediaId))
    const blobs=[...refs].map(id=>({id,blob:media.get(id)||fail(400,'Thiếu tệp phương tiện của thiết kế.')}))
    const packed=encodePortable(Y.encodeStateAsUpdate(doc),blobs)
    if(packed.size>limit)fail(413,'Dự án nhóm vượt 64 MiB.')
    return {bytes:Buffer.from(await packed.arrayBuffer()),title:meta.title,changed}
  }catch(e){if(e.status)throw e;fail(400,'Không đọc được nội dung thiết kế.')}finally{doc.destroy()}
}
async function api(req,res,url,bytes){
  const me=principal(req),parts=url.pathname.slice('/api/team'.length).split('/').filter(Boolean),[kind,id,action]=parts
  const method=req.method
  const readJson=()=>{try{return JSON.parse(bytes)}catch{fail(400,'Dữ liệu không hợp lệ.')}}
  if(!kind&&method==='GET')return json(res,{me,rooms:Object.values(state.rooms),members:me.role==='owner'?Object.values(state.members):[]})
  const next=structuredClone(state)
  if(kind==='members'){
    requireRole(me,['owner'])
    if(method==='POST'&&!id){
      const {role,name}=readJson()
      if(!['viewer','editor'].includes(role)||typeof name!=='string'||!name.trim()||name.length>80)fail(400,'Điền tên thành viên và chọn vai trò.')
      const token=key(),member={id:randomUUID(),role,name:name.trim()}
      next.members[hash(token)]=member;commit(next);return json(res,{token,member},201)
    }
    if(method==='DELETE'&&id){
      const entry=Object.entries(next.members).find(([,m])=>m.id===id)
      if(!entry)fail(404,'Không tìm thấy thành viên.')
      delete next.members[entry[0]];commit(next);return json(res,{ok:true})
    }
  }
  if(kind!=='rooms')fail(404,'Không tìm thấy.')
  if(method==='POST'&&!id){
    requireRole(me,['owner','editor'])
    const id=randomUUID(),merged=await merge(null,bytes,id),room={id,title:merged.title,rev:1,submitted:0,approved:0}
    atomic(path.basename(archive(room.id,1)),merged.bytes);next.rooms[room.id]=room;commit(next);return json(res,room,201)
  }
  const room=next.rooms[id]
  if(!room||!Object.hasOwn(next.rooms,id))fail(404,'Không tìm thấy thiết kế nhóm.')
  if(method==='GET'&&(action==='file'||action==='approved')){
    const rev=action==='approved'?room.approved:room.rev
    if(!rev)fail(404,'Mẫu chưa được duyệt.')
    res.setHeader('X-Revision',String(rev))
    if(Number(url.searchParams.get('since'))===rev){res.writeHead(204);return res.end()}
    const fd=fs.openSync(archive(id,rev),'r')
    res.writeHead(200,{'Content-Type':'application/x-opentempl'});return fs.createReadStream(null,{fd}).on('error',()=>res.destroy()).pipe(res)
  }
  if(method==='PUT'&&action==='file'){
    requireRole(me,['owner','editor'])
    const prev=room.rev,merged=await merge(fs.readFileSync(archive(id,prev)),bytes)
    if(merged.changed){
      room.rev++;room.title=merged.title;room.submitted=0
      atomic(path.basename(archive(id,room.rev)),merged.bytes);commit(next)
      if(prev!==room.approved)fs.rmSync(archive(id,prev),{force:true})
    }
    return json(res,room)
  }
  if(method==='POST'&&['submit','approve','return'].includes(action)){
    requireRole(me,action==='submit'?['owner','editor']:['owner'])
    if(readJson().rev!==room.rev)fail(409,'Bản nháp đã thay đổi. Hãy xem lại phiên bản mới.')
    if(action!=='submit'&&room.submitted!==room.rev)fail(409,'Phiên bản này chưa được gửi duyệt.')
    if(action==='submit')room.submitted=room.rev
    else {if(action==='approve')room.approved=room.rev;room.submitted=0}
    commit(next);return json(res,room)
  }
  fail(404,'Không tìm thấy.')
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.wasm':'application/wasm','.woff2':'font/woff2','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.txt':'text/plain','.gz':'application/gzip','.ico':'image/x-icon'}
let mutations=Promise.resolve()
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost')
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer')
    if(url.pathname==='/api/team'||url.pathname.startsWith('/api/team/')){
      res.setHeader('Cache-Control','no-store')
      const member=principal(req)
      if(req.method==='GET')return await api(req,res,url,null)
      requireRole(member,['owner','editor'])
      const bytes=await body(req,url.pathname.endsWith('/file')||url.pathname==='/api/team/rooms'?limit:4096)
      const op=mutations.then(()=>api(req,res,url,bytes));mutations=op.catch(()=>{});return await op
    }
    if(req.method!=='GET'&&req.method!=='HEAD')fail(405,'Chỉ đọc.')
    const file=path.resolve(site,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname))
    if(!file.startsWith(path.resolve(site)+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())fail(404,'Không tìm thấy tệp. Hãy chạy npm run build.')
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream')
    if(req.method==='HEAD')return res.end()
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  }catch(e){if(!res.headersSent)json(res,{error:e.status?e.message:'Không thể lưu hoặc đọc dữ liệu nhóm.'},e.status||500);else res.destroy()}
})
const host=process.env.TAKI_TEAM_HOST||'127.0.0.1'
server.listen(Number(process.env.TAKI_TEAM_PORT??5182),host,()=>console.log('Mở liên kết chủ nhóm trên máy chủ:\nhttp://'+(host==='0.0.0.0'?'localhost':host)+':'+server.address().port+'/#/team?invite='+ownerKey))
