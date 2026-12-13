"""Exercise local Canvix photo tools through the shipped editor and its file formats."""
import base64
import functools
import http.server
import io
import os
import threading
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = Path(os.getenv('TAKI_QA_DIR', 'qa-output/retouch'))
out.mkdir(parents=True, exist_ok=True)
fixture = out / 'Anh-thu.png'
paper = Image.new('RGBA', (280, 180), (34, 150, 108, 255))
draw = ImageDraw.Draw(paper)
draw.rectangle((126, 86, 130, 90), fill='#dc2244')
draw.rectangle((200, 60, 230, 120), fill='#2255cc')
draw.rectangle((260, 0, 279, 179), fill=(0, 0, 0, 0))
paper.save(fixture)


class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *args):
        pass


handler = functools.partial(Quiet, directory=str(root / 'dist/app'))
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    page = ctx.new_page()
    page.set_default_timeout(20000)
    errors, external = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    ctx.on('request', lambda r: external.append(r.url) if r.url.startswith(('https:', 'http:')) and not r.url.startswith(url) else None)
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    dlg = page.get_by_role('dialog')
    layer = page.locator('.page-stage image').first

    def pixels(image_el):
        source = image_el.evaluate('''async el => {
          const blob = await (await fetch(el.href.baseVal)).blob();
          return new Promise(resolve => {const fr = new FileReader(); fr.onload = () => resolve(fr.result.split(",")[1]); fr.readAsDataURL(blob)})
        }''')
        return Image.open(io.BytesIO(base64.b64decode(source))).convert('RGBA')

    def frame():
        return layer.evaluate("""el => {
          const attrs = ['x','y','width','height','transform','clip-path','filter'];
          const result = [];
          for (let v=el; v && !v.classList.contains('page-stage'); v=v.parentElement) {
            result.push(attrs.map(a=>v.getAttribute(a)));
          }
          return result;
        }""")

    def spot():
        svg = dlg.get_by_label('Vùng tô xóa vật thể')
        x, y = svg.evaluate("""el=>{const p=new DOMPoint(128.5,88.5).matrixTransform(el.getScreenCTM());return [p.x,p.y]}""")
        page.mouse.click(x, y)

    def wait_result():
        button('Xem kết quả').click()
        expect(button('Áp dụng kết quả')).to_be_enabled(timeout=45000)
        return pixels(dlg.locator('svg image'))

    def apply():
        button('Áp dụng kết quả').click()
        expect(dlg).to_have_count(0)

    try:
        page.goto(url + '#/home')
        if not os.getenv('TAKI_QA_SKIP_SW'):
            button('Cài dùng ngoại tuyến').click()
            expect(button('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=240000)
            ctx.set_offline(True)
            page.reload()
        page.locator('.format-bar button').first.click()
        button('Hình ảnh').click()
        with page.expect_file_chooser() as chooser:
            button('＋ Thêm ảnh mới').click()
        chooser.value.set_files(fixture)
        layer.wait_for()
        original = pixels(layer)
        assert original.size == paper.size
        geometry = frame()
        page.locator('.tk-context').get_by_role('button', name='Chỉnh ảnh').click()
        button('Xóa vật thể').click()
        expect(button('Xem kết quả')).to_be_disabled()
        spot()
        button('Bỏ vùng tô').click()
        spot()
        button('Xem kết quả').click()
        expect(dlg.get_by_role('alert')).to_contain_text('Chưa có vùng nào')
        button('Lùi nét cọ').click()
        clean = wait_result()
        assert clean.size == original.size
        assert clean.getpixel((128, 88)) == original.getpixel((50, 88)), clean.getpixel((128, 88))
        for x, y in [(0, 0), (50, 88), (215, 87), (270, 76)]:
            assert clean.getpixel((x, y)) == original.getpixel((x, y))
        button('So với ảnh gốc').click()
        assert pixels(dlg.locator('svg image')).tobytes() == original.tobytes()
        expect(button('Áp dụng kết quả')).to_be_disabled()
        button('Xem kết quả').click()
        button('Sửa vùng tô').click()
        wait_result()
        apply()
        assert pixels(layer).tobytes() == clean.tobytes()
        assert frame() == geometry
        button('Hoàn tác').click()
        assert pixels(layer).tobytes() == original.tobytes()
        button('Làm lại').click()
        assert pixels(layer).tobytes() == clean.tobytes()
        print('PASS brush subtraction, undo stroke, original comparison, filled pixels and document undo/redo', flush=True)
        button('Phóng ảnh').click()
        for factor in (2, 3, 4):
            dlg.get_by_label('Hệ số phóng').select_option(str(factor))
            large = wait_result()
            assert large.size == (280*factor, 180*factor)
            assert large.getpixel((270*factor, 88*factor))[3] == 0
            assert large.getpixel((215*factor, 87*factor)) == clean.getpixel((215, 87))
        button('Đóng').click()
        assert pixels(layer).tobytes() == clean.tobytes()
        button('Phóng ảnh').click()
        large = wait_result()
        button('Xem chi tiết giữa ảnh 3×').click()
        button('Xem toàn ảnh').click()
        apply()
        assert pixels(layer).tobytes() == large.tobytes() and frame() == geometry
        button('Hoàn tác').click()
        assert pixels(layer).tobytes() == clean.tobytes()
        button('Làm lại').click()
        expect(page.get_by_text('Đã lưu trên máy', exact=True)).to_be_visible()
        page.reload()
        assert pixels(layer).tobytes() == large.tobytes()
        print('PASS exact 2x, 3x, 4x PNG sizes, transparency, unchanged frame, cancel, undo and persistence', flush=True)
        button('Lưu dự án').click()
        with page.expect_download() as dl:
            button('Tải tệp dự án').click()
        project = out / 'Poster.takidesign'
        dl.value.save_as(project)
        page.goto(url + '#/home')
        with page.expect_file_chooser() as fc:
            button('Mở tệp dự án').click()
        fc.value.set_files(project)
        assert pixels(layer).tobytes() == large.tobytes()
        button('Xuất ảnh').click()
        with page.expect_download() as dl:
            button('Tải ảnh PNG').click()
        image = out / 'Poster.png'
        dl.value.save_as(image)
        with Image.open(image) as im:
            im.load()
            assert im.width > 0 and im.getpixel((im.width//2, im.height//2))[:3] == clean.getpixel((140, 90))[:3]
        assert not errors and not external, (errors, external)
        print('PASS reopen .takidesign and export rendered page with zero external requests or page errors', flush=True)
    finally:
        if not page.is_closed():
            print('URL', page.url, 'errors', errors, flush=True)
        browser.close()
        server.shutdown()
