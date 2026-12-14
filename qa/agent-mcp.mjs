// Run against a built native Agent beside the shipped Web directory.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import * as Y from 'yjs'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

const command=process.env.TAKI_AGENT_BIN
if(!command)throw Error('Set TAKI_AGENT_BIN to the native Agent binary.')
const out=await fs.mkdtemp(path.join(path.resolve(process.env.TAKI_QA_DIR??'/tmp'),'taki-mcp-'))
const client=new Client({name:'taki-design-integration-test',version:'1.0'})
const transport=new StdioClientTransport({command,env:{...process.env,TAKI_AGENT_OUTPUT:out},stderr:'inherit'})
async function call(name,args={}){
  const res=await client.callTool({name,arguments:args})
  assert.ok(!res.isError,JSON.stringify(res.content));return {value:JSON.parse(res.content[0].text),content:res.content}
}
async function project(args){
  const {value}=await call('create_design',args)
  assert.equal(path.dirname(value.path),out);assert.equal(fileURLToPath(value.uri),value.path)
  const bytes=await fs.readFile(value.path);assert.equal(value.bytes,bytes.length)
  assert.equal(bytes.subarray(0,7).toString(),'TAVLA1\n')
  const doc=new Y.Doc();Y.applyUpdate(doc,bytes.subarray(7))
  return {value,meta:doc.getMap('meta').toJSON(),elements:[...doc.getMap('elements').values()].map(e=>e.toJSON()),
          pages:doc.getArray('pageOrder').length,assets:doc.getMap('assets')}
}
try{
  await client.connect(transport)
  assert.deepEqual((await client.listTools()).tools.map(t=>t.name).sort(),['create_design','get_template','search_templates'])
  const {value:all}=await call('search_templates',{limit:1})
  assert.equal(all.total,961);assert.equal(all.templates.length,1)
  for(const [source,total] of [['vn',316],['ot',383],['cv',122],['hycanvas',140]]){
    assert.equal((await call('search_templates',{source})).value.total,total)
  }
  const end=await call('search_templates',{offset:all.total-1,limit:10});assert.equal(end.value.templates.length,1)
  const {value:clinic}=await call('search_templates',{query:'phong kham'})
  assert.deepEqual(clinic.templates.map(t=>t.id).sort(),['vn:clinic-appointment','vn:clinic-week'])
  const result=await call('search_templates',{query:'lop ai cho doi ban hang',source:'vn'})
  assert.equal(result.value.templates[0].id,'vn:ai-sales')
  const {value:template,content}=await call('get_template',{templateId:'vn:ai-sales',preview:true})
  assert.deepEqual(template.fields.map(x=>x.key),['organisation','date'])
  assert.equal(content[1].type,'image')
  assert.equal(Buffer.from(content[1].data,'base64').subarray(8,12).toString(),'WEBP')
  const heading=template.pages[0].textLayers.find(e=>e.text.includes('AI cho đội')).id
  const config={templateId:'vn:ai-sales',title:'AI cho đội Sales 2027',fields:{organisation:'TAKI Academy',date:'21/01/2027'},
    textEdits:[{id:heading,text:'AI cho đội Sales 2027'}]}
  const poster=await project(config)
  assert.equal(poster.meta.title,config.title);assert.equal(poster.meta.takiTemplate,'vn:ai-sales')
  assert.deepEqual(poster.value.sampleFields,[]);assert.deepEqual(poster.value.checkTextFit,[])
  assert.ok(poster.elements.some(e=>e.text===config.title))
  assert.ok(poster.elements.some(e=>e.text==='21/01/2027'&&e.takiPattern==='{{date}}'))
  console.log('PASS real MCP stdio, 961 templates, paginated search, cover and editable Vietnamese poster')
  const hits=await call('search_templates',{source:'hycanvas',query:'Main Street Startup Pitch'})
  const pitchId=hits.value.templates[0].id
  assert.equal(pitchId,'hycanvas:startup-pitch-deck')
  const pitch=await call('get_template',{templateId:pitchId,preview:true})
  assert.equal(pitch.value.pages.length,9)
  assert.equal(Buffer.from(pitch.content[1].data,'base64').subarray(8,12).toString(),'WEBP')
  const company=pitch.value.fields.find(f=>f.label==='Công ty')
  const title=pitch.value.fields.find(f=>f.label==='Tiêu đề')
  const filled=await project({templateId:pitchId,title:'Giới thiệu TAKI Academy',fields:{[company.key]:'TAKI Academy',[title.key]:'Đào tạo AI cho doanh nghiệp'}})
  assert.equal(filled.meta.takiTemplate,pitchId);assert.equal(filled.pages,9)
  for(const [key,value] of [[company.key,'TAKI Academy'],[title.key,'Đào tạo AI cho doanh nghiệp']]){
    assert.equal(filled.elements.find(el=>el.takiPattern==='{{'+key+'}}').text,value)
  }
  assert.equal(filled.elements.length,659)
  console.log('PASS search, real WebP, fill fields and reopen editable nine-page HyCanvas project')
  const [deck,magazine]=await Promise.all([
    project({templateId:'cv:investor-pitch',style:'ink',title:'Bộ slide Ink'}),
    project({templateId:'ot:magazine-gloss-portrait',title:'Bìa NORD'})
  ])
  assert.equal(deck.pages,4);assert.equal(deck.value.pages,4);assert.ok(deck.value.sampleFields.length)
  assert.ok(magazine.assets.size>0)
  for(const e of magazine.elements.filter(e=>e.type==='image'&&e.assetId)){
    const asset=magazine.assets.get(e.assetId)
    assert.ok(asset&&asset.bytes.length>100&&asset.width>0&&asset.height>0)
  }
  const before=await fs.readdir(out)
  const bound=template.pages[0].textLayers.find(e=>e.pattern).id
  for(const change of [{templateId:'unknown'},{style:'ink'},{fields:{mistake:'1'}},{textEdits:[{id:bound,text:'X'}]},
    {textEdits:[{id:'p1-e999',text:'X'}]},{textEdits:[{id:heading,text:'A'},{id:heading,text:'B'}]}]){
    const res=await client.callTool({name:'create_design',arguments:{...config,...change}});assert.equal(res.isError,true)
  }
  assert.deepEqual(await fs.readdir(out),before)
  const another=await project(config);assert.notEqual(another.value.path,poster.value.path)
  assert.equal((await fs.readFile(poster.value.path)).length,poster.value.bytes)
  console.log('PASS parallel projects, four-page Canvix variant, embedded OpenTempl image, rejected bad requests and separate files on repeat')
  if(process.env.TAKI_QA_ALL_TEMPLATES){
    const styles=[]
    for(let offset=0;offset<all.total;offset+=30){
      const {value}=await call('search_templates',{offset,limit:30})
      for(const card of value.templates)for(const style of card.styles)styles.push({card,style})
    }
    assert.equal(styles.length,1205)
    let next=0
    async function inspect(){
      while(next<styles.length){
        const {card,style}=styles[next++]
        const {value}=await call('get_template',{templateId:card.id,style})
        assert.equal(value.pages.length,card.pages)
        assert.ok(value.pages.every((p,i)=>p.id==='p'+(i+1)))
        assert.ok(value.fields.every(f=>typeof f.sample==='string'&&typeof f.key==='string'))
      }
    }
    await Promise.all([inspect(),inspect(),inspect()])
    console.log('PASS inspected every page description and field schema across all 1,201 catalogue styles')
  }
  if(process.env.TAKI_QA_RESULT)await fs.writeFile(process.env.TAKI_QA_RESULT,JSON.stringify({out,poster:poster.value.path,deck:deck.value.path,magazine:magazine.value.path}))
}finally{await client.close()}
