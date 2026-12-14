"""Exercise need-based search, campaign handoff, and editable clinic templates in a built app."""
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


dist = Path(__file__).resolve().parents[1] / 'dist/app'
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=dist))
Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}/'
cases = [
    ('khai giang', 'Khai giảng', 'training', 'Tên chương trình', 5),
    ('tuyen sinh', 'Tuyển sinh', 'enrollment', 'Tên khóa tuyển sinh', 4),
    ('live stream', 'Livestream', 'livestream', 'Tên phiên livestream', 4),
    ('phong kham', 'Phòng khám', 'clinic', 'Tiêu đề thông báo', 4),
]
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 390, 'height': 844})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        for query, label, kind, field, designs in cases:
            page.goto(origin + '#/home')
            search = page.get_by_role('combobox', name='Tìm kiếm')
            search.fill(query)
            search.press('Enter')
            expect(page.locator('.tk-card-main').first).to_be_visible()
            page.get_by_role('button', name='Mở bộ ' + label, exact=True).click()
            dialog = page.get_by_role('dialog')
            expect(dialog.get_by_label('Loại chiến dịch')).to_have_value(kind)
            title = 'Chiến dịch tháng Tư'
            dialog.get_by_label(field, exact=True).fill(title)
            dialog.get_by_role('button', name='Tạo bộ chiến dịch').click()
            entries = dialog.locator('.kit-grid button')
            expect(entries).to_have_count(designs, timeout=30000)
            entries.first.click()
            stage = page.locator('.page-stage').first
            expect(stage).to_contain_text(re.compile(r'Chiến\s*dịch\s*tháng\s*Tư'))
            expect(page.locator('.save-status')).to_have_text('Đã lưu trên máy')
            page.reload()
            expect(stage).to_contain_text(re.compile(r'Chiến\s*dịch\s*tháng\s*Tư'))

        page.set_viewport_size({'width': 1440, 'height': 950})
        page.goto(origin + '#/templates')
        page.get_by_role('button', name='Phòng khám', exact=True).click()
        expect(page.locator('.tk-card')).to_have_count(2)
        page.locator('[data-key="vn:clinic-appointment"] .tk-card-main').click()
        dialog = page.get_by_role('dialog')
        dialog.get_by_label('Tên phòng khám', exact=True).fill('Phòng khám Hoa Sen')
        dialog.get_by_label('Giờ hẹn', exact=True).fill('10:45')
        expect(dialog.locator('.tk-preview')).to_contain_text('10:45')
        dialog.get_by_role('button', name='Dùng mẫu này').click()
        expect(page.locator('.page-stage').first).to_contain_text('10:45')
        expect(page.locator('.page-stage').first).to_contain_text('Phòng khám Hoa Sen')
        for url in ['#/templates?q=phong+kham&source=hycanvas', '#/favorites?q=phong+kham']:
            page.goto(origin + url)
            expect(page.locator('.tk-card')).to_have_count(0)
            expect(page.get_by_role('button', name='Mở bộ Phòng khám')).to_have_count(0)
        assert not errors, errors
        browser.close()
        print('PASS mobile search, 4 personalized kits and persisted projects, desktop clinic form, filters and favorites')
finally:
    server.shutdown()
    server.server_close()
