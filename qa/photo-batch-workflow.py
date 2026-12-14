"""Test local uploads, precise crop, reusable looks, and personalized batch output."""
import io
import os
import re
import subprocess
import wave
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile
from openpyxl import Workbook
from PIL import Image, ImageDraw, ImageChops
from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def photo(name, color):
    image = Image.new('RGB', (300, 150), color)
    draw = ImageDraw.Draw(image)
    for x in range(0, 300, 10):
        draw.rectangle((x, 25, x+4, 120), fill='#bda36f')
    buf = io.BytesIO()
    image.save(buf, 'PNG')
    return {'name': name, 'mimeType': 'image/png', 'buffer': buf.getvalue()}


def workbook():
    book = Workbook()
    sheet = book.active
    sheet.append(['Tên', 'Màu'])
    sheet.append(['  đẶng mỹ-linh  ', '#34A287'])
    sheet.append(['  lê hiẾu  ', 'màu sai'])
    buf = io.BytesIO()
    book.save(buf)
    return {'name': 'Danh-sach.xlsx', 'mimeType': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'buffer': buf.getvalue()}


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root/'dist/app'))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 1440, 'height': 950}, accept_downloads=True)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        btn = lambda label: page.get_by_role('button', name=label, exact=True)
        panel = page.locator('.tk-panel-body')
        stages = page.locator('.page-stage')
        def blank():
            page.goto(origin+'#/home')
            page.locator('.format-bar button').first.click()
            expect(stages.first).to_be_visible()
        def png():
            btn('Xuất ảnh').click()
            with page.expect_download() as download:
                btn('Tải ảnh PNG').click()
            data = Image.open(download.value.path()).convert('RGB')
            if page.get_by_role('dialog').count():
                page.get_by_role('dialog').get_by_role('button', name='Đóng', exact=True).click()
            return data

        blank()
        btn('Tải lên').click()
        page.get_by_label('Tệp ảnh tải lên').set_input_files([
            photo('Ảnh sản phẩm.png', '#2357c2'), photo('Ảnh lớp học.png', '#b52032'),
            {'name':'hong.png','mimeType':'image/png','buffer':b'invalid image'}
        ])
        expect(panel.get_by_role('status')).to_contain_text('2/3')
        expect(panel.get_by_role('alert')).to_contain_text('hong.png')
        expect(stages.locator('image')).to_have_count(0)
        page.get_by_label('Tìm trong kho tải lên').fill('sản phẩm')
        expect(panel.locator('.upload-tile')).to_have_count(1)
        btn('Dùng ảnh Ảnh sản phẩm.png').click()
        page.get_by_label('Tìm trong kho tải lên').fill('')
        btn('Dùng ảnh Ảnh lớp học.png').click()
        expect(stages.locator('image')).to_have_count(2)
        btn('Thay trong khung đã chọn').click()
        btn('Dùng ảnh Ảnh sản phẩm.png').click()
        expect(stages.locator('image')).to_have_count(2)
        page.locator('.tk-canvas-bar').get_by_role('button',name='Thêm trang',exact=True).click()
        btn('Tải lên').click()
        btn('Dùng ảnh Ảnh lớp học.png').click()
        expect(stages.locator('image')).to_have_count(3)
        btn('Dùng ảnh Ảnh sản phẩm.png').click()
        expect(stages.locator('image')).to_have_count(4)
        page.locator('.tk-context').get_by_role('button',name='Khóa',exact=True).click()
        btn('Trang trước').click()
        btn('Hình ảnh').click()
        panel.locator('.studio-list .tk-item').last.click()
        page.locator('.tk-context').get_by_role('button', name='Chỉnh ảnh').click()
        panel.get_by_text('Cắt ảnh chính xác', exact=True).click()
        page.get_by_label('Giá trị Tỷ lệ cắt', exact=True).fill('200')
        page.get_by_label('Giá trị Vị trí ngang', exact=True).fill('75')
        page.get_by_label('Giá trị Vị trí dọc', exact=True).fill('25')
        expect(page.get_by_label('Tỷ lệ cắt', exact=True)).to_have_value('200')
        rect = stages.first.locator('image').last
        crop = rect.evaluate("e=>['x','y','width','height'].map(k=>+e.getAttribute(k))")
        assert abs(-crop[0]/crop[2]-.375)<.001 and abs(-crop[1]/crop[3]-.125)<.001,crop
        original = png()
        panel.get_by_role('button',name='Fika',exact=True).click()
        page.get_by_label('Giá trị Cường độ bộ lọc',exact=True).fill('40')
        page.get_by_label('Giá trị Độ sắc nét',exact=True).fill('65')
        panel.get_by_role('button', name=re.compile('Hai màu')).first.click()
        panel.get_by_text('Áp dụng hiệu ứng cho nhiều ảnh',exact=True).click()
        expect(btn('Áp dụng cho 1 ảnh khác')).to_be_visible()
        page.get_by_label('Phạm vi hiệu ứng').select_option('design')
        btn('Áp dụng cho 2 ảnh khác').click()
        expect(stages.locator('feConvolveMatrix')).to_have_count(3)
        btn('Hoàn tác').click()
        expect(stages.locator('feConvolveMatrix')).to_have_count(1)
        btn('Làm lại').click()
        expect(stages.locator('feConvolveMatrix')).to_have_count(3)
        altered = png()
        assert ImageChops.difference(original, altered).getbbox()
        source_url = page.url
        expect(page.locator('.save-status')).to_have_text('Đã lưu trên máy')
        blank()
        btn('Tải lên').click()
        btn('Dùng ảnh Ảnh sản phẩm.png').click()
        btn('Gỡ khỏi kho Ảnh sản phẩm.png').click()
        expect(panel.locator('.upload-tile')).to_have_count(1)
        expect(stages.locator('image')).to_have_count(1)
        page.goto(source_url)
        expect(stages.locator('image')).to_have_count(4)
        expect(stages.locator('feConvolveMatrix')).to_have_count(3)
        print('PASS multi-file partial success, replacement, precise crop, effects across pages, undo/redo, rendered PNG and library reuse',flush=True)

        blank()
        btn('Tải lên').click()
        media=page.get_by_label('Tệp SVG, video hoặc âm thanh', exact=True)
        media.set_input_files({'name':'Logo.svg','mimeType':'image/svg+xml',
            'buffer':b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80"><rect width="100" height="80" fill="#008800"/></svg>'})
        expect(stages.locator('[data-id]')).to_have_count(1)
        video=subprocess.check_output(['ffmpeg','-v','error','-f','lavfi','-i','color=c=blue:s=96x64:r=10:d=0.5',
            '-c:v','libvpx-vp9','-threads','1','-f','webm','pipe:1'])
        media.set_input_files({'name':'Gioi-thieu.webm','mimeType':'video/webm','buffer':video})
        expect(stages.locator('[data-id]')).to_have_count(2,timeout=20000)
        wav=io.BytesIO()
        with wave.open(wav,'wb') as out:
            out.setparams((1,2,8000,0,'NONE','NONE'))
            out.writeframes(bytes(16000))
        media.set_input_files({'name':'Loi-chao.wav','mimeType':'audio/wav','buffer':wav.getvalue()})
        expect(btn('Âm thanh theo cảnh')).to_have_attribute('aria-pressed','true')
        expect(panel).to_contain_text('Loi-chao')
        expect(page.locator('.save-status')).to_have_text('Đã lưu trên máy')
        page.reload()
        expect(stages.locator('[data-id]')).to_have_count(2)
        btn('Âm thanh').click()
        btn('Âm thanh theo cảnh').click()
        expect(panel).to_contain_text('Loi-chao')
        print('PASS SVG, WebM video and scene audio insertion and reopen',flush=True)

        blank()
        btn('Văn bản').click()
        panel.get_by_role('button',name='Tiêu đề mới',exact=True).click()
        btn('Hàng loạt').click()
        dialog=page.get_by_role('dialog')
        dialog.locator('.batch-input input[type=file]').set_input_files(workbook())
        dialog.get_by_label('Tiêu đề mới', exact=True).select_option(':Tên')
        dialog.get_by_text('Định dạng · Tiêu đề mới', exact=True).click()
        dialog.get_by_label('Kiểu chữ · Tiêu đề mới').select_option('title')
        dialog.get_by_label('Tiền tố · Tiêu đề mới').fill('HV ')
        dialog.get_by_label('Hậu tố · Tiêu đề mới').fill('!')
        dialog.get_by_label('Bỏ khoảng trắng hai đầu').check()
        dialog.get_by_label('Màu nền trang', exact=True).select_option(':Màu')
        expect(dialog.get_by_role('alert').first).to_contain_text('Dòng 3')
        dialog.get_by_label('Xem bản ghi').select_option('1')
        btn('Sửa dữ liệu dòng 3').click()
        dialog.get_by_label('Sửa ô Màu').fill('#A33')
        btn('Áp dụng sửa dòng').click()
        btn('Kiểm tra toàn bộ').click()
        expect(dialog.get_by_role('status').last).to_contain_text('0 bản cần sửa')
        with page.expect_download() as download:
            btn('Xuất ZIP').click()
        with ZipFile(download.value.path()) as archive:
            names=sorted(n for n in archive.namelist() if n.endswith('.png'))
            assert len(names)==2
            for path,color in zip(names,[(52,162,135),(170,51,51)]):
                im=Image.open(io.BytesIO(archive.read(path))).convert('RGB')
                assert im.getpixel((8,8))==color
        dialog.get_by_label('Đầu ra').select_option('project')
        btn('Tạo dự án mới').click()
        expect(stages).to_have_count(2)
        for stage, name in [(stages.first,'HV Đặng Mỹ-Linh!'),(stages.last,'HV Lê Hiếu!')]:
            expect(stage).to_contain_text(re.compile(r'\s*'.join(map(re.escape,name.split()))))
        assert not errors,errors
        browser.close()
        print('PASS workbook mapping, Vietnamese formatting, invalid color row, repair, PNG color pixels and editable output')
finally:
    server.shutdown()
    server.server_close()
