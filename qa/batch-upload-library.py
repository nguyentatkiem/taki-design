"""Verify workbook image identity and crop against actual browser previews, PNGs and PDFs."""
import base64
import csv
import io
import os
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile

import fitz
from openpyxl import Workbook
from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def portrait(name, width, colors):
    image = Image.new('RGB', (width, width * 3))
    brush = ImageDraw.Draw(image)
    for i, color in enumerate(colors):
        brush.rectangle((0, i * width, width - 1, (i + 1) * width - 1), fill=color)
    data = io.BytesIO()
    image.save(data, 'PNG')
    return {'name': name, 'mimeType': 'image/png', 'buffer': data.getvalue()}


def has_color(image, color):
    preview = image.convert('RGB').resize((64, 64))
    return sum(n for n,pixel in preview.getcolors(4096) if max(abs(a-b) for a,b in zip(pixel,color)) <= 8) > 100


red, blue, yellow, green, cyan = (215, 35, 45), (24, 60, 218), (236, 199, 41), (29, 137, 65), (14, 191, 194)
paper = (247, 233, 215)
root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root/'dist/app'))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as temp:
        browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
        context = browser.new_context(viewport={'width': 1440, 'height': 940},accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        panel = page.locator('.tk-panel-body')
        dialog = page.get_by_role('dialog')
        btn = lambda name: page.get_by_role('button', name=name, exact=True)
        def blank():
            page.goto(origin+'#/home')
            page.locator('.format-bar button').first.click()
            expect(page.locator('.page-stage')).to_have_count(1)
        def download(label):
            with page.expect_download() as download_event:
                btn(label).click()
            return download_event.value.path()
        def preview_color(expected):
            preview=dialog.get_by_alt_text('Bản xem trước thiết kế')
            for _ in range(30):
                preview.wait_for()
                data=preview.evaluate("""async im=>{
                  try {
                    await im.decode()
                    const c=document.createElement('canvas');c.width=64;c.height=64
                    c.getContext('2d').drawImage(im,0,0,64,64)
                    return c.toDataURL().split(',')[1]
                  } catch {return null}
                }""")
                if data and has_color(Image.open(io.BytesIO(base64.b64decode(data))),expected):
                    return
                page.wait_for_timeout(100)
            raise AssertionError(f'Preview did not contain {expected}')

        blank()
        btn('Tải lên').click()
        panel.get_by_label('Tệp ảnh tải lên').set_input_files([
            portrait('Học viên.png',80,[red,green,blue]),
            portrait('Học viên.png',100,[yellow,green,blue]),
            portrait('Mây.png',90,[blue,red,yellow])
        ])
        expect(panel.get_by_role('status')).to_contain_text('3/3')
        with download('Tải danh mục ảnh CSV').open(encoding='utf-8-sig') as f:
            catalog=list(csv.DictReader(f))
        assert len(catalog)==len({x['Mã ảnh'] for x in catalog})==3
        code=next(x['Mã ảnh'] for x in catalog if x['Chiều rộng']=='80')
        tile=panel.locator('.upload-tile').filter(has_text='Học viên.png').last
        tile.get_by_text('Mã ảnh',exact=True).click()
        expect(tile.get_by_label('Mã dùng trong Excel · Học viên.png')).to_have_value(code)

        blank()
        btn('Văn bản').click()
        panel.get_by_role('button',name='Tiêu đề mới',exact=True).click()
        page.locator('.tk-rail').get_by_role('button',name='Khung ảnh',exact=True).click()
        btn('Khung hình chữ nhật').click()
        btn('Hàng loạt').click()
        book=Workbook()
        sheet=book.active
        sheet.append(['Tên','Ảnh cá nhân','Nền'])
        for title, ref in [('Lan',code),('Minh','học viên'),('An','MÂY')]:
            sheet.append([title,ref,'#F7E9D7'])
        source=Path(temp)/'danh-sach.xlsx'
        book.save(source)
        dialog.locator('.batch-input input[type=file]').set_input_files(source)
        dialog.get_by_label('Tiêu đề mới',exact=True).select_option(':Tên')
        image_column=dialog.locator('select[aria-label^="Ảnh · "]')
        image_column.select_option(':Ảnh cá nhân')
        dialog.get_by_label('Màu nền trang',exact=True).select_option(':Nền')
        dialog.get_by_label('Dùng thêm ảnh trong kho Tải lên').check()
        expect(dialog.get_by_role('alert').first).to_contain_text('Dòng 3')
        expect(dialog.get_by_role('alert').first).to_contain_text('Trùng tên')
        expect(btn('Xuất ZIP')).to_be_disabled()
        # A local file resolves the duplicate for row 2. Row 1's stable code still selects the stored portrait.
        dialog.get_by_label('Ảnh theo dữ liệu').set_input_files(portrait('HỌC VIÊN.png',70,[cyan,cyan,cyan]))
        # A catalog refresh sees changes made in a different tab on the same origin.
        other=context.new_page()
        other.goto(origin+'#/home')
        other.locator('.format-bar button').first.click()
        other.get_by_role('button',name='Tải lên',exact=True).click()
        other_panel=other.locator('.tk-panel-body')
        other_panel.get_by_label('Tệp ảnh tải lên').set_input_files(portrait('Ảnh mới.png',60,[blue,green,red]))
        expect(other_panel.locator('.upload-tile')).to_have_count(4)
        btn('Cập nhật danh mục ảnh').click()
        expect(dialog.get_by_text('4 ảnh trong kho',exact=True)).to_be_visible()
        other_panel.locator('.upload-tile').filter(has_text='Ảnh mới.png').get_by_role('button',name='Gỡ khỏi kho',exact=False).click()
        expect(other_panel.locator('.upload-tile')).to_have_count(3)
        other.close()
        btn('Cập nhật danh mục ảnh').click()
        expect(dialog.get_by_text('3 ảnh trong kho',exact=True)).to_be_visible()
        crop=dialog.locator('select[aria-label^="Vị trí cắt · "]')
        crop.select_option('bottom')
        preview_color(blue)
        crop.select_option('top')
        preview_color(red)
        btn('Kiểm tra toàn bộ').click()
        expect(dialog.get_by_role('status').last).to_contain_text('0 bản cần sửa')
        with ZipFile(download('Xuất ZIP')) as archive:
            pngs=sorted(n for n in archive.namelist() if n.endswith('.png'))
            assert len(pngs)==3
            for name,color in zip(pngs,[red,cyan,blue]):
                img=Image.open(io.BytesIO(archive.read(name)))
                assert has_color(img,color) and has_color(img,paper),name
        dialog.get_by_label('Đầu ra').select_option('pdf')
        with fitz.open(download('Xuất PDF')) as pdf:
            assert pdf.page_count==3
            for pg,color in zip(pdf,[red,cyan,blue]):
                pixels=pg.get_pixmap(matrix=fitz.Matrix(.5,.5))
                img=Image.frombytes('RGB',(pixels.width,pixels.height),pixels.samples)
                assert has_color(img,color) and has_color(img,paper)
        dialog.get_by_label('Đầu ra').select_option('project')
        btn('Tạo dự án mới').click()
        stages=page.locator('.page-stage')
        expect(stages).to_have_count(3)
        for i,name in enumerate(['Lan','Minh','An']):
            expect(stages.nth(i)).to_contain_text(name)
        expect(page.locator('.save-status')).to_have_text('Đã lưu trên máy')
        btn('Tải lên').click()
        for i in range(3):
            panel.get_by_role('button',name='Gỡ khỏi kho',exact=False).first.click()
            expect(panel.locator('.upload-tile')).to_have_count(2-i)
        page.reload()
        expect(stages.locator('image')).to_have_count(3)
        for i,color in enumerate([red,cyan,blue]):
            data=stages.nth(i).locator('image').evaluate("""async im=>{
                const bitmap=await createImageBitmap(await (await fetch(im.href.baseVal)).blob());
                const c=document.createElement('canvas');c.width=c.height=1;
                const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);
                return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3)
            }""")
            assert tuple(data)==color
        assert not errors,errors
        browser.close()
        print('PASS library CSV and visible code, Excel duplicate detection, direct file override, accented names, crops, preview, PNG/PDF pixels and independent editable project')
finally:
    server.shutdown()
    server.server_close()
