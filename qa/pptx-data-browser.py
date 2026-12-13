"""Exercise the production PPTX import, data panel and export with independent Office readers."""
import functools
import http.server
import io
import os
from pathlib import Path
import threading
from zipfile import ZipFile
from xml.etree import ElementTree as ET

from openpyxl import load_workbook
from playwright.sync_api import sync_playwright, expect
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE as Kind
from pptx.util import Inches
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls

root = Path(__file__).resolve().parents[1]
out = Path(os.environ.get('TAKI_QA_DIR', 'qa-output/pptx-data'))
out.mkdir(parents=True, exist_ok=True)
kinds = [Kind.COLUMN_CLUSTERED, Kind.BAR_CLUSTERED, Kind.LINE, Kind.AREA, Kind.PIE, Kind.DOUGHNUT]
labels = ['Tháng Một', 'Huế & Đà Nẵng', 'Quý III']
series_name = 'Lãi & lỗ'
title = 'Doanh số tại Huế'
before = [-12.5, 0, 22.75]
updated = [-27.25, 0, 22.75]
positive = [30, 25, 45]
source_table = [['Chi nhánh', 'Kết quả'], ['Hà Nội', 'Cần sửa'], ['Miền Trung', 'Sáng\nChiều']]

def make_deck(path, fallback=False):
    doc = Presentation()
    for index, kind in enumerate(([Kind.COLUMN_STACKED] if fallback else kinds)):
        slide = doc.slides.add_slide(doc.slide_layouts[6])
        slide.notes_slide.notes_text_frame.text = 'Ghi chú số ' + str(index + 1)
        if index == 0:
            slide._element.append(parse_xml('<p:transition ' + nsdecls('p') + '><p:fade/></p:transition>'))
            table = slide.shapes.add_table(3, 2, Inches(.4), Inches(.25), Inches(6), Inches(1.5))
            table.name = 'Bảng khu vực'
            table.table.columns[0].width = Inches(4)
            table.table.columns[1].width = Inches(2)
            for r, row in enumerate(source_table):
                for c, value in enumerate(row):
                    table.table.cell(r, c).text = value
            if fallback:
                table.table.cell(0, 0).merge(table.table.cell(0, 1))
        data = CategoryChartData()
        data.categories = labels
        circular = kind in (Kind.PIE, Kind.DOUGHNUT)
        data.add_series(series_name, positive if circular else [-12.5, None, 22.75] if fallback else before)
        if not circular:
            data.add_series('Mục tiêu', [10, 20, 30])
        frame = slide.shapes.add_chart(kind, Inches(.5), Inches(2), Inches(7), Inches(4), data)
        frame.name = 'Biểu đồ khu vực'
        frame.chart.has_title = True
        frame.chart.chart_title.text_frame.text = title
        frame.chart.has_legend = True
    doc.save(path)

def verify(path):
    with ZipFile(path) as z:
        assert z.testzip() is None
        for part in z.namelist():
            if part.endswith(('.xml', '.rels')):
                ET.fromstring(z.read(part))
    doc = Presentation(path)
    assert len(doc.slides) == len(kinds)
    for i, slide in enumerate(doc.slides):
        assert 'Ghi chú số ' + str(i + 1) in slide.notes_slide.notes_text_frame.text
        shape = next(s for s in slide.shapes if s.has_chart)
        chart = shape.chart
        if i == 0:
            assert slide._element.xpath('./p:transition/p:fade')
        assert chart.chart_type == kinds[i], (i, chart.chart_type)
        assert chart.chart_title.text_frame.text == title
        assert abs(shape.left / doc.slide_width - .05) < .001
        assert abs(shape.width / doc.slide_width - .7) < .001
        assert chart.has_legend
        assert [str(c.label) for c in chart.plots[0].categories] == labels
        expected = updated if i == 0 else positive if i > 3 else before
        assert chart.series[0].name == series_name
        assert list(chart.series[0].values) == expected
        assert len(chart.series) == (1 if i > 3 else 2)
        if i <= 3:
            assert list(chart.series[1].values) == [10, 20, 30]
        wb = load_workbook(io.BytesIO(chart.part.chart_workbook.xlsx_part.blob), read_only=True)
        rows = list(wb.active.values)
        assert rows[0][1] == series_name and [row[0] for row in rows[1:]] == labels
        assert [row[1] for row in rows[1:]] == expected
        wb.close()
    table = next(s.table for s in doc.slides[0].shapes if s.has_table)
    assert table.cell(1, 1).text == 'Đã duyệt ở Huế'
    assert table.cell(2, 1).text.splitlines() == ['Sớm', 'Chiều']
    assert abs(table.columns[0].width / table.columns[1].width - 2) < .001

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

make_deck(out / 'nguon.pptx')
make_deck(out / 'phuc-tap.pptx', fallback=True)
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root / 'dist/app')))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:' + str(server.server_port)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    page.set_default_timeout(15000)
    errors, warnings, external = [], [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog', lambda dialog: (warnings.append(dialog.message), dialog.accept()))
    page.on('request', lambda req: external.append(req.url) if req.url.startswith(('http:', 'https:')) and not req.url.startswith(url + '/') else None)
    def button(text):
        return page.get_by_role('button', name=text, exact=True)
    def open_deck(path, count):
        page.goto(url + '/#/home')
        page.locator('.tk-home input[type=file]').set_input_files(path)
        expect(page.locator('.page-stage')).to_have_count(count)
    def save(path):
        button('PowerPoint').click()
        with page.expect_download(timeout=60000) as download:
            button('Tải PowerPoint (.pptx)').click()
        download.value.save_as(path)
    panel = page.locator('.tk-panel-body')
    open_deck(out / 'nguon.pptx', 6)
    button('Bảng và biểu đồ').click()
    panel.get_by_role('button', name='Bảng khu vực · 1', exact=True).click()
    cells = panel.locator('.table-grid input')
    expect(cells.nth(2)).to_have_value('Hà Nội')
    cells.nth(3).fill('Đã duyệt ở Huế')
    panel.get_by_label('Dòng 3, cột 2').fill('Sớm\nChiều')
    panel.get_by_role('button', name='Biểu đồ khu vực · 2', exact=True).click()
    expect(panel.get_by_label('Tiêu đề biểu đồ')).to_have_value(title)
    amount = panel.locator('tbody tr').first.locator('input').nth(1)
    expect(amount).to_have_value('-12.5')
    amount.fill('-27,25')
    amount.press('Tab')
    expect(amount).to_have_value('-27.25')
    # The zero bar sits on the baseline. A loss must extend down from that
    # baseline and a profit must extend up, even after editing the dataset.
    bars = page.locator('.page-stage').first.locator('rect[rx]').evaluate_all('''rects => rects.filter(r => r.hasAttribute("x") && r.hasAttribute("y") && !r.classList.length).map(r =>
      ({x: +r.getAttribute("x"), y: +r.getAttribute("y"), h: +r.getAttribute("height"), fill: r.getAttribute("fill")}))''')
    loss = next(bar for bar in bars if bar['h'] > 0 and any(other['fill'] == bar['fill'] and other['h'] == 0 for other in bars))
    zero = next(bar for bar in bars if bar['fill'] == loss['fill'] and bar['h'] == 0)
    profit = next(bar for bar in bars if bar['fill'] == loss['fill'] and bar['x'] > zero['x'] and bar['h'] > 0)
    assert abs(loss['y'] - zero['y']) < .01 and abs(profit['y'] + profit['h'] - zero['y']) < .01
    for filename in ['lan-1.pptx', 'lan-2.pptx']:
        save(out / filename)
        verify(out / filename)
        open_deck(out / filename, 6)
    assert not warnings, warnings
    open_deck(out / 'phuc-tap.pptx', 1)
    assert len(warnings) == 1 and 'Trang 1' in warnings[0] and 'ô gộp' in warnings[0] and 'bảng số liệu' in warnings[0], warnings
    button('Bảng và biểu đồ').click()
    panel.get_by_role('button', name=title + ' · 2', exact=True).click()
    cells = panel.locator('.table-grid input')
    expect(cells.nth(7)).to_have_value('')
    expect(cells.nth(4)).to_have_value('-12.5')
    assert not errors and not external, (errors, external)
    print('PASS: six native charts, signed data, six Excel workbooks, Vietnamese table and notes, two round trips, merged and sparse fallbacks, no external requests')
    browser.close()
server.shutdown()
