export {normalize} from './browse'
import {hycanvasFields,packPath,type Card} from './catalog-index'
export {catalog,type Card} from './catalog-index'
import quickDefaults from './quick-defaults.json'
import {coverCrop} from '../canvas/cover'
import {fitInBox} from '../canvas/tidy'
import type {Asset, Element} from '../doc/types'
type QuickField = {key:string;label:string;value:string;source:string}
const quick:Record<string,QuickField[]> = {...quickDefaults,...hycanvasFields}
export type PhotoOverrides = Record<string,Asset>
export function isPhotoSlot(el:Element) {
  return el.type==='image' && !el.hidden && (!el.assetId || el.assetId.startsWith('lib:photos/'))
}
export function fieldLabel(card:Card,key:string) {
  return quick[card.key]?.find(f=>f.key===key)?.label ?? labels[key] ?? key
}
import {makeTemplate, type TemplateDef} from '../templates'
import {createDesign} from '../io/designs'
import {ensureFont, fontsVersion} from '../fonts/fonts'
import {layoutText} from '../text/layout'
import type {TextElement} from '../doc/types'

export type Style = 'base' | 'aurora' | 'ink'
export type Pack = Partial<Record<Style, TemplateDef>>
export const isCanvix = (card: Card) => card.key.startsWith('cv:')
export const labels:Record<string,string> = {
 recipient_name:'Họ tên người nhận',program:'Chương trình',hours:'Số giờ',date:'Ngày',course_name:'Khóa học',presenter_name:'Người ký',achievement:'Thành tích',organisation:'Đơn vị',reason:'Lý do',from:'Người trao',full_name:'Họ và tên',job_title:'Chức danh',company:'Công ty',phone:'Điện thoại',email:'Email',role:'Vai trò',handle:'Tài khoản',website:'Trang web',title:'Chức danh',quote:'Trích dẫn',author:'Tác giả',event_name:'Tên sự kiện',venue:'Địa điểm',ticket_price:'Giá vé',location:'Địa điểm',invoice_no:'Mã hóa đơn',client_name:'Tên khách hàng',due_date:'Hạn thanh toán',amount:'Số tiền'
}
export function initialValues(card:Card,original=false):Record<string,string> {
 const values:Record<string,string>={recipient_name:'Nguyễn Minh Anh',program:'AI Business Systems',hours:'18',date:'13/12/2026',course_name:'AI for CEO',presenter_name:'Nguyễn Tất Kiểm',achievement:'Hoàn thành chương trình',organisation:'TAKI Academy',reason:'Đóng góp xuất sắc',from:'Ban tổ chức',full_name:'Nguyễn Minh Anh',job_title:'Giám đốc Marketing',company:'TAKI Group',phone:'0900 000 000',email:'minhanh@example.org',role:'Thiết kế',handle:'@minhanh',website:'example.org',title:'Giám đốc',quote:'Học để làm được.',author:'Minh Anh',event_name:'Ngày hội sáng tạo',venue:'Hà Nội',ticket_price:'Miễn phí',location:'Hà Nội',invoice_no:'HD-001',client_name:'Minh Anh',due_date:'20/12/2026',amount:'1.000.000 đồng'}
 for(const f of quick[card.key]??[]) values[f.key]=original?f.source:f.value
 return Object.fromEntries(card.fields.map(key=>[key,values[key]??'']))
}

const loaded = new Map<string, Promise<Pack>>()

async function fetchPack(card: Card): Promise<Pack> {
  const url = new URL(packPath(card), document.baseURI)
  const response = await fetch(url)
  if (!response.ok) throw Error('Không tải được dữ liệu của mẫu.')
  const bytes = await response.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('')
  if (hash !== card.pack) throw Error('Tệp mẫu bị lỗi. Hãy tải lại kho mẫu.')
  const pack: Pack = JSON.parse(new TextDecoder().decode(bytes))
  const faces = Object.values(pack).flatMap(d => d.pages.flatMap(p => p.elements))
  await Promise.all(faces.map(e => e.type === 'text' ? ensureFont(e.fontFamily, e.fontWeight, e.italic) : null))
  return pack
}

export function loadPack(card: Card) {
  const hit = loaded.get(card.pack)
  if (hit) return hit
  const promise = fetchPack(card)
  loaded.set(card.pack, promise)
  if (loaded.size > 12) loaded.delete(loaded.keys().next().value!)
  promise.catch(() => { if (loaded.get(card.pack) === promise) loaded.delete(card.pack) })
  return promise
}

function fitTranslation(layer: TextElement, original: string) {
  if (typeof document === 'undefined' || layer.curve || layer.w <= 0 || !original) return
  const version = fontsVersion()
  const old = layoutText({...layer, text:original}, version)
  const maxHeight = Math.max(layer.h, old.height)
  const maxWidth = Math.max(layer.w, old.maxLineWidth)
  const size = layer.fontSize
  for (let i = 0; i <= 10; i++) {
    const next = layoutText(layer, version)
    if (next.height <= maxHeight + 1 && next.maxLineWidth <= maxWidth + 1) break
    layer.fontSize = Math.max(1, size * (1 - (i+1)*.045))
  }
}

export function resolveCard(card:Card, style:Style, values:Record<string,string>, pack:Pack, original=false, photos:PhotoOverrides={}):TemplateDef {
  const template = pack[style]
  if (!template) throw Error('Thiếu kiểu phối của mẫu ' + card.name)
  const def = structuredClone(template)
  for (const [pi,page] of def.pages.entries()) {
    for (const [ei,el] of page.elements.entries()) {
      const photo=photos[pi+':'+ei]
      if(photo && el.type==='image' && isPhotoSlot(el)) {
        el.assetId=photo.id
        el.crop=coverCrop(photo.width,photo.height,el.w,el.h)
      }
      if (el.type !== 'text') continue
      const layer = el as TextElement & {originalText?: string}
      const initialText=layer.text
      const quickBinding=layer.takiPattern?.startsWith('{{q_')
      const originalText = layer.originalText
      delete layer.originalText
      if (original && originalText) {
        layer.text = originalText
        if (layer.takiPattern && !quickBinding) layer.takiPattern = originalText
      }
      if (layer.takiPattern) {
        layer.text = layer.takiPattern.replace(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/gi,
          (match, key:string) => values[key.toLowerCase()] ?? match)
        if (quickBinding && typeof document!=='undefined') {
          if(layer.text!==(original&&originalText?originalText:initialText)) layer.fontSize=fitInBox(layer,true)
          else if(!original && originalText) fitTranslation(layer,originalText)
        }
        if (card.key.startsWith('vn:') && typeof document!=='undefined') {
          const size = layer.fontSize
          for (let step=1;step<=14;step++) {
            const metrics = layoutText(layer,fontsVersion())
            if (metrics.height<=layer.h+1 && metrics.maxLineWidth<=layer.w+1) break
            layer.fontSize = Math.max(1,Math.floor(size*(1-step*.05)))
          }
        }
      } else if (!original && originalText) fitTranslation(layer, originalText)
    }
  }
  return def
}

export function validateCardFields(card:Card,values:Record<string,string>){
  if (card.fields.some(k=>typeof values[k]!=='string'||!values[k].trim()||values[k].length>500)) {
    throw Error('Vui lòng điền đủ trường, tối đa 500 ký tự mỗi trường.')
  }
}

export async function createFromCard(card:Card, style:Style, values:Record<string,string>, original=false, photos:PhotoOverrides={}) {
  validateCardFields(card,values)
  return createDesign(await buildCard(card, style, values, original, photos))
}

export async function buildCard(card:Card, style:Style, values:Record<string,string>, original=false, photos:PhotoOverrides={}, pageIndex?:number) {
  const def = resolveCard(card, style, values, await loadPack(card), original, photos)
  if(pageIndex!==undefined){
    const page=def.pages[pageIndex]
    if(!Number.isInteger(pageIndex)||!page)throw Error('Trang mẫu không hợp lệ.')
    def.pages=[page]
  }
  const built = await makeTemplate(def, {strict:true}).build()
  const used=new Set(Object.values(built.snapshot.elements).flatMap(el=>el.type==='image'?[el.assetId]:[]))
  for(const asset of new Map(Object.values(photos).map(a=>[a.id,a])).values()) if(used.has(asset.id)) built.assets.push(asset)
  if(quick[card.key]){
    const fields=pageIndex===undefined?quick[card.key]:quick[card.key].filter(f=>
      def.pages[0].elements.some(el=>el.type==='text'&&el.takiPattern?.includes('{{'+f.key+'}}')))
    built.snapshot.meta.takiFieldLabels=Object.fromEntries(fields.map(f=>[f.key,f.label]))
  }
  built.snapshot.meta.takiTemplate = card.key
  return built
}
