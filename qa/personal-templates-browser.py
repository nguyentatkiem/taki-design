"""Exercise the production offline office import, reusable templates and preflight."""
import functools
import http.server
import io
import json
import os
import threading
from pathlib import Path

import fitz
from PIL import Image
from playwright.sync_api import expect, sync_playwright
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Inches, Pt
from pptx.enum.shapes import MSO_SHAPE

root = Path(__file__).resolve().parents[1]
out = Path(os.environ.get('TAKI_QA_DIR', 'qa-output/personal-templates')).resolve()
out.mkdir(parents=True, exist_ok=True)
title = 'AI Business Systems'
ppt = Presentation()
ppt.slide_width, ppt.slide_height = Inches(12), Inches(6.75)
def rectangle(slide,x,y,w,h,color):
    shape=slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb=RGBColor.from_string(color)
    shape.line.fill.background()

def layout(slide):
    rectangle(slide,0,0,12,6.75,'F2F6FD')
    rectangle(slide,8.85,0,3.15,6.75,'162D55')
    rectangle(slide,8.85,4.35,3.15,.16,'7EB5FF')
    rectangle(slide,.98,1.47,.56,.07,'2261D9')

def text_box(slide, text, y, size, color, x=1, width=7.7, bold=False):
    frame = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(width), Inches(1)).text_frame
    run = frame.paragraphs[0].add_run()
    run.text = text
    run.font.name = "Arial"
    run.font.bold = bold
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor.from_string(color)
slide = ppt.slides.add_slide(ppt.slide_layouts[6])
layout(slide)
text_box(slide, 'TAKI ACADEMY', .48, 17, '235DD2', bold=True)
text_box(slide, title, 2.05, 42, '142D57', bold=True)
text_box(slide, 'Chương trình dành cho chủ doanh nghiệp', 3.04, 21, '415574')
text_box(slide, 'GIẢNG VIÊN', 4.77, 12, '235DD2', bold=True)
text_box(slide, 'Nguyễn Tất Kiểm', 5.12, 24, '142D57')
text_box(slide, 'AI', 1.5, 72, 'FFFFFF', x=9.2, width=2.3, bold=True)
text_box(slide, 'ĐÀO TẠO', 4.72, 16, 'FFFFFF', x=9.2, width=2.5, bold=True)
slide = ppt.slides.add_slide(ppt.slide_layouts[6])
layout(slide)
text_box(slide, 'NỘI DUNG CHƯƠNG TRÌNH', .48, 16, '235DD2', bold=True)
text_box(slide, 'Lịch học tháng 12', 1.91, 37, '142D57', bold=True)
text_box(slide, '01    Lập bản đồ công việc', 3.03, 21, '223D65')
text_box(slide, '02    Xây trợ lý AI cho đội ngũ', 3.85, 21, '223D65')
text_box(slide, 'Ghi chú học viên', 5.23, 6, 'EEEEEE')
text_box(slide, '02', 1.5, 65, 'FFFFFF', x=9.16, width=2.5, bold=True)
text_box(slide, 'THỰC HÀNH', 4.72, 16, 'FFFFFF', x=9.12, width=2.8, bold=True)
pptfile = out/'AI_Business_Systems.pptx'
ppt.save(pptfile)
pdf = fitz.open()
p = pdf.new_page(width=540, height=310)
p.insert_text((36,65),'Kế hoạch đào tạo',fontsize=24,fontname='Viet',fontfile='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
p = pdf.new_page(width=310,height=540)
image = io.BytesIO()
Image.new('RGB',(80,80),'#2358aa').save(image,format='PNG')
p.insert_image(fitz.Rect(5,5,280,420),stream=image.getvalue())
pdffile=out/'Ke_hoach.pdf'
pdf.save(pdffile)
pdf.close()

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root/'dist/app')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url = 'http://127.0.0.1:' + str(server.server_port) + '/'
errors, external, checks = [], [], []
def passed(name):
    checks.append(name)
    print('PASS',name,flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
    ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
    page=ctx.new_page()
    page.set_default_timeout(18000)
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('request',lambda req:external.append(req.url) if req.url.startswith('http') and not req.url.startswith(url) else None)
    btn=lambda name: page.get_by_role('button',name=name,exact=True)
    stage=page.locator('.page-wrap.is-active .page-stage')
    def home():
        page.goto(url+'#/home')
        btn('Nhập PowerPoint / PDF').wait_for()
    def office(path):
        with page.expect_file_chooser() as select:
            btn('Nhập PowerPoint / PDF').click()
        select.value.set_files(path)
    def save_project(path):
        btn('Lưu dự án').click()
        with page.expect_download() as event:
            btn('Tải tệp dự án').click()
        event.value.save_as(path)
    try:
        home()
        btn('Cài dùng ngoại tuyến').click()
        expect(btn('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=240000)
        ctx.set_offline(True)
        page.reload()
        office(pptfile)
        expect(stage).to_contain_text(title)
        expect(page.locator('.tk-canvas-bar')).to_contain_text('Trang 1 / 2')
        source_url=page.url
        btn('Xuất ảnh').click()
        btn('Kiểm tra thiết kế trước khi xuất').click()
        issue=page.locator('.issue-text').filter(has_text='Ghi chú học viên').first
        issue.click()
        expect(page.locator('.tk-canvas-bar')).to_contain_text('Trang 2 / 2')
        expect(stage).to_contain_text('Ghi chú học viên')
        page.get_by_role('button',name='Sửa nhanh',exact=False).click()
        expect(page.locator('.issue-text').filter(has_text='Ghi chú học viên')).to_have_count(0)
        passed('Imported PPTX offline, selected page two from preflight and corrected small low-contrast text')
        btn('Lưu dự án').click()
        btn('Lưu thành mẫu riêng').click()
        page.get_by_label('Tên mẫu',exact=True).fill('Lịch khai giảng TAKI')
        page.get_by_role('dialog').get_by_role('textbox',name=title,exact=True).fill('Tên lớp')
        page.get_by_label('Nguyễn Tất Kiểm',exact=True).fill('Giảng viên')
        btn('Lưu vào Mẫu của tôi').click()
        expect(page.locator('dialog')).to_have_count(0)
        home()
        page.get_by_role('link',name='Mẫu của tôi').click()
        card=page.locator('.tk-card-main').filter(has_text='Lịch khai giảng TAKI')
        expect(card).to_contain_text('2 trường điền')
        card.click()
        with page.expect_download() as template:
            btn('Tải tệp mẫu').click()
        example=out/'Lich_khai_giang_TAKI.takidesign'
        template.value.save_as(example)
        page.get_by_label('Tên lớp',exact=True).fill('AI cho đội Sales')
        page.get_by_label('Giảng viên',exact=True).fill('Nguyễn Minh Anh')
        btn('Tạo bản sao từ mẫu').click()
        expect(stage).to_contain_text('AI cho đội Sales')
        expect(stage).to_contain_text('Nguyễn Minh Anh')
        assert page.url!=source_url
        btn('Hàng loạt').click()
        btn('Dán bảng dữ liệu').click()
        page.get_by_label('Nội dung danh sách').fill('Tên lớp,Giảng viên\nAI Marketing,Minh Hà\nAI cho CEO,Minh Anh')
        btn('Ghép cột và xem trước').click()
        page.get_by_label('Đầu ra',exact=True).select_option('project')
        btn('Tạo dự án mới').click()
        expect(stage).to_contain_text('AI Marketing')
        btn('Trang sau').click()
        expect(stage).to_contain_text('AI cho CEO')
        page.goto(source_url)
        expect(stage).to_contain_text(title)
        passed('Two custom fields, independent copy, CSV batch and original preserved')
        home()
        page.get_by_role('link',name='Mẫu của tôi').click()
        page.reload()
        expect(card).to_be_visible()
        card.click()
        btn('Tạo bản sao từ mẫu').click()
        expect(stage).to_contain_text(title)
        home()
        office(pdffile)
        expect(stage).to_contain_text('Kế hoạch đào tạo')
        expect(page.locator('.tk-canvas-bar')).to_contain_text('Trang 1 / 2')
        btn('Văn bản').click()
        page.locator('.tk-panel-body .tk-item').filter(has_text='Kế hoạch đào tạo').click()
        page.get_by_label('Nội dung',exact=True).fill('Lịch đào tạo mới')
        save_project(out/'PDF_da_sua.takidesign')
        home()
        page.locator('.tk-home input[type=file]').set_input_files(out/'PDF_da_sua.takidesign')
        expect(stage).to_contain_text('Lịch đào tạo mới')
        btn('Trang sau').click()
        btn('Hình ảnh').click()
        expect(page.locator('.tk-panel-body .tk-item').first).to_be_visible()
        passed('Saved template survives reload, Vietnamese PDF text edited, image-only page retained, file reopened')
        home()
        office({'name':'hong.pptx','mimeType':'application/octet-stream','buffer':b'Invalid file'})
        expect(page.get_by_role('alert')).to_contain_text('Không nhập được')
        fresh=browser.new_context(viewport={'width':1440,'height':900})
        other=fresh.new_page()
        other.goto(url)
        other.locator('.tk-home input[type=file]').set_input_files(example)
        expect(other.locator('.page-stage').first).to_contain_text(title)
        other.get_by_role('button',name='Hàng loạt',exact=True).click()
        with other.expect_download() as event:
            other.get_by_role('button',name='Tải CSV mẫu').click()
        csv=out/'Truong_dien.csv'
        event.value.save_as(csv)
        assert 'ten_lop' in csv.read_text('utf-8-sig').lower() or 'tên lớp' in csv.read_text('utf-8-sig').lower()
        fresh.close()
        passed('Portable file and field declarations opened in a fresh profile, corrupt input rejected')
        assert not errors and not external,(errors,external)
        (out/'result.json').write_text(json.dumps(dict(checks=checks,offline=True,errors=errors,external=external),indent=2))
    except BaseException:
        print('Page:',page.url,page.locator('body').inner_text()[-1800:],flush=True)
        print('Errors:',errors,'external:',external,flush=True)
        raise
    finally:
        ctx.close()
        browser.close()
        server.shutdown()
