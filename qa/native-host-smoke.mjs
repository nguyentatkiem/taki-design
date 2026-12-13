// Run on a native host after building dist/app and syncing the desktop application.
import {spawn} from 'node:child_process'
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {createServer} from 'node:net'
import {setTimeout as pause} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const appDir=process.env.TAKI_DESKTOP_APP||path.join(root,'apps','desktop')
const executable=process.env.TAKI_ELECTRON||(await import('electron')).default
const version=JSON.parse(await readFile(path.join(appDir,'package.json'),'utf8')).version
const profile=await mkdtemp(path.join(os.tmpdir(),'taki-native-'))
async function freePort(){
  const server=createServer()
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  const port=server.address().port
  await new Promise(resolve=>server.close(resolve))
  return port
}
const port=await freePort()
const env={...process.env,APPDATA:profile,XDG_CONFIG_HOME:profile}
delete env.ELECTRON_RUN_AS_NODE
const entry=path.join(profile,'start.cjs')
await writeFile(entry,"const {app}=require('electron');app.setPath('appData',"+JSON.stringify(profile)+");require("+JSON.stringify(path.join(appDir,'main.cjs'))+");")
const child=spawn(executable,['--remote-debugging-address=127.0.0.1','--remote-debugging-port='+port,entry],{env,stdio:'inherit'})
let browser
const stopped=new Promise(resolve=>child.once('exit',resolve))
try{
  for(let i=0;i<70&&!browser;i++){
    if(child.exitCode!==null)throw Error('Ứng dụng dừng trước khi sẵn sàng')
    try{browser=await puppeteer.connect({browserURL:'http://127.0.0.1:'+port})}catch{await pause(350)}
  }
  if(!browser)throw Error('Không kết nối được cửa sổ Electron')
  const target=await browser.waitForTarget(t=>t.type()==='page' && t.url().startsWith('tavla://app/'))
  const tab=await target.page()
  const errors=[]
  tab.on('pageerror',e=>errors.push(e.message))
  await tab.locator('::-p-text(Bộ chiến dịch)').click()
  await tab.locator('::-p-text(Tạo bộ chiến dịch)').click()
  await tab.waitForFunction(()=>document.querySelectorAll('.kit-grid img').length===5)
  await tab.locator('.kit-grid button:first-child').click()
  await tab.waitForSelector('.page-stage')
  await tab.locator('::-p-text(Bảng và biểu đồ)').click()
  await tab.locator('::-p-text(Thêm bảng số liệu)').click()
  await tab.locator('::-p-text(Tạo biểu đồ từ bảng)').click()
  await tab.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Sửa bảng nguồn'))
  assert.deepEqual(errors,[])
  console.log('PASS native Electron',process.platform,process.arch,'TAKI DESIGN',version)
}finally{
  if(browser)await browser.disconnect()
  child.kill()
  await Promise.race([stopped,pause(5000)])
  await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{})
}
