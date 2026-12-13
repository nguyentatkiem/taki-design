import { describe, expect, it } from 'vitest';
import { captionText, collectCaptions, distributeCaptions, parseCaptions, writeCaptions } from './captions';

describe('timed subtitles', () => {
  const cues = [
    {id:'a',startMs:120,endMs:2200,text:'Bán hàng & AI\nHỏi đúng nhu cầu'},
    {id:'b',startMs:1800,endMs:2700,text:'Chốt lịch hẹn'},
  ];
  it('reads WebVTT notes, identifiers, entities, styling and cue settings', () => {
    const text = '\uFEFFWEBVTT\r\n\r\nNOTE tiếng Việt\r\nabc\r\n\r\nid-1\r\n00:00.120 --> 00:02.200 align:center\r\n<v Lan><b>Bán hàng</b> &amp; AI\r\nHỏi đúng nhu cầu';
    expect(parseCaptions(text,'vtt')).toEqual([{startMs:120,endMs:2200,text:cues[0].text}]);
  });
  for (const format of ['srt','vtt'] as const) {
    it(`round trips Vietnamese and literal markup in ${format}`, () => {
      const cue={startMs:3600123,endMs:3603999,text:'“Chào” <b> & <3 →'};
      expect(parseCaptions(writeCaptions([cue],format),format)).toEqual([cue]);
    });
  }
  it('splits overlapping cues across a seam and rejoins each on sidecar export', () => {
    const scenes=[{id:'one',duration:2},{id:'two',duration:1}];
    const {pages}=distributeCaptions(cues,scenes);
    const first={...scenes[0],captions:pages.get('one')!}, second={...scenes[1],captions:pages.get('two')!};
    expect(collectCaptions([first,second])).toEqual(cues.map(({id,...rest})=>rest));
    expect(collectCaptions([second]).map(c=>[c.startMs,c.endMs])).toEqual([[0,200],[0,700]]);
    expect(captionText(first.captions,1800)).toBe(cues.map(c=>c.text).join('\n'));
    expect(captionText(second.captions,200)).toBe(cues[1].text);
    expect(captionText(second.captions,700)).toBe('');
  });
  it('keeps reordered scenes separate and clips to a shortened scene', () => {
    const {pages,outside,clipped}=distributeCaptions(cues,[{id:'p',duration:2}]);
    expect([outside,clipped]).toEqual([0,2]);
    expect(collectCaptions([{id:'p',duration:1,captions:pages.get('p')}])).toEqual([{startMs:120,endMs:1000,text:cues[0].text}]);
    expect(distributeCaptions(cues,[{id:'p',duration:0.1}]).outside).toBe(2);
  });
  it.each(['00:01:65,000 --> 00:02:10,000','00:00:02,000 --> 00:00:01,000','not a timestamp'])('rejects invalid timing %s',line=>{
    expect(()=>parseCaptions('1\n'+line+'\nChào','srt')).toThrow();
  });
  it('rejects malformed input instead of replacing captions with a partial parse',()=>{
    expect(()=>parseCaptions('WEBVTT\n00:00.000 --> 00:01.000\nA','vtt')).toThrow();
    expect(()=>parseCaptions('1\n00:00:00,000 --> 00:00:01,200\nChào\n2\n00:00:01,200 --> 00:00:03,000\nTiếp','srt')).toThrow();
  });
});
