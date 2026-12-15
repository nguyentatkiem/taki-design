import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomUUID} from 'node:crypto'
import {activate, credential, digest as hash, fail, identify, limitLogin, login, tokenKey as key} from './team/accounts.mjs'
import {access, describe, inspectBrand, record, settingsOf, validateSettings} from './team/governance.mjs'
import {fileURLToPath} from 'node:url'
import * as Y from 'yjs'
import {encodePortable,readTavlaFile} from '../apps/editor/src/export/portable.ts'

const site=fileURLToPath(new URL('../dist/app/',import.meta.url))
const data=path.resolve(process.env.TAKI_TEAM_DATA||path.join(os.homedir(),'.taki-design-team'))
const limit=64*1024*1024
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
const principal=req=>identify(req,state,ownerKey,owner)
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
function parseJson(bytes){
  try{const value=JSON.parse(bytes);if(value && typeof value==='object' && !Array.isArray(value))return value}catch{}
  fail(400,'Dữ liệu không hợp lệ.')
}
async function api(req,res,url,bytes){
  const [kind,id,action,...extra]=url.pathname.slice('/api/team'.length).split('/').filter(Boolean)
  if(extra.length)fail(404,'Không tìm thấy.')
  const method=req.method
  if(url.pathname==='/api/team/login'&&method==='POST'){
    const next=structuredClone(state),token=await login(next,parseJson(bytes));commit(next);return json(res,{token})
  }
  const me=principal(req)
  if(!kind&&method==='GET')return json(res,{
    me:{...me,username:state.accounts?.[me.id]?.username},rooms:Object.values(state.rooms).filter(r=>access(r,me)).map(r=>describe(r,me)),
    members:me.role==='owner'?Object.values(state.members):[]
  })
  const next=method==='GET'?state:structuredClone(state)
  if(kind==='account'&&!id&&method==='POST'){
    const token=await activate(next,me,parseJson(bytes));commit(next);return json(res,{token},201)
  }
  if(kind==='logout'&&!id&&method==='POST'){
    if(next.sessions)delete next.sessions[hash(credential(req))]
    commit(next);return json(res,{ok:true})
  }
  if(kind==='members'){
    requireRole(me,['owner'])
    if(method==='POST'&&!id){
      const {role,name}=parseJson(bytes)
      if(!['viewer','editor'].includes(role)||typeof name!=='string'||!name.trim()||name.length>80)fail(400,'Điền tên thành viên và chọn vai trò.')
      const token=key(),member={id:randomUUID(),role,name:name.trim()}
      next.members[hash(token)]=member;commit(next);return json(res,{token,member},201)
    }
    if(method==='DELETE'&&id){
      const entry=Object.entries(next.members).find(([,m])=>m.id===id)
      if(!entry)fail(404,'Không tìm thấy thành viên.')
      delete next.members[entry[0]]
      if(next.accounts)delete next.accounts[id]
      for(const [key,s] of Object.entries(next.sessions || {}))if(s.member===id)delete next.sessions[key]
      for(const room of Object.values(next.rooms)){
        if(room.settings?.grants[id]){delete room.settings.grants[id];room.settingsRev++;record(room,me,'access')}
      }
      commit(next);return json(res,{ok:true})
    }
  }
  if(kind!=='rooms')fail(404,'Không tìm thấy.')
  if(method==='POST'&&!id){
    requireRole(me,['owner','editor'])
    const visibility=url.searchParams.get('visibility') || 'team'
    if(!['team','restricted'].includes(visibility))fail(400,'Thiết lập quyền không hợp lệ.')
    const id=randomUUID(),merged=await merge(null,bytes,id),room={id,title:merged.title,rev:1,submitted:0,approved:0}
    if(visibility==='restricted'){
      room.settings={...settingsOf(room),visibility,grants:me.role==='owner'?{}:{[me.id]:'editor'}}
      room.settingsRev=1;record(room,me,'access')
    }
    atomic(path.basename(archive(room.id,1)),merged.bytes);next.rooms[room.id]=room;commit(next);return json(res,describe(room,me),201)
  }
  const room=next.rooms[id]
  if(!room||!Object.hasOwn(next.rooms,id))fail(404,'Không tìm thấy thiết kế nhóm.')
  const effective=access(room,me)
  if(!effective)fail(403,'Quyền truy cập thiết kế đã bị thu hồi.')
  function brandReport(){
    const policy=settingsOf(room)
    if(!policy.colors.length&&!policy.fonts.length)return {issues:[],total:0}
    const doc=new Y.Doc()
    try{Y.applyUpdate(doc,decode(fs.readFileSync(archive(id,room.rev))).update);return inspectBrand(doc,policy)}finally{doc.destroy()}
  }
  if(method==='GET'&&action==='review'){
    const settings=settingsOf(room)
    return json(res,{room:describe(room,me),settings:{...settings,grants:me.role==='owner'?settings.grants:{}},
      history:room.history || [],report:brandReport()})
  }
  if(method==='PUT'&&action==='pin'){
    requireRole(me,['owner'])
    const input=parseJson(bytes)
    if(typeof input.pinned!=='boolean')fail(400,'Trạng thái ghim không hợp lệ.')
    if(input.pinned&&(!room.approved||room.approved!==input.approved||(room.approvedPolicy||0)!==(room.policyRev||0)))fail(409,'Hãy duyệt mẫu theo bộ nhận diện hiện tại trước khi ghim.')
    room.pinned=input.pinned;commit(next);return json(res,describe(room,me))
  }
  if(method==='PUT'&&action==='settings'){
    requireRole(me,['owner'])
    const input=parseJson(bytes)
    if(input.settingsRev!==(room.settingsRev || 0))fail(409,'Thiết lập đã thay đổi. Hãy tải lại trước khi lưu.')
    const previous=settingsOf(room),settings=validateSettings(input,Object.values(next.members))
    const policyChanged=JSON.stringify([settings.colors,settings.fonts])!==JSON.stringify([previous.colors,previous.fonts])
    const accessChanged=previous.visibility!==settings.visibility || JSON.stringify(Object.entries(previous.grants).sort())!==JSON.stringify(Object.entries(settings.grants).sort())
    if(policyChanged || accessChanged){
      room.settings=settings;room.settingsRev=(room.settingsRev || 0)+1
      if(policyChanged){room.pinned=false;room.policyRev=(room.policyRev || 0)+1;room.submitted=0;record(room,me,'policy')}
      if(accessChanged)record(room,me,'access')
      commit(next)
    }
    return json(res,describe(room,me))
  }
  if(method==='GET'&&(action==='file'||action==='approved')){
    const rev=action==='approved'?room.approved:room.rev
    if(!rev)fail(404,'Mẫu chưa được duyệt.')
    res.setHeader('X-Revision',String(rev))
    if(Number(url.searchParams.get('since'))===rev){res.writeHead(204);return res.end()}
    const fd=fs.openSync(archive(id,rev),'r')
    res.writeHead(200,{'Content-Type':'application/x-opentempl'});return fs.createReadStream(null,{fd}).on('error',()=>res.destroy()).pipe(res)
  }
  if(method==='PUT'&&action==='file'){
    if(effective==='viewer')fail(403,'Bạn chỉ có quyền xem thiết kế này.')
    const prev=room.rev,merged=await merge(fs.readFileSync(archive(id,prev)),bytes)
    if(merged.changed){
      room.rev++;room.title=merged.title;room.submitted=0
      atomic(path.basename(archive(id,room.rev)),merged.bytes);commit(next)
      if(prev!==room.approved)fs.rmSync(archive(id,prev),{force:true})
    }
    return json(res,describe(room,me))
  }
  if(method==='POST'&&['submit','approve','return'].includes(action)){
    requireRole(me,action==='submit'?['owner','editor']:['owner'])
    if(effective==='viewer')fail(403,'Bạn chỉ có quyền xem thiết kế này.')
    const input=parseJson(bytes)
    if((input.policyRev || 0)!==(room.policyRev || 0))fail(409,'Bộ nhận diện đã thay đổi. Hãy kiểm tra lại.')
    if(input.rev!==room.rev)fail(409,'Bản nháp đã thay đổi. Hãy xem lại phiên bản mới.')
    if(action!=='submit'&&room.submitted!==room.rev)fail(409,'Phiên bản này chưa được gửi duyệt.')
    if(action==='submit'){
      if(room.submitted===room.rev)return json(res,describe(room,me))
      room.submitted=room.rev
    }else{
      if(action==='approve'){
        const report=brandReport()
        if(report.total){const first=report.issues[0];fail(422,'Còn '+report.total+' mục ngoài bộ nhận diện. Trang '+first.page+' · '+first.layer+' · '+first.kind+' '+first.value+'.')}
        room.approved=room.rev;room.approvedPolicy=room.policyRev || 0
      }
      room.submitted=0
    }
    record(room,me,action)
    commit(next);return json(res,describe(room,me))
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
      const loginRoute=url.pathname==='/api/team/login'&&req.method==='POST'
      if(!loginRoute){
        const member=principal(req)
        if(req.method==='GET')return await api(req,res,url,null)
        if(member.role==='viewer'&&!['/api/team/account','/api/team/logout'].includes(url.pathname))fail(403,'Bạn chỉ có quyền xem.')
      }
      const bytes=await body(req,url.pathname.endsWith('/file')||url.pathname==='/api/team/rooms'?limit:url.pathname.endsWith('/settings')?65536:4096)
      if(loginRoute)limitLogin(req.socket.remoteAddress,parseJson(bytes).username)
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
