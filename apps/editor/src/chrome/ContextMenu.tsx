import { useEffect, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { Menu, Popover, type MenuItem } from '../ui/Popover';
import type { ImageElement } from '../doc/types';

export function ContextMenu() {
  const editor = useEditor();
  const [at, setAt] = useState<{ x: number; y: number; pageId: string; empty?: boolean } | null>(null);

  useEffect(() => {
    const on = (e: Event) => setAt((e as CustomEvent).detail);
    window.addEventListener('tavla:contextmenu', on);
    return () => window.removeEventListener('tavla:contextmenu', on);
  }, []);
  if (!at) return null;

  const sel = editor.selected();
  const one = sel.length === 1 ? sel[0] : null;
  const close = () => setAt(null);
  const items: MenuItem[] = sel.some(el=>el.locked) ? [
    {label:'Mở khóa',icon:'unlock',onClick:()=>editor.toggleLock()},
    {label:'Sao chép',onClick:()=>editor.copy()},
  ] : sel.length
    ? [
        { label: 'Sao chép', kbd: '⌘C', onClick: () => editor.copy() },
        { label: 'Dán', kbd: '⌘V', onClick: () => editor.paste() },
        { label: 'Nhân đôi', kbd: '⌘D', onClick: () => editor.duplicateSelected() },
        { label: 'Sao chép kiểu', kbd: '⌥⌘C', onClick: () => editor.copyStyle() },
        { label: 'Dán kiểu', kbd: '⌥⌘V', onClick: () => editor.pasteStyle() },
        { label: 'Xóa', icon: 'trash', kbd: '⌫', danger: true, onClick: () => editor.deleteSelected() },
        { separator: true },
        {
          label: 'Xếp lớp',
          row: [
            { icon: 'front', title: 'Đưa lên đầu', onClick: () => editor.reorder('front') },
            { icon: 'forward', title: 'Tiến một lớp', onClick: () => editor.reorder('forward') },
            { icon: 'backward', title: 'Lùi một lớp', onClick: () => editor.reorder('backward') },
            { icon: 'back', title: 'Đưa xuống cuối', onClick: () => editor.reorder('back') },
          ],
        },
        { separator: true },
        sel.length > 1
          ? editor.isGrouped()
            ? { label: 'Bỏ nhóm', kbd: '⇧⌘G', onClick: () => editor.ungroup() }
            : { label: 'Nhóm', kbd: '⌘G', onClick: () => editor.group() }
          : { label: sel[0].locked ? 'Mở khóa' : 'Khóa', kbd: '⇧⌘L', onClick: () => editor.toggleLock() },
        ...(editor.canCombine()
          ? [
              {
                label: 'Ghép hình',
                row: [
                  { icon: 'union', title: 'Hợp nhất', onClick: () => editor.combine('union') },
                  { icon: 'subtract', title: 'Trừ', onClick: () => editor.combine('subtract') },
                  { icon: 'intersect', title: 'Giao nhau', onClick: () => editor.combine('intersect') },
                  { icon: 'exclude', title: 'Loại giao', onClick: () => editor.combine('exclude') },
                ],
              },
            ]
          : []),
        {
          label: 'Căn chỉnh',
          row: [
            { icon: 'align-left-obj', title: 'Căn trái', onClick: () => editor.align('left') },
            { icon: 'align-hcenter-obj', title: 'Căn giữa ngang', onClick: () => editor.align('hcenter') },
            { icon: 'align-top-obj', title: 'Căn trên', onClick: () => editor.align('top') },
            { icon: 'align-vcenter-obj', title: 'Căn giữa dọc', onClick: () => editor.align('vcenter') },
          ],
        },
        ...(one?.type === 'image' && (one as ImageElement).assetId
          ? [
              { separator: true },
              {
                label: 'Đặt ảnh làm nền',
                onClick: () => {
                  const img = one as ImageElement;
                  editor.doc.transact(() => {
                    editor.doc.updatePage(at.pageId, { background: { type: 'image', assetId: img.assetId!, fit: 'cover', opacity: 1 } });
                    editor.doc.deleteElements([img.id]);
                  });
                },
              },
              { label: 'Cắt ảnh', onClick: () => editor.ui.set({ cropId: one.id }) },
            ]
          : []),
        ...(editor.s.pageOrder.length > 1 ? [{ label: 'Thêm vào mọi trang', onClick: () => editor.addToAllPages() }] : []),
      ]
    : [
        { label: 'Dán', kbd: '⌘V', onClick: () => editor.paste() },
        { label: 'Chọn tất cả', kbd: '⌘A', onClick: () => editor.selectAll() },
        { separator: true },
        { label: 'Nền trang', onClick: () => editor.openPanel('background') },
        { label: 'Thêm trang', onClick: () => editor.addPage(at.pageId) },
        { label: 'Nhân đôi trang', onClick: () => editor.duplicatePage(at.pageId) },
        { label: 'Xóa trang', icon: 'trash', danger: true, disabled: editor.s.pageOrder.length < 2, hint: 'Thiết kế cần ít nhất một trang', onClick: () => editor.deletePage(at.pageId) },
      ];

  return (
    <Popover anchor={{ left: at.x, top: at.y, bottom: at.y, right: at.x, width: 0, height: 0 }} onClose={close} className="menu">
      <Menu items={items} onClose={close} />
    </Popover>
  );
}
