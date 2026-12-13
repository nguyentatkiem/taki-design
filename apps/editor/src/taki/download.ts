export async function download(blob:Blob,name:string):Promise<boolean>{
 if(window.tavlaDesktop)return window.tavlaDesktop.saveFile(name,new Uint8Array(await blob.arrayBuffer()))
 const link=document.createElement('a'),url=URL.createObjectURL(blob)
 link.href=url;link.download=name.replace(/[\\/<>:"|?*]/g,'-');link.click()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
 return true
}
