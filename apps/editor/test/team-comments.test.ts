import {expect,it} from 'vitest'
import * as Y from 'yjs'
import {DesignDoc} from '../src/doc/design'

it('keeps concurrent thread replies, the resolved flag and older embedded replies',()=>{
  const a=new DesignDoc(),b=new DesignDoc()
  const old={author:'Mai',color:'#123456',text:'Có sẵn',at:1}
  a.setComment({id:'c',pageId:'p',x:0,y:0,...old,resolved:false,replies:[old]})
  Y.applyUpdate(b.ydoc,Y.encodeStateAsUpdate(a.ydoc))
  a.appendReply('c',{...old,text:'Bên A',at:3})
  b.appendReply('c',{...old,text:'Bên B',at:2})
  a.setComment({...a.comments.get('c')!,resolved:true})
  Y.applyUpdate(b.ydoc,Y.encodeStateAsUpdate(a.ydoc))
  Y.applyUpdate(a.ydoc,Y.encodeStateAsUpdate(b.ydoc))
  expect(a.snapshot.comments.c.replies.map(r=>r.text)).toEqual(['Có sẵn','Bên B','Bên A'])
  expect(a.snapshot.comments.c).toEqual(b.snapshot.comments.c)
  expect(a.snapshot.comments.c.resolved).toBe(true)
  a.deleteComment('c')
  Y.applyUpdate(b.ydoc,Y.encodeStateAsUpdate(a.ydoc))
  expect(b.snapshot.comments.c).toBeUndefined()
  a.destroy();b.destroy()
})
