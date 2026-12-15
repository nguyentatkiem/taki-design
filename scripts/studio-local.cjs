// Local editor and ChatGPT connection for a source checkout. Sessions live in memory until quit.
const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
const crypto=require('node:crypto')
const {createChatGPT}=require('../apps/desktop/chatgpt.cjs')
const root=path.resolve(__dirname,'../dist/app')
const dir=path.join(os.homedir(),'.taki-design')
let memory
const ai=createChatGPT({load:async()=>memory,save:async s=>{memory=s},hostId:async()=>{
  await fs.promises.mkdir(dir,{recursive:true,mode:0o700})
  const f=path.join(dir,'host-id')
  try{await fs.promises.writeFile(f,'urn:uuid:'+crypto.randomUUID(),{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}
  return (await fs.promises.readFile(f,'utf8')).trim()
}})
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.wasm':'application/wasm','.mjs':'application/javascript','.jpg':'image/jpeg','.gif':'image/gif','.mp4':'video/mp4'}
if(!fs.existsSync(path.join(root,'index.html')))throw Error('Cần chạy npm run build trước.')
const server=http.createServer(async(req,res)=>{
  try{
    const port=server.address().port
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)){res.writeHead(403);res.end();return}
    const origin='http://'+req.headers.host
    const url=new URL(req.url,origin)
    if(url.pathname==='/taki-assistant'){
      if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json'){res.writeHead(403);res.end();return}
      let size=0;const chunks=[]
      for await(const chunk of req){size+=chunk.length;if(size>2000000)throw Error('Yêu cầu quá lớn.');chunks.push(chunk)}
      const {action,data}=JSON.parse(Buffer.concat(chunks).toString())
      const result=await ai(action,data)
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({result}));return
    }
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return}
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname))
    if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
    const stat=await fs.promises.stat(file)
    if(!stat.isFile()){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Content-Length':stat.size,'X-Content-Type-Options':'nosniff'})
    if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  }catch(e){if(!res.headersSent){res.writeHead(e.code==='ENOENT'?404:400,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:e.code==='ENOENT'?'Không tìm thấy.':e.message}))}else res.end()}
})
server.listen(Number(process.env.TAKI_STUDIO_PORT||5181),'127.0.0.1',()=>console.log('TAKI Design · http://127.0.0.1:'+server.address().port))
