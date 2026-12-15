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
const env={...process.env,APPDATA:profile,XDG_CONFIG_HOME:profile}
delete env.ELECTRON_RUN_AS_NODE
const entry=path.join(profile,'start.cjs')
const downloadPath=path.join(profile,'poster.png')
await writeFile(entry,[
  "const {app,dialog}=require('electron')",
  "app.setPath('appData',"+JSON.stringify(profile)+")",
  "dialog.showSaveDialog=async()=>({canceled:false,filePath:"+JSON.stringify(downloadPath)+"})",
  "process.on('message',msg=>{if(msg==='quit')app.quit()})",
  "require("+JSON.stringify(path.join(appDir,'main.cjs'))+")"
].join('\n'))
let child,browser,stopped
const errors=[]
async function launch(){
  const port=await freePort()
  child=spawn(executable,['--remote-debugging-address=127.0.0.1','--remote-debugging-port='+port,entry],{env,stdio:['ignore','inherit','inherit','ipc']})
  stopped=new Promise(resolve=>child.once('exit',resolve))
  for(let i=0;i<70&&!browser;i++){
    if(child.exitCode!==null)throw Error('Ứng dụng dừng trước khi sẵn sàng')
    try{browser=await puppeteer.connect({browserURL:'http://127.0.0.1:'+port})}catch{await pause(350)}
  }
  if(!browser)throw Error('Không kết nối được cửa sổ Electron')
  const target=await browser.waitForTarget(t=>t.type()==='page' && t.url().startsWith('tavla://app/'))
  const tab=await target.page()
  tab.on('pageerror',e=>errors.push(e.message))
  return tab
}
async function stop(){
  if(browser){await browser.disconnect();browser=undefined}
  if(!child||child.exitCode!==null)return
  if(child.connected)child.send('quit')
  const exited=await Promise.race([stopped.then(()=>true),pause(5000).then(()=>false)])
  if(!exited){child.kill();await stopped}
}
try{
  const tab=await launch()
  await tab.locator('::-p-text(Bộ chiến dịch)').click()
  await tab.locator('::-p-text(Tạo bộ chiến dịch)').click()
  await tab.waitForFunction(()=>document.querySelectorAll('.kit-grid img').length===5)
  await tab.locator('.kit-grid button:first-child').click()
  await tab.waitForSelector('.page-stage')
  await tab.locator('::-p-text(Bảng và biểu đồ)').click()
  await tab.locator('::-p-text(Thêm bảng số liệu)').click()
  await tab.locator('::-p-text(Tạo biểu đồ từ bảng)').click()
  await tab.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Sửa bảng nguồn'))
  await tab.locator('.tk-title').click()
  await tab.locator('dialog input').fill('TAKI Desktop QA')
  await tab.locator('::-p-text(Lưu trên thiết bị)').click()
  await tab.waitForFunction(()=>document.querySelector('.tk-title')?.textContent==='TAKI Desktop QA'&&!document.querySelector('dialog[open]'))
  const design=tab.url()
  await stop()
  const reopened=await launch()
  await reopened.goto(design)
  await reopened.waitForFunction(()=>document.querySelector('.tk-title')?.textContent==='TAKI Desktop QA'&&document.querySelector('.page-stage'))
  await reopened.locator('::-p-text(Xuất thiết kế)').click()
  await reopened.locator('::-p-text(Tải ảnh PNG)').click()
  let png
  for(let i=0;i<100&&!png;i++){png=await readFile(downloadPath).catch(()=>undefined);if(!png)await pause(100)}
  assert.ok(png?.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'A PNG must exist after the restart')
  assert.deepEqual(errors,[])
  console.log('PASS native create, save, relaunch, reopen and export',process.platform,process.arch,'TAKI DESIGN',version)
}finally{
  await stop()
  await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{})
}
