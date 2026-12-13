import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CaptionCue } from '../doc/types';
import { captionText } from '../io/captions';
import { drawCaption } from '../render/captions';

export function CaptionOverlay({ cues, started, duration, width, height }: {
  cues: CaptionCue[]; started: number; duration: number; width: number; height: number;
}) {
  const [text,setText] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let timer = 0;
    const times = [...new Set(cues.flatMap(c => [c.startMs,c.endMs]).filter(t => t < duration).concat(duration))].sort((a,b) => a-b);
    let next = 0;
    function tick() {
      const elapsed = performance.now()-started;
      setText(elapsed >= duration ? '' : captionText(cues,elapsed));
      while (next < times.length && times[next] <= elapsed) next++;
      if (next < times.length) timer = window.setTimeout(tick,Math.ceil(times[next]-elapsed));
    }
    tick();
    return () => window.clearTimeout(timer);
  }, [cues,started,duration]);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0,0,width,height);
    drawCaption(ctx,text,width,height);
  }, [text,width,height]);
  if (!text) return null;
  return <canvas ref={canvas} className="present-captions" width={width} height={height} role="img" aria-label={text}/>;
}
