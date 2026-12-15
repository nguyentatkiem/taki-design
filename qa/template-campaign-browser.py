"""Test quick content and campaign ZIPs against the compiled app on localhost."""
import io
import json
import os
import re
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote
from zipfile import ZipFile

from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT/'dist/app'))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
            browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
            tab=browser.new_page(viewport={'width':1440,'height':940},accept_downloads=True)
            errors=[]
            tab.on('pageerror',lambda error:errors.append(str(error)))
            btn=lambda name:tab.get_by_role('button',name=name,exact=True)
            stage=tab.locator('.page-wrap.is-active .page-stage')
            tab.goto(origin+'#/templates?q='+quote('Giới thiệu diễn giả'))
            tab.locator('[data-key="ot:dark-speaker-post"] .tk-card-main').click()
            speaker=tab.get_by_role('textbox',name='Tên diễn giả',exact=True)
            person='Nguyễn Hoàng Minh Phương'
            speaker.fill(person)
            lang=tab.get_by_role('combobox',name='Nội dung mẫu',exact=True)
            lang.select_option('source')
            expect(speaker).to_have_value(person)
            lang.select_option('vi')
            original=tab.locator('.tk-preview svg image').first.get_attribute('href')
            image=io.BytesIO()
            Image.new('RGB',(120,80),'#cc2277').save(image,format='PNG')
            photo={'name':'test-photo.png','mimeType':'image/png','buffer':image.getvalue()}
            browse=tab.locator('fieldset.quick-fields input[type=file]').first
            browse.set_input_files(photo)
            expect(tab.locator('.tk-preview svg image[href^="blob:"]').first).to_be_visible()
            tab.get_by_role('button',name=re.compile('Khôi phục ảnh mẫu')).click()
            expect(tab.locator('.tk-preview svg image').first).to_have_attribute('href',original)
            browse.set_input_files(photo)
            expect(tab.locator('.tk-preview svg image[href^="blob:"]').first).to_be_visible()
            btn('Dùng mẫu này').click()
            expect(stage).to_contain_text(re.compile(r'Nguyễn\s*Hoàng\s*Minh\s*Phương'))
            expect(stage.locator('image[href^="blob:"]').first).to_be_visible()
            tab.reload()
            expect(stage).to_contain_text(re.compile(r'Nguyễn\s*Hoàng\s*Minh\s*Phương'))
            expect(stage.locator('image[href^="blob:"]').first).to_be_visible()
            print('PASS · đổi ngôn ngữ, ghi tên tiếng Việt, thay và khôi phục ảnh, mở lại dự án',flush=True)

            expected={'poster':(1080,1080,1),'portrait':(1080,1350,1),'story':(1080,1920,1),'cover':(1920,1005,1),'slides':(1600,900,2)}
            labels={'launch':'Tên sản phẩm','hiring':'Vị trí tuyển dụng','promotion':'Tên chương trình ưu đãi'}
            for kind,label in labels.items():
                tab.goto(origin+'#/home')
                btn('Bộ chiến dịch').click()
                tab.get_by_role('combobox',name='Loại chiến dịch',exact=True).select_option(kind)
                title='TAKI '+{'launch':'Ánh sáng','hiring':'Biên tập viên','promotion':'Tuần lễ tri ân'}[kind]
                tab.get_by_label(label,exact=True).fill(title)
                btn('Tạo bộ chiến dịch').click()
                expect(tab.locator('.kit-grid img')).to_have_count(5,timeout=30000)
                with tab.expect_download(timeout=90000) as downloaded:
                    btn('Tải cả bộ ZIP').click()
                with ZipFile(downloaded.value.path()) as z:
                    assert z.testzip() is None
                    assert sum(p.endswith('.png') for p in z.namelist())==6
                    assert sum(p.endswith('.takidesign') for p in z.namelist())==5
                    for key,(width,height,pages) in expected.items():
                        for i in range(1,pages+1):
                            with Image.open(io.BytesIO(z.read(f'{key}/{i:02}.png'))) as im:
                                assert im.size==(width,height) and len(im.resize((80,80)).getcolors(6400))>10
                        file=Path(tmp)/f'{kind}-{key}.takidesign'
                        file.write_bytes(z.read(f'{key}/{key}.takidesign'))
                        tab.goto(origin+'#/home')
                        if tab.get_by_role('dialog').count():btn('Đóng').click()
                        tab.locator('.tk-home input[type=file]').set_input_files(file)
                        expect(tab.locator('.page-stage')).to_have_count(pages)
                        expect(stage).to_contain_text(re.compile(r'\s*'.join(map(re.escape,title.split()))))
                print('PASS ·',kind,'· năm dự án mở lại và sáu ảnh PNG đúng khổ',flush=True)
            cards=json.loads((ROOT/'apps/editor/src/taki/catalog.vi.json').read_text())
            priority=json.loads((ROOT/'scripts/catalog/quick-priority.json').read_text())
            for card in (card for card in cards if card['key'] in priority):
                pack=json.loads((ROOT/'dist/app/packs'/(card['pack']+'.json')).read_text())['base']
                key=card['fields'][0]
                index=next(i for i,p in enumerate(pack['pages']) if any(el.get('takiPattern')=='{{'+key+'}}' for el in p['elements']))
                tab.goto(origin+'#/templates?q='+quote(card['name']))
                tab.locator('[data-key="'+card['key']+'"] .tk-card-main').click()
                first=tab.get_by_role('group',name='Điền nội dung').get_by_role('textbox').first
                phrase='Nguyễn Hoàng Minh Phương'
                first.fill(phrase)
                if index:
                    tab.get_by_role('combobox',name='Chọn trang xem trước').select_option(str(index))
                tab.wait_for_function("""value => document.querySelector('.tk-preview svg')?.textContent
                    .replace(/\\s/g,'').toLocaleUpperCase('vi').includes(value)""",arg=''.join(phrase.split()).upper(),timeout=5000)
                btn('Đóng').click()
            print('PASS · 50/50 mẫu ưu tiên hiển thị nội dung tiếng Việt đã điền trên đúng trang',flush=True)
            assert not errors,errors
            browser.close()
    finally:
        server.shutdown()
if __name__=='__main__':
    run()
