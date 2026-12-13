import {catalog, loadPack, buildCard, initialValues, type Style} from '../src/taki/catalog'
import {DesignDoc} from '../src/doc/design'
import * as Y from 'yjs'
import {renderPageBlob} from '../src/export/render'
import {writeTavlaFile, readTavlaFile} from '../src/export/tavlaFile'

export async function render(index: number, style: Style) {
  const card = catalog[index]
  await loadPack(card)
  const {snapshot, assets} = await buildCard(card, style, initialValues(card))
  const doc = new DesignDoc()
  const reopened = new DesignDoc()
  try {
    doc.load(snapshot, assets)
    const bytes = new Uint8Array(await (await writeTavlaFile(doc)).arrayBuffer())
    const parsed = readTavlaFile(bytes)
    if (!parsed) throw Error('invalid project')
    Y.applyUpdate(reopened.ydoc, parsed.update)
    const next = reopened.toSnapshot()
    if (next.pageOrder.length !== card.pages || Object.keys(next.elements).length !== card.layers) throw Error('mismatch')
    for (const el of Object.values(next.elements)) {
      if (el.type === 'image' && el.assetId && !reopened.assets.has(el.assetId)) throw Error('image missing')
      if (el.type === 'text' && el.text.includes('{{')) throw Error('unresolved text')
    }
    const sizes: number[] = []
    let cover = ''
    for (const id of next.pageOrder) {
      const image = await renderPageBlob(reopened, next, id, {
        type:'webp', quality:.89, scale: Math.min(1, 600 / Math.max(card.w,card.h))
      })
      const bitmap = await createImageBitmap(image)
      if (!bitmap.width || !bitmap.height || image.type !== 'image/webp') throw Error('render failure')
      bitmap.close()
      sizes.push(image.size)
      if (!cover) {
        const data = new Uint8Array(await image.arrayBuffer())
        let raw = ''
        for (let i=0; i<data.length; i+=8192) raw += String.fromCharCode(...data.subarray(i,i+8192))
        cover = btoa(raw)
      }
    }
    return {key:card.key,style,layers:card.layers,pages:sizes.length,sizes,bytes:bytes.length,cover}
  } finally {
    doc.destroy()
    reopened.destroy()
  }
}
