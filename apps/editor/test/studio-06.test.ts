import {fitGrid} from '../src/canvas/grid'
import {describe,expect,it} from 'vitest'
import {collectTargets, snapBox} from '../src/canvas/snap'
import {makeShape} from '../src/doc/factory'
import {SHAPE_KINDS,shapePath} from '../src/render/shapes'
import {shapeNames} from '../src/taki/shape-names'

const box = (x:number,y:number)=>({x,y,w:100,h:100})
const targets = (w:number, h:number, ...others:ReturnType<typeof box>[]) =>
  collectTargets('page',{w,h},others.map(b=>makeShape('rect',b)))

describe('TAKI DESIGN 0.6',()=>{
  it('keeps horizontal constraints while matching a vertical gap',()=>{
    const t=targets(900,900,box(100,300),box(500,300),box(300,100),box(300,500))
    const r=snapBox(box(298,302),t,5,{x:false})
    expect([r.dx,r.dy]).toEqual([0,-2])
  })
  it('keeps vertical constraints even with equal spacing nearby',()=>{
    const t=targets(900,900,box(300,100),box(300,500))
    expect(snapBox(box(300,302),t,5,{y:false}).dy).toBe(0)
  })
  it('keeps an exact page centre ahead of almost equal gaps',()=>{
    const t=targets(1000,1000,box(100,100),box(810,100))
    expect(snapBox(box(450,100),t,6).dx).toBe(0)
  })
  it('uses an equal gap when it is closer than the page centre',()=>{
    const t=targets(1000,1000,box(100,100),box(810,100))
    expect(snapBox(box(454,100),t,6).dx).toBe(1)
  })
  it('offers a distinct label and a valid preview for every built-in shape',()=>{
    const names=SHAPE_KINDS.map(({kind})=>shapeNames[kind])
    expect(new Set(names).size).toBe(23)
    for (const {kind} of SHAPE_KINDS) {
      expect(shapeNames[kind]).toBeTruthy()
      expect(shapePath(kind,40,40)).toMatch(/^M/)
    }
  })
})

describe('Page-aware layout',()=>{
  it('uses one column for a wide title and keeps each box inside the page',()=>{
    const bounds={x:530,y:770,w:820,h:500}
    const boxes=[box(760,800),{...box(530,790),w:635},box(535,920)]
    const pos=fitGrid(boxes,bounds,{w:794,h:1123})!
    pos.forEach((p,i)=>{
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x+boxes[i].w).toBeLessThanOrEqual(794)
      expect(p.y+boxes[i].h).toBeLessThanOrEqual(1123)
      if(i) expect(p.y).toBeGreaterThanOrEqual(pos[i-1].y+boxes[i-1].h)
    })
  })
  it('leaves an impossible layout alone',()=>{
    expect(fitGrid([box(0,0),box(10,10)],box(0,0),{w:150,h:150})).toBeNull()
  })
  it('removes gutters for an exact fit',()=>{
    const cells=Array.from({length:4},()=>box(0,0))
    expect(fitGrid(cells,box(0,0),{w:200,h:200})).toEqual([
      {x:0,y:0},{x:100,y:0},{x:0,y:100},{x:100,y:100},
    ])
  })
})
