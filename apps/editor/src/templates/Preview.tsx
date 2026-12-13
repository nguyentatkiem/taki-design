import { useEffect, useMemo, useId, useState } from 'react';
import { PageView } from '../render/PageView';
import { RenderContext, type RenderEnv } from '../render/RenderContext';
import { useFontsVersion } from '../editor/hooks';
import { ensureFont } from '../fonts/fonts';
import { libUrl, type TemplateDef } from './index';
import type { Page, Asset } from '../doc/types';

// Renders a template's page straight from its definition, with library
// thumbnails standing in for full photos.
export function TemplatePreview({ template, height, pageIndex = 0, photos, field }: { template: TemplateDef; height: number; pageIndex?: number; photos?: Record<string,Asset>; field?:string }) {
  const [uploaded,setUploaded]=useState<Record<string,{url:string;width:number;height:number}>>({})
  useEffect(()=>{
    if(!photos) return
    const entries=Object.values(photos).map(a=>[a.id,{url:URL.createObjectURL(new Blob([a.bytes as BlobPart],{type:a.mime})),width:a.width,height:a.height}] as const)
    setUploaded(Object.fromEntries(entries))
    return ()=>entries.forEach(([,a])=>URL.revokeObjectURL(a.url))
  },[photos])
  const fontsVersion = useFontsVersion();
  const instanceId = useId().replace(/:/g, "");
  const tp = template.pages[pageIndex];
  useEffect(() => {
    const fams = new Set<string>();
    for (const e of tp.elements) if ('fontFamily' in e) fams.add(e.fontFamily);
    fams.forEach((f) => ensureFont(f));
  }, [tp]);
  const { page, elements } = useMemo(() => {
    const elements = Object.fromEntries(tp.elements.map((e, i) => [`t${i}`, { ...e, id: `t${i}` }]));
    const page: Page = { id: `${template.id}-${pageIndex}`, name: '', background: tp.background, elementIds: Object.keys(elements), notes: '', transition: 'none', duration: 5 };
    return { page, elements };
  }, [tp, template.id, pageIndex]);
  const env: RenderEnv = useMemo(
    () => ({
      assetUrl: (id) => (id?.startsWith('lib:') ? libUrl(id) : id ? uploaded[id]?.url : undefined),
      assetSize: (id) => id ? uploaded[id] : undefined,
      fontsVersion,
      mode: 'thumb',
      idPrefix: `tp-${instanceId}-${template.id}-${pageIndex}-`,
    }),
    [fontsVersion, template.id, pageIndex, uploaded, instanceId],
  );
  const selected=field?tp.elements.filter(el=>el.type==='text' && !el.hidden &&
    [...(el.takiPattern??'').matchAll(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/gi)].some(([,key])=>key===field)):[]
  const scale = height / template.height;
  const w = template.width * scale;
  const maxW = 260;
  const s = w > maxW ? maxW / template.width : scale;
  return (
    <RenderContext.Provider value={env}>
      <PageView page={page} elements={elements} width={template.width} height={template.height} displayWidth={template.width * s} displayHeight={template.height * s}>
        {selected.map((el,i)=><g key={i} data-preview-field={field} pointerEvents="none" fill="none"
          transform={el.rotation?'rotate('+el.rotation+' '+(el.x+el.w/2)+' '+(el.y+el.h/2)+')':undefined}>
          <rect x={el.x} y={el.y} width={el.w} height={el.h} stroke="white" strokeWidth={3} vectorEffect="non-scaling-stroke"/>
          <rect x={el.x} y={el.y} width={el.w} height={el.h} stroke="#1756f5" strokeWidth={1.5} strokeDasharray="5 3" vectorEffect="non-scaling-stroke"/>
        </g>)}
      </PageView>
    </RenderContext.Provider>
  );
}
