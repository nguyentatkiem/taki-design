"""Exercise real 4.2 campaign edits and review both a TAKI PNG and a rasterized PDF."""
import csv, io, os, re, tempfile, threading, zipfile
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import fitz
from PIL import Image
from openpyxl import Workbook
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root/'dist/app'))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}/'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder=Path(tmp)
    browser=pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':960},accept_downloads=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(20000)
    btn=lambda s:page.get_by_role('button',name=s,exact=True)
    label=lambda s:page.get_by_label(s,exact=True)
    combo=lambda s:page.get_by_role('combobox',name=s,exact=True)
    dialog=page.get_by_role('dialog')
    page.goto(origin+'#/home')
    btn('Mở bán').click()
    expect(combo('Loại chiến dịch').locator('option')).to_have_count(12)
    label('Tên sản phẩm').fill('SUNWAVE SW02')
    label('Mã sản phẩm').fill('SW02');label('Giá hiển thị').fill('890000')
    label('Nội dung mã QR').fill('https://example.org/SW02')
    combo('Nguồn hình').select_option('photo')
    sample=folder/'product.png';Image.new('RGB',(1600,250),'#cf7b47').save(sample)
    label('Ảnh sản phẩm hoặc nhân vật').set_input_files(sample)
    page.get_by_text('Vùng nhãn cần giữ trong ảnh',exact=True).click()
    label('Kiểm tra khi cắt ảnh').check()
    btn('Tạo bộ chiến dịch').click()
    expect(page.locator('.v4-variants article')).to_have_count(5)
    expect(dialog.get_by_text('Khung ảnh cắt vào vùng nhãn sản phẩm.').first).to_be_visible()
    btn('So sánh hai khổ').click()
    combo('Khổ bên trái').select_option('portrait')
    expect(dialog.locator('.v4-compare img')).to_have_count(2)
    btn('Đóng so sánh').click()
    btn('Sửa riêng · Story').click()
    label('Giá hiển thị').check();label('Giá hiển thị riêng').fill('790000');btn('Lưu bản riêng').click()
    expect(dialog.get_by_text('Có nội dung riêng')).to_be_visible()
    btn('Sửa thông tin chung').click()
    label('Giá hiển thị').fill('990000')
    changes=dialog.locator('[aria-live="polite"]')
    expect(changes).to_contain_text('Bài dọc');expect(changes).not_to_contain_text('Story')
    btn('Áp dụng thay đổi').click()
    with page.expect_download(timeout=120000) as dl:btn('Tải cả bộ ZIP').click()
    with zipfile.ZipFile(dl.value.path()) as z:
        out=z.read('poster/01.png')
        assert Image.open(io.BytesIO(out)).size==(1080,1080)
        assert z.read('story/story.takidesign').startswith(b'TAVLA')
    (folder/'poster.png').write_bytes(out)
    pdf=fitz.open();sheet=pdf.new_page(width=540,height=540);sheet.insert_image(sheet.rect,stream=out);pdf.save(folder/'review.pdf');pdf.close()
    btn('Đóng').click();page.reload();btn('Bộ chiến dịch').click()
    page.get_by_text(re.compile('Chiến dịch đã lưu')).click();btn('SUNWAVE SW02').click()
    expect(dialog.get_by_text('Có nội dung riêng')).to_be_visible();btn('Mở bản sao · Story').click()
    expect(page.locator('.page-stage').first).to_contain_text('790000')
    print('PASS shared price excludes story override; campaign reopens with product crop warning, PNG and editable exports',flush=True)
    page.get_by_label('Công cụ dự án').click();btn('Mở bộ chiến dịch nguồn').click()
    expect(dialog.get_by_text('Có nội dung riêng')).to_be_visible();btn('Đóng').click()
    btn('Xuất thiết kế').click();btn('Gửi bản in').click()
    expect(dialog.get_by_text('PDF có chữ chọn được')).to_be_visible()
    btn('Gửi bản sửa').click();expect(btn('PowerPoint')).to_be_visible()
    btn('Đối chiếu tệp đã xuất').click()
    workbook=Workbook();sheet=workbook.active;sheet.append(['File','SKU','Gia','QR'])
    sheet.append(['poster.png','SW02','990000','https://example.org/SW02'])
    sheet.append(['review.pdf#1','XX9999','123456','https://example.org/WRONG'])
    workbook.save(folder/'source.xlsx')
    with page.expect_file_chooser() as fc:page.get_by_role('button',name=re.compile('Chọn tệp CSV hoặc Excel')).click()
    fc.value.set_files(folder/'source.xlsx')
    for field,col in [('Mã sản phẩm','SKU'),('Giá','Gia'),('Mã QR','QR'),('Tên tệp hoặc trang (tùy chọn)','File')]:combo(field).select_option(col)
    label('Chọn PNG, PDF hoặc ZIP').set_input_files([folder/'poster.png',folder/'review.pdf'])
    btn('Đối chiếu ngay').click();expect(dialog.get_by_text('Đã đối chiếu xong.')).to_be_visible(timeout=130000)
    with page.expect_download() as dl:btn('Tải toàn bộ báo cáo CSV').click()
    with open(dl.value.path(),encoding='utf-8-sig') as f:rows=list(csv.DictReader(f))
    assert len(rows)==6,rows
    good=[r for r in rows if r['Tệp']=='poster.png'];bad=[r for r in rows if r['Tệp']=='review.pdf#1']
    assert all(r['Kết quả']=='Khớp' for r in good),good
    assert all(r['Kết quả']=='Cần xem' for r in bad),bad
    assert any(r['Trường']=='Mã QR' and r['Đọc được']=='https://example.org/SW02' for r in bad),bad
    print('PASS actual poster PNG and PDF, OCR SKU/price and decoded QR against Excel; deliberate errors survive CSV export',flush=True)
    btn('Đóng').click();page.goto(origin+'#/home');btn('Cấp chứng nhận').click()
    label('Tên người nhận').fill('Nguyễn Hà An');combo('Nguồn hình').select_option('vector');btn('Tạo bộ chiến dịch').click()
    expect(page.locator('.v4-variants article')).to_have_count(6)
    btn('Mở bản sao · Chứng nhận').click();expect(page.locator('.page-stage').first).to_contain_text(re.compile(r'Nguyễn\s*Hà\s*An'))
    page.goto(origin+'#/home');btn('Thiết kế từ mô tả').click()
    label('Yêu cầu bằng tiếng Việt').fill('Tạo poster khóa học “AI cho Sales”, thương hiệu TAKI Academy, ngày 20/12, giá 650000')
    btn('Gợi ý bố cục').click();cards=page.locator('.brief-options button')
    expect(cards).to_have_count(3);expect(page.locator('.brief-options img[src^="blob:"]')).to_have_count(3)
    cards.nth(2).click();combo('Lấy tiêu đề từ phương án').select_option('1');expected=label('Tiêu đề').input_value()
    btn('Tạo thiết kế từ mô tả').click();stage=page.locator('.page-stage').first
    expect(stage).to_contain_text(re.compile(r'Góc\s*nhìn\s*học\s*viên'))
    expect(stage).to_contain_text('650000');expect(stage).to_contain_text('20/12')
    page.set_viewport_size({'width':390,'height':844})
    expect(btn('Xuất thiết kế')).to_be_in_viewport();btn('Xuất thiết kế').click();expect(btn('Gửi bản sửa')).to_be_visible()
    btn('Đóng').click();page.set_viewport_size({'width':1440,'height':960})
    page.goto(origin+'#/home')
    card=page.locator('.tk-card').filter(has_text='3 trang').first
    card.get_by_role('button',name=re.compile('Xem nhanh')).click()
    expect(card.locator('.v4-mini img')).to_be_visible()
    card.get_by_label('Lật sang trang sau').click()
    expect(card.locator('.v4-quick')).to_contain_text('2/')
    card.get_by_label('Khổ xem nhanh').select_option('story')
    expect(card.locator('.v4-mini img')).to_be_visible()
    card.get_by_label('Đóng xem nhanh').click()
    for kind in ['training','enrollment','launch','livestream','clinic','hiring','promotion','certificate','workshop','catalog','menu','event']:
        btn('Bộ chiến dịch').click();combo('Loại chiến dịch').select_option(kind)
        btn('Tạo bộ chiến dịch').click()
        expect(dialog.locator('.v4-variants article img')).to_have_count(6 if kind in ('training','certificate') else 5,timeout=30000)
        btn('Đóng').click()
    print('PASS gallery page flip and resize; all twelve campaign recipes render complete previews')
    assert not errors,errors
    print('PASS certificate, editable mixed art direction, sourced date/price and mobile export')
    browser.close()
server.shutdown()
