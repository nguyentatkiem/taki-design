import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs'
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
  assert.equal((await api(a.token,url+'/pin','PUT',JSON.stringify({approved:3,pinned:true}))).status,403)
  assert.equal((await api(owner,url+'/pin','PUT',JSON.stringify({approved:2,pinned:true}))).status,409)
  assert.equal((await json(owner,url+'/pin','PUT',{approved:3,pinned:true})).pinned,true)
  assert.equal((await json(v.token,'')).rooms.find(r=>r.id===room.id).pinned,true)
  both.doc.getMap('meta').set('title','Bản mới')
  await json(a.token,url+'/file','PUT',pack(both.doc,both.media))
  assert.equal((await read(v.token,url+'/approved')).doc.getMap('meta').get('title'),'Hai thành viên')
  assert.equal((await api(a.token,url+'/file','PUT',pack(both.doc,[{id:'voice',blob:new Blob(['changed sound'])}]))).status,409)
  proc.kill();await once(proc,'exit');await start()
  assert.equal((await read(a.token,url+'/file')).doc.getMap('meta').get('title'),'Bản mới')
  await json(owner,'/members/'+v.member.id,'DELETE')
  assert.equal((await api(v.token,url+'/approved')).status,401)
  console.log('PASS concurrent edits, media, retries, roles, stale review, frozen approval, restart, revocation')

  // A 2.4 workspace had no governance, accounts, sessions or review history.
  proc.kill();await once(proc,'exit')
  const index=path.join(dir,'workspace.json'),legacy=JSON.parse(readFileSync(index,'utf8'))
  for(const key of ['history','settings','approvedPolicy','policyRev','settingsRev'])delete legacy.rooms[room.id][key]
  writeFileSync(index,JSON.stringify(legacy));await start()
  assert.equal((await json(a.token,'')).rooms[0].access,'editor')
  assert.deepEqual((await json(owner,url+'/review')).history,[])
  assert.equal((await read(a.token,url+'/approved')).doc.getMap('meta').get('title'),'Hai thành viên')
  const auth={username:'mai.taki',password:'QA-account-pass-2026'}
  const activated=await json(a.token,'/account','POST',auth)
  assert.equal((await api(a.token)).status,401)
  const credentials=(await json(null,'/login','POST',{...auth,username:' MAI.TAKI '})).token
  assert.equal((await api(null,'/login','POST',JSON.stringify({...auth,password:'incorrect'}))).status,401)
  const ownerAuth={username:'owner.taki',password:'QA-owner-pass-2026',displayName:'Lan'}
  const lead=(await json(owner,'/account','POST',ownerAuth)).token
  assert.equal((await json(lead)).me.name,'Lan')
  assert.equal((await json(owner)).me.name,'Lan')
  const viewer=await json(owner,'/members','POST',{name:'An',role:'viewer'})
  assert.equal((await api(viewer.token,'/account','POST',JSON.stringify(auth))).status,409)
  const privateRoom=await json(credentials,'/rooms?visibility=restricted','POST',pack(doc,media))
  assert.equal(privateRoom.access,'editor')
  const priv='/rooms/'+privateRoom.id
  assert.ok(!(await json(viewer.token)).rooms.some(r=>r.id===privateRoom.id))
  for(const route of ['/file','/approved','/review'])assert.equal((await api(viewer.token,priv+route)).status,403)

  const setup={settingsRev:0,visibility:'restricted',grants:{[a.member.id]:'viewer'},colors:['#fff'],fonts:['Inter']}
  const restricted=await json(lead,url+'/settings','PUT',setup)
  assert.equal(restricted.policyRev,1)
  assert.equal((await api(owner,url+'/settings','PUT',JSON.stringify(setup))).status,409)
  assert.equal((await api(credentials,url+'/settings','PUT',JSON.stringify(setup))).status,403)
  assert.equal((await api(credentials,url+'/file','PUT',pack(both.doc,both.media))).status,403)
  assert.equal((await api(credentials,url+'/submit','POST','{"rev":4,"policyRev":1}')).status,403)
  assert.equal((await api(viewer.token,url+'/approved')).status,403)
  const granted=await json(credentials,url+'/review')
  assert.deepEqual(granted.settings.grants,{})
  assert.equal(granted.room.access,'viewer')
  setup.grants[a.member.id]='editor';setup.settingsRev=restricted.settingsRev
  const editable=await json(lead,url+'/settings','PUT',setup)
  assert.equal(editable.policyRev,1)
  const draft=await read(credentials,url+'/file'),pageMap=draft.doc.getMap('pages').get('p'),elements=draft.doc.getMap('elements')
  pageMap.set('background',{type:'linear',stops:[{offset:0,color:'#FFF'},{offset:1,color:'#123456'}]})
  const title=new Y.Map()
  for(const [k,v] of Object.entries({name:'Tiêu đề',type:'text',text:'Thử',fontFamily:'Arial',color:'rgb(255, 255, 255)',runs:[{start:0,end:1,color:'#0f0'}]}))title.set(k,v)
  elements.set('t',title);elements.set('h',{type:'text',color:'#bad',fontFamily:'Hidden',hidden:true})
  pageMap.get('elementIds').push(['t','h'])
  const updated=await json(credentials,url+'/file','PUT',pack(draft.doc,draft.media))
  const reviewBody={rev:updated.rev,policyRev:1}
  await json(credentials,url+'/submit','POST',reviewBody)
  const report=await json(credentials,url+'/review')
  assert.equal(report.report.total,3)
  assert.ok(report.report.issues.some(x=>x.layer==='Tiêu đề'&&x.value==='Arial'&&x.page===1))
  assert.equal((await api(lead,url+'/approve','POST',JSON.stringify(reviewBody))).status,422)
  assert.equal((await read(credentials,url+'/approved')).doc.getMap('meta').get('title'),'Hai thành viên')
  await json(lead,url+'/return','POST',reviewBody)
  await json(credentials,url+'/submit','POST',reviewBody)
  setup.settingsRev=editable.settingsRev;setup.colors.push('#123456','#00ff00');setup.fonts.push('Arial')
  const revised=await json(lead,url+'/settings','PUT',setup)
  assert.equal(revised.submitted,0)
  assert.equal((await api(lead,url+'/approve','POST',JSON.stringify(reviewBody))).status,409)
  reviewBody.policyRev=revised.policyRev
  assert.equal((await json(lead,url+'/review')).report.total,0)
  await json(credentials,url+'/submit','POST',reviewBody)
  await json(lead,url+'/approve','POST',reviewBody)
  await json(credentials,'/logout','POST')
  assert.equal((await api(credentials)).status,401)
  assert.equal((await api(activated.token)).status,200)
  proc.kill();await once(proc,'exit');await start()
  const audit=await json(lead,url+'/review')
  assert.equal(audit.room.approved,updated.rev);assert.equal(audit.room.approvedPolicy,2)
  assert.equal(audit.history.at(-1).actor,'Lan');assert.equal(audit.history.at(-1).policyRev,2)
  assert.equal(audit.history.at(-2).actorId,a.member.id)
  assert.ok(audit.history.find(e=>e.action==='return'))
  assert.ok(!JSON.stringify(await json(lead)).includes('verifier'))
  assert.ok(!readFileSync(index,'utf8').includes(auth.password))
  await json(owner,'/members/'+a.member.id,'DELETE')
  assert.equal((await api(activated.token)).status,401)
  assert.equal((await api(null,'/login','POST',JSON.stringify(auth))).status,401)
  assert.equal((await json(lead,url+'/review')).history.find(e=>e.actorId===a.member.id).actor,'Mai')
  console.log('PASS legacy room migration, named accounts, scoped sessions, private creation, per-room roles, server-enforced brand review and durable approval history')
}finally{if(proc&&!proc.killed)proc.kill();rmSync(dir,{force:true,recursive:true})}
