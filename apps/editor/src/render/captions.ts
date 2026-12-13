// Draw onto a transparent presentation overlay or the final composited MP4 frame.
export function drawCaption(ctx: CanvasRenderingContext2D, text: string, width: number, height: number) {
  if (!text) return;
  ctx.save();
  const maxWidth = width * 0.86;
  let fontSize = Math.max(1, Math.min(height*0.047,width*0.053));
  let lines: string[] = [];
  // A long subtitle needs smaller type. Explicit line breaks are retained.
  for (;;) {
    ctx.font = `600 ${fontSize}px Arial, sans-serif`;
    lines = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of paragraph.trim().split(/\s+/)) {
        const next = line ? line+' '+word : word;
        if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; }
        else line = next;
      }
      lines.push(line);
    }
    if (lines.length*fontSize*1.25 <= height*0.7 || fontSize <= 1) break;
    fontSize = Math.max(1,fontSize*0.8);
  }
  const lineHeight = fontSize*1.25, pad = fontSize*0.32;
  const boxWidth = Math.min(maxWidth,lines.reduce((w,l) => Math.max(w,ctx.measureText(l).width),0))+2*pad;
  const boxHeight = lineHeight*lines.length+2*pad;
  const top = height*0.94-boxHeight;
  ctx.fillStyle = 'rgba(12,16,23,0.85)';
  ctx.fillRect((width-boxWidth)/2,top,boxWidth,boxHeight);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line,i) => ctx.fillText(line,width/2,top+pad+(i+0.5)*lineHeight,maxWidth));
  ctx.restore();
}
