import {describe, expect, it} from 'vitest'
import {motionAt, transitionAt, transitionMs} from '../src/render/motion'
import type {PageTransition} from '../src/doc/types'

describe('Mốc chuyển động', () => {
  const points = [
    {ms:500,x:100,y:-20,scale:2,opacity:0.5},
    {ms:1500,x:200,y:20,scale:1,opacity:1},
  ]
  it('nội suy từ vị trí ban đầu và giữa hai mốc', () => {
    expect(motionAt(points,250)).toEqual({ms:250,x:50,y:-10,scale:1.5,opacity:.75})
    expect(motionAt(points,1000)).toEqual({ms:1000,x:150,y:0,scale:1.5,opacity:.75})
    expect(motionAt(points,2000)).toEqual(points[1])
  })
  it('áp dụng mốc tại thời điểm 0', () => {
    expect(motionAt([{...points[0],ms:0}],0)).toEqual({...points[0],ms:0})
  })
  it.each(Object.keys(transitionMs) as PageTransition[])('trang hiển thị đầy đủ cuối hiệu ứng %s', kind => {
    expect(transitionAt(kind,transitionMs[kind])).toEqual({alpha:1,x:0,sx:1,sy:1,radius:1})
  })
})
