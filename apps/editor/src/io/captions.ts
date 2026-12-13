import type { CaptionCue, Page } from '../doc/types';
import { sceneSeconds } from './soundtrack';

type Scene = Pick<Page, 'id' | 'duration' | 'captions'>;
export type CaptionFormat = 'srt' | 'vtt';
export type TimedText = Pick<CaptionCue, 'startMs' | 'endMs' | 'text'>;
export const sceneMs = (page: Scene) => Math.round(sceneSeconds(page.duration) * 1000);

function parseTime(token: string): number {
  const match = /^(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})$/.exec(token);
  if (!match || +match[2] > 59 || +match[3] > 59) return NaN;
  const ms = (((Number(match[1] ?? 0) * 60 + +match[2]) * 60 + +match[3]) * 1000) + +match[4];
  return Number.isSafeInteger(ms) ? ms : NaN;
}

export function captionTime(ms: number, format: CaptionFormat = 'vtt') {
  const pad = (v: number, n = 2) => String(v).padStart(n, '0');
  return pad(Math.floor(ms/3600000)) + ':' + pad(Math.floor(ms/60000)%60) + ':' +
    pad(Math.floor(ms/1000)%60) + (format === 'srt' ? ',' : '.') + pad(ms%1000, 3);
}

function plainText(text: string) {
  const entities: Record<string, string> = {amp:'&', lt:'<', gt:'>', nbsp:'\u00a0', quot:'"', apos:"'", lrm:'\u200e', rlm:'\u200f'};
  return text.replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/?(?:b|i|u|c|ruby|rt|v|lang|font)(?=[\s.>])[^>]*>|<(?:\d+:)?\d{2}:\d{2}\.\d{3}>/gi, '')
    .replace(/&(amp|lt|gt|nbsp|quot|apos|lrm|rlm|#\d+|#x[\da-f]+);/gi, (entity, code: string) => {
      if (code[0] !== '#') return entities[code.toLowerCase()] ?? entity;
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : entity;
    }).trim();
}

export async function readCaptionFile(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' :
    bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  let text: string;
  try { text = new TextDecoder(encoding, {fatal:true}).decode(bytes); }
  catch { throw Error('Không đọc được bảng mã. Hãy lưu phụ đề ở UTF-8 hoặc UTF-16 có BOM.'); }
  return parseCaptions(text, /\.vtt$/i.test(file.name) ? 'vtt' : 'srt');
}

export function parseCaptions(input: string, format: CaptionFormat): TimedText[] {
  const blocks = input.replace(/^\uFEFF/, '').replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n(?:[ \t]*\n)*/);
  if (/^WEBVTT(?:[ \t\n]|$)/.test(blocks[0])) {
    if (blocks[0].includes('-->')) throw Error('Cần một dòng trống sau tiêu đề WEBVTT.');
    blocks.shift();
    format = 'vtt';
  } else if (format === 'vtt') throw Error('Tệp VTT thiếu tiêu đề WEBVTT.');
  const cues: TimedText[] = [];
  for (const [index,block] of blocks.entries()) {
    if (format === 'vtt' && /^(?:NOTE(?:[\t \n]|$)|(?:STYLE|REGION)(?:\n|$))/.test(block)) continue;
    const lines = block.split('\n');
    const timing = lines[0].includes('-->') ? 0 : 1;
    const match = /^\s*(\S+)\s+-->\s+(\S+)(?:[ \t]+.*)?\s*$/.exec(lines[timing] ?? '');
    const startMs = parseTime(match?.[1] ?? ''), endMs = parseTime(match?.[2] ?? '');
    const body = lines.slice(timing+1);
    if (body.some(line => /^\s*\d[\d:.,]*\s+-->\s+\d/.test(line)))
      throw Error(`Thiếu dòng trống giữa các câu ở đoạn ${index+1}.`);
    const text = plainText(body.join('\n'));
    if (!text || !Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs >= endMs)
      throw Error(`Đoạn ${index+1} có nội dung hoặc mốc thời gian không hợp lệ.`);
    cues.push({startMs,endMs,text});
  }
  if (!cues.length) throw Error('Tệp chưa có câu phụ đề.');
  return cues.sort((a,b) => a.startMs-b.startMs);
}

// Store timings relative to each scene, including cues spanning a scene change.
export function distributeCaptions(cues: CaptionCue[], scenes: Scene[]) {
  const pages = new Map<string, CaptionCue[]>();
  let start = 0;
  for (const scene of scenes) {
    const end = start + sceneMs(scene);
    pages.set(scene.id, cues.filter(cue => cue.startMs < end && cue.endMs > start).map(cue => ({
      ...cue, startMs: Math.max(0, cue.startMs-start), endMs: Math.min(end, cue.endMs)-start, continued: cue.startMs < start,
    })));
    start = end;
  }
  return {pages, outside:cues.filter(c => c.startMs >= start).length, clipped:cues.filter(c => c.startMs < start && c.endMs > start).length};
}

export function collectCaptions(scenes: Scene[]): TimedText[] {
  const output: TimedText[] = [];
  const last = new Map<string,TimedText>();
  let offset = 0;
  for (const scene of scenes) {
    const duration = sceneMs(scene);
    for (const cue of scene.captions ?? []) {
      const startMs = offset + Math.max(0,cue.startMs), endMs = offset + Math.min(duration,cue.endMs);
      if (endMs <= startMs || !cue.text.trim()) continue;
      const previous = last.get(cue.id);
      if (cue.continued && previous?.endMs === startMs && previous.text === cue.text) previous.endMs = endMs;
      else {
        const item = {startMs,endMs,text:cue.text};
        last.set(cue.id,item);
        output.push(item);
      }
    }
    offset += duration;
  }
  return output.sort((a,b) => a.startMs-b.startMs);
}

export function writeCaptions(cues: TimedText[], format: CaptionFormat) {
  const escape = (text: string) => text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const blocks = cues.map((c,i) => (format === 'srt' ? `${i+1}\n` : '') +
    `${captionTime(c.startMs,format)} --> ${captionTime(c.endMs,format)}\n${escape(c.text)}`);
  return (format === 'vtt' ? 'WEBVTT\n\n' : '') + blocks.join('\n\n') + '\n';
}

export function captionText(cues: CaptionCue[] | undefined, ms: number) {
  return cues?.filter(c => c.startMs <= ms && ms < c.endMs).map(c => c.text).join('\n') ?? '';
}
