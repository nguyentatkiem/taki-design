const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('tavlaDesktop',{
 platform:process.platform,
 assistant:(action,data)=>ipcRenderer.invoke('taki:assistant',action,data),
 saveFile:(name,bytes)=>ipcRenderer.invoke('taki:save-file',{name,bytes}),
 onOpenFile:cb=>{
  if(typeof cb!=='function')return
  // Preserve the order when Finder or Explorer opens several files together.
  let previous=Promise.resolve()
  ipcRenderer.on('tavla:open-file',(_event,file)=>{previous=previous.catch(()=>{}).then(()=>cb(file))})
  ipcRenderer.send('taki:ready')
 }
})
