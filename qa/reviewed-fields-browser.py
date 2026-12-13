"""Exercise the 443 reviewed quick forms on their actual preview pages."""
import argparse
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import quote
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def sample(label):
    if 'email' in label.lower():return 'chao@example.vn'
    if 'họ và tên' in label.lower() or 'người nhận' in label.lower():return 'Nguyễn Hoàng Minh Phương'
    if 'ngày' in label.lower():return '21/12/2026'
    if 'giờ' in label.lower():return '14:30'
    if 'giá' in label.lower():return '250.000 đ'
    return 'Mùa xuân Hà Nội'

# Use native inputs and React's normal change handler. Wait for preview layouts
# after focusing (the page can change) and after editing (the text can wrap).
check_field="""async ({label,indices,index})=>{
 const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const input=[...document.querySelectorAll('.quick-fields textarea')][index];
 if(input.getAttribute('aria-label')!==label)throw Error('Nhãn sai: '+label);
 input.focus();await wait();
 const page=Number(document.querySelector('[aria-label="Chọn trang xem trước"]')?.value??0);
 const ids=indices[page];if(!ids?.length)throw Error('Không chuyển đến trang có trường '+label);
 if(document.querySelectorAll('.tk-preview [data-preview-field]').length!==ids.length)throw Error('Thiếu viền chỉ lớp '+label);
 const layers=ids.map(({i,w,h})=>({node:document.querySelector('.tk-preview [data-id="t'+i+'"]'),w,h}));
 const bounds=({node})=>{const texts=[...node.querySelectorAll('text')];return texts.map(t=>t.getBBox())};
 // Check the actual design geometry as well as the scaled gallery preview.
 const oldPreview=layers.map(bounds);
 const svg=document.querySelector('.tk-preview svg');
 const zoom=svg.getScreenCTM().a;
 function fullSize(){
   svg.style.setProperty('width',svg.viewBox.baseVal.width+'px','important');
   svg.style.setProperty('height',svg.viewBox.baseVal.height+'px','important');
   svg.style.setProperty('max-width','none','important');svg.style.setProperty('max-height','none','important');
 }
 const css=svg.style.cssText;
 fullSize();
 const old=layers.map(bounds);
 svg.style.cssText=css;
 const value=window.reviewValue;
 Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,value);
 input.dispatchEvent(new Event('input',{bubbles:true}));await wait();
 const norm=t=>t.normalize('NFC').replace(/\\s/gu,'').toLocaleUpperCase('vi');
 const issues=[];
 const preview=layers.map(bounds);
 fullSize();
 layers.forEach(({node,w,h},j)=>{
   const texts=[...node.querySelectorAll('text')];
   if(!texts.some(t=>norm(t.textContent).includes(norm(value))))throw Error('Thiếu chữ đã sửa ở '+label);
   const b=texts.at(-1).getBBox(),o=old[j].at(-1);
   const thumb=preview[j].at(-1),before=oldPreview[j].at(-1);
   const previewOver=Math.max(thumb.width-Math.max(w,before.width),thumb.height-Math.max(h,before.height))*zoom;
   if(b.width>Math.max(w,o.width)*1.10+2 || b.height>Math.max(h,o.height)*1.10+2 || previewOver>1.5)
     issues.push({label,w,h,bw:b.width,bh:b.height,ow:o.width,oh:o.height});
 });
 svg.style.cssText=css;
 return issues
}"""
def run(offset=0,stride=1):
    cards=json.loads((root/'apps/editor/src/taki/catalog.vi.json').read_text())
    reviewed=json.loads((root/'scripts/catalog/quick-reviewed.json').read_text())
    cards=[c for c in cards if c['key'] in reviewed][offset::stride]
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root/'dist/app'))
    Thread(target=server.serve_forever,daemon=True).start()
    issues=[];fields=0
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
            tab=browser.new_page(viewport={'width':1300,'height':900})
            tab.set_default_timeout(10000)
            errors=[]
            tab.on('pageerror',lambda e:errors.append(str(e)))
            for ci,card in enumerate(cards):
                try:
                    tab.goto(f'http://127.0.0.1:{server.server_port}/#/templates?q='+quote(card['name']))
                    tab.locator('[data-key="'+card['key']+'"] .tk-card-main').click()
                    tab.locator('.quick-fields textarea').first.wait_for()
                    pack=json.loads((root/'dist/app/packs'/(card['pack']+'.json')).read_text())['base']
                    for index,(key,(_,label)) in enumerate(zip(card['fields'],reviewed[card['key']],strict=True)):
                        indices=[[{'i':i,'w':el['w'],'h':el['h']} for i,el in enumerate(pg['elements']) if el.get('takiPattern')=='{{'+key+'}}'] for pg in pack['pages']]
                        tab.evaluate('(v)=>window.reviewValue=v',sample(label))
                        rows=tab.evaluate(check_field,{'label':label,'indices':indices,'index':index})
                        issues.extend(dict(card=card['key'],**v) for v in rows)
                        fields+=1
                    tab.get_by_role('button',name='Đóng',exact=True).click()
                except Exception as exc:
                    raise RuntimeError(card['key']) from exc
                if (ci+1)%40==0:print(ci+1,'mẫu',fields,'ô',flush=True)
            browser.close()
            assert not errors,errors
    finally:server.shutdown()
    print(json.dumps({'forms':len(cards),'fields':fields,'layoutIssues':issues},ensure_ascii=False),flush=True)
    assert not issues,'Có chữ vượt khung khi thay nội dung'
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--shard',nargs=2,type=int,default=(0,1),metavar=('INDEX','COUNT'))
    run(*args.parse_args().shard)
