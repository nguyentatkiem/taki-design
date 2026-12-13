import english from '../../../../../scripts/catalog/content.vi.json'
import vietnamese from './vietnamese-templates.json'

export type Language = 'vi' | 'en'
export const targetOf = (source: Language): Language => source === 'vi' ? 'en' : 'vi'
export const variable = /\{\{\s*[\w.-]+\s*\}\}/g
// Keep data tokens out of translation engines, including page breaks and contact details.
const protectedPart = /(\{\{[^{}\n]+\}\}|(?:https?:\/\/|www\.)[^\s<>]+|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:[a-z0-9-]+\.)+(?:vn|com|org|net|io|edu)\b(?:\/[^\s<>]*)?|[@#][\p{L}\d_]+|\bTAKI(?: GROUP| ACADEMY)?\b|\b(?:VND|USD|EUR|GBP|JPY)\b|[₫$€£¥]|[+−-]?\d+(?:(?:[.,:/-]|h)\d+)*(?:%|đ|₫)?|\r?\n)/giu
const tokens = (s:string) => [...s.matchAll(protectedPart)].map(m => m[0])
export function protectedRanges(text:string) {
  return [...text.matchAll(protectedPart)].map(m=>({start:m.index!,end:m.index!+m[0].length}))
}
export function keepsData(source:string, target:string) {
  return JSON.stringify(tokens(source).sort()) === JSON.stringify(tokens(target).sort())
}
export function hasWords(text:string) {
  if (/^\s*=/.test(text)) return false
  return /\p{L}/u.test(text.replace(protectedPart,''))
}
const normalize = (s:string) => s.trim().normalize('NFC')
type PairMap = Map<string, string | null>
const dictionaries:Record<Language,PairMap> = {vi:new Map(),en:new Map()}
function add(source:Language, from:string, to:string, priority=false) {
  const key = normalize(from)
  if (!key || !to.trim() || !keepsData(from,to)) return
  const index = dictionaries[source]
  if (!index.has(key) || priority || index.get(key) === to.trim()) index.set(key,to.trim())
  else index.set(key,null) // An ambiguous reverse lookup needs review.
}
for (const [en,vi] of Object.entries(english)) {
  add('en',en,vi); add('vi',vi,en)
}
for (const [vi,en] of Object.entries(vietnamese)) {
  add('vi',vi,en,true)
  if(!Object.hasOwn(english,en))add('en',en,vi)
}
export function lookup(text:string,source:Language):string | undefined {
  const known = dictionaries[source].get(normalize(text))
  return known ? text.replace(/\S[\s\S]*\S|\S/u,()=>known) : undefined
}

export interface LocalTranslator {
  translate(text:string,options:{signal:AbortSignal}):Promise<string>
  destroy():void
}
interface Pair {sourceLanguage:Language;targetLanguage:Language}
export type Availability = 'unavailable'|'downloadable'|'downloading'|'available'
interface LocalTranslationAPI {
  availability(pair:Pair):Promise<Availability>
  create(options:Pair & {signal:AbortSignal;monitor?:(target:EventTarget)=>void}):Promise<LocalTranslator>
}
export const translationAPI = () => (globalThis as typeof globalThis & {Translator?:LocalTranslationAPI}).Translator

export async function translateLocally(text:string,source:Language,translator:LocalTranslator,signal:AbortSignal,
  cache:Map<string,string>) {
  const parts=text.split(protectedPart)
  for (let i=0;i<parts.length;i+=2) {
    const content=parts[i].trim()
    if (!content || !hasWords(content)) continue
    let result=cache.get(content) ?? lookup(content,source)
    if (result===undefined) {
      signal.throwIfAborted()
      result=(await translator.translate(content,{signal})).trim()
      if(!result) throw Error('Bộ dịch trả về nội dung trống.')
      cache.set(content,result)
    }
    parts[i]=parts[i].replace(/\S[\s\S]*\S|\S/u,()=>result)
  }
  const target=parts.join('')
  if(!keepsData(text,target)) throw Error('Bản dịch thay đổi dữ liệu cần giữ.')
  return target
}
