import { createWorker, OEM, type WorkerOptions } from 'tesseract.js';

// The non-SIMD LSTM build also runs on older CPUs. All three resources share
// the application's origin and are included in its offline manifest.
export async function createLocalReader(langs: string, options: Partial<WorkerOptions>, signal?: AbortSignal) {
  const base = new URL('./ocr/', document.baseURI);
  // Verify that the packaged files are available before allocating the engine.
  // GET works from the installed service worker even with the network disabled.
  await Promise.all(langs.split('+').map(async code => {
    const response = await fetch(new URL(code + '.traineddata.gz', base), {signal});
    if (!response.ok) throw Error('Thiếu mô hình OCR ' + code + '. Hãy kiểm tra gói tài nguyên rồi thử lại.');
    const header = new Uint8Array(await response.arrayBuffer()).subarray(0, 4);
    const compressed = header[0] === 31 && header[1] === 139;
    // Some static servers apply HTTP gzip decoding before delivering the bytes.
    const raw = header[0] === 24 && header[1] === 0 && header[2] === 0 && header[3] === 0;
    if (!compressed && !raw) throw Error('Tệp mô hình OCR ' + code + ' bị hỏng.');
  }));
  signal?.throwIfAborted();
  return createWorker(langs, OEM.LSTM_ONLY, {
    ...options, workerPath: new URL('worker.min.js', base).href,
    corePath: new URL('tesseract-core-lstm.wasm.js', base).href,
    langPath: base.href, workerBlobURL: false, cacheMethod: 'none',
  });
}
