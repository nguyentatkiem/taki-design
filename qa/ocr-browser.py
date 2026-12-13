"""Test the packed OCR engine, approval UI, exports and native PDF import."""
import base64
import functools
import http.server
import io
import os
import threading
from pathlib import Path

import fitz
from PIL import Image, ImageDraw, ImageFont, ImageChops
from playwright.sync_api import sync_playwright, expect
from pptx import Presentation

root = Path(__file__).resolve().parents[1]
out = Path(os.environ.get('TAKI_QA_DIR', 'qa-output/ocr'))
out.mkdir(parents=True, exist_ok=True)
font = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
poster = out / 'Poster tiếng Việt.png'
im = Image.new('RGB', (1000, 480), 'white')
draw = ImageDraw.Draw(im)
lines = ['Kế hoạch đào tạo', 'Nguyễn Tất Kiểm', 'Doanh nghiệp Việt Nam']
for i, line in enumerate(lines):
    draw.text((62, 42 + 135*i), line, font=ImageFont.truetype(font, 50), fill='#182b43')
im.save(poster)
pdf_path = out / 'Tai-lieu-hon-hop.pdf'
pdf = fitz.open()
p = pdf.new_page(width=500, height=240)
p.insert_text((28, 76), 'Trang chữ có sẵn', fontsize=28, fontname='Deja', fontfile=font)
p = pdf.new_page(width=500, height=240)
p.insert_image(p.rect, filename=str(poster))
p.insert_text((30,60),'Invisible searchable text',fontsize=18,render_mode=3)
pdf.new_page(width=240, height=500)
pdf.save(pdf_path)
pdf.close()

class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root/'dist/app')))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width':1440, 'height':900}, accept_downloads=True)
    page = ctx.new_page()
    page.set_default_timeout(16000)
    errors, external = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    ctx.on('request', lambda r: external.append(r.url) if r.url.startswith(('http:', 'https:')) and not r.url.startswith(url) else None)
    def button(name):
        return page.get_by_role('button', name=name, exact=True)
    dlg = page.get_by_role('dialog', name='Tách chữ từ ảnh và PDF')
    fields = dlg.locator('.ocr-line > input')
    def home():
        page.goto(url+'#/home')
        button('Tách chữ từ ảnh và PDF').wait_for()
    def recognize(path):
        button('Tách chữ từ ảnh và PDF').click()
        dlg.locator('input[type=file]').set_input_files(path)
        button('Nhận dạng chữ').click()
    def wait_review():
        try:
            dlg.locator('.ocr-review').wait_for(timeout=45000)
        except Exception:
            print('OCR status:',dlg.inner_text(),'page errors:',errors,flush=True)
            raise
    def export_pptx(name):
        button('PowerPoint').click()
        with page.expect_download() as event:
            button('Tải PowerPoint (.pptx)').click()
        path=out/name
        event.value.save_as(path)
        return Presentation(path)
    try:
        home()
        if not os.getenv('TAKI_QA_SKIP_SW'):
            button('Cài dùng ngoại tuyến').click()
            expect(button('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=240000)
            ctx.set_offline(True)
            page.reload()
        recognize(poster)
        wait_review()
        got=fields.evaluate_all('(els) => els.map(e=>e.value)')
        print('Raw OCR:',got,flush=True)
        assert got == lines, got
        fields.nth(0).fill('Lịch đào tạo quý mới')
        dlg.get_by_label('Tách vùng 2', exact=True).uncheck()
        button('Áp dụng các vùng đã chọn').click()
        stage=page.locator('.page-stage').first
        expect(stage).to_contain_text('Lịch đào tạo quý mới')
        expect(stage).not_to_contain_text(lines[1])
        page.reload()
        expect(stage).to_contain_text(lines[2])
        original_bg=stage.locator('image').first.evaluate('''async el=>{
          const blob=await (await fetch(el.href.baseVal)).blob();
          return await new Promise(resolve=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result.split(",")[1]);fr.readAsDataURL(blob)})}''')
        presentation=export_pptx('poster.pptx')
        shapes=presentation.slides[0].shapes
        native=[s.text for s in shapes if s.has_text_frame]
        assert len(native)==2 and 'Lịch đào tạo quý mới' in native,native
        assert any(s.shape_type==13 for s in shapes)
        bg=Image.open(io.BytesIO(base64.b64decode(original_bg))).convert('RGB')
        assert bg.size == im.size, bg.size
        # The untouched name stays pixel-identical; letters from the title are erased.
        assert not ImageChops.difference(bg.crop((45,164,720,267)), im.crop((45,164,720,267))).getbbox()
        assert bg.crop((45,40,690,139)).getextrema()[0][0]>240
        button('Lưu dự án').click();button('Lưu thành mẫu riêng').click()
        page.get_by_label('Tên mẫu',exact=True).fill('Mẫu lớp học OCR')
        button('Lưu vào Mẫu của tôi').click()
        expect(page.get_by_role('dialog')).to_have_count(0)
        print('PASS: poster reviewed, live text, local persistence, source pixels and personal template',flush=True)
        home()
        recognize(pdf_path);wait_review()
        expect(dlg).to_contain_text('Trang 2 / 3')
        assert fields.count()==3
        fields.nth(1).fill('Địa điểm tại Huế')
        button('Áp dụng các vùng đã chọn').click()
        expect(dlg).to_contain_text('Trang 3 / 3',timeout=45000)
        button('Khoanh thêm vùng chữ').click()
        bounds=dlg.locator('svg[aria-label="Vùng chữ trên ảnh"]').bounding_box()
        sx,sy=bounds['x'],bounds['y']
        page.mouse.move(sx+bounds['width']*.10,sy+bounds['height']*.15)
        page.mouse.down();page.mouse.move(sx+bounds['width']*.88,sy+bounds['height']*.22,steps=4);page.mouse.up()
        fields.last.fill('Vùng bổ sung')
        button('Áp dụng các vùng đã chọn').click()
        expect(page.locator('.page-stage')).to_have_count(3,timeout=30000)
        docs=export_pptx('pdf-scan.pptx')
        texts=[[s.text for s in slide.shapes if s.has_text_frame] for slide in docs.slides]
        assert texts[0]==['Trang chữ có sẵn'] and 'Địa điểm tại Huế' in texts[1] and texts[2]==['Vùng bổ sung'],texts
        print('PASS: native PDF, scanned page, manual region on portrait page, PowerPoint export',flush=True)
        # In-place split preserves surrounding layers; a single undo restores the photo.
        button('Hình ảnh').click()
        with page.expect_file_chooser() as chooser:
            button('＋ Thêm ảnh mới').click()
        chooser.value.set_files(poster)
        page.locator('.tk-context').get_by_role('button',name='Chỉnh ảnh').click()
        button('Tách chữ từ ảnh').click()
        button('Nhận dạng chữ').click();wait_review()
        assert fields.count()==3
        fields.first.fill('Chữ ngay trên ảnh')
        button('Áp dụng các vùng đã chọn').click()
        expect(page.get_by_label('Nội dung',exact=True)).to_have_value('Chữ ngay trên ảnh')
        expect(page.locator('.page-stage').first).to_contain_text('Trang chữ có sẵn')
        button('Hoàn tác').click()
        expect(page.locator('.page-stage').first).not_to_contain_text('Chữ ngay trên ảnh')
        button('Làm lại').click()
        expect(page.locator('.page-stage').first).to_contain_text('Chữ ngay trên ảnh')
        print('PASS: split selected photo in place, other text preserved, undo/redo',flush=True)
        home()
        expect(page.locator('.tk-home .tk-project')).to_have_count(2)
        projects=page.locator('.tk-home .tk-project').count()
        recognize(poster);wait_review()
        dlg.get_by_role('button',name='Đóng').click()
        expect(dlg).to_have_count(0)
        assert page.url.endswith('#/home')
        assert page.locator('.tk-home .tk-project').count()==projects
        if os.getenv('TAKI_QA_SKIP_SW'):
            page.route('**/ocr/vie.traineddata.gz',lambda route:route.fulfill(status=503,body='missing'))
            recognize(poster)
            expect(dlg.get_by_role('alert')).to_contain_text('mô hình OCR')
            page.unroute('**/ocr/vie.traineddata.gz')
            button('Nhận dạng chữ').click();wait_review()
            assert fields.count()==3
            dlg.get_by_role('button',name='Đóng').click()
            print('PASS: missing language gives a recoverable error; retry succeeds',flush=True)
        assert not errors and not external,(errors,external)
        print('PASS: cancellation, no external requests or unhandled errors',flush=True)
    finally:
        browser.close()
        server.shutdown()
