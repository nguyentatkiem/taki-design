import { makeChart, makeTable } from '../doc/factory';
import type { ChartKind } from '../doc/types';

const C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const child = (root: Element | null, key: string) =>
  Array.from(root?.children ?? []).find(node => node.namespaceURI === C && node.localName === key) ?? null;
const val = (node: Element | null, key: string) => child(node, key)?.getAttribute('val');
const children = (node: Element | null, key: string) => Array.from(node?.getElementsByTagNameNS(C, key) ?? []);

function cachedPoints(source: Element | null): string[] | null {
  const multi = children(source, 'multiLvlStrCache')[0];
  if (multi && children(multi, 'lvl').length !== 1) return null;
  const cache = multi ?? children(source, 'strCache')[0] ?? children(source, 'numCache')[0]
    ?? child(source, 'strLit') ?? child(source, 'numLit');
  if (!cache) return null;
  const count = Number(val(cache, 'ptCount'));
  if (!Number.isSafeInteger(count) || count < 1 || count > 10000) return null;
  const result = Array<string>(count).fill('');
  for (const point of children(cache, 'pt')) {
    const index = Number(point.getAttribute('idx'));
    if (!Number.isSafeInteger(index) || index < 0 || index >= count) return null;
    result[index] = child(point, 'v')?.textContent ?? '';
  }
  return result;
}

type Box = { x: number; y: number; w: number; h: number; rotation: number; flipX: boolean; flipY: boolean };
export function readChart(xml: Document, box: Box, name: string | undefined, theme: Record<string, string>,
  colorOf: (node: Element) => string | null, warn: (message: string) => void) {
  const chart = xml.getElementsByTagNameNS(C, 'chart')[0];
  const plot = child(chart, 'plotArea');
  const groups = Array.from(plot?.children ?? []).filter(n => n.namespaceURI === C && n.localName.endsWith('Chart'));
  const group = groups[0];
  const title = child(chart, 'title');
  const rich = Array.from(title?.getElementsByTagNameNS(A, 't') ?? []).map(t => t.textContent).join('');
  const chartTitle = rich || cachedPoints(child(title, 'tx'))?.[0] || undefined;
  const kinds: Record<string, ChartKind> = { barChart: val(group, 'barDir') === 'bar' ? 'bar' : 'column',
    lineChart: 'line', areaChart: 'area', pieChart: 'pie', doughnutChart: 'donut' };
  const kind = group && kinds[group.localName];
  const seriesNodes = groups.flatMap(g => Array.from(g.children).filter(n => n.namespaceURI === C && n.localName === 'ser'));
  if (!seriesNodes.length || seriesNodes.length > 100) {
    warn('Bỏ qua biểu đồ không đọc được dãy dữ liệu.');
    return null;
  }
  const data = seriesNodes.map((ser, i) => {
    const tx = child(ser, 'tx');
    const props = child(ser, 'spPr');
    return { name: child(tx, 'v')?.textContent ?? cachedPoints(tx)?.[0] ?? 'Dãy ' + (i + 1),
      labels: cachedPoints(child(ser, 'cat')), values: cachedPoints(child(ser, 'val')),
      color: (props && colorOf(props)) || theme['accent' + (1 + i % 6)] || '#214EE8' };
  });
  const labels = data[0].labels;
  if (!labels || data.some(s => !s.values || s.values.length !== labels.length || !s.labels
    || s.labels.length !== labels.length || s.labels.some((l, i) => l !== labels[i]))) {
    warn('Bỏ qua biểu đồ có trục hoặc nguồn dữ liệu chưa hỗ trợ.');
    return null;
  }
  const grouping = val(group, 'grouping');
  const circular = kind === 'pie' || kind === 'donut';
  if (!kind || groups.length !== 1 || (grouping && !['standard', 'clustered'].includes(grouping))
    || (circular && data.length !== 1)
    || data.some(s => s.values!.some(v => !v.trim() || !Number.isFinite(Number(v)) || (circular && Number(v) < 0)))) {
    const cells = [[chartTitle ?? '', ...data.map(s => s.name)], ...labels.map((l, i) => [l, ...data.map(s => s.values![i])])];
    warn('Biểu đồ phức tạp hoặc có ô trống được nhập thành bảng số liệu.');
    return makeTable(cells.length, data.length + 1, { ...box, name: chartTitle ?? name, cells, radius: 0 });
  }
  const series = data.map(s => ({ name: s.name, color: s.color, values: s.values!.map(Number) }));
  const showMarkers = kind === 'line' ? seriesNodes.some(s => {
    const symbol = val(child(s, 'marker'), 'symbol');
    return symbol ? symbol !== 'none' : ['1','true'].includes(val(group, 'marker') ?? '');
  }) : undefined;
  return makeChart(kind, { showMarkers, ...box, name, title: chartTitle, labels, series, showLegend: !!child(chart, 'legend'),
    showGrid: !!children(plot, 'majorGridlines').length, showValues: children(group, 'showVal').some(n => ['1','true'].includes(n.getAttribute('val') ?? '')) });
}
