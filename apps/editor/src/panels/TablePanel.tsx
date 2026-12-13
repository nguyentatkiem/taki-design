import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import type { TableElement } from '../doc/types';
import { Section, Slider } from './controls';
import { Icon } from '../ui/icons';
import { parseSheetGrid } from '../vendor/canvix/src/lib/templates/fields';

export default function TablePanel() {
  const editor = useEditor();
  const sel = useUI((s) => s.selection);
  const el = useDoc((s) => s.elements[sel[0]]) as TableElement | undefined;
  if (!el || el.type !== 'table') return <div className="hint">Chọn một bảng để sửa.</div>;
  const set = (p: Partial<TableElement>) => editor.update(el.id, p);
  const resize = (rows: number, cols: number, pasted?: string[][], top = 0, left = 0, replace = false) => {
    const cells = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) =>
      pasted?.[r - top]?.[c - left] ?? (replace ? '' : el.cells[r]?.[c] ?? '')));
    // Grow the table while it fits; past the page edge, squeeze the cells instead.
    const room = { w: editor.s.meta.width - el.x, h: editor.s.meta.height - el.y };
    const w = (el.w / el.cols) * cols;
    const h = (el.h / el.rows) * rows;
    const resized = (weights: number[] | undefined, count: number) =>
      weights?.length ? Array.from({length: count}, (_, i) => weights[i] ?? weights[weights.length - 1]) : undefined;
    set({ rows, cols, cells, rowHeights: resized(el.rowHeights, rows), columnWidths: resized(el.columnWidths, cols), w: w > room.w ? Math.max(el.w, room.w) : w, h: h > room.h ? Math.max(el.h, room.h) : h });
  };
  const pasteAt = (event: React.ClipboardEvent, top: number, left: number) => {
    const text = event.clipboardData.getData('text/plain');
    if (!/[\t\r\n]/.test(text)) return;
    event.preventDefault();
    const grid = parseSheetGrid(text);
    if (!grid.length) return;
    const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
    const replace = top === 0 && left === 0;
    const rows = replace ? grid.length : Math.max(el.rows, top + grid.length);
    const cols = replace ? width : Math.max(el.cols, left + width);
    resize(rows, cols, grid, top, left, replace);
  };
  const color = (label: string, key: keyof TableElement) => (
    <div className="row-between" style={{ marginBottom: 8 }}>
      <span className="label">{label}</span>
      <input type="color" value={String(el[key] ?? '#ffffff').slice(0, 7)} onChange={(e) => set({ [key]: e.target.value } as Partial<TableElement>)} />
    </div>
  );
  return (
    <div>
      <p className="hint" style={{ margin: '0 0 10px' }}>
        Dán vào ô đầu tiên để thay cả bảng. Chọn ô khác để chỉ cập nhật vùng được dán.
      </p>
      <div className="table-grid">
        <table style={{ borderCollapse: 'collapse', tableLayout: 'fixed', width: '100%', minWidth: el.cols * 56 }}>
          <tbody>
            {el.cells.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => {
                  const Field = cell.includes('\n') ? 'textarea' : 'input';
                  return (
                  <td key={c} style={{ padding: 2 }}>
                    <Field
                      aria-label={'Dòng ' + (r + 1) + ', cột ' + (c + 1)}
                      className="num"
                      style={{ width: '100%', fontWeight: r === 0 ? 600 : 400, padding: '0 6px' }}
                      value={cell}
                      onPaste={(event) => pasteAt(event, r, c)}
                      onChange={(e) => set({ cells: el.cells.map((rr, i) => (i === r ? rr.map((cc, j) => (j === c ? e.target.value : cc)) : rr)) })}
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                  </td>
                );})}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <button className="btn btn-sm btn-outline" onClick={() => resize(el.rows + 1, el.cols)}>
          <Icon name="plus" size={12} /> Dòng
        </button>
        <button className="btn btn-sm btn-outline" disabled={el.rows < 2} onClick={() => resize(el.rows - 1, el.cols)}>
          <Icon name="minus" size={12} /> Dòng
        </button>
        <button className="btn btn-sm btn-outline" onClick={() => resize(el.rows, el.cols + 1)}>
          <Icon name="plus" size={12} /> Cột
        </button>
        <button className="btn btn-sm btn-outline" disabled={el.cols < 2} onClick={() => resize(el.rows, el.cols - 1)}>
          <Icon name="minus" size={12} /> Cột
        </button>
      </div>
      <Section title="Kiểu hiển thị">
        <span className="label">Cỡ chữ</span>
        <Slider value={el.fontSize} min={8} max={64} onChange={(fontSize) => set({ fontSize })} />
        <span className="label">Bo góc</span>
        <Slider value={el.radius} min={0} max={48} onChange={(radius) => set({ radius })} />
        {color('Nền tiêu đề', 'headerFill')}
        {color('Chữ tiêu đề', 'headerColor')}
        {color('Nền bảng', 'bodyFill')}
        {color('Màu chữ', 'textColor')}
        {color('Đường viền', 'lineColor')}
        <div className="row-between">
          <span className="label">Màu xen kẽ</span>
          <button className={`switch ${el.stripeFill ? 'is-on' : ''}`} onClick={() => set({ stripeFill: el.stripeFill ? null : '#F3F3F6' })} />
        </div>
      </Section>
    </div>
  );
}
