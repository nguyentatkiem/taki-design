import baseCards from './catalog.vi.json'
import hycanvas from './generated/hycanvas.json'

export type Card = (typeof baseCards)[number] & {tags?:string[]}
export const catalog:Card[] = [...baseCards,...hycanvas.cards]
export const hycanvasFields = hycanvas.quick
export const sourceNames = {ot:'OpenTempl',cv:'Canvix',vn:'TAKI Việt Nam',hycanvas:'HyCanvas'}
export function sourceOf(card:Card){return card.key.split(':',1)[0] as keyof typeof sourceNames}
export function packPath(card:Card){
  return (sourceOf(card)==='hycanvas'?'./hycanvas/packs/':'./packs/')+card.pack+'.json'
}
