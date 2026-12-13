"""Render the live print view with Chromium and inspect the PDF with MuPDF."""
import io
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import fitz
from PIL import Image
from playwright.sync_api import expect,sync_playwright

root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root/'dist/app'))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
            tab=browser.new_page(viewport={'width':1440,'height':900})
            errors=[]
            tab.on('pageerror',lambda e:errors.append(str(e)))
            origin=f'http://127.0.0.1:{server.server_port}/'
            tab.goto(origin)
            btn=lambda name:tab.get_by_role('button',name=name,exact=True)
            btn('Cài dùng ngoại tuyến').click()
            expect(btn('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=200000)
            tab.context.set_offline(True)
            tab.reload()
            btn('Bộ chiến dịch').click()
            tab.get_by_role('combobox',name='Loại chiến dịch').select_option('hiring')
            tab.get_by_label('Vị trí tuyển dụng',exact=True).fill('Chuyên viên thiết kế')
            tab.get_by_label('Doanh nghiệp',exact=True).fill('Công ty Ánh Dương')
            tab.get_by_label('Yêu cầu chính',exact=True).fill('Tư duy hình ảnh tốt')
            pic=io.BytesIO()
            Image.new('RGB',(95,60),'#42a269').save(pic,format='PNG')
            tab.get_by_label('Logo (tùy chọn)').set_input_files({'name':'logo.png','mimeType':'image/png','buffer':pic.getvalue()})
            btn('Tạo bộ chiến dịch').click()
            tab.locator('.kit-grid button').filter(has_text='Slide giới thiệu').click()
            expect(tab.locator('.page-stage')).to_have_count(2)
            for all_pages,bleed in [(False,False),(True,True)]:
                btn('Xuất ảnh').click()
                dialog=tab.get_by_role('dialog',name='Xuất ảnh')
                if all_pages:dialog.get_by_label('Phạm vi').select_option('pdf')
                else:dialog.get_by_label('Định dạng').select_option('pdf')
                dialog.get_by_label('Thêm lề xén 3 mm và dấu cắt').set_checked(bleed)
                btn('Xem bản in vector').click()
                expect(btn('In / Lưu PDF')).to_be_enabled(timeout=30000)
                tab.evaluate('()=>document.fonts.ready')
                assert tab.locator('.print-marks').count()==(2 if bleed else 0)
                # Chromium uses the same print CSS and PDF compositor for this API.
                data=tab.pdf(prefer_css_page_size=True,print_background=True)
                doc=fitz.open(stream=data,filetype='pdf')
                assert len(doc)==(2 if all_pages else 1),[p.rect for p in doc]
                for page in doc:
                    txt=' '.join(page.get_text().split())
                    assert 'Công ty Ánh Dương' in txt and 'Chuyên viên thiết kế' in txt,txt[:250]
                    assert 'Lưu PDF' not in txt and 'Xuất ảnh' not in txt
                    assert page.get_fonts() and page.get_drawings() and page.get_images()
                    extra=2*10*72/25.4 if bleed else 0
                    assert abs(page.rect.width-(1600*.75+extra))<1 and abs(page.rect.height-(900*.75+extra))<1,page.rect
                    if bleed:assert len(page.get_drawings())>=2
                if all_pages:assert 'Tư duy hình ảnh tốt' in ' '.join(doc[-1].get_text().split())
                print(len(doc),'trang;',doc[0].rect,'; tìm được chữ Việt, hình vector và logo',flush=True)
                btn('Quay lại xuất tệp').click()
                btn('Đóng').click()
            assert not errors,errors
            browser.close()
    finally:server.shutdown()
if __name__=='__main__':
    run()
