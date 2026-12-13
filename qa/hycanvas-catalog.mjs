import assert from 'node:assert/strict'
import fs from 'node:fs'
const load=path=>JSON.parse(fs.readFileSync(path,'utf8'))
const dir='apps/editor/pilot-public/hycanvas/'
const seed=load('vendor/hycanvas/backend/internal/templates/seed.json'),catalog=load('apps/editor/src/taki/generated/hycanvas.json').cards
assert.equal(catalog.length,140)
let pages=0,layers=0,fields=0
for(const {template,file} of seed){
  const item=catalog.find(i=>i.slug===template.id)
  assert.ok(item)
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
      if(n.takiPattern)fields++
    }
  }
}
assert.equal(pages,538)
console.log('PASS',catalog.length,'templates,',pages,'pages,',layers,'editable layers,',fields,'named text fields')
