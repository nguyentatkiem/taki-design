"""Compare saved and spreadsheet-selected photo effects in the editor, PNG and PDF."""
import io
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zipfile import ZipFile

import fitz
from openpyxl import Workbook
from PIL import Image
from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


red = (196, 40, 66)
blue = (36, 68, 200)
def color_matches(pixel, expected):
    if expected == 'gray':
        return max(pixel) - min(pixel) <= 4 and 20 < pixel[0] < 200
    return max(abs(x-y) for x,y in zip(pixel,expected)) <= 5


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root/'dist/app'))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1440,'height':960},accept_downloads=True)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        btn=lambda text:page.get_by_role('button',name=text,exact=True)
        panel=page.locator('.tk-panel-body')
        stages=page.locator('.page-stage')
        dialog=page.get_by_role('dialog')
        def blank():
            page.goto(f'http://127.0.0.1:{server.server_port}/#/home')
            page.locator('.format-bar button').first.click()
            expect(stages.first).to_be_visible()
        def edit_photo():
            page.locator('.tk-context').get_by_role('button',name='Chỉnh ảnh').click()
            panel.get_by_text('Hiệu ứng của tôi',exact=True).click()
        def choose_upload():
            btn('Dùng ảnh Chân dung.png').click()
            expect(stages.locator('image')).to_have_count(1)
        def download(label):
            with page.expect_download() as event:
                btn(label).click()
            return event.value.path()
        def check_preview(color):
            preview=dialog.get_by_alt_text('Bản xem trước thiết kế')
            for _ in range(40):
                preview.wait_for()
                data=preview.evaluate("""async im=>{
                  try {
                    await im.decode()
                    const c=document.createElement('canvas');c.width=c.height=1;
                    const ctx=c.getContext('2d');ctx.drawImage(im,im.naturalWidth/2,im.naturalHeight/2,1,1,0,0,1,1);
                    return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3)
                  } catch {return null}
                }""")
                if data and color_matches(data,color):
                    return
                page.wait_for_timeout(75)
            raise AssertionError((color,data))

        blank()
        btn('Tải lên').click()
        buf=io.BytesIO()
        Image.new('RGB',(240,120),red).save(buf,'PNG')
        panel.get_by_label('Tệp ảnh tải lên').set_input_files({'name':'Chân dung.png','mimeType':'image/png','buffer':buf.getvalue()})
        choose_upload()
        edit_photo()
        btn('Fika').click()
        panel.get_by_label('Giá trị Cường độ bộ lọc',exact=True).fill('42')
        panel.get_by_label('Giá trị Độ sắc nét',exact=True).fill('45')
        for label in ('Màu vùng sáng','Màu vùng tối'):
            panel.get_by_label(label,exact=True).fill('#2444c8')
        name=panel.get_by_label('Tên hiệu ứng mới')
        name.fill('  Xanh hội thảo  ')
        btn('Lưu hiệu ứng hiện tại').click()
        expect(panel.get_by_role('combobox',name='Hiệu ứng đã lưu',exact=True)).to_have_value('Xanh hội thảo')
        name.fill('XANH HỘI THẢO')
        btn('Lưu hiệu ứng hiện tại').click()
        expect(panel.get_by_role('alert')).to_contain_text('đã có')
        name.fill('Silver')
        btn('Lưu hiệu ứng hiện tại').click()
        expect(panel.get_by_role('alert')).to_contain_text('có sẵn')
        blank()
        btn('Tải lên').click()
        choose_upload()
        edit_photo()
        panel.get_by_text('Cắt ảnh chính xác',exact=True).click()
        panel.get_by_label('Giá trị Tỷ lệ cắt',exact=True).fill('160')
        panel.get_by_role('combobox',name='Hiệu ứng đã lưu',exact=True).select_option('Xanh hội thảo')
        btn('Áp dụng cho ảnh này').click()
        expect(panel.get_by_label('Giá trị Độ sắc nét',exact=True)).to_have_value('45')
        expect(panel.get_by_label('Giá trị Cường độ bộ lọc',exact=True)).to_have_value('42')
        expect(panel.get_by_label('Giá trị Tỷ lệ cắt',exact=True)).to_have_value('160')
        btn('Hoàn tác').click()
        expect(panel.get_by_label('Giá trị Độ sắc nét',exact=True)).to_have_value('0')
        btn('Làm lại').click()
        expect(panel.get_by_label('Giá trị Độ sắc nét',exact=True)).to_have_value('45')
        btn('Hoàn tác').click()
        btn('Silver').click()
        expect(stages.locator('feColorMatrix[type=saturate]')).to_have_attribute('values','0')
        btn('Hàng loạt').click()
        book=Workbook()
        sheet=book.active
        for row in [('ID','PhongCach','Tệp'),('A',' xanh hội thảo ','Chân dung.png'),('B','Gốc','Chân dung.png'),('C','Siver','Chân dung.png'),('D','','Chân dung.png')]:
            sheet.append(row)
        buf=io.BytesIO()
        book.save(buf)
        dialog.locator('.batch-input input[type=file]').set_input_files({'name':'Mau.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':buf.getvalue()})
        look=dialog.locator('select[aria-label^="Hiệu ứng · "]')
        look.select_option(':PhongCach')
        expect(dialog.get_by_role('alert').first).to_contain_text('Dòng 4')
        expect(dialog.get_by_role('alert').first).to_contain_text('Siver')
        expect(btn('Xuất ZIP')).to_be_disabled()
        dialog.get_by_label('Xem bản ghi').select_option('2')
        expect(dialog.get_by_role('alert').first).to_contain_text('Dòng 4')
        expect(dialog.get_by_text('Sửa dữ liệu ở dòng 4 để xem trước.')).to_be_visible()
        btn('Sửa dữ liệu dòng 4').click()
        dialog.get_by_label('Sửa ô PhongCach').fill('Silver')
        btn('Áp dụng sửa dòng').click()
        # Apply a common saved look alongside an ordinary mapped column.
        image=dialog.locator('select[aria-label^="Ảnh · "]')
        image.select_option(':Tệp')
        dialog.get_by_label('Dùng thêm ảnh trong kho Tải lên').check()
        look.select_option('look:Xanh hội thảo')
        check_preview(blue)
        look.select_option(':PhongCach')
        btn('Kiểm tra toàn bộ').click()
        expect(dialog.get_by_role('status').last).to_contain_text('0 bản cần sửa')
        expected=[blue,red,'gray','gray']
        for i,color in enumerate(expected):
            dialog.get_by_label('Xem bản ghi').select_option(str(i))
            check_preview(color)
        with ZipFile(download('Xuất ZIP')) as zipfile:
            images=sorted(n for n in zipfile.namelist() if n.endswith('.png'))
            assert len(images)==4
            for path,color in zip(images,expected):
                im=Image.open(io.BytesIO(zipfile.read(path))).convert('RGB')
                pixel=im.getpixel((im.width//2,im.height//2))
                assert color_matches(pixel,color),(path,pixel,color)
        dialog.get_by_label('Đầu ra').select_option('pdf')
        with fitz.open(download('Xuất PDF')) as pdf:
            assert pdf.page_count==4
            for sheet,color in zip(pdf,expected):
                pix=sheet.get_pixmap(matrix=fitz.Matrix(.5,.5))
                pixel=pix.pixel(pix.width//2,pix.height//2)
                assert color_matches(pixel,color),(pixel,color)
        dialog.get_by_label('Đầu ra').select_option('project')
        btn('Tạo dự án mới').click()
        expect(stages).to_have_count(4)
        expect(page.locator('.save-status')).to_have_text('Đã lưu trên máy')
        btn('Hình ảnh').click()
        panel.locator('.studio-list .tk-item').first.click()
        edit_photo()
        panel.get_by_role('combobox',name='Hiệu ứng đã lưu',exact=True).select_option('Xanh hội thảo')
        btn('Xóa hiệu ứng đã lưu').click()
        btn('Giữ lại').click()
        expect(btn('Áp dụng cho ảnh này')).to_be_visible()
        btn('Xóa hiệu ứng đã lưu').click()
        btn('Xác nhận xóa hiệu ứng').click()
        expect(panel.get_by_role('combobox',name='Hiệu ứng đã lưu',exact=True)).to_have_count(0)
        page.reload()
        expect(stages).to_have_count(4)
        expect(stages.first.locator('feConvolveMatrix')).to_have_count(1)
        expect(stages.nth(1).locator('feConvolveMatrix')).to_have_count(0)
        expect(stages.nth(3).locator('feColorMatrix[type=saturate]')).to_have_attribute('values','0')
        assert not errors,errors
        browser.close()
        print('PASS saved/cross-project looks, duplicate names, undo/redo, crop, fixed and Excel-based effects, missing and blank cells, actual preview/PNG/PDF pixels and editable copies after deletion')
finally:
    server.shutdown()
    server.server_close()
