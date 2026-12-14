import {catalog as cards,sourceNames,sourceOf} from './catalog-index'
import {campaigns,type CampaignKind} from './campaign-presets'
import industries from './industries.json'
export {industries}
import type { Card, Style } from './catalog'

export type Section = 'home' | 'templates' | 'personal' | 'favorites' | 'projects' | 'brand' | 'trash' | 'settings'
export type Facet = 'source' | 'ratio' | 'content' | 'industry'
export type Filters = Record<Facet, string[]>
export const facets = {
  industry: {title:'Ngành nghề', choices:industries},
  source: { title: 'Nguồn mẫu', choices: sourceNames },
  ratio: { title: 'Tỷ lệ', choices: { portrait: 'Dọc', landscape: 'Ngang', square: 'Vuông' } },
  content: { title: 'Loại mẫu', choices: { single: 'Một trang', multi: 'Nhiều trang', fields: 'Điền nhanh' } }
}
export const facetKeys: Facet[] = ['source', 'ratio', 'content', 'industry']
export const groups = [...new Set(cards.map(card => card.group))]
export const emptyFilters = (): Filters => ({ source: [], ratio: [], content: [], industry: [] })
export function normalize(text: string) {
  return text.toLocaleLowerCase('vi-VN').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const synonyms = [
  ['thực đơn','menu'], ['chứng nhận','chứng chỉ','certificate','bằng khen'],
  ['áp phích','poster'], ['danh thiếp','name card','business card','card visit'],
  ['ảnh bìa video','thumbnail','youtube'], ['trình chiếu','slide','thuyết trình','deck'],
  ['trích dẫn','quote'], ['hóa đơn','invoice'], ['bìa tạp chí','magazine'],
  ['mạng xã hội','social'], ['sự kiện','event'], ['kế hoạch','planner']
].map(words => words.map(normalize))
const courseCards = ['vn:ai-sales','cv:course-intro','hycanvas:course-launch-wide','hycanvas:coding-bootcamp-banner',
  ...Array.from({length:10},(_,i)=>'vn:viet-class-'+(i+1))]
const needs = [
  {kind:'training',phrases:['khai giảng','mở lớp'],keys:courseCards},
  {kind:'enrollment',phrases:['tuyển sinh','chiêu sinh','ghi danh'],keys:[...courseCards,'hycanvas:summer-camp-poster','hycanvas:music-lesson-flyer','hycanvas:photography-workshop-post','vn:nganh-18-9']},
  {kind:'livestream',phrases:['livestream','live stream','phát trực tiếp','bán hàng trực tiếp'],keys:['vn:live-schedule','vn:live-cover','hycanvas:webinar-yt-cover']},
  {kind:'clinic',phrases:['phòng khám','đặt lịch khám','lịch khám','nhắc lịch hẹn'],keys:['vn:clinic-week','vn:clinic-appointment']}
] satisfies {kind:CampaignKind;phrases:string[];keys:string[]}[]
const needPhrases=needs.flatMap(need=>need.phrases.map(normalize))
export const suggestedNeeds=needs.map(need=>campaigns[need.kind].name)
export function matchingCampaigns(query:string):CampaignKind[]{
  const q=normalize(query)
  if(!q)return []
  return (Object.keys(campaigns) as CampaignKind[]).filter(kind=>{
    const terms=needs.find(need=>need.kind===kind)?.phrases??[campaigns[kind].name]
    return terms.some(term=>(' '+q+' ').includes(' '+normalize(term)+' '))
  })
}
const index = cards.map((card, order) => {
  const title = normalize(card.name)
  const group = normalize(card.group)
  const tags = normalize(card.slug + ' ' + card.original + ' ' + (card.tags??[]).join(' ') + ' ' + (card.fields.length ? 'điền nhanh' : ''))
  const needTags = needs.filter(need=>need.keys.includes(card.key)).flatMap(need=>need.phrases.map(normalize))
  const source = sourceOf(card)
  const vocabulary = [title, group, tags].join(' ')
  const aliases = synonyms.filter(words => words.some(word => (' '+vocabulary+' ').includes(' '+word+' '))).flat()
  return {card, order, title, tags, group, source, needTags, vocabulary: [vocabulary,...needTags,...card.industries.map(id=>normalize(industries[id as keyof typeof industries])),...aliases, normalize(sourceNames[source])].join(' ')}
})
export function findCards(query: string, group = '', filters = emptyFilters(), allowed?: ReadonlySet<string>) {
  const q = normalize(query), words = q.split(' ').filter(Boolean)
  const phrases=needPhrases.filter(phrase=>(' '+q+' ').includes(' '+phrase+' '))
  const rows = index.filter(row => {
    const c = row.card
    if (allowed && !allowed.has(c.key)) return false
    if (group && c.group !== group) return false
    if (filters.industry?.length && !filters.industry.some(k => c.industries.includes(k))) return false
    if (filters.source.length && !filters.source.includes(row.source)) return false
    const ratio = c.w === c.h ? 'square' : c.w > c.h ? 'landscape' : 'portrait'
    if (filters.ratio.length && !filters.ratio.includes(ratio)) return false
    if (filters.content.length && !filters.content.some(kind =>
        kind === 'fields' ? c.fields.length > 0 : kind === 'multi' ? c.pages > 1 : c.pages === 1)) return false
    // Keep a known expression together: 'lịch khám' should not match 'du lịch' plus 'khám phá'.
    if (!phrases.every(phrase=>(' '+row.vocabulary+' ').includes(' '+phrase+' '))) return false
    return words.every(word => row.vocabulary.includes(word))
  })
  if (!q) return rows.map(row => row.card)
  const rank = (row: typeof index[number]) => {
    if (row.title === q) return 5
    if (row.title.startsWith(q)) return 4
    if (words.every(word => row.title.includes(word))) return 3
    if (row.needTags.includes(q) || words.every(word => row.tags.includes(word))) return 2
    return 1
  }
  const ranked = rows.map(row => ({row, score: rank(row)}))
  return ranked.sort((a,b) => b.score-a.score || a.row.order-b.row.order).map(({row}) => row.card)
}
export type BrowseState = {section:Section; q:string; group:string; filters:Filters}
export function readBrowse(hash: string): BrowseState {
  const [path, search] = hash.replace(/^#\/?/, '').split('?')
  if(path==='hycanvas')return readBrowse('#/templates?source=hycanvas'+(search?'&'+search:''))
  const section: Section = ['templates','personal','projects','favorites','brand','trash','settings'].includes(path) ? path as Section : 'home'
  const params = new URLSearchParams(search)
  const filters = emptyFilters()
  for (const k of facetKeys) filters[k] = [...new Set(params.getAll(k))].filter(v => Object.hasOwn(facets[k].choices, v))
  const group = params.get('group') || ''
  return {section, q:params.get('q') || '', group:groups.includes(group) ? group : '', filters}
}
export function browseHash(state:BrowseState) {
  const params = new URLSearchParams()
  if (state.q) params.set('q',state.q)
  if (state.group) params.set('group',state.group)
  for (const k of facetKeys) for (const v of state.filters[k]) params.append(k,v)
  return '#/'+state.section+(params.size?'?'+params.toString():'')
}
export function coverUrl(card:Card, style:Style='base') {
  return './covers/'+card.key.replace(':','-')+'-'+style+'.webp'
}
export function validDimensions(w:number,h:number) {
  return [w,h].every(v=>Number.isInteger(v) && v>=1 && v<=15000)
}

