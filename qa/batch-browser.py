import os, json, threading, http.server, functools, csv, io, zipfile, hashlib
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright, expect

project = Path(__file__).resolve().parents[1]
fixtures = project / 'qa/fixtures-batch'
out = Path(os.environ.get('TAKI_QA_DIR','qa-output/batch-04'))
out.mkdir(exist_ok=True, parents=True)
errors, external = [], []

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(project/'dist/app')))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:' + str(server.server_port)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    t = context.new_page()
    t.set_default_timeout(12000)
    t.on('pageerror', lambda e: errors.append(str(e)))
    t.on('request', lambda r: external.append(r.url) if r.url.startswith(('http://','https://')) and not r.url.startswith(url+'/') else None)
    def button(name):
        return t.get_by_role('button', name=name, exact=True)
    def select(key):
        t.goto(url+'/#/templates')
        t.wait_for_selector('.tk-card-main')
        if button('Xem thêm 20 mẫu').is_visible():
            button('Xem thêm 20 mẫu').click()
        t.locator('.tk-card[data-key="' + key + '"] .tk-card-main').click()
        expect(button('Dùng mẫu này')).to_be_visible()
    def upload(path):
        t.locator('.batch-workspace input[type=file]').set_input_files(path)
    def download(name, filename):
        with t.expect_download(timeout=100000) as info:
            button(name).click()
        info.value.save_as(out/filename)
        return info.value.suggested_filename
    def preview():
        expect(t.locator('.batch-paper img')).to_be_visible()

    def choose(value):
        t.get_by_label('Đầu ra', exact=True).select_option(value)
    def save_project(filename):
        expect(t.locator('.page-stage').first).to_be_visible()
        button('Lưu dự án').click()
        download('Tải tệp dự án', filename)
        expect(t.locator('dialog')).to_have_count(0)

    totals = []
    select('cv:certificate-completion-dark')
    button('Ink').click()
    button('Tạo hàng loạt').click()
    preview()
    t.screenshot(path=out/'input.png')
    for batch in (1, 2):
        start = 1 + (batch-1)*50
        fixture = fixtures/f'06_Chung_nhan_lo_{batch}.csv'
        upload(fixture)
        expect(t.get_by_text('50 bản hợp lệ', exact=True)).to_be_visible()
        expect(t.get_by_label('Số bắt đầu')).to_have_value(str(start))
        t.get_by_label('Xem bản ghi').select_option('2')
        preview()
        expect(t.locator('.batch-value').first).to_contain_text('Trần Vân, Chi')
        if batch == 1:
            t.screenshot(path=out/'preview.png')
            button('Xuất ZIP').click()
            expect(t.locator('progress')).to_be_visible()
            expect(t.locator('progress')).not_to_have_attribute('value', '0')
            button('Hủy xuất').click()
            expect(t.get_by_text('Đã hủy xuất.', exact=False)).to_be_visible()
            print('PASS cancelled after >1 pages', flush=True)
        filename = download('Xuất ZIP', f'lo-{batch}.zip')
        assert filename == f'cv-certificate-completion-dark-{start:04}-{start+49:04}.zip', filename
        with zipfile.ZipFile(out/f'lo-{batch}.zip') as archive:
            assert archive.testzip() is None
            assert archive.namelist() == [f'{i:04}.png' for i in range(start, start+50)]
            digests = []
            for name in archive.namelist():
                data = archive.read(name)
                im = Image.open(io.BytesIO(data))
                assert im.size == (1754,1240)
                im.load()
                digests.append(hashlib.sha256(data).hexdigest())
            assert len(set(digests)) == 50
        totals.append(dict(first=start, last=start+49, count=50, zip=filename, sha256=digests))
        print('PASS', filename, flush=True)
        if batch == 1:
            button('Nhập lô tiếp theo').click()
    choose('pdf')
    download('Xuất PDF', 'lo-2.pdf')
    print('PASS PDF download', flush=True)
    choose('project')
    button('Tạo dự án mới').click()
    expect(t.locator('.page-stage').first).to_be_visible(timeout=22000)
    t.reload()
    save_project('lo-2.takidesign')
    select('cv:certificate-completion-dark')
    button('Ink').click()
    button('Tạo hàng loạt').click()
    upload(fixtures/'06_Chung_nhan_lo_1.csv')
    choose('project')
    button('Tạo dự án mới').click()
    save_project('lo-1.takidesign')
    print('PASS created editable 2 × 50', flush=True)
    select('cv:business-card-pro')
    button('Dùng mẫu này').click()
    button('Hàng loạt').click()
    upload(fixtures/'07_Danh_thiep_mau.csv')
    expect(t.get_by_text('0900000000', exact=True)).to_be_visible()
    choose('project')
    button('Tạo dự án mới').click()
    expect(t.locator('dialog')).to_have_count(0)
    expect(t.locator('.tk-title')).to_contain_text('0001')
    t.reload()
    save_project('danh-thiep.takidesign')
    print('PASS phone field', flush=True)
    assert not errors and not external, (errors,external)
    (out/'batch-report.json').write_text(json.dumps(dict(batches=totals,cancellation=True,external=external,browserErrors=errors), indent=2))
    browser.close()
