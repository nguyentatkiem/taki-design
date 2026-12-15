"""Exercise the built offline editor with a 300-row workbook, portraits and QR links."""
import base64, csv, io, os, re, subprocess, tempfile, threading, zipfile
import fitz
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
    sheet.append(['HoTen','MaHocVien','DichQR','Anh','GhiChu'])
    def portrait(i):
        return (i%256,39+(i//256)*120,(17*i)%256)
    for i in range(300):
        if i==70:
            sheet.append([None])
        sheet.append([f'Học viên {i+1}',f'HV{i+1:03}',f'https://example.org/hv/{i+1}',f'anh{i:03}','Dòng một\nDòng hai' if i==3 else ''])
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
doc.getArray('pageOrder').push(['back'])
doc.getMap('pages').set('back',map({id:'back',name:'Mặt sau',background:{type:'solid',color:'#31337a'},duration:2,transition:'none',elementIds:new Y.Array()}))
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
        page.get_by_label('Công cụ dự án').click()
        page.get_by_role('button',name='Hàng loạt',exact=True).click()
        page.locator('.batch-input input[type=file]').set_input_files(folder/'hoc-vien.xlsx')
        page.get_by_label('Trang tính').select_option('Học viên')
        page.get_by_label('Ảnh · Chân dung',exact=True).select_option(':Anh')
        page.get_by_label('QR · Xác nhận',exact=True).select_option(':DichQR')
        expect(page.locator('.batch-mapping').get_by_role('alert')).to_contain_text('Dòng 2')
        def button(text):
            return page.get_by_role('button',name=text,exact=True)
        def save(label,target):
            with page.expect_download(timeout=180000) as result:
                button(label).click()
            result.value.save_as(target)
            return result.value.suggested_filename
        error_file=folder/'errors.csv'
        save('Tải danh sách lỗi CSV',error_file)
        with error_file.open(encoding='utf-8-sig') as handle:
            report=list(csv.DictReader(handle))
        assert len(report)==300 and report[-1]['Dòng nguồn']=='302'
        photos=sorted(folder.glob('anh*.png'))
        broken=folder/'broken'/photos[123].name
        broken.parent.mkdir()
        broken.write_bytes(b'invalid image')
        page.get_by_label('Ảnh theo dữ liệu',exact=True).set_input_files(photos[:123]+[broken]+photos[124:])
        button('Kiểm tra toàn bộ').click()
        expect(page.get_by_role('status').filter(has_text='1 bản cần sửa')).to_be_visible(timeout=60000)
        expect(page.get_by_label('Dòng cần sửa')).to_have_value('123')
        save('Tải danh sách lỗi CSV',error_file)
        with error_file.open(encoding='utf-8-sig') as handle:
            report=list(csv.DictReader(handle))
        assert len(report)==1 and report[0]['Dòng nguồn']=='126'
        print('PASS report for 300 missing photos and one damaged portrait with original XLSX row numbers',flush=True)
        page.get_by_label('Ảnh theo dữ liệu',exact=True).set_input_files(photos)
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
        page.get_by_label('Chia thành nhiều tệp').check()
        page.get_by_label('Số bản tối đa mỗi tệp').fill('100')
        first_part=folder/'first.zip'
        assert save('Tải phần tiếp theo',first_part)=='taki-design-0001-0100.zip'
        expect(page.get_by_text('100/300 bản đã xuất',exact=False).first).to_be_visible()
        page.get_by_label('Xem bản ghi').select_option('100')
        button('Sửa dữ liệu dòng 103').click()
        page.get_by_label('Sửa ô MaHocVien').fill('HV001')
        page.get_by_label('Sửa ô HoTen').fill('Học viên 1')
        button('Áp dụng sửa dòng').click()
        expect(button('Tải phần tiếp theo')).to_be_disabled()
        expect(page.get_by_label('Dòng cần sửa').locator('option')).to_have_count(3)
        button('Sửa dữ liệu dòng 103').click()
        page.get_by_label('Sửa ô MaHocVien').fill('HV101B')
        page.get_by_label('Sửa ô HoTen').fill('Học viên 101')
        button('Áp dụng sửa dòng').click()
        expect(page.get_by_text('100/300 bản đã xuất',exact=False).first).to_be_visible()
        page.evaluate('window.showDirectoryPicker=async()=>navigator.storage.getDirectory()')
        button('Lưu các phần vào thư mục').click()
        expect(page.locator('progress')).to_have_attribute('value',re.compile(r'^1(?:0[4-9]|[1-9][0-9])$'))
        button('Hủy xuất').click()
        expect(page.get_by_text('Đã hủy xuất.',exact=False)).to_be_visible()
        expect(page.get_by_text('100/300 bản đã xuất',exact=False).first).to_be_visible()
        button('Tiếp tục lưu vào thư mục').click()
        expect(page.get_by_text('300/300 bản đã xuất',exact=False).first).to_be_visible(timeout=180000)
        expect(button('Tải phần tiếp theo')).to_be_disabled()
        contents=page.evaluate("""async()=>{
          const result={}, root=await navigator.storage.getDirectory()
          for await(const entry of root.values()){
            if(entry.kind!=='directory'||!entry.name.startsWith('TAKI-'))continue
            for await(const f of entry.values()){
              const bytes=new Uint8Array(await (await f.getFile()).arrayBuffer())
              result[f.name]=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob([bytes]))})
            }
          }
          return result
        }""")
        assert set(contents)=={'taki-design-0101-0200.zip','taki-design-0201-0300.zip'}
        parts=[first_part]+[io.BytesIO(base64.b64decode(contents[key])) for key in sorted(contents)]
        with zipfile.ZipFile(folder/'output.zip') as original:
            for part_number,part in enumerate(parts):
                with zipfile.ZipFile(part) as archive:
                    assert len(archive.namelist())==100 and archive.testzip() is None
                    for i in range(1+part_number*100,101+part_number*100):
                        key=f'HV{i:03}-Học viên {i}.png'
                        renamed=key.replace('HV101-','HV101B-') if i==101 else key
                        assert archive.read(renamed)==original.read(key)
        print('PASS three ZIP ranges, correct all 300 PNGs, edit unsaved row, cancel and resume into a directory',flush=True)
        page.get_by_label('Đầu ra',exact=True).select_option('pdf')
        page.get_by_label('Số bản tối đa mỗi tệp').fill('120')
        for first,last in [(1,120),(121,240),(241,300)]:
            pdf=folder/f'part-{first}.pdf'
            assert save('Tải phần tiếp theo',pdf)==f'taki-design-{first:04}-{last:04}.pdf'
            with fitz.open(pdf) as doc:
                assert len(doc)==last-first+1
                for position,i in [(0,first),(-1,last)]:
                    pix=doc[position].get_pixmap(matrix=fitz.Matrix(2,2))
                    decoded=decode(Image.frombytes('RGB',(pix.width,pix.height),pix.samples),symbols=[ZBarSymbol.QRCODE])
                    assert [q.data for q in decoded]==[f'https://example.org/hv/{i}'.encode()]
        print('PASS three PDFs, 120+120+60 pages, correct QR at every PDF boundary',flush=True)
        button('Đóng').click()
        page.get_by_label('Công cụ dự án').click()
        button('Hàng loạt').click()
        page.get_by_label('Trang nguồn').select_option('all')
        button('Dán bảng dữ liệu').click()
        page.get_by_label('Nội dung danh sách').fill('HoTen\nAn\nBình\nChi')
        button('Ghép cột và xem trước').click()
        page.get_by_label('Số bắt đầu').fill('499')
        page.get_by_label('Chia thành nhiều tệp').check()
        page.get_by_label('Số bản tối đa mỗi tệp').fill('2')
        page.set_viewport_size({'width':390,'height':844})
        for first,last in [(499,500),(501,501)]:
            z=folder/f'cards-{first}.zip'
            assert save('Tải phần tiếp theo',z)==f'taki-design-{first:04}-{last:04}.zip'
            with zipfile.ZipFile(z) as archive:
                assert archive.namelist()==[f'{i:04}-p{p:02}.png' for i in range(first,last+1) for p in (1,2)]
                assert Image.open(io.BytesIO(archive.read(f'{last:04}-p02.png'))).getpixel((10,10))[:3]==(49,51,122)
        print('PASS mobile split downloads, double-sided certificates stay together from serial 0499',flush=True)
        assert not errors,errors
        print('PASS XLSX sheet selection, 300 rows, missing-photo line, custom filenames, 300 correct portraits and 300 independently decoded QR URLs')
    finally:
        browser.close()
        server.shutdown()
