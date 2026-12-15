const fs=require('node:fs/promises')
const path=require('node:path')
const crypto=require('node:crypto')
function profile(dir,secure){
  const file=path.join(dir,'chatgpt.session'),host=path.join(dir,'chatgpt.host')
  let writes=Promise.resolve()
  async function folder(){await fs.mkdir(dir,{recursive:true,mode:0o700})}
  return {
    async hostId(){
      await folder()
      const value='urn:uuid:'+crypto.randomUUID()
      try{await fs.writeFile(host,value,{flag:'wx',mode:0o600});return value}
      catch(e){if(e.code!=='EEXIST')throw e;return (await fs.readFile(host,'utf8')).trim()}
    },
    async load(){await writes;try{return JSON.parse(await secure.decrypt(await fs.readFile(file)))}
      catch(e){if(e.code==='ENOENT')return null;throw Error('Không mở được kho tài khoản trên máy. Kiểm tra khóa hệ thống.')} },
    save(value){
      const write=writes.catch(()=>{}).then(async()=>{
        await folder()
        if(!value){await fs.rm(file,{force:true});return}
        const tmp=file+'.'+crypto.randomUUID()
        try{await fs.writeFile(tmp,await secure.encrypt(JSON.stringify(value)),{mode:0o600,flag:'wx'});await fs.rename(tmp,file)}
        finally{await fs.rm(tmp,{force:true}).catch(()=>{})}
      })
      writes=write.catch(()=>{});return write
    }
  }
}
module.exports={profile}
