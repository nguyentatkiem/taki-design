import {describe,it,expect} from 'vitest'
import {DesignDoc} from '../src/doc/design'
import {attachAutosave,mergeChanges} from '../src/io/auto-save'
import {validName} from '../src/io/project-manager'
import {parsePalette} from '../src/taki/Brands'
import * as Y from 'yjs'

describe('TAKI DESIGN 0.3',()=>{
  it('chỉ báo đã lưu khi hoàn tất giao dịch cho cả lần sửa xảy ra trong lúc lưu',async()=>{
    const doc=new DesignDoc(),written:Uint8Array[]=[]
    let finish!:()=>void,started!:()=>void
    const first=new Promise<void>(r=>{started=r})
    const hold=new Promise<void>(r=>{finish=r})
    const saver=attachAutosave(doc,async items=>{written.push(mergeChanges(items));started();await hold})
    doc.setMeta({title:'Một'});await first
    doc.setMeta({title:'Hai'});expect(saver.getStatus()).toBe('saving')
    finish();await saver.flush();expect(saver.getStatus()).toBe('saved')
    const copy=new DesignDoc();Y.applyUpdate(copy.ydoc,mergeChanges(written));expect(copy.snapshot.meta.title).toBe('Hai')
    saver.detach();doc.destroy();copy.destroy()
  })
  it('giữ cập nhật khi giao dịch bị từ chối và ghi lại đúng thứ tự',async()=>{
    const doc=new DesignDoc(),copy=new DesignDoc();let fail=true
    const saver=attachAutosave(doc,async changes=>{if(fail)throw Error('Quota');Y.applyUpdate(copy.ydoc,mergeChanges(changes))})
    doc.setMeta({title:'Tên đã sửa'});await expect(saver.flush()).rejects.toThrow('Quota')
    expect(saver.getStatus()).toBe('error')
    fail=false;await saver.flush();expect(copy.snapshot.meta.title).toBe('Tên đã sửa');expect(saver.getStatus()).toBe('saved')
    saver.detach();doc.destroy();copy.destroy()
  })
  it.each(['','  ','a'.repeat(161)])('từ chối tên dự án hoặc thư mục không hợp lệ',name=>expect(()=>validName(name)).toThrow())
  it('chuẩn hóa khoảng trắng đầu cuối trong tên tiếng Việt',()=>expect(validName('  Minh Trí  ')).toBe('Minh Trí'))
  it.each(['', '#GG221A','red','#fff','#112233, x'])('chặn bảng màu không hợp lệ',v=>expect(()=>parsePalette(v)).toThrow())
  it('chuẩn hóa mã màu và giữ thứ tự',()=>expect(parsePalette('#abcd01, #ABCd01 #1a2b3c')).toEqual(['#ABCD01','#1A2B3C']))
})
