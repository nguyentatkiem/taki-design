import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import * as Y from 'yjs'
import {encodePortable,readTavlaFile} from '../apps/editor/src/export/portable.ts'

const dir=mkdtempSync(path.join(tmpdir(),'taki-team-test-'))
let proc,base,owner
async function start(){
  proc=spawn(process.execPath,['scripts/team-server.mjs'],{env:{...process.env,TAKI_TEAM_DATA:dir,TAKI_TEAM_PORT:'0'},stdio:['ignore','pipe','inherit']})
  const [line]=await once(proc.stdout,'data')
  const url=new URL(line.toString().trim().split('\n').at(-1))
  base=url.origin+'/api/team';owner=url.hash.split('=')[1]
}
const api=(token,route='',method='GET',body)=>fetch(base+route,{method,headers:token?{Authorization:'Bearer '+token}:{},body})
async function json(token,route,method,value){const r=await api(token,route,method,value instanceof Blob?value:JSON.stringify(value));assert.ok(r.ok,await r.clone().text());return r.json()}
const pack=(doc,media=[])=>encodePortable(Y.encodeStateAsUpdate(doc),media)
async function read(token,route){
  const r=await api(token,route);assert.equal(r.status,200)
  const p=readTavlaFile(new Uint8Array(await r.arrayBuffer())),doc=new Y.Doc();Y.applyUpdate(doc,p.update);return {doc,media:p.media}
}
try{
  await start()
  assert.equal((await api(null)).status,401)
  const a=await json(owner,'/members','POST',{name:'Mai',role:'editor'})
  const v=await json(owner,'/members','POST',{name:'An',role:'viewer'})
  const doc=new Y.Doc(),meta=doc.getMap('meta'),pages=doc.getMap('pages')
  for(const [k,value] of Object.entries({id:'test',title:'QA',width:500,height:500}))meta.set(k,value)
  const page=new Y.Map();page.set('id','p');page.set('elementIds',new Y.Array());page.set('audioTracks',[{mediaId:'voice'}]);pages.set('p',page);doc.getArray('pageOrder').push(['p'])
  const media=[{id:'voice',blob:new Blob(['original audio'],{type:'audio/wav'})}]
  const room=await json(a.token,'/rooms','POST',pack(doc,media)),url='/rooms/'+room.id
  assert.equal((await api(v.token,url+'/file','PUT',pack(doc,media))).status,403)
  assert.equal((await api(a.token,'/members','POST',JSON.stringify({name:'X',role:'owner'}))).status,403)
  let left=await read(owner,url+'/file'),right=await read(a.token,url+'/file')
  left.doc.getMap('meta').set('title','Hai thành viên');right.doc.getMap('comments').set('hello',{text:'Xin chào'})
  await Promise.all([json(owner,url+'/file','PUT',pack(left.doc,left.media)),json(a.token,url+'/file','PUT',pack(right.doc,right.media))])
  const both=await read(v.token,url+'/file')
  assert.equal(both.doc.getMap('meta').get('title'),'Hai thành viên');assert.equal(both.doc.getMap('comments').get('hello').text,'Xin chào')
  assert.equal(await both.media[0].blob.text(),'original audio')
  const r=(await json(owner,'','GET')).rooms[0];assert.equal(r.rev,3)
  assert.equal((await json(owner,url+'/file','PUT',pack(both.doc,both.media))).rev,3)
  assert.equal((await api(owner,url+'/file?since=3')).status,204)
  await json(a.token,url+'/submit','POST',{rev:3})
  assert.equal((await api(a.token,url+'/approve','POST','{"rev":3}')).status,403)
  assert.equal((await api(owner,url+'/approve','POST','{"rev":2}')).status,409)
  await json(owner,url+'/approve','POST',{rev:3})
  both.doc.getMap('meta').set('title','Bản mới')
  await json(a.token,url+'/file','PUT',pack(both.doc,both.media))
  assert.equal((await read(v.token,url+'/approved')).doc.getMap('meta').get('title'),'Hai thành viên')
  assert.equal((await api(a.token,url+'/file','PUT',pack(both.doc,[{id:'voice',blob:new Blob(['changed sound'])}]))).status,409)
  proc.kill();await once(proc,'exit');await start()
  assert.equal((await read(a.token,url+'/file')).doc.getMap('meta').get('title'),'Bản mới')
  await json(owner,'/members/'+v.member.id,'DELETE')
  assert.equal((await api(v.token,url+'/approved')).status,401)
  console.log('PASS concurrent edits, media, retries, roles, stale review, frozen approval, restart, revocation')
}finally{if(proc&&!proc.killed)proc.kill();rmSync(dir,{force:true,recursive:true})}
