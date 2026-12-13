import {cp,access,mkdtemp,rename,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const desktop=fileURLToPath(new URL('../apps/desktop/',import.meta.url))
const dist=fileURLToPath(new URL('../dist/app/',import.meta.url))
await access(path.join(dist,'index.html'))
const temp=await mkdtemp(path.join(desktop,'pilot-app-'))
try{
 await cp(dist,temp,{recursive:true})
 await rm(path.join(desktop,'app'),{recursive:true,force:true})
 await rename(temp,path.join(desktop,'app'))
}finally{await rm(temp,{recursive:true,force:true})}

