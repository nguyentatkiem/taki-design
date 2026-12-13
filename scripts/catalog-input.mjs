import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

export const root = fileURLToPath(new URL('../apps/editor/', import.meta.url))
export const readJSON = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

export async function withCatalogModules(load) {
  const vite = await createServer({
    root, configFile: false, server: {middlewareMode:true, hmr:false, watch:null},
    appType:'custom', optimizeDeps:{noDiscovery:true, include:[]}
  })
  try { return await load(vite) } finally { await vite.close() }
}

export async function sourceCatalog() {
  return withCatalogModules(async vite => {
    const {NO_FILTERS} = await vite.ssrLoadModule('/src/doc/factory.ts')
    const {TEMPLATES:classic} = await vite.ssrLoadModule('/src/templates/index.ts')
    const {BASE_TEMPLATES, TEMPLATES: cv} = await vite.ssrLoadModule('/src/vendor/canvix/src/lib/templates/index.ts')
    const {toOpenTempl} = await vite.ssrLoadModule('/src/taki/canvix-adapter.ts')
    const {validFields, extractFieldKeys} = await vite.ssrLoadModule('/src/vendor/canvix/src/lib/templates/fields.ts')
    const index = readJSON('public/templates/index.json')
    const packs = Object.keys(index.vibes).flatMap(key => readJSON('public/templates/' + key + '.json'))
    assert.deepEqual(packs.map(t=>t.id).sort(), index.templates.map(t=>t.id).sort())
    const result = new Map()
    for (const {build, ...template} of [...classic, ...packs]) {
      for (const page of template.pages) {
        for (const layer of page.elements) {
          if (layer.type === 'image' && !layer.filters) layer.filters = {...NO_FILTERS}
        }
      }
      result.set('ot:'+template.id, { base: template })
    }
    const bySlug = new Map(cv.map(template => [template.slug, template]))
    for (const template of BASE_TEMPLATES) {
      const defs = {}
      for (const style of ['base','ink','aurora']) {
        const original = bySlug.get(template.slug + (style === 'base' ? '' : '-' + style))
        const fields = original.fields?.length ? validFields(original.fields) : []
        assert.ok(fields)
        assert.deepEqual(fields.map(f=>f.key).sort(), extractFieldKeys(original.pages).sort())
        defs[style] = toOpenTempl(original).def
      }
      result.set('cv:'+template.slug, defs)
    }
    assert.equal(result.size, 505)
    const {VIETNAM} = await vite.ssrLoadModule('/src/templates/taki-vn.ts')
    const {BUSINESS_VN} = await vite.ssrLoadModule('/src/templates/vn-business.ts')
    assert.equal(BUSINESS_VN.length,100)
    const {SECTOR_DESIGNS} = await vite.ssrLoadModule('/src/templates/sector-designs.ts')
    assert.equal(SECTOR_DESIGNS.length,200)
    const vietnam=[...VIETNAM,...BUSINESS_VN,...SECTOR_DESIGNS]
    for (const {record,def} of vietnam) result.set(record.key,{base:def})
    return {sources:result,local:vietnam.map(v=>v.record)}
  })
}
