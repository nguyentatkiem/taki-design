import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import sharp from 'sharp'

const editor=fileURLToPath(new URL('../apps/editor/',import.meta.url))
const json=async file=>JSON.parse(await readFile(path.join(editor,file),'utf8'))
const cards=[...await json('src/taki/catalog.vi.json'),...(await json('src/taki/generated/hycanvas.json')).cards]
const dir=path.join(editor,'pilot-public/covers')
const tiles={}
for(let start=0;start<cards.length;start+=12){
  await Promise.all(cards.slice(start,start+12).map(async ({key})=>{
    const file=path.join(dir,key.replace(':','-')+'-base.webp')
    const pixels=await sharp(file).flatten({background:'white'}).resize(16,16,{fit:'fill'}).toColourspace('srgb').removeAlpha().raw().toBuffer()
    if(pixels.length!==16*16*3)throw Error('Unexpected cover data: '+key)
    tiles[key]=pixels.toString('base64')
  }))
}
await writeFile(path.join(dir,'visual-index.json'),JSON.stringify({version:1,tiles:Object.fromEntries(cards.map(({key})=>[key,tiles[key]]))}))
console.log('Đã lập chỉ mục hình ảnh cho',cards.length,'mẫu.')
