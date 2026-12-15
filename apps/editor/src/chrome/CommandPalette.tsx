import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditor, type Editor } from '../editor/Editor';
import { Icon } from '../ui/icons';
import { QUICK } from '../editor/shortcuts';
import { SHAPE_KINDS } from '../render/shapes';
import { makeShape, makeChart, makeTable } from '../doc/factory';
import { navigate } from '../App';
import {shapeNames} from '../taki/shape-names';
import {findCards,normalize} from '../taki/browse';
import { COBALT } from '../doc/colors';

import {uploadIndex,getUpload,type UploadInfo} from '../io/uploads';
import {buildCard,initialValues} from '../taki/catalog';
import {insertPages} from '../taki/insert-pages';

interface Command {
  key?:string;
  label: string;
  group: string;
  kbd?: string;
  run: (ed: Editor) => void;
}

function commands(): Command[] {
  const list: Command[] = [
    { label: 'Thêm tiêu đề', group: 'Thêm', run: QUICK.heading },
    { label: 'Thêm tiêu đề phụ', group: 'Thêm', run: QUICK.subheading },
    { label: 'Thêm văn bản', group: 'Thêm', run: QUICK.body },
    { label: 'Thêm đường kẻ', group: 'Thêm', run: QUICK.line },
    { label: 'Thêm biểu đồ cột', group: 'Thêm', run: (ed) => ed.add([makeChart('column')]) },
    { label: 'Thêm biểu đồ đường', group: 'Thêm', run: (ed) => ed.add([makeChart('line')]) },
    { label: 'Thêm biểu đồ tròn', group: 'Thêm', run: (ed) => ed.add([makeChart('donut')]) },
    { label: 'Thêm bảng', group: 'Thêm', run: (ed) => ed.add([makeTable()]) },
    { label: 'Chèn mã QR', group: 'Thêm', run: (ed) => ed.ui.set({panel:'apps',tool:'select'}) },
    ...SHAPE_KINDS.map((s) => ({
      label: `Thêm ${shapeNames[s.kind] ?? s.label}`,
      group: 'Hình khối',
     
      run: (ed: Editor) => ed.add([makeShape(s.kind, { fill: { type: 'solid', color: COBALT } })]),
    })),
    { label: 'Hoàn tác', group: 'Sửa', kbd: '⌘Z', run: (ed) => ed.undo() },
    { label: 'Làm lại', group: 'Sửa', kbd: '⌘⇧Z', run: (ed) => ed.redo() },
    { label: 'Nhân đôi lớp', group: 'Sửa', kbd: '⌘D', run: (ed) => ed.duplicateSelected() },
    { label: 'Xóa lớp đã chọn', group: 'Sửa', kbd: '⌫', run: (ed) => ed.deleteSelected() },
    { label: 'Sao chép kiểu', group: 'Sửa', kbd: '⌥⌘C', run: (ed) => ed.copyStyle() },
    { label: 'Dán kiểu', group: 'Sửa', kbd: '⌥⌘V', run: (ed) => ed.pasteStyle() },
    { label: 'Tìm và thay chữ', group: 'Sửa', kbd: '⌘F', run: (ed) => ed.ui.set({ findOpen: true }) },
    { label: 'Chép lớp sang mọi trang', group: 'Trang', run: (ed) => ed.addToAllPages() },
    { label: 'Nhóm lớp', group: 'Sắp xếp', kbd: '⌘G', run: (ed) => ed.group() },
    { label: 'Bỏ nhóm', group: 'Sắp xếp', kbd: '⌘⇧G', run: (ed) => ed.ungroup() },
    { label: 'Hợp nhất hình', group: 'Sắp xếp', run: (ed) => ed.combine('union') },
    { label: 'Trừ hình', group: 'Sắp xếp', run: (ed) => ed.combine('subtract') },
    { label: 'Lấy phần giao', group: 'Sắp xếp', run: (ed) => ed.combine('intersect') },
    { label: 'Loại phần giao', group: 'Sắp xếp', run: (ed) => ed.combine('exclude') },
    { label: 'Phối màu và phông', group: 'Trang', run: (ed) => ed.openPanel('styles') },
    { label: 'Kiểm tra thiết kế', group: 'Tệp', run: (ed) => ed.openPanel('check') },
    { label: 'Bút vẽ đường', group: 'Thêm', kbd: 'P', run: (ed) => ed.ui.set({ tool: 'pen', selection: [] }) },
    { label: 'Sắp xếp theo lưới', group: 'Sắp xếp', run: (ed) => ed.tidy() },
    { label: 'Căn trái', group: 'Sắp xếp', run: (ed) => ed.align('left') },
    { label: 'Căn giữa ngang', group: 'Sắp xếp', run: (ed) => ed.align('hcenter') },
    { label: 'Căn phải', group: 'Sắp xếp', run: (ed) => ed.align('right') },
    { label: 'Căn trên', group: 'Sắp xếp', run: (ed) => ed.align('top') },
    { label: 'Căn giữa dọc', group: 'Sắp xếp', run: (ed) => ed.align('vcenter') },
    { label: 'Căn dưới', group: 'Sắp xếp', run: (ed) => ed.align('bottom') },
    { label: 'Chia đều ngang', group: 'Sắp xếp', run: (ed) => ed.distribute('x') },
    { label: 'Chia đều dọc', group: 'Sắp xếp', run: (ed) => ed.distribute('y') },
    { label: 'Đưa lên trước', group: 'Sắp xếp', run: (ed) => ed.reorder('front') },
    { label: 'Đưa ra sau', group: 'Sắp xếp', run: (ed) => ed.reorder('back') },
    { label: 'Lật ngang', group: 'Sắp xếp', run: (ed) => ed.flip('x') },
    { label: 'Lật dọc', group: 'Sắp xếp', run: (ed) => ed.flip('y') },
    { label: 'Khóa hoặc mở khóa', group: 'Sắp xếp', run: (ed) => ed.toggleLock() },
    { label: 'Thêm trang', group: 'Trang', run: (ed) => ed.addPage() },
    { label: 'Nhân đôi trang', group: 'Trang', run: (ed) => ed.duplicatePage() },
    { label: 'Xóa trang', group: 'Trang', run: (ed) => ed.deletePage() },
    { label: 'Nền trang', group: 'Trang', run: (ed) => ed.openPanel('background') },
    { label: 'Xuất tệp', group: 'Tệp', kbd: '⌘E', run: (ed) => ed.ui.set({ exportOpen: true }) },
    { label: 'Trình chiếu', group: 'Tệp', kbd: '⌘⌥P', run: (ed) => ed.ui.set({ presenting: true }) },
    { label: 'Đổi kích thước', group: 'Tệp', run: (ed) => ed.openPanel('resize') },
    { label: 'Lịch sử phiên bản', group: 'Tệp', run: (ed) => ed.openPanel('history') },
    { label: 'Dự án của tôi', group: 'Tệp', run: () => navigate('/projects') },
    { label: 'Bật tắt thước', group: 'Hiển thị', kbd: '⌘⇧R', run: (ed) => ed.ui.set({ showRulers: !ed.state.showRulers }) },
    { label: 'Bật tắt lưới', group: 'Hiển thị', kbd: "⌘'", run: (ed) => ed.ui.set({ showGrid: !ed.state.showGrid }) },
    { label: 'Bật tắt bắt dính', group: 'Hiển thị', run: (ed) => ed.ui.set({ snap: !ed.state.snap }) },
    { label: 'Vừa khung', group: 'Hiển thị', kbd: '⌘0', run: () => window.dispatchEvent(new Event('tavla:fit')) },
  ];
  const panels: [string, Parameters<Editor['openPanel']>[0]][] = [
    ['Kho mẫu', 'templates'],
    ['Hình khối', 'elements'],
    ['Văn bản', 'text'],
    ['Hình ảnh', 'photos'],
    ['Phối phong cách', 'styles'],
    ['Bút vẽ', 'draw'],
    ['Thương hiệu', 'brand'],
    ['Các lớp', 'layers'],
    ['QR và lệnh', 'apps'],
  ];
  for (const [label, id] of panels) list.push({ label: `Mở ${label}`, group: 'Công cụ', run: (ed) => ed.ui.set({panel:id,tool:id==='draw'?'draw':'select'}) });
  return list;
}

function score(q: string, s: string) {
  if (!q) return 1;
  const a = normalize(s);
  const b = normalize(q);
  if (a.includes(b)) return 2 + (a.startsWith(b) ? 1 : 0);
  // Fuzzy: all query letters in order.
  let i = 0;
  for (const ch of a) if (ch === b[i]) i++;
  return i === b.length ? 1 : 0;
}

export function CommandPalette() {
  const editor = useEditor();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const all = useMemo(commands, []);
  const [uploads,setUploads]=useState<UploadInfo[]>([]);
  useEffect(()=>{let live=true;void uploadIndex().then(items=>{if(live)setUploads(items)}).catch(()=>{});return()=>{live=false}},[]);
  const resources=useMemo<Command[]>(()=>{
    if(!q.trim())return [];
    return [...findCards(q).slice(0,6).map(c=>({key:c.key,label:c.name,group:'Mẫu',run:async(ed:Editor)=>{
      const page=ed.state.activePageId;if(!page)return;
      try{const b=await buildCard(c,'base',initialValues(c));if(ed.doc.ydoc.isDestroyed||ed.state.activePageId!==page)return;
        insertPages(ed,b.snapshot,b.assets,page);ed.toast('Đã chèn mẫu.')}catch(e){ed.toast((e as Error).message)}
    }})),...uploads.filter(a=>normalize((a.campaign??'')+' '+a.name).includes(normalize(q))).slice(0,6).map(a=>({key:a.id,label:a.name,group:'Ảnh tải lên',run:async(ed:Editor)=>{
      const page=ed.state.activePageId,target=ed.state.selection.length===1?ed.state.selection[0]:null;
      try{const asset=await getUpload(a.id);if(!asset||!page||ed.doc.ydoc.isDestroyed||ed.state.activePageId!==page)return;
        if(!ed.doc.getAsset(asset.id))ed.doc.addAsset(asset);
        const el=target?ed.s.elements[target]:null;
        if(el?.type==='image'&&!el.locked&&!el.hidden&&ed.s.elementPage[el.id]===page)ed.replaceImage(el.id,asset.id,asset.width,asset.height);
        else ed.addImageAsset(asset.id,asset.width,asset.height,undefined,false)
      }catch(e){ed.toast((e as Error).message)}
    }}))]
  },[q,uploads]);
  const matches = useMemo(
    () =>
      all
        .map((c) => ({ c, s: Math.max(score(q, c.label), score(q, c.group) * 0.5) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 60)
        .map((x) => x.c),
    [all, q],
  );
  const list=[...matches.slice(0,6),...resources,...matches.slice(6)];
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => setActive(0), [q]);
  const close = () => editor.ui.set({ commandOpen: false });
  const run = (c: Command) => {
    close();
    c.run(editor);
  };
  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="cmdk" role="dialog" aria-label="Bảng lệnh">
        <div className="cmdk-input">
          <Icon name="search" />
          <input
            ref={inputRef}
            value={q}
            placeholder="Tìm lệnh, mẫu và ảnh tải lên"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') close();
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(list.length - 1, a + 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              }
              if (e.key === 'Enter' && list[active]) run(list[active]);
            }}
          />
          <kbd>esc</kbd>
        </div>
        <div className="cmdk-list">
          {list.map((c, i) => (
            <button key={c.group+':'+(c.key??c.label)} className={`cmdk-item ${i === active ? 'is-active' : ''}`} onMouseEnter={() => setActive(i)} onClick={() => run(c)}>
              <span>{c.label}</span>
              <kbd>{c.kbd??c.group}</kbd>
            </button>
          ))}
          {!list.length ? <div className="hint" style={{ padding: 16 }}>Không tìm thấy lệnh phù hợp.</div> : null}
        </div>
      </div>
    </div>
  );
}
