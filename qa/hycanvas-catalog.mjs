import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const load=path=>JSON.parse(fs.readFileSync(path,'utf8'))
const dir='apps/editor/pilot-public/hycanvas/'
const seed=load('vendor/hycanvas/backend/internal/templates/seed.json'),catalog=load('apps/editor/src/taki/generated/hycanvas.json').cards
assert.equal(catalog.length,140)
const locale=load('scripts/catalog/hycanvas.vi.json')
const quick=load('apps/editor/src/taki/generated/hycanvas.json').quick
assert.equal(Object.keys(locale.titles).length,140)
let pages=0,layers=0,fields=0
for(const {template,file} of seed){
  const item=catalog.find(i=>i.slug===template.id)
  assert.ok(item)
  assert.equal(item.name,locale.titles[template.id])
  assert.equal(item.original,template.title)
  const prefix='q_hc_'+createHash('sha256').update(template.id).digest('hex').slice(0,12)+'_'
  const names=new Map(template.fillableFields.map((f,i)=>[f.nodeId,{label:locale.labels[f.label],key:prefix+i}]))
  const parsed=load(dir+'packs/'+item.pack+'.json').base.pages
  assert.equal(item.pages,file.pages.length);assert.equal(parsed.length,item.pages)
  assert.equal(load(dir+'source/'+item.slug+'.json').id,item.slug)
  const all=new Set()
  for(const [index,page] of parsed.entries()){
    pages++
    const sourceIds=[]
    function visit(n){if(n.type==='group')n.children.forEach(visit);else sourceIds.push(n.id)}
    file.pages[index].children.forEach(visit)
    assert.deepEqual(page.elements.map(n=>n.id),sourceIds)
    for(const n of page.elements){
      assert.ok(!all.has(n.id));all.add(n.id);layers++
      assert.ok([n.x,n.y,n.w,n.h,n.opacity,n.rotation].every(Number.isFinite),n.id)
      if(n.shape==='path')assert.ok(n.path.startsWith('M')&&!/NaN|Infinity/.test(n.path))
      if(n.takiPattern){
        fields++
        const field=names.get(n.id)
        assert.ok(field?.label)
        assert.equal(n.name,field.label)
        assert.equal(n.takiPattern,'{{'+field.key+'}}')
        const values=quick[item.key].find(v=>v.key===field.key)
        assert.equal(values.label,field.label)
        assert.equal(values.source,n.text)
      }
    }
  }
}
assert.equal(pages,538)
assert.equal(fields,919)
console.log('PASS',catalog.length,'templates,',pages,'pages,',layers,'editable layers,',fields,'named text fields')
