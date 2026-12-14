"""Verify album editing and examine actual MP4/GIF pixels for scene and layer motion."""
import json
import os
import subprocess
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def node(source, path):
    return subprocess.check_output(['node', '--input-type=module', '-e', source, path], cwd=ROOT)

fixture = """
import * as Y from 'yjs'
import {writeFileSync} from 'node:fs'
import {encodePortable} from './apps/editor/src/export/portable.ts'
const doc=new Y.Doc(), map=o=>new Y.Map(Object.entries(o))
const meta={id:'motion-album',title:'Chuyển cảnh QA',width:320,height:180,unit:'px'}
for(const [k,v] of Object.entries(meta))doc.getMap('meta').set(k,v)
const transitions=['none','fade','slide','zoom','flip','circle','none']
for(const [i,transition] of transitions.entries()){
  const id='p'+i,ids=new Y.Array()
  if(i===6)ids.push(['box'])
  doc.getMap('pages').set(id,map({id,name:'Cảnh '+i,background:{type:'solid',color:'#ff0000'},duration:1,transition,elementIds:ids}))
  doc.getArray('pageOrder').push([id])
}
doc.getMap('elements').set('box',map({id:'box',name:'Hình động',type:'shape',shape:'rect',radius:0,stroke:null,fill:{type:'solid',color:'#00ff00'},x:15,y:48,w:32,h:32,rotation:0,opacity:1,motion:[{ms:0,x:0,y:0,scale:1,opacity:.4},{ms:800,x:150,y:0,scale:1.5,opacity:1}]}))
writeFileSync(process.argv[1],Buffer.from(await encodePortable(Y.encodeStateAsUpdate(doc),[]).arrayBuffer()))
"""
read_design = """
import * as Y from 'yjs'
import {readFileSync} from 'node:fs'
import {readTavlaFile} from './apps/editor/src/export/portable.ts'
const d=new Y.Doc()
Y.applyUpdate(d,readTavlaFile(readFileSync(process.argv[1])).update)
const order=d.getArray('pageOrder').toJSON(),pages=d.getMap('pages'),els=d.getMap('elements'),assets=d.getMap('assets')
console.log(JSON.stringify(order.map(id=>({id,images:pages.get(id).get('elementIds').toJSON().map(key=>els.get(key).toJSON()).filter(el=>el.type==='image').map(el=>({id:el.id,name:assets.get(el.assetId).name,x:el.x,y:el.y,w:el.w,h:el.h}))}))))
"""

def frame(file, sec):
    if file.suffix=='.gif':
        with Image.open(file) as gif:
            elapsed=0
            for index in range(gif.n_frames):
                gif.seek(index)
                elapsed+=gif.info['duration']
                if elapsed>round(sec*1000):
                    return gif.convert('RGB')
            raise AssertionError(f'No GIF frame at {sec}s')
    raw=subprocess.check_output(['ffmpeg','-v','error','-i',file,'-ss',str(sec),'-frames:v','1','-threads','1',
                                '-pix_fmt','rgb24','-f','rawvideo','-'])
    return Image.frombytes('RGB',(320,180),raw)

def check_video(file):
    assert frame(file,.25).getpixel((1,1))[0]>230
    for i in range(1,6):
        f=frame(file,i+.08)
        def red(x,y):
            return f.getpixel((x,y))[0]
        if i==1:
            assert 25<red(1,1)<215 and abs(red(160,90)-red(1,1))<9
        elif i==2:
            assert red(1,90)<12 and red(315,90)>32
        elif i==3:
            assert red(1,90)<12 and red(25,90)>32 and red(160,1)<12
        elif i==4:
            assert red(25,90)<12 and red(160,1)>32
        else:
            assert red(160,90)>230 and red(25,90)<12 and red(160,2)<12
    points=[]
    for sec in (6.10,6.40,6.90):
        image=frame(file,sec)
        xs=[x for x in range(320) if image.getpixel((x,64))[1]>65]
        points.append(((xs[0]+xs[-1])/2,len(xs),image.getpixel((xs[len(xs)//2],64))[1]))
    assert all(a[0]+35<b[0] and a[1]<b[1] and a[2]+25<b[2] for a,b in zip(points,points[1:])), points

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder=Path(tmp)
    design=folder/'scenes.takidesign'
    node(fixture,design)
    for i in range(10):
        Image.new('RGB',(64,40),(20+i*23,80,i*16)).save(folder/f'{i:02}.png')
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT/'dist/app'))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    try:
        page=browser.new_page(viewport={'width':1440,'height':960},accept_downloads=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(12000)
        page.goto(f'http://127.0.0.1:{server.server_port}/#/home')
        page.get_by_label('Tệp cần mở').set_input_files(design)
        def btn(name):
            return page.get_by_role('button',name=name,exact=True)
        def download(label,path):
            with page.expect_download(timeout=120000) as result:
                btn(label).click()
            result.value.save_as(path)
        for suffix in ['mp4','gif']:
            btn('Xuất ảnh').click()
            btn('Xuất MP4 hoặc GIF').click()
            page.get_by_label('Định dạng chuyển động').select_option(suffix)
            if suffix=='mp4':
                page.get_by_label('Xuất kèm âm thanh').uncheck()
            file=folder/('motion.'+suffix)
            download('Tải '+suffix.upper(),file)
            check_video(file)
            print('PASS',suffix,'five transitions plus animated translation, scale and opacity',flush=True)
        shape=page.locator('.page-stage [data-id="box"]')
        shape.click()
        page.locator('.tk-rail').get_by_role('button',name='Chuyển động',exact=True).click()
        page.get_by_text('Mốc chuyển động',exact=True).click()
        page.get_by_label('Thời điểm (giây)').fill('0.4')
        btn('Thêm mốc').click()
        horizontal=page.get_by_label('Dịch ngang (px)')
        expect(horizontal).to_have_value('75')
        horizontal.fill('-12')
        horizontal.press('Enter')
        btn('0 s').click()
        btn('0.4 s').click()
        expect(horizontal).to_have_value('-12')
        btn('Xóa mốc').click()
        expect(btn('0.4 s')).to_have_count(0)
        print('PASS add, interpolate, edit negative offset and delete a motion point in the editor',flush=True)
        page.locator('.tk-rail').get_by_role('button',name='Khung ảnh',exact=True).click()
        panel=page.locator('.album-tools')
        panel.get_by_label('Chọn hoặc thả ảnh cho album').set_input_files(sorted(folder.glob('*.png')))
        panel.get_by_role('button',name='Đưa ảnh 2 lên trước').click()
        btn('Tạo 3 trang album').click()
        expect(panel.get_by_role('status')).to_contain_text('Đã thêm 3 trang.')
        panel.get_by_label('Bố cục album').select_option('4')
        btn('Đổi bố cục nhóm đang chọn').click()
        btn('Ô 1').click()
        btn('Ô 2').click()
        slider=panel.get_by_role('slider',name='Đường chia ngang',exact=False).first
        initial=int(slider.input_value())
        slider.focus()
        slider.press('ArrowRight')
        expect(slider).to_have_value(str(initial+1))
        btn('Lưu dự án').click()
        output=folder/'album.takidesign'
        download('Tải tệp dự án',output)
        saved=json.loads(node(read_design,output))
        assert [p['id'] for p in saved if not p['images']]==[f'p{i}' for i in range(7)]
        albums=[p['images'] for p in saved if p['images']]
        assert [len(rows) for rows in albums]==[4,4,2]
        assert [row['name'] for rows in albums for row in rows]==[f'{i:02}.png' for i in range(10)]
        first=albums[0]
        assert first[0]['w']==320 and first[0]['y']==0 and first[0]['h']>100
        assert all(row['y']>first[0]['h'] for row in first[1:])
        assert not errors,errors
        print('PASS album of ten, reorder, 4+4+2 pages, relayout, swap, resize and portable save',flush=True)
    finally:
        browser.close()
        server.shutdown()
