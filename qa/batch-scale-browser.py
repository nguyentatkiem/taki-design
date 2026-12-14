"""Exercise the built offline editor with a 300-row workbook, portraits and QR links."""
import io, os, subprocess, tempfile, threading, zipfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from openpyxl import Workbook
from pyzbar.pyzbar import decode, ZBarSymbol
from PIL import Image
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder=Path(tmp)
    book=Workbook()
    book.active.title='Hướng dẫn'
    sheet=book.create_sheet('Học viên')
    sheet.append(['HoTen','MaHocVien','DichQR','Anh'])
    def portrait(i):
        return (i%256,39+(i//256)*120,(17*i)%256)
    for i in range(300):
        sheet.append([f'Học viên {i+1}',f'HV{i+1:03}',f'https://example.org/hv/{i+1}',f'anh{i:03}'])
    book.save(folder/'hoc-vien.xlsx')
    for i in range(300):
        Image.new('RGB',(60,60),portrait(i)).save(folder/f'anh{i:03}.png')
    # Use the application's Y.Doc file format; start with one text, one photo frame and one QR.
    fixture="""
import * as Y from 'yjs'
import {writeFileSync} from 'node:fs'
import {encodePortable} from './apps/editor/src/export/portable.ts'
const doc=new Y.Doc()
const map=object=>new Y.Map(Object.entries(object))
for(const [k,v] of Object.entries({id:'scale',title:'Chứng nhận QA',width:480,height:240,unit:'px'}))doc.getMap('meta').set(k,v)
const ids=new Y.Array(); ids.push(['name','portrait','qr'])
doc.getArray('pageOrder').push(['p'])
doc.getMap('pages').set('p',map({id:'p',name:'Chứng nhận',background:{type:'solid',color:'#ffffff'},duration:2,transition:'none',elementIds:ids}))
const layers=doc.getMap('elements')
const base={rotation:0,opacity:1}
layers.set('name',map({...base,id:'name',type:'text',name:'Tên',x:15,y:16,w:430,h:50,text:'{{hoten}}',fontSize:22,fontFamily:'DM Sans',fontWeight:600,color:'#171717',align:'left',lineHeight:1.3,letterSpacing:0,curve:0,effect:{kind:'none'},list:'none'}))
layers.set('portrait',map({...base,id:'portrait',type:'image',name:'Chân dung',x:20,y:78,w:120,h:120,crop:{x:0,y:0,w:1,h:1},assetId:null,filters:{brightness:0,contrast:0,saturation:0,temperature:0,tint:0,blur:0,vignette:0,grain:0,preset:'none',duotone:null},mask:null,radius:0}))
layers.set('qr',map({...base,id:'qr',type:'qr',name:'Xác nhận',x:267,y:70,w:145,h:145,value:'initial',color:'#000000',background:'#ffffff',margin:2}))
writeFileSync(process.argv[1],Buffer.from(await encodePortable(Y.encodeStateAsUpdate(doc),[]).arrayBuffer()))
"""
    design=folder/'test.takidesign'
    subprocess.run(['node','--input-type=module','-e',fixture,str(design)],cwd=root,check=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root/'dist/app'))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    try:
        page=browser.new_page(viewport={'width':1440,'height':960},accept_downloads=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/#/home')
        page.get_by_label('Tệp cần mở').set_input_files(design)
        page.get_by_role('button',name='Hàng loạt',exact=True).click()
        page.locator('.batch-input input[type=file]').set_input_files(folder/'hoc-vien.xlsx')
        page.get_by_label('Trang tính').select_option('Học viên')
        page.get_by_label('Ảnh · Chân dung',exact=True).select_option(':Anh')
        page.get_by_label('QR · Xác nhận',exact=True).select_option(':DichQR')
        expect(page.locator('.batch-mapping').get_by_role('alert')).to_contain_text('Dòng 2')
        page.get_by_label('Ảnh theo dữ liệu',exact=True).set_input_files(sorted(folder.glob('anh*.png')))
        page.get_by_label('Tên tệp PNG').fill('{MaHocVien}-{HoTen}')
        expect(page.get_by_text('300 bản hợp lệ',exact=True)).to_be_visible()
        page.get_by_label('Xem bản ghi').select_option('299')
        with page.expect_download(timeout=180000) as result:
            page.get_by_role('button',name='Xuất ZIP',exact=True).click()
        result.value.save_as(folder/'output.zip')
        with zipfile.ZipFile(folder/'output.zip') as archive:
            assert archive.testzip() is None and len(archive.namelist())==300
            for i in range(1,301):
                data=archive.read(f'HV{i:03}-Học viên {i}.png')
                image=Image.open(io.BytesIO(data)).convert('RGB')
                assert image.size==(480,240)
                assert image.getpixel((80,130))==portrait(i-1)
                qr=decode(image.crop((267,70,412,215)),symbols=[ZBarSymbol.QRCODE])
                assert [code.data for code in qr]==[f'https://example.org/hv/{i}'.encode()], i
        assert not errors,errors
        print('PASS XLSX sheet selection, 300 rows, missing-photo line, custom filenames, 300 correct portraits and 300 independently decoded QR URLs')
    finally:
        browser.close()
        server.shutdown()
