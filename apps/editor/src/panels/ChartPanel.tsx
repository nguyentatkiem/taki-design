import { useState } from 'react';
import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import type { ChartElement } from '../doc/types';
import { Section, Toggle, Slider } from './controls';
import { Icon } from '../ui/icons';
import {sheetNumber,tableChartData} from '../doc/chart-data';
import { parseSheetGrid } from '../vendor/canvix/src/lib/templates/fields';
import { COBALT } from '../doc/colors';

const COLORS = [COBALT, '#FF4B39', '#FFE600', '#3EDD8A', '#FF3C8E', '#0AA0FF'];

function ChartValue({value, change, invalid}: {value: number; change: (value: number) => void; invalid: () => void}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input className="num" style={{width: '100%'}} inputMode="decimal" value={draft ?? value}
    onChange={event => {
      const raw = event.target.value;
      setDraft(raw);
      const parsed = sheetNumber(raw);
      if (raw.trim() && Number.isFinite(parsed) && parsed !== value) change(parsed);
    }}
    onBlur={() => {
      if (draft !== null) {
        if (!draft.trim()) change(0);
        else if (!Number.isFinite(sheetNumber(draft))) invalid();
      }
      setDraft(null);
    }}
    onPaste={event => {
      if (/[\t\r\n]/.test(event.clipboardData.getData('text/plain'))) setDraft(null);
    }}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === 'Enter') event.currentTarget.blur();
    }}
  />;
}

export default function ChartPanel() {
  const editor = useEditor();
  const sel = useUI((s) => s.selection);
  const el = useDoc((s) => s.elements[sel[0]]) as ChartElement | undefined;
  if (!el || el.type !== 'chart') return <div className="hint">Chọn một biểu đồ để sửa số liệu.</div>;
  const set = (p: Partial<ChartElement>) => editor.update(el.id, p);
  const pie = el.kind === 'pie' || el.kind === 'donut' || el.kind === 'progress';
  const series = pie ? el.series.slice(0, 1) : el.series;

  const setCell = (si: number, li: number, value: number) => {
    set({ series: el.series.map((s, i) => (i === si ? { ...s, values: el.labels.map((_, j) => (j === li ? value : s.values[j] ?? 0)) } : s)) });
  };

  // Paste rows straight from a spreadsheet: first column labels, first row names.
  const onPaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text/plain');
    if (!text.includes('\t') && !text.includes('\n')) return;
    e.preventDefault();
    const delimiter=text.includes('\t')?'\t':text.includes(';')?';':',';
    const rows=parseSheetGrid(text,delimiter).filter(row=>row.some(cell=>cell.trim()));
    const data=tableChartData(rows,el.series);
    if(!data){editor.toast('Cần một cột nhãn và ít nhất một cột số.');return}
    set(data);
    editor.toast('Đã dán '+data.labels.length+' dòng');
  };

  return (
    <div onPaste={onPaste}>
      <label className="tk-form">Tiêu đề biểu đồ<input value={el.title ?? ''} onChange={e => set({title: e.target.value})} /></label>
      <p className="hint" style={{ margin: '0 0 10px' }}>
        Sửa số liệu bên dưới hoặc dán vùng ô từ Excel. Dòng đầu là tên dãy, cột đầu là nhãn.
      </p>
      <div style={{ overflowX: 'auto', borderRadius: 12, boxShadow: 'inset 0 0 0 1px var(--line)' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%', fontVariantNumeric: 'tabular-nums' }}>
          <thead>
            <tr>
              <th style={{ padding: 6 }} />
              {series.map((s, si) => (
                <th key={si} style={{ padding: 4 }}>
                  <input
                    className="num"
                    style={{ width: '100%', fontWeight: 600, borderLeft: `4px solid ${s.color}` }}
                    value={s.name}
                    onChange={(e) => set({ series: el.series.map((x, i) => (i === si ? { ...x, name: e.target.value } : x)) })}
                    onKeyDown={(e) => e.stopPropagation()}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {el.labels.map((l, li) => (
              <tr key={li}>
                <td style={{ padding: 4 }}>
                  <input
                    className="num"
                    style={{ width: 92 }}
                    value={l}
                    onChange={(e) => set({ labels: el.labels.map((x, j) => (j === li ? e.target.value : x)) })}
                    onKeyDown={(e) => e.stopPropagation()}
                  />
                </td>
                {series.map((s, si) => (
                  <td key={si} style={{ padding: 4 }}>
                    <ChartValue key={el.id} value={s.values[li] ?? 0} change={value => setCell(si, li, value)}
                      invalid={() => editor.toast('Giá trị chưa hợp lệ. Đã giữ số hợp lệ gần nhất.')} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {el.kind !== 'progress' ? (
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn btn-sm btn-outline" onClick={() => set({ labels: [...el.labels, `Item ${el.labels.length + 1}`], series: el.series.map((s) => ({ ...s, values: [...s.values, 0] })) })}>
            <Icon name="plus" size={12} /> Dòng
          </button>
          <button className="btn btn-sm btn-outline" disabled={el.labels.length < 2} onClick={() => set({ labels: el.labels.slice(0, -1), series: el.series.map((s) => ({ ...s, values: s.values.slice(0, -1) })) })}>
            <Icon name="minus" size={12} /> Dòng
          </button>
          {!pie ? (
            <>
              <button className="btn btn-sm btn-outline" onClick={() => set({ series: [...el.series, { name: `Series ${el.series.length + 1}`, color: COLORS[el.series.length % COLORS.length], values: el.labels.map(() => 10) }] })}>
                <Icon name="plus" size={12} /> Dãy
              </button>
              <button className="btn btn-sm btn-outline" disabled={el.series.length < 2} onClick={() => set({ series: el.series.slice(0, -1) })}>
                <Icon name="minus" size={12} /> Dãy
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      <Section title="Kiểu hiển thị">
        <Toggle label="Chú thích" on={el.showLegend} onChange={(showLegend) => set({ showLegend })} />
        {el.kind === 'line' && <Toggle label="Điểm dữ liệu" on={el.showMarkers !== false} onChange={showMarkers => set({ showMarkers })} />}
        <Toggle label="Hiện giá trị" on={el.showValues} onChange={(showValues) => set({ showValues })} />
        {!pie ? <Toggle label="Đường lưới" on={el.showGrid} onChange={(showGrid) => set({ showGrid })} /> : null}
        {el.kind === 'column' || el.kind === 'bar' ? (
          <>
            <span className="label">Bo góc cột</span>
            <Slider value={el.rounded} min={0} max={40} onChange={(rounded) => set({ rounded })} />
          </>
        ) : null}
        <div className="row-between">
          <span className="label">Màu chữ</span>
          <input type="color" value={el.textColor} onChange={(e) => set({ textColor: e.target.value })} />
        </div>
      </Section>
    </div>
  );
}
