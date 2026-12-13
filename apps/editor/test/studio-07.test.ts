import {describe,it,expect} from 'vitest'
import {backgroundMask} from '../src/tools/cutout'
import {resizeSnapshot} from '../src/canvas/resize'
import {gridElements,GRIDS} from '../src/panels/collage'
import {makeImage,makeShape,makeText} from '../src/doc/factory'
import {catalog} from '../src/taki/catalog'
import {findCards,emptyFilters} from '../src/taki/browse'
import {DesignDoc} from '../src/doc/design'

function pixels(rows:string[]){
  const color:Record<string,number[]>={W:[255,255,255,255],G:[248,248,248,255],B:[0,0,0,255],T:[255,255,255,0]}
  return new Uint8ClampedArray(rows.join('').split('').flatMap(k=>color[k]))
}

describe('Tách nền trên máy',()=>{
  it('preserves an enclosed highlight with the same colour as the background',()=>{
    const rgb=pixels(['WWWWW','WBBBW','WBWBW','WBBBW','WWWWW'])
    const mask=backgroundMask(rgb,5,5,10)
    expect(mask.filter(v=>v===0)).toHaveLength(16)
    expect(mask[12]).toBe(255)
    expect(rgb[3]).toBe(255)
  })
  it('samples only a connected island and clamps boundary clicks',()=>{
    const rgb=pixels(['WWW','WBW','WWW'])
    expect([...backgroundMask(rgb,3,3,20,{x:.5,y:.5})]).toEqual([255,255,255,255,0,255,255,255,255])
    expect(backgroundMask(rgb,3,3,20,{x:1,y:1})[8]).toBe(0)
  })
  it('adjusts tolerance for a slightly shaded background',()=>{
    const data=pixels(['WWWWW','WGBGW','WWWWW'])
    expect(backgroundMask(data,5,3,1)[6]).toBe(255)
    expect(backgroundMask(data,5,3,10)[6]).toBe(0)
    expect(backgroundMask(data,5,3,10)[7]).toBe(255)
  })
  it('ignores borders that are already transparent',()=>{
    expect([...backgroundMask(pixels(['TTT','TWT','TTT']),3,3,12)]).toEqual(Array(9).fill(255))
  })
  it('does not wrap a fill from one row to another',()=>{
    const data=pixels(['BBW','WBB'])
    expect(backgroundMask(data,3,2,16,{x:.99,y:0})[3]).toBe(255)
  })
})

describe('Biên tập 0.7',()=>{
  it('builds six distinct grouped collages with valid empty frames',()=>{
    expect(GRIDS).toHaveLength(6)
    for(const grid of GRIDS){
      const cells=gridElements(grid,90)
      expect(new Set(cells.map(el=>el.groupId)).size).toBe(1)
      expect(new Set(cells.map(el=>el.id)).size).toBe(cells.length)
      expect(cells.every(e=>e.w>0 && e.h>0 && !e.assetId && e.x+e.w<=900 && e.y+e.h<=900)).toBe(true)
    }
  })
  it('keeps all layers editable, centred, cropped and independent of the original',()=>{
    const doc=new DesignDoc()
    doc.setMeta({width:500,height:500})
    const a=doc.addPage(),b=doc.addPage()
    const t=makeText({text:'Hà Nội',x:50,y:25,w:220,h:50,fontSize:40,takiPattern:'{{venue}}',rotation:20})
    const photo=makeImage({assetId:'a',w:500,h:500,crop:{x:.25,y:.25,w:.5,h:.5}})
    const rect=makeShape('rect',{x:10,y:30,w:100,h:100,radius:20,locked:true})
    doc.addElements(a,[photo,t]);doc.addElements(b,[rect])
    const snapshot=doc.toSnapshot(),original=structuredClone(snapshot)
    const next=resizeSnapshot(snapshot,1000,1600,()=>({width:500,height:500}),'fit')
    expect(next.elements[t.id]).toMatchObject({fontSize:80,y:350,x:100,rotation:20,takiPattern:'{{venue}}'})
    expect(next.elements[rect.id]).toMatchObject({radius:40,x:20,y:360,locked:true})
    expect(next.elements[photo.id]).toMatchObject({w:1000,h:1600,crop:{w:.3125,h:.5}})
    expect(next.pageOrder).toHaveLength(2)
    expect(snapshot).toEqual(original)
    doc.destroy()
  })
  it('keeps a right-aligned object anchored in smart mode',()=>{
    const doc=new DesignDoc()
    doc.setMeta({width:600,height:600})
    const id=doc.addPage()
    const right=makeShape('rect',{x:490,y:35,w:100,h:100})
    doc.addElement(id,right)
    expect(resizeSnapshot(doc.toSnapshot(),1200,600,()=>undefined,'smart').elements[right.id].x).toBe(1090)
    doc.destroy()
  })
  it('offers a Vietnamese template for every industry with batch fields',()=>{
    const rows=findCards('','',{...emptyFilters(),source:['vn']})
    expect(rows).toHaveLength(112)
    expect(new Set(rows.flatMap(c=>c.industries)).size).toBe(12)
    expect(rows.every(c=>c.fields.length>=2 && c.layers>=8)).toBe(true)
    expect(catalog.filter(c=>c.fields.length)).toHaveLength(124)
    expect(findCards('doi sach')[0].key).toBe('vn:doi-sach')
  })
})
