"""Exercise the 1.2 editor from a saved TAKI project using the production build."""
import io
import json
import os
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from xml.etree import ElementTree as ET

from PIL import Image
from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1]
catalog = json.loads((root / 'apps/editor/src/taki/catalog.vi.json').read_text())
deck = next(c for c in catalog if c['key'].startswith('ot:') and 1 < c['pages'] <= 5 and c['layers'] < 70)
canvix = next(c for c in catalog if c['key'].startswith('cv:') and c['pages'] == 1 and not c['fields'])

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def run():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root/'dist/app'))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw, tempfile.TemporaryDirectory() as temp:
            browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
            tab = browser.new_page(viewport={'width':1440, 'height':900}, accept_downloads=True)
            errors = []
            tab.on('pageerror', lambda exc: errors.append(str(exc)))
            tab.goto(f'http://127.0.0.1:{server.server_port}')
            tab.locator('.tk-home input[type=file]').set_input_files(root/'qa/fixtures-projects/chung-nhan-02.takidesign')
            stages = tab.locator('.page-stage')
            expect(stages).to_have_count(1)
            button = lambda name: tab.get_by_role('button', name=name, exact=True)
            dialog = tab.get_by_role('dialog')
            def download(fmt, transparent=False):
                button('Xuất ảnh').click()
                dialog.get_by_label('Định dạng', exact=True).select_option(fmt)
                if transparent:
                    dialog.get_by_label('Nền trong suốt').check()
                with tab.expect_download() as result:
                    dialog.locator('button.tk-primary').click()
                return Path(result.value.path()).read_bytes()
            assert len(PdfReader(io.BytesIO(download('pdf'))).pages)==1
            qr=stages.locator('svg[shape-rendering=crispEdges]')
            button('QR và lệnh').click()
            panel = tab.locator('.tk-panel-body')
            panel.get_by_label('Nội dung hoặc liên kết QR').fill('https://taki.vn/lop-ai')
            button('Chèn mã QR').click()
            expect(qr.first).to_be_visible()
            svg = ET.fromstring(download('svg',True))
            assert svg.tag.endswith('svg') and any(el.attrib.get('shape-rendering')=='crispEdges' for el in svg.iter())
            png = download('png', True)
            rendered = Image.open(io.BytesIO(png))
            assert rendered.format=='PNG' and rendered.mode=='RGBA'
            if os.getenv('TAKI_QA_DIR'):
                dest=Path(os.environ['TAKI_QA_DIR'])
                dest.mkdir(parents=True,exist_ok=True)
                (dest/'qr.png').write_bytes(png)
            assert Image.open(io.BytesIO(download('webp'))).format=='WEBP'
            print('PDF, SVG, PNG, WebP and native QR layer passed', flush=True)

            button('QR và lệnh').focus()
            tab.keyboard.press('Control+k')
            cmd = tab.get_by_role('dialog',name='Bảng lệnh')
            cmd.get_by_placeholder('Tìm lệnh hoặc công cụ').fill('tim va thay')
            cmd.get_by_text('Tìm và thay chữ',exact=True).click()
            find = tab.get_by_role('dialog',name='Tìm và thay chữ')
            existing = next(text for text in stages.locator('text').all_text_contents() if text.strip())
            find.get_by_placeholder('Tìm chữ').fill(existing)
            find.get_by_placeholder('Thay bằng').fill('Học viên TAKI')
            find.get_by_role('button',name='Thay tất cả').click()
            expect(stages).to_contain_text('Học viên TAKI')
            find.get_by_title('Đóng').click()
            button('Phối phong cách').click()
            panel.get_by_text('Trang này',exact=True).click()
            panel.locator('.palette-row').last.click()
            panel.locator('.pair').first.click()
            button('Chèn mẫu').click()
            def choose(card):
                panel.get_by_label('Tìm mẫu').fill(card['name'])
                panel.get_by_title(card['name'],exact=True).first.click()
            choose(deck)
            dialog.get_by_label('Chọn trang xem trước').select_option('1')
            button('Chèn vào thiết kế').click()
            expect(stages).to_have_count(2)
            button('Hoàn tác').click()
            expect(stages).to_have_count(1)
            button('Làm lại').click()
            expect(stages).to_have_count(2)
            choose(canvix)
            button('Ink').click()
            button('Chèn vào thiết kế').click()
            expect(stages).to_have_count(3)
            choose(deck)
            dialog.get_by_label('Chèn tất cả', exact=False).check()
            button('Chèn vào thiết kế').click()
            expect(stages).to_have_count(3+deck['pages'])
            expect(tab.locator('.save-status')).to_have_text('Đã lưu trên máy')
            tab.reload()
            expect(stages).to_have_count(3+deck['pages'])
            assert len(PdfReader(io.BytesIO(download('pdf'))).pages)==1
            assert not errors, errors
            print('Search, replace, palettes, fonts, page selection, variants, undo/redo and persistence passed', flush=True)
            browser.close()
    finally:
        server.shutdown()
if __name__=='__main__':
    run()
