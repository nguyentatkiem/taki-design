"""Rebuild gallery previews with the application's renderer and validate round trips."""
import json, os, subprocess, time, urllib.request, base64, socket, asyncio
from pathlib import Path
from playwright.async_api import async_playwright

root = Path(__file__).resolve().parents[1]
editor = root/'apps/editor'
out = Path(os.environ.get('TAKI_QA_DIR', 'qa-output/library'))
out.mkdir(parents=True, exist_ok=True)
covers = out/'covers'
covers.mkdir(exist_ok=True)
cards = json.loads((editor/'src/taki/catalog.vi.json').read_text())
cards += json.loads((editor/'src/taki/generated/hycanvas.json').read_text())['cards']
hy_only = os.getenv('TAKI_HYCANVAS_ONLY') == '1'
use_cases = os.getenv('TAKI_USE_CASES_ONLY') == '1'
queue = asyncio.Queue()
local_only = os.getenv('TAKI_VN_ONLY') == '1'
new_only = os.getenv('TAKI_VN_ONLY') == '8'
sector_only = os.getenv('TAKI_VN_ONLY') == '9'
for index, card in enumerate(cards):
    if use_cases and not card['key'].startswith(('vn:clinic-','vn:live-')): continue
    if hy_only and not card['key'].startswith('hycanvas:'): continue
    if sector_only and not card['key'].startswith('vn:nganh-'): continue
    if new_only and not card['key'].startswith('vn:viet-'): continue
    if local_only and not card['key'].startswith('vn:'): continue
    for style in (['base','ink','aurora'] if card['key'].startswith('cv:') else ['base']):
        queue.put_nowait((index, style))

async def run(url):
    results, errors = [], []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
        async def worker():
            page = None
            count = 0
            while True:
                # Release browser image and font caches between groups of large decks.
                if page is None or count % 8 == 0:
                    if page: await page.close()
                    if queue.empty(): break
                    page = await browser.new_page()
                    await page.goto(url)
                    await page.wait_for_selector('.tk-card-main',timeout=45000)
                if queue.empty(): break
                index, style = queue.get_nowait()
                count += 1
                try:
                    row = await page.evaluate("""async ([index,style]) => {
                      const audit = await import('/test/render-library.ts')
                      return audit.render(index,style)
                    }""", [index, style])
                    name = row['key'].replace(':','-') + '-' + style + '.webp'
                    (covers/name).write_bytes(base64.b64decode(row.pop('cover')))
                    results.append(row)
                    if len(results) % 50 == 0:
                        print(len(results), 'styles checked',flush=True)
                except Exception as e:
                    errors.append([cards[index]['key'],style,str(e)[:300]])
                    if len(errors) < 6: print(errors[-1], flush=True)
                    if len(errors) > 15: break
        await asyncio.gather(*(worker() for _ in range(2 if hy_only else 3)))
        await browser.close()
        (out/'renders.json').write_text(json.dumps(dict(results=results,errors=errors),indent=2))
        print(len(results),sum(row['pages'] for row in results),sum(row['layers'] for row in results),len(errors),flush=True)
        assert not errors and len(results)==(4 if use_cases else 140 if hy_only else 200 if sector_only else 100 if new_only else 316 if local_only else 1205) and sum(row['pages'] for row in results)==(4 if use_cases else 538 if hy_only else 200 if sector_only else 140 if new_only else 356 if local_only else 2061)

with socket.socket() as listener:
    listener.bind(('127.0.0.1',0))
    port = listener.getsockname()[1]
url = 'http://127.0.0.1:'+str(port)+'/'
with (out/'vite.log').open('w') as log:
    server = subprocess.Popen(['node',str(root/'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port',str(port),'--strictPort'],cwd=editor,stdout=log,stderr=log)
    try:
        for _ in range(140):
            if server.poll() is not None: raise RuntimeError('Check vite.log')
            try:
                urllib.request.urlopen(url,timeout=1).close()
                break
            except OSError: time.sleep(.1)
        asyncio.run(run(url))
    finally:
        server.terminate()
        server.wait(timeout=10)
