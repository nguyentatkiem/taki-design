import {resolve, dirname, extname} from 'node:path'
import {mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {addQuickFields} from './catalog/quick-fields.mjs'
import {root, readJSON, sourceCatalog} from './catalog-input.mjs'

const sha = data => createHash('sha256').update(data).digest('hex')
const priority = readJSON('../../scripts/catalog/quick-priority.json')
const reviewed = readJSON('../../scripts/catalog/quick-reviewed.json')
const useCases = readJSON('../../scripts/catalog/use-case-fields.json')
const quick = {}
const records = readJSON('../../scripts/catalog/records.json')
const translations = readJSON('../../scripts/catalog/content.vi.json')
const images = readJSON('../../scripts/catalog/images.json')
const upstreamCommit = readJSON('../../TAKI-sources.lock.json').ot.commit
const {sources,local} = await sourceCatalog()
records.push(...local)
const packs = resolve(root,'pilot-public/packs')
mkdirSync(packs, {recursive:true})
const assets = new Map()
const files = new Set()
const cards = []
const dimensions = ['x','y','w','h']
let totalPages = 0, totalLayers = 0, choices = 0, changed = 0
for (const card of records) {
  const definitions = sources.get(card.key)
  assert.ok(definitions, card.key)
  for (const def of Object.values(definitions)) {
    choices++
    totalPages += def.pages.length
    const layers = def.pages.flatMap(page => page.elements)
    totalLayers += layers.length
    assert.deepEqual([def.width,def.height,def.pages.length,layers.length], [card.w,card.h,card.pages,card.layers], card.key)
    def.name = card.name
    for (const page of def.pages) {
      assert.ok(page.background)
      for (const prop of ['name','notes']) {
        if (Object.hasOwn(translations, page[prop])) page[prop] = translations[page[prop]]
      }
      for (const layer of page.elements) {
        assert.ok(dimensions.every(k => Number.isFinite(layer[k])), card.key)
        // The editor creates a fresh ID when materializing a template.
        delete layer.id
        if (!card.key.startsWith('vn:') && layer.type === 'text' && Object.hasOwn(translations,layer.text)) {
          layer.originalText = layer.text
          layer.text = translations[layer.text]
          if (layer.takiPattern) layer.takiPattern = layer.text
          changed++
        }
      }
    }
    for (const match of JSON.stringify(def).matchAll(/"assetId":"lib:([^"]+)"/g)) {
      const path = match[1]
      assert.ok(Object.hasOwn(images, path) && !path.includes('..') && !path.startsWith('/'), path)
      if (!assets.has(path)) {
        const source = resolve(root,'public/library',path)
        const target = resolve(root,'pilot-public/library',path)
        const data = readFileSync(source)
        assert.equal(sha(data), images[path], path)
        mkdirSync(dirname(target), {recursive:true})
        copyFileSync(source, target)
        assets.set(path, {path:'library/'+path, bytes:data.length, sha256:images[path], type:extname(path), source:'OpenTempl', sourceCommit:upstreamCommit, sourcePath:'apps/editor/public/library/'+path,
          rights:/^(photos|tex)\//.test(path)?'upstream-statement':'review-category', rightsNotice:'notices/OpenTempl-assets.txt', templates:[]})
      }
      const entry = assets.get(path)
      if (!entry.templates.includes(card.key)) entry.templates.push(card.key)
    }
  }
  const fields = addQuickFields(card,definitions,priority[card.key] ?? reviewed[card.key] ?? useCases[card.key])
  if(fields.length) quick[card.key] = fields
  const payload = JSON.stringify(definitions)
  const pack = sha(payload)
  writeFileSync(resolve(packs,pack+'.json'), payload)
  files.add(pack+'.json')
  cards.push({...card, pack})
}
assert.deepEqual([new Set(cards.map(c=>c.key)).size, choices,totalPages,totalLayers,assets.size],[821,1065,1523,29511,140])
for (const name of readdirSync(packs)) {
  if (/^[a-f0-9]{64}\.json$/.test(name) && !files.has(name)) rmSync(resolve(packs,name))
}
writeFileSync(resolve(root,'pilot-public/assets.manifest.json'),JSON.stringify([...assets.values()]))
writeFileSync(resolve(root,'src/taki/catalog.vi.json'),JSON.stringify(cards,null,2)+'\n')
writeFileSync(resolve(root,'src/taki/quick-defaults.json'),'{\n'+Object.entries(quick).map(([k,v])=>'  '+JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}\n')
assert.equal(Object.keys(priority).filter(k=>quick[k]).length,50)
assert.equal(Object.keys(reviewed).filter(k=>quick[k] && !priority[k]).length,443)
console.log({newQuickForms:Object.keys(quick).length, originals:cards.length, choices, totalPages, totalLayers, localizedTextLayers:changed, images:assets.size })

