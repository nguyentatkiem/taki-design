import csv,json,os,sys,threading,functools,http.server,contextlib
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
project=Path(__file__).resolve().parents[1]
root=project/'dist/app'
out=Path('qa-output');out.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
cards=json.load(open(project/'apps/editor/src/taki/pilot-cards.json',encoding='utf8'))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=[])
 context=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
 t=context.new_page();t.set_default_timeout(12000)
 errors=[];foreign=set()
 t.on('pageerror',lambda e: errors.append(str(e)))
 t.on('request',lambda r: foreign.add(r.url.split('?')[0]) if r.url.startswith(('http://','https://')) and not r.url.startswith(url+'/') else None)
 t.goto(url+'/#/templates');t.wait_for_selector('.tk-card-main');t.evaluate('document.fonts.ready');t.screenshot(path=str(out/'gallery.png'))
 assert t.locator('.tk-card-main').count()==20
 t.get_by_role('button',name='Xem thêm 20 mẫu').click()
 assert t.locator('.tk-card-main').count()==40
 results=[]
 for card in cards:
  k=card['key'];slug=k.replace(':','_');print(k,flush=True)
  t.locator(f'.tk-card[data-key="{k}"] .tk-card-main').click();t.locator('dialog').wait_for(state='visible')
  if k.startswith('cv:'):
   t.get_by_role('button',name='Ink',exact=True).click()
   field=t.locator('dialog form input').first;field.fill('Nguyễn Ánh, Minh')
  if not results:t.screenshot(path=str(out/'detail.png'))
  t.get_by_role('button',name='Dùng mẫu này').click();t.wait_for_selector('.page-stage',timeout=35000)
  t.evaluate('document.fonts.ready');first_url=t.url
  if not results:t.screenshot(path=str(out/'editor.png'))
  t.get_by_role('button',name='Văn bản',exact=True).click();first=t.locator('.tk-panel-body .tk-item').first
  first.click();title='Kiểm thử · '+card['name'];t.get_by_role('textbox',name='Nội dung',exact=True).fill(title)
  if not results:
   t.get_by_role('button',name='Hình ảnh',exact=True).click();t.locator('.tk-panel-body .tk-item').first.click()
   im=Image.new('RGB',(400,500),'#50a789');im.save(out/'anh-thay.jpg')
   t.locator('.tk-panel-body input[type=file]').set_input_files(str(out/'anh-thay.jpg'));t.get_by_text('Đã cập nhật ảnh').wait_for()
  t.get_by_role('button',name='Lưu dự án',exact=True).click();t.get_by_label('Tên dự án').fill(title)
  t.get_by_role('button',name='Lưu trên thiết bị').click();t.locator('dialog').wait_for(state='detached')
  t.reload();t.wait_for_selector('.page-stage');assert t.locator('.tk-title').inner_text()==title
  t.get_by_role('button',name='Xuất ảnh',exact=True).click()
  with t.expect_download(timeout=35000)as download:t.get_by_role('button',name='Tải ảnh PNG').click()
  png=out/(slug+'.png');download.value.save_as(str(png));im=Image.open(png);assert im.size==(card['w'],card['h']) and im.convert('L').getextrema()[0]<im.convert('L').getextrema()[1]
  t.get_by_role('button',name='Lưu dự án',exact=True).click()
  with t.expect_download()as download:t.get_by_role('button',name='Tải tệp dự án').click()
  f=out/(slug+'.takidesign');download.value.save_as(str(f));assert f.read_bytes().startswith(b'TAVLA1\n')
  t.get_by_role('link',name='Về kho mẫu').click();t.locator('.tk-home input[type=file]').set_input_files(str(f));t.wait_for_selector('.page-stage')
  assert t.url!=first_url and t.locator('.tk-title').inner_text()==title
  t.get_by_role('button',name='Văn bản',exact=True).click();t.locator('.tk-panel-body .tk-item').first.click();assert t.get_by_role('textbox',name='Nội dung',exact=True).input_value()==title
  t.get_by_role('link',name='Về kho mẫu').click()
  results.append({'key':k,'pages':card['pages'],'layers':card['layers'],'exportBytes':png.stat().st_size,'projectBytes':f.stat().st_size,'variant':'ink' if k.startswith('cv:') else 'base'})
  (out/'browser.json').write_text(json.dumps({'designs':results,'errors':errors,'external':sorted(foreign)},ensure_ascii=False,indent=2))
 print('PASS',len(results),errors,foreign,flush=True)
 assert not errors and not foreign
 browser.close()
