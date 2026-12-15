import {fresh,type Campaign,type Shared} from '../next/campaign'
import {kitFormats} from '../campaign-kit'
import type {CampaignKind} from '../campaign-presets'
import type {Table} from '../batch/data'
export const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d')
export type OutputSpec={id:string;format:typeof kitFormats[number]['key'];label:string}
const names=[['portrait','bai doc|anh doc'],['story','stor(?:y|ies)'],['cover','anh bia|bia su kien|cover'],['certificate','chung nhan'],['slides','slide(?:s)?|trinh chieu'],['poster','poster|bai vuong|anh vuong']] as const
const counts:Record<string,number>={mot:1,hai:2,ba:3,bon:4,nam:5,sau:6}
export function outputsFrom(text:string):OutputSpec[]{
 const value=fold(text),found:{at:number;key:OutputSpec['format'];count:number}[]=[]
 for(const [key,pattern] of names){
   for(const m of value.matchAll(new RegExp('(?:^|\\b)(?:(\\d+|mot|hai|ba|bon|nam|sau)\\s+)?(?:'+pattern+')\\b','g'))){
     const count=m[1]?counts[m[1]]??Number(m[1]):1
     if(!Number.isInteger(count)||count<1||count>12)throw Error('Chọn từ 1 đến 12 bản cho mỗi khổ.')
     found.push({at:m.index!,key,count})
   }
 }
 if(!found.length)return outputsFrom('poster, story, ảnh bìa')
 const serial=new Map<string,number>(),out:OutputSpec[]=[]
 for(const f of found.sort((a,b)=>a.at-b.at))for(let i=0;i<f.count;i++){
   const n=(serial.get(f.key)??0)+1;serial.set(f.key,n)
   out.push({id:n===1?f.key:f.key+'-'+n,format:f.key,label:kitFormats.find(k=>k.key===f.key)!.label+(n>1?' '+n:'')})
 }
 if(out.length>16)throw Error('Một chiến dịch theo yêu cầu hỗ trợ tối đa 16 bản.')
 return out
}
export type Columns=Partial<Record<'title'|'sku'|'price'|'brand'|'contact'|'qr',string>>
export function columnDefaults(table:Table):Columns{
 const synonyms={title:/^(ten|ten san pham|san pham|product|name|title)$/,sku:/^(sku|ma|ma hang|ma san pham|product code)$/,price:/^(gia|gia ban|price|hoc phi)$/,brand:/^(thuong hieu|brand)$/,contact:/^(lien he|website|contact)$/,qr:/^(qr|url qr)$/}
 const result:Columns={}
 for(const [k,re] of Object.entries(synonyms)){const h=table.headers.find(h=>re.test(fold(h).trim()));if(h)result[k as keyof Columns]=h}
 return result
}
export function chooseRow(table:Table,columns:Columns,text:string){
 const col=table.headers.indexOf(columns.sku??'')
 if(col<0)return table.rows.length===1?0:-1
 const tokens=fold(text).split(/[^a-z0-9_-]+/u)
 const matches=table.rows.flatMap((row,i)=>row[col]?.trim()&&tokens.includes(fold(row[col].trim()))?[i]:[])
 if(matches.length===1)return matches[0]
 return !matches.length&&table.rows.length===1&&!/(?:sku|ma hang)\s+[a-z0-9-]*\d/.test(fold(text))?0:-1
}
export function plannedCampaign(text:string,base:Campaign,table?:Table,cols:Columns={},row=table?chooseRow(table,cols,text):-1){
 const normalized=fold(text)
 const kind:CampaignKind=/chung nhan/.test(normalized)?'certificate':/hoc|tuyen sinh|dao tao/.test(normalized)?'enrollment':/livestream/.test(normalized)&&!/den|san pham/.test(normalized)?'livestream':/tuyen dung/.test(normalized)?'hiring':'launch'
 const c=fresh(kind)
 const brief=Object.fromEntries(Object.keys(c.brief).map(k=>[k,''])) as Shared
 const capture=(pattern:RegExp)=>text.match(pattern)?.[1]?.trim()??''
 brief.title=capture(/["“]([^"”]+)["”]/u)||capture(/(?:sản phẩm|khóa học|khoá học|chiến dịch)\s*[:=]?\s+([^,;\n.]{2,100})/iu)
 brief.brand=capture(/thương hiệu\s*[:=]?\s+([^,;\n.]+)/iu)
 brief.sku=capture(/(?:sku|mã hàng)\s*[:=]?\s+([\w-]*\d[\w-]*)/iu)
 brief.price=capture(/(?:giá|học phí)\s*[:=]?\s+([\d][\d., ]*(?:đồng|triệu|vnđ|vnd|₫|đ)?)/iu)
 brief.date=capture(/\b(\d{1,2}[/–-]\d{1,2}(?:[/–-]\d{2,4})?)\b/u)
 if(table){const cells=table.rows[row];if(!cells)throw Error('Chọn dòng sản phẩm trong bảng.')
   for(const key of Object.keys(cols) as (keyof Columns)[]){const ix=table.headers.indexOf(cols[key]??'');if(ix>=0)brief[key]=(cells[ix]??'').trim()}
 }
 if(!brief.title)brief.title=capture(/(?:dùng ảnh|ra mắt|mở bán|tuyển sinh)\s+([^,;.\n]{2,100})/iu)
 if(!brief.title)brief.title=brief.sku||text.split(/[,;\n]/)[0].slice(0,100).trim()
 if(!brief.title)throw Error('Nhập tên sản phẩm hoặc mô tả chiến dịch.')
 const outputs=outputsFrom(text),variants:Campaign['variants']={}
 for(const output of outputs)if(output.id!==output.format){
   const n=Number(output.id.split('-').pop())||2
   variants[output.id]={layout:(['split','band','column','frame'] as const)[(n-1)%4],focus:(30+n*17)%100,titleScale:90+(n%3)*7}
 }
 return {...c,brief,mode:base.mode,photo:base.photo,logo:base.logo,safe:base.safe,tone:base.tone,outputs,variants,approved:[]} satisfies Campaign
}
