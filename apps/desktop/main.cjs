// Desktop host derived from OpenTempl. Renderer and local document format are shared with the web app.
const {app,BrowserWindow,Menu,protocol,net,ipcMain,session,dialog,shell,safeStorage}=require('electron')
const fs=require('node:fs/promises')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const appDir=path.join(__dirname,'app')
app.setName('TAKI DESIGN')
app.setPath('userData',path.join(app.getPath('appData'),'TAKI Design'))
protocol.registerSchemesAsPrivileged([{scheme:'tavla',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}])
let win,ready=false,draining=false
const queue=[]
function queueFile(name){
 if(typeof name==='string'&&/\.(takidesign|opentempl|tavla|taki\.json|pptx|pdf)$/i.test(name)){queue.push(path.resolve(name));void flush()}
}
async function flush(){
 if(!ready||draining||!win||win.isDestroyed())return
 draining=true
 try{
  while(queue.length&&ready&&win&&!win.isDestroyed()){
   const filename=queue.shift()
   try{
    const stat=await fs.stat(filename)
    if(!stat.isFile()||stat.size>200*1024*1024)throw Error('Tệp dự án quá lớn hoặc không đọc được.')
    const bytes=await fs.readFile(filename)
    win.webContents.send('tavla:open-file',{name:path.basename(filename),bytes})
   }catch(e){dialog.showErrorBox('Mở tệp dự án',e.message)}
  }
 }finally{draining=false}
}
function createWindow(){
 win=new BrowserWindow({width:1440,height:920,minWidth:960,minHeight:640,title:'TAKI DESIGN',
  backgroundColor:'#ffffff',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}})
 win.removeMenu()
 win.webContents.on('will-prevent-unload',event=>{
  const response=dialog.showMessageBoxSync(win,{type:'warning',title:'Thay đổi chưa lưu',message:'Dự án chưa được lưu xong trên thiết bị.',detail:'Ở lại để thử lưu hoặc tải tệp sao lưu.',buttons:['Ở lại','Đóng và bỏ thay đổi chưa lưu'],defaultId:0,cancelId:0})
  if(response===1)event.preventDefault()
 })
 win.webContents.setWindowOpenHandler(({url})=>{
  if(url==='tavla://app/credits.html')return {action:'allow',overrideBrowserWindowOptions:{webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true,preload:undefined}}}
  return {action:'deny'}
 })
 win.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('tavla://app/'))event.preventDefault()})
 win.webContents.on('will-attach-webview',(event)=>event.preventDefault())
 win.webContents.on('did-start-loading',()=>{ready=false})
 win.on('closed',()=>{win=null;ready=false})
 win.loadURL('tavla://app/index.html')
}
app.on('open-file',(event,file)=>{event.preventDefault();queueFile(file);if(app.isReady()&&!win)createWindow()})
if(!app.requestSingleInstanceLock()){app.quit()}else{
 app.on('second-instance',(_e,argv)=>{if(!win&&app.isReady())createWindow();win?.focus();argv.forEach(queueFile)})
 ipcMain.handle('taki:save-file',async(event,{name,bytes})=>{
  if(!win||win.webContents!==event.sender||!event.senderFrame.url.startsWith('tavla://app/')||typeof name!=='string'||!(bytes instanceof Uint8Array)||bytes.length>200*1024*1024)throw Error('Dữ liệu tệp không hợp lệ.')
  const ext=path.extname(name).slice(1).toLowerCase()
  if(!['takidesign','png','jpg','svg','webp','csv','zip','pdf','pptx','gif','mp4'].includes(ext))throw Error('Định dạng chưa hỗ trợ.')
  const base=path.basename(name).replace(/[<>:"\\/|?*]/g,'-')
  const result=await dialog.showSaveDialog(win,{title:'Lưu tệp',defaultPath:base,filters:[{name:ext.toUpperCase(),extensions:[ext]}]})
  if(result.canceled||!result.filePath)return false
  const temp=result.filePath+'.'+require('node:crypto').randomUUID()+'.tmp'
  try{await fs.writeFile(temp,bytes,{flag:'wx'});await fs.rename(temp,result.filePath);return true}
  finally{await fs.rm(temp,{force:true}).catch(()=>{})}
 })
 ipcMain.on('taki:ready',(e)=>{if(win&&e.sender===win.webContents){ready=true;void flush()}})
 app.whenReady().then(()=>{
  const {profile}=require('./chatgpt-store.cjs')
  const {createChatGPT}=require('./chatgpt.cjs')
  const vault=profile(app.getPath('userData'),{
    encrypt(text){if(!safeStorage.isEncryptionAvailable()||(process.platform==='linux'&&safeStorage.getSelectedStorageBackend?.()==='basic_text'))throw Error('Cần mở khóa kho bảo mật hệ điều hành.');return safeStorage.encryptString(text)},
    decrypt:bytes=>safeStorage.decryptString(bytes)
  })
  const ai=createChatGPT({...vault,openBrowser:url=>shell.openExternal(url)})
  ipcMain.handle('taki:assistant',(event,action,data)=>{
    if(event.sender!==win?.webContents||event.senderFrame!==win.webContents.mainFrame||!event.senderFrame.url.startsWith('tavla://app/'))throw Error('Cửa sổ không hợp lệ.')
    if(action==='openChat')return shell.openExternal('https://chatgpt.com/')
    if(action==='usage')return shell.openExternal('https://chatgpt.com/settings/usage')
    return ai(action,data)
  })
  const allowed=new Set(['clipboard-sanitized-write','fullscreen'])
  session.defaultSession.setPermissionRequestHandler((_wc,permission,cb)=>cb(allowed.has(permission)))
  session.defaultSession.setPermissionCheckHandler((_wc,permission)=>allowed.has(permission))
  protocol.handle('tavla',req=>{
   const url=new URL(req.url)
   if(url.host!=='app')return new Response('',{status:404})
   const target=path.resolve(appDir,'.'+decodeURIComponent(url.pathname))
   const relative=path.relative(appDir,target)
   if(!relative||relative.startsWith('..')||path.isAbsolute(relative))return new Response('',{status:404})
   return net.fetch(pathToFileURL(target).href)
  })
  if(process.platform==='darwin')Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'TAKI DESIGN',submenu:[{role:'about'},{role:'quit'}]},{label:'Chỉnh sửa',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]}]))
  process.argv.forEach(queueFile);createWindow()
  app.on('activate',()=>{if(!win)createWindow()})
 })
 app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()})
}
