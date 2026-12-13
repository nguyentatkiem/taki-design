import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
const root=fileURLToPath(new URL('../dist/app/',import.meta.url))
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)])}
const assets=files(root).filter(p=>!p.endsWith('/sw.js')).sort().map(p=>({path:path.relative(root,p).split(path.sep).join('/'),sha:createHash('sha256').update(fs.readFileSync(p)).digest('hex')}))
const revision=createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,16)
const source=`const files=${JSON.stringify(assets)};const cacheName='taki-design-'+${JSON.stringify(revision)};
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(cacheName);let next=0
 try{
  await Promise.all(Array.from({length:6},async()=>{while(next<files.length){
   const item=files[next++],url=new URL(item.path,self.registration.scope)
   const response=await fetch(url,{cache:'reload'})
   if(!response.ok)throw Error(item.path)
   const hash=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer())
   if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')!==item.sha)throw Error(item.path)
   await c.put(url,response)
  }}))
  await self.skipWaiting()
 }catch(e){await caches.delete(cacheName);throw e}
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope)||new URL(e.request.url).pathname.startsWith('/api/team'))return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  const url=e.request.mode==='navigate' && new URL(e.request.url).pathname.endsWith('/') ? new URL('index.html',self.registration.scope).href:e.request
  return await cache.match(url)||await caches.match(e.request)||await fetch(e.request)
 })())
})
`
fs.writeFileSync(path.join(root,'sw.js'),source)
console.log('Kho ngoại tuyến',assets.length,'tệp',revision)
