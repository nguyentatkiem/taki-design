import {it,expect} from 'vitest'
import {chooseRow,columnDefaults,outputsFrom,plannedCampaign} from '../src/taki/assistant/plan'
import {fresh} from '../src/taki/next/campaign'
import {describeReference} from '../src/taki/assistant/references'
import {DesignDoc} from '../src/doc/design'
import {makeText} from '../src/doc/factory'
it('generates ordered, addressable deliverables with multiple independent stories',()=>{
 const out=outputsFrom('Một poster, hai story và một ảnh bìa')
 expect(out.map(o=>o.id)).toEqual(['poster','story','story-2','cover'])
 expect(out.map(o=>o.label)).toContain('Story 2')
 expect(()=>outputsFrom('99 story')).toThrow()
 expect(()=>outputsFrom('10 poster, 10 story')).toThrow()
})
it('uses a matching SKU and the selected spreadsheet row instead of example prices',()=>{
 const t={headers:['Tên sản phẩm','SKU','Giá bán'],rows:[['Bản 1','SW021','500'],['Đèn SUNWAVE','SW02','899.000 ₫']],lines:[2,4]}
 const q='Dùng đèn SW02, một poster hai story',cols=columnDefaults(t),i=chooseRow(t,cols,q)
 expect(i).toBe(1)
 expect(chooseRow(t,cols,'Dùng SKU SW099')).toBe(-1)
 expect(()=>plannedCampaign('Dùng SKU SW099',fresh('launch'),t,cols)).toThrow('Chọn dòng sản phẩm')
 const c=plannedCampaign(q,fresh('training'),t,cols,i)
 expect(c.brief).toMatchObject({sku:'SW02',price:'899.000 ₫',title:'Đèn SUNWAVE',date:'',brand:''})
 expect(c.outputs.map(o=>o.id)).toEqual(['poster','story','story-2'])
 expect(c.approved).toEqual([])
})
it('keeps a reference geometry and typography without distributing the reference copy',()=>{
 const d=new DesignDoc();d.setMeta({title:'TAKI chuẩn',width:1000,height:500})
 try{const p=d.addPage();d.addElement(p,makeText({text:'Nội dung riêng tư',fontSize:90,x:100,y:50,w:700,h:200}))
   const ref=describeReference(d.toSnapshot(),p);expect(ref.roles.heading?.x).toBe(.1)
   expect(ref.roles.heading?.size).toBe(.18);expect(JSON.stringify(ref)).not.toContain('Nội dung riêng tư')
 }finally{d.destroy()}
})
