// Adapted from Canvix AudioPanel's local MediaRecorder voiceover workflow.
import { useEffect, useRef, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { formatTime } from '../io/media';
import { importSoundtrack } from '../io/upload';

interface RecordingSession { recorder?: MediaRecorder; stream?: MediaStream; timer?: number }

export function VoiceRecorder({ pageId, sceneNumber }: { pageId: string; sceneNumber: number }) {
  const editor = useEditor();
  const [status, setStatus] = useState<'idle'|'pending'|'recording'|'saving'>('idle');
  const [seconds, setSeconds] = useState(0);
  const session = useRef<RecordingSession | null>(null);
  function release() {
    const current = session.current;
    session.current = null;
    if (!current) return;
    window.clearInterval(current.timer);
    if (current.recorder && current.recorder.state !== 'inactive') current.recorder.stop();
    current.stream?.getTracks().forEach(track => track.stop());
  }
  useEffect(() => () => release(), []);

  async function record() {
    if (session.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      editor.toast('Trình duyệt chưa hỗ trợ thu micro. Anh có thể thêm tệp âm thanh.');
      return;
    }
    const current: RecordingSession = {};
    session.current = current;
    setStatus('pending');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session.current !== current) { stream.getTracks().forEach(track => track.stop()); return; }
      current.stream = stream;
      const mime = ['audio/webm;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      const rec = current.recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      rec.onerror = () => {
        if (session.current !== current) return;
        release(); setStatus('idle'); editor.toast('Thu âm bị gián đoạn. Hãy kiểm tra lại micro.');
      };
      rec.onstop = async () => {
        if (session.current !== current) return;
        clearInterval(current.timer);
        stream.getTracks().forEach(track => track.stop());
        setStatus('saving');
        const type = rec.mimeType || 'audio/webm';
        const file = new File(chunks, `Lời đọc cảnh ${sceneNumber}.${type.includes('mp4') ? 'm4a' : 'webm'}`, { type });
        if (file.size) await importSoundtrack(editor, file, { pageId });
        else editor.toast('Bản thu trống. Hãy thu lại.');
        if (session.current === current) { session.current = null; setStatus('idle'); }
      };
      rec.start(250);
      const began = performance.now();
      setSeconds(0);
      current.timer = window.setInterval(() => setSeconds((performance.now() - began)/1000), 250);
      setStatus('recording');
    } catch {
      if (session.current !== current) return;
      release(); setStatus('idle');
      editor.toast('Không mở được micro. Kiểm tra quyền micro hoặc chọn một tệp lời đọc.');
    }
  }
  if (status === 'recording') return <div className="voice-recorder">
    <span role="status">Đang thu {formatTime(seconds)} · Cảnh {sceneNumber}</span>
    <small>Dừng để lưu trước khi đổi cảnh hoặc đóng bảng âm thanh.</small>
    <button className="btn btn-ink" onClick={() => { const rec = session.current?.recorder; if (rec?.state === 'recording') rec.stop(); }}>Dừng và lưu bản thu</button>
    <button className="btn btn-outline" onClick={() => { release(); setStatus('idle'); }}>Hủy bản thu</button>
  </div>;
  return <button className="btn btn-outline" disabled={status !== 'idle'} onClick={record}>
    {status === 'pending' ? 'Đang mở micro…' : status === 'saving' ? 'Đang lưu bản thu…' : 'Thu giọng bằng micro'}
  </button>;
}
