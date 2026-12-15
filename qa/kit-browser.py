"""Offline end-to-end tests for the 1.1 campaign, handoff and data workflows."""
import functools
import http.server
import io
import json
import os
import re
import threading
import subprocess
import zipfile
from pathlib import Path

import fitz
from PIL import Image
from playwright.sync_api import expect, sync_playwright

repo=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('TAKI_QA_DIR','qa-output/kit')).resolve()
out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(repo/'dist/app')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}/'
errors,external,checks=[],[],[]
def passed(label):
    checks.append(label)
    print('PASS',label,flush=True)
def image(color):
    target=io.BytesIO()
    Image.new('RGB',(90,60),color).save(target,'PNG')
    return target.getvalue()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
    ctx=browser.new_context(viewport={'width':1440,'height':940},accept_downloads=True)
    page=ctx.new_page()
    page.set_default_timeout(18000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:external.append(r.url) if r.url.startswith('http') and not r.url.startswith(origin) else None)
    def btn(label):
        return page.get_by_role('button',name=label,exact=True)
    def save(label,path):
        with page.expect_download(timeout=90000) as event:
            btn(label).click()
        event.value.save_as(path)
        return event.value.suggested_filename
    def paste(locator,text):
        locator.evaluate("""(el,text)=>{const data=new DataTransfer();data.setData('text/plain',text);
          el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))}""",text)
    try:
        page.goto(origin)
        btn('Cài dùng ngoại tuyến').click()
        expect(btn('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=200000)
        ctx.set_offline(True)
        page.reload()
        btn('Bộ chiến dịch').click()
        page.get_by_label('Tên chương trình',exact=True).fill('AI Business Systems')
        btn('Tạo bộ chiến dịch').click()
        expect(page.locator('.kit-grid img')).to_have_count(6,timeout=30000)
        kitfile=out/'TAKI_Bo_khai_giang.zip'
        save('Tải cả bộ ZIP',kitfile)
        expected={'poster':(1080,1080,1),'portrait':(1080,1350,1),'story':(1080,1920,1),'cover':(1920,1005,1),'slides':(1600,900,3),'certificate':(1600,1132,1)}
        with zipfile.ZipFile(kitfile) as z:
            assert z.testzip() is None
            for key,(w,h,n) in expected.items():
                assert z.read(f'{key}/{key}.takidesign').startswith(b'TAVLA')
                for i in range(n):
                    with Image.open(io.BytesIO(z.read(f'{key}/{i+1:02}.png'))) as im:
                        assert im.size==(w,h)
                        assert len(im.resize((80,80)).getcolors(6400))>15
            assert sum(n.endswith('.png') for n in z.namelist())==8
        btn('Mở bản sao · Poster Facebook').click()
        btn('Thêm công cụ').click()
        stage=page.locator('.page-wrap.is-active .page-stage')
        expect(stage).to_contain_text(re.compile(r'AI\s*Business\s*Systems'))
        source=page.url
        passed('6 editable projects and 8 offline PNGs at the requested dimensions')
        btn('Bảng và biểu đồ').click()
        btn('Thêm bảng số liệu').click()
        cell=page.locator('.table-grid input')
        paste(cell.nth(3),'700\t800\n900\t1000')
        expect(cell.first).to_have_value('Tháng')
        expect(cell.nth(4)).to_have_value('700')
        expect(cell.nth(5)).to_have_value('800')
        expect(cell.nth(8)).to_have_value('1000')
        paste(cell.nth(4),'23\n45\n')
        expect(cell.nth(4)).to_have_value('23')
        expect(cell.nth(7)).to_have_value('45')
        expect(cell.nth(8)).to_have_value('1000')
        paste(cell.first,'\tDoanh thu\r\n"Hà\tNội"\t1,234.56\r\n')
        expect(cell.first).to_have_value('')
        expect(cell.nth(2)).to_have_value('Hà\tNội')
        btn('Tạo biểu đồ từ bảng').click()
        btn('Tách khỏi bảng').click()
        number=page.locator('.tk-panel-body tbody input').nth(1)
        expect(number).to_have_value('1234.56')
        number.fill('')
        number.press_sequentially('-12,5')
        number.press('Enter')
        expect(number).to_have_value('-12.5')
        paste(number,'"Khu vực","Doanh thu"\n"Quận 1, TP.HCM","1,250.75"')
        expect(page.locator('.tk-panel-body tbody input').first).to_have_value('Quận 1, TP.HCM')
        expect(number).to_have_value('1250.75')
        page.locator('.tk-panel-body button').filter(has_text='Bảng số liệu ·').first.click()
        passed('Excel paste preserves nearby cells, quoted labels and blank headers; signed decimals work in charts')
        paste(cell.first,'Tháng\tDoanh thu\nTháng 1\t1.250,5\nTháng 2\t860')
        expect(cell.nth(3)).to_have_value('1.250,5')
        btn('Tạo biểu đồ từ bảng').click()
        expect(btn('Sửa bảng nguồn')).to_be_visible()
        btn('Lịch sử phiên bản').click()
        page.get_by_label('Tên mốc').fill('Bản trình duyệt')
        btn('Lưu mốc hiện tại').click()
        row=page.locator('.tk-panel-body .row').filter(has_text='Bản trình duyệt')
        expect(row).to_be_visible()
        btn('Bảng và biểu đồ').click()
        btn('Sửa bảng nguồn').click()
        cell.nth(3).fill('2345')
        page.locator('.tk-panel-body button').filter(has_text='Biểu đồ ·').last.click()
        btn('Tách khỏi bảng').click()
        expect(page.locator('.tk-panel-body tbody input').nth(1)).to_have_value('2345')
        btn('Lịch sử phiên bản').click()
        row.get_by_role('button',name='Khôi phục').click()
        expect(page.locator('.tk-panel-body')).to_contain_text('Trước khi khôi phục')
        btn('Bảng và biểu đồ').click()
        page.locator('.tk-panel-body button').filter(has_text='Biểu đồ ·').last.click()
        btn('Sửa bảng nguồn').click()
        expect(cell.nth(3)).to_have_value('1.250,5')
        passed('Spreadsheet paste, linked chart update, named checkpoint and restoration')
        btn('Hình ảnh').click()
        page.locator('.tk-panel-body input[type=file]').set_input_files({'name':'san-pham.png','mimeType':'image/png','buffer':image('#e54424')})
        expect(page.locator('.page-stage image').last).to_be_visible()
        def publish(path):
            page.get_by_label('Công cụ dự án').click()
            btn('Lưu dự án').click()
            btn('Phát mẫu cho nhân viên').click()
            modal=page.get_by_role('dialog')
            modal.get_by_label('Tên gói mẫu').fill('Bộ mẫu TAKI')
            modal.get_by_role('checkbox',name='AI Business Systems',exact=True).check()
            modal.get_by_label('Nhãn trường AI Business Systems',exact=True).fill('Tên lớp')
            photos=modal.locator('.staff-choice').filter(has_text='san-pham.png')
            if photos.count()==0:
                photos=modal.locator('.staff-choice').filter(has_text='Khung ảnh')
            photos.first.get_by_role('checkbox').check()
            photos.first.get_by_role('textbox').fill('Ảnh sản phẩm')
            return save('Tải gói nhân viên',path)
        assert 'v1' in publish(out/'Nhan_vien_v1.takidesign')
        assert 'v2' in publish(out/'Nhan_vien_v2.takidesign')
        page.goto(origin+'#/home')
        page.locator('.tk-home input[type=file]').set_input_files(out/'Nhan_vien_v2.takidesign')
        expect(page.locator('.staff-room')).to_contain_text('v2')
        expect(page.locator('.tk-editor-header')).to_have_count(0)
        expect(page.locator('.staff-form textarea')).to_have_count(1)
        page.evaluate("""() => {
          const put = IDBObjectStore.prototype.put;
          window.restoreWrites = () => { IDBObjectStore.prototype.put = put };
          IDBObjectStore.prototype.put = function(...args) {
            if(this.name === 'designs') throw new DOMException('full', 'QuotaExceededError');
            return put.apply(this, args);
          };
        }""")
        page.get_by_label('Tên lớp',exact=True).fill('Lớp cần lưu lại')
        expect(btn('Thử lưu lại')).to_be_visible()
        page.evaluate('window.restoreWrites()')
        btn('Thử lưu lại').click()
        expect(page.get_by_text('Đã lưu trên máy',exact=True)).to_be_visible()
        page.reload()
        expect(page.get_by_label('Tên lớp',exact=True)).to_have_value('Lớp cần lưu lại')
        passed('Staff form retries a failed write and keeps the value after reload')
        page.get_by_label('Tên lớp',exact=True).fill('AI cho CEO')
        page.get_by_label('Ảnh sản phẩm',exact=True).set_input_files({'name':'moi.png','mimeType':'image/png','buffer':image('#1933ee')})
        expect(btn('Xuất PNG trang này')).to_be_enabled()
        save('Xuất PNG trang này',out/'poster-nhan-vien.png')
        save('Xuất PDF tất cả trang',out/'poster-nhan-vien.pdf')
        with fitz.open(out/'poster-nhan-vien.pdf') as pdf:assert len(pdf)==1
        with Image.open(out/'poster-nhan-vien.png') as im:assert im.size==(1080,1080)
        save('Tải bản đã điền',out/'Ban_da_dien.takidesign')
        subprocess.run(['node','--input-type=module','-e',"""
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as Y from 'yjs'
function read(path) {
  const d=new Y.Doc(),bytes=fs.readFileSync(path)
  assert.equal(bytes.subarray(0,7).toString(),'TAVLA1\\n')
  Y.applyUpdate(d,bytes.subarray(7))
  return {meta:d.getMap('meta').toJSON(),els:d.getMap('elements').toJSON()}
}
const [before,after]=process.argv.slice(1).map(read)
assert.deepEqual(before.meta.takiStaff,after.meta.takiStaff)
const fields=new Map(before.meta.takiStaff.fields.map(f=>[f.id,f.kind]))
for(const [id,el] of Object.entries(before.els)) {
  const out=after.els[id]
  if(!fields.has(id)){assert.equal(el.locked,true);assert.deepEqual(el,out);continue}
  for(const key of ['x','y','w','h','rotation','fontFamily','color'])assert.deepEqual(el[key],out[key])
  if(fields.get(id)==='text')assert.equal(out.text,'AI cho CEO')
  else assert.notEqual(el.assetId,out.assetId)
}
""",str(out/'Nhan_vien_v2.takidesign'),str(out/'Ban_da_dien.takidesign')],cwd=repo,check=True)
        page.reload()
        expect(page.get_by_label('Tên lớp',exact=True)).to_have_value('AI cho CEO')
        page.goto(source)
        expect(stage).to_contain_text(re.compile(r'AI\s*Business\s*Systems'))
        ctx2=browser.new_context()
        fresh=ctx2.new_page()
        fresh.goto(origin)
        fresh.locator('.tk-home input[type=file]').set_input_files(out/'Ban_da_dien.takidesign')
        expect(fresh.get_by_label('Tên lớp')).to_have_value('AI cho CEO')
        expect(fresh.locator('.staff-room')).to_contain_text('v2')
        expect(fresh.locator('.tk-editor-header')).to_have_count(0)
        fresh.goto(origin+'#/home')
        with zipfile.ZipFile(kitfile) as bundle:
            certificate=bundle.read('certificate/certificate.takidesign')
        fresh.locator('.tk-home input[type=file]').set_input_files({'name':'Chung_nhan.takidesign','mimeType':'application/octet-stream','buffer':certificate})
        fresh.get_by_label('Công cụ dự án').click()
        fresh.get_by_role('button',name='Lưu dự án',exact=True).click()
        fresh.get_by_role('button',name='Phát mẫu cho nhân viên',exact=True).click()
        dialog=fresh.get_by_role('dialog')
        dialog.get_by_label('Tên gói mẫu').fill('Chứng nhận AI Business Systems')
        for value,label in [('Nguyễn Minh Anh','Họ tên học viên'),('20/12/2026','Ngày cấp')]:
            dialog.get_by_role('checkbox',name=value,exact=True).check()
            dialog.get_by_label('Nhãn trường '+value,exact=True).fill(label)
        with fresh.expect_download() as released:
            dialog.get_by_role('button',name='Tải gói nhân viên').click()
        released.value.save_as(out/'Chung_nhan_nhan_vien_v1.takidesign')
        ctx2.close()
        passed('Sequential staff editions, photo and text edits, original preserved, fresh-profile handoff and PDF/PNG export')
        assert not errors and not external,(errors,external)
        (out/'result.json').write_text(json.dumps(dict(checks=checks,offline=True,errors=errors,external=external),indent=2))
    except BaseException:
        print('Page',page.url,page.locator('body').inner_text()[-1700:],errors,external,flush=True)
        raise
    finally:
        browser.close()
        server.shutdown()
