import {expect,it} from 'vitest'
import {affected,coversLabel,fresh,looks} from '../src/taki/next/campaign'
import {containsPrinted} from '../src/taki/next/output-review'
import {artDirections,directionCopy} from '../src/taki/next/directions'
it('covers all twelve campaign briefs and lists only formats linked to the modified field',()=>{
 expect(Object.keys(looks)).toHaveLength(12)
 const c=fresh('training');c.variants.story={values:{price:''}}
 expect(affected(c,'price').map(f=>f.key)).toEqual(['poster','portrait','cover','slides'])
 expect(affected(c,'recipient').map(f=>f.key)).toEqual(['certificate'])
 expect(affected(fresh('launch'),'recipient').map(f=>f.key)).toEqual(['slides'])
})
it('checks the complete label rectangle against the normalized crop',()=>{
 expect(coversLabel({x:.2,y:0,w:.6,h:1},{x:.2,y:.1,w:.6,h:.6})).toBe(true)
 expect(coversLabel({x:.2,y:0,w:.6,h:1},{x:.18,y:.1,w:.6,h:.6})).toBe(false)
})
it('matches diacritics, SKU and prices without accidentally accepting part of another value',()=>{
 expect(containsPrinted('Học viên: NGUYỄN  HÀ AN','Nguyễn Hà An','name')).toBe(true)
 expect(containsPrinted('Học viên: Nguyễn Hà Anh','Nguyễn Hà An','name')).toBe(false)
 expect(containsPrinted('18.000 đồng','8.000','price')).toBe(false)
 expect(containsPrinted('18.000 đồng','18','price')).toBe(false)
 expect(containsPrinted('Mã SW02-PRO','SW02','sku')).toBe(false)
 expect(containsPrinted('Mã SW02, giá 18.000','SW02','sku')).toBe(true)
})
it('uses different creative briefs for a school and a product',()=>{
 expect(artDirections('Khóa học')).toHaveLength(3)
 expect(artDirections('Khóa học')[1][0]).not.toEqual(artDirections('Đèn livestream')[1][0])
})
it('grounds each design direction in the actual teaching brief',()=>{
 const copy=directionCopy('Khóa học AI, giảng viên Minh An, đầu ra: viết báo cáo, nội dung: thực hành Excel','Ứng dụng AI')
 expect(copy[0]).toEqual({title:'Ứng dụng AI',detail:'Minh An'})
 expect(copy[1].title).toBe('viết báo cáo')
 expect(copy[2].title).toBe('thực hành Excel')
})
