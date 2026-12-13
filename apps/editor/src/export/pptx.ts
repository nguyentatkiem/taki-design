import type { DesignDoc } from '../doc/design';
import type { DesignSnapshot, Element, Id, TextElement } from '../doc/types';
import { canvasToBlob, elementSvg, pageSvg, rasterize } from './render';
import { layoutText } from '../text/layout';
import { tableTracks } from '../doc/table-tracks';
import { CHART_PALETTE } from '../render/ChartView';
import { fontsVersion } from '../fonts/fonts';

// PowerPoint export. Plain text stays editable text (with its styled runs),
// photos and simple shapes go in natively, and anything PowerPoint cannot
// draw (effects, graphics, curves) is placed as a sharp image.

const nativeShapes = {rect:'rect',ellipse:'ellipse',triangle:'triangle',diamond:'diamond',star:'star5',star4:'star4',
  pentagon:'pentagon',hexagon:'hexagon',octagon:'octagon',heart:'heart',arrow:'rightArrow',chevron:'chevron',cross:'plus',
  pill:'roundRect',cloud:'cloud'} as const
const pixelScale=(w:number,h:number,desired:number)=>Math.min(desired,4096/Math.max(w,h),Math.sqrt(12_000_000/(w*h)))
const hex = (c: string) => {
  if (/^#[0-9a-f]{3}$/i.test(c)) return c.slice(1).split('').map(ch=>ch+ch).join('').toUpperCase()
  if (/^#[0-9a-f]{6,8}$/i.test(c)) return c.slice(1,7).toUpperCase()
  const rgb=c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  return rgb ? rgb.slice(1,4).map(v=>Number(v).toString(16).padStart(2,'0')).join('').toUpperCase() : '15213D'
}

async function blobToDataUrl(b: Blob) {
  return await new Promise<string>((r) => {
    const fr = new FileReader();
    fr.onload = () => r(String(fr.result));
    fr.readAsDataURL(b);
  });
}

function nativeText(el: TextElement) {
  return el.effect.kind === 'none' && !el.curve && !el.gradient && !el.shadow && !el.blur && el.color.startsWith('#');
}

export async function exportPptx(doc: DesignDoc, snap: DesignSnapshot, pageIds: Id[], onProgress?: (d: number, t: number) => void, editable=true, signal?:AbortSignal) {
  const {width,height}=snap.meta
  const longest=Math.max(width,height)
  const IN=Math.max(1/Math.min(width,height), (40/3)/longest)
  if (IN*longest>56 || !pageIds.length) throw Error('Hãy chọn trang có tỷ lệ phù hợp với PowerPoint.')
  const pt=72*IN
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'OPENTEMPL', width: snap.meta.width * IN, height: snap.meta.height * IN });
  pptx.layout = 'OPENTEMPL';
  pptx.title = snap.meta.title;
  pptx.author = 'TAKI DESIGN';

  let done = 0;
  let needsChartGrouping = false;
  let hasZeroValues = false;
  for (const pid of pageIds) {
    signal?.throwIfAborted();
    const page = snap.pages[pid];
    const slide = pptx.addSlide();
    if (page.background.type === 'solid') slide.background = { color: hex(page.background.color) };
    else {
      // Gradients, patterns and photo backgrounds go in as a full slide picture.
      const bgOnly = { ...snap, pages: { ...snap.pages, [pid]: { ...page, elementIds: [] } } };
      const canvas = await rasterize(await pageSvg(doc, bgOnly, pid, { idPrefix: `bg-${pid}-` }), snap.meta.width, snap.meta.height, pixelScale(width,height,1.5));
      slide.background = { data: await blobToDataUrl(await canvasToBlob(canvas, 'image/jpeg', 0.9)) };
    }
    for (const id of page.elementIds) {
      signal?.throwIfAborted();
      const el = snap.elements[id] as Element;
      if (!el || el.hidden) continue;
      const pos = { x: el.x * IN, y: el.y * IN, w: el.w * IN, h: el.h * IN, rotate: el.rotation || undefined };
      if (el.type === 'text' && (nativeText(el) || (editable && !el.curve))) {
        const lay = layoutText(el, fontsVersion());
        // Runs become text pieces with their own options; lines keep their breaks.
        const pieces = lay.lines.flatMap((ln, i) =>
          ln.segments.map((sg, j) => ({
            text: sg.text,
            options: {
              bold: sg.style.fontWeight >= 600,
              italic: sg.style.italic,
              underline: sg.style.underline ? { style: 'sng' as const } : undefined,
              strike: sg.style.strike ? ('sngStrike' as const) : undefined,
              color: hex(sg.style.color ?? el.color),
              breakLine: j === ln.segments.length - 1 && i < lay.lines.length - 1,
            },
          })),
        );
        slide.addText(pieces, {
          ...pos,
          h: Math.max(pos.h, lay.height * IN),
          fontFace: el.fontFamily,
          fontSize: Math.max(1,el.fontSize * pt),
          lang: 'vi-VN',
          align: el.align === 'justify' ? 'justify' : el.align,
          valign: 'top',
          margin: 0,
          // PowerPoint measures in multiples of single spacing, which is about 1.2 em.
          lineSpacingMultiple: el.lineHeight / 1.2,
          charSpacing: (el.letterSpacing / 1000) * el.fontSize * pt,
          transparency: Math.round((1 - el.opacity) * 100),
          bullet: el.list === 'bullet' ? true : el.list === 'number' ? { type: 'number' } : undefined,
          fit: 'none',
          wrap: true,
        });
        continue;
      }
      if (el.type === 'shape' && el.fill.type === 'solid' && Object.hasOwn(nativeShapes,el.shape) && !el.shadow && !el.blur && !el.flipX && !el.flipY) {
        slide.addShape(el.shape === 'rect' && el.radius ? 'roundRect' : nativeShapes[el.shape as keyof typeof nativeShapes], {
          ...pos,
          fill: { color: hex(el.fill.color), transparency: Math.round((1 - el.opacity) * 100) },
          line: el.stroke && el.stroke.width ? { color: hex(el.stroke.color), width: el.stroke.width * pt } : { type: 'none' },
          rectRadius: el.shape === 'rect' && el.radius ? Math.min(0.5, el.radius / Math.min(el.w, el.h)) : undefined,
        });
        continue;
      }
      // Native frames do not support layer transforms/effects in this writer.
      const dataFrame = !el.rotation && !el.flipX && !el.flipY && !el.blur && !el.shadow && el.opacity === 1;
      if (el.type === 'table' && dataFrame) {
        const rows = el.cells.map((row, r) => row.map(text => ({ text, options: {
          bold: r === 0, color: hex(r === 0 ? el.headerColor : el.textColor),
          fill: { color: hex(r === 0 ? el.headerFill : r % 2 === 0 && el.stripeFill ? el.stripeFill : el.bodyFill) }
        } })));
        slide.addTable(rows, { ...pos, objectName: el.name, autoPage: false, margin: 0.02, valign: 'middle',
          fontFace: el.fontFamily, fontSize: Math.max(1, el.fontSize * pt), lang: 'vi-VN',
          border: { type: 'solid', color: hex(el.lineColor), pt },
          colW: tableTracks(el.cols, pos.w, el.columnWidths).map(c => c.size),
          rowH: tableTracks(el.rows, pos.h, el.rowHeights).map(r => r.size) });
        continue;
      }
      if (el.type === 'chart' && dataFrame && el.kind !== 'progress' && el.series.length && el.labels.length
        && el.series.every(s => s.values.length === el.labels.length && s.values.every(Number.isFinite))) {
        const circular = el.kind === 'donut' || el.kind === 'pie';
        const type = el.kind === 'column' ? 'bar' : el.kind === 'donut' ? 'doughnut' : el.kind;
        const colors = circular ? el.labels.map((_, i) => i === 0 ? el.series[0].color : CHART_PALETTE[i % CHART_PALETTE.length])
          : el.series.map(s => s.color);
        if (el.series.some(s => s.values.includes(0))) hasZeroValues = true;
        if (type === 'line' || type === 'area') needsChartGrouping = true;
        const data = (circular ? el.series.slice(0, 1) : el.series).map(s => ({ name: s.name, labels: [...el.labels], values: [...s.values] }));
        slide.addChart(pptx.ChartType[type], data, { ...pos, objectName: el.name,
          title: el.title, showTitle: !!el.title, titleFontFace: el.fontFamily,
          barDir: el.kind === 'bar' ? 'bar' : 'col', barGrouping: 'clustered', holeSize: 58,
          lineDataSymbol: el.showMarkers === false ? 'none' : 'circle',
          chartColors: colors.map(hex), showLegend: el.showLegend, showValue: el.showValues, lang: 'vi-VN',
          catAxisLabelFontFace: el.fontFamily, valAxisLabelFontFace: el.fontFamily, legendFontFace: el.fontFamily,
          catAxisLabelColor: hex(el.textColor), valAxisLabelColor: hex(el.textColor), legendColor: hex(el.textColor),
          catAxisLabelPos: 'low', catGridLine: { style: 'none' },
          valGridLine: el.showGrid ? { color: hex(el.gridColor) } : { style: 'none' } });
        continue;
      }
      // Everything else: render the element alone at 2x and place the picture.
      const { svg, box } = await elementSvg(doc, snap, id);
      const canvas = await rasterize(svg, box.w, box.h, pixelScale(box.w,box.h,2));
      slide.addImage({ data: await blobToDataUrl(await canvasToBlob(canvas, 'image/png')), x: box.x * IN, y: box.y * IN, w: box.w * IN, h: box.h * IN });
    }
    if (page.notes) slide.addNotes(page.notes);
    onProgress?.(++done, pageIds.length);
  }
  signal?.throwIfAborted()
  const file=(await pptx.write({outputType:'blob',compression:true})) as Blob
  if(!needsChartGrouping && !hasZeroValues && !pageIds.some(id=>snap.pages[id].transition!=='none'))return file
  const {default: JSZip}=await import('jszip')
  const zip=await JSZip.loadAsync(await file.arrayBuffer())
  // PptxGenJS 4.0.1 omits the required grouping child on standard line/area charts.
  if (needsChartGrouping) {
    for (const part of zip.file(/^ppt\/charts\/chart\d+\.xml$/)) {
      const xml = await part.async('string');
      const normalized = xml.replace(/(<c:(?:line|area)Chart>)(?!\s*<c:grouping)/g, '$1<c:grouping val="standard"/>');
      if (normalized !== xml) zip.file(part.name, normalized);
    }
  }
  // This writer serializes numeric zero as an empty <v> only in its XLSX.
  // All series passed above are dense finite numbers; string cells use t="s".
  if (hasZeroValues) {
    for (const part of zip.file(/^ppt\/embeddings\/.*\.xlsx$/)) {
      signal?.throwIfAborted();
      const workbook = await JSZip.loadAsync(await part.async('uint8array'));
      const sheet = workbook.file('xl/worksheets/sheet1.xml')!;
      const xml = await sheet.async('string');
      const fixed = xml.replace(/(<c r="[A-Z]+[0-9]+"><v>)<\/v>/g, (_, cell: string) => cell + '0</v>');
      if (fixed !== xml) {
        workbook.file(sheet.name, fixed);
        zip.file(part.name, await workbook.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }));
      }
    }
  }
  // Older PowerPoint clients understand these portable transition equivalents.
  const transitions = {fade:'<p:fade/>',slide:'<p:push dir="l"/>',circle:'<p:circle/>',
    zoom:'<p:zoom dir="in"/>',flip:'<p:wipe dir="l"/>',none:''}
  for(const [i,id] of pageIds.entries()){
    signal?.throwIfAborted()
    const content=transitions[snap.pages[id].transition]
    if(!content) continue
    const name='ppt/slides/slide'+(i+1)+'.xml'
    const xml=await zip.file(name)!.async('string')
    const trans='<p:transition spd="med">'+content+'</p:transition>'
    const end=xml.includes('</p:clrMapOvr>')?'</p:clrMapOvr>':'</p:cSld>'
    zip.file(name,xml.replace(end,end+trans))
  }
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation'})
}
