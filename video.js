// Membuat file MP4 langsung di perangkat: tiap gambar dirender, dikompres WebCodecs, lalu dibungkus jadi MP4.
import { Muxer, ArrayBufferTarget } from './mp4-muxer.js';
const FPS = 30, KODEK = [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.64001f', 'avc'], ['avc1.42E01F', 'avc'], ['vp09.00.40.08', 'vp9']];
const jeda = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

export async function pilihKodek(w, h) { if (!('VideoEncoder' in self)) return null; for (const [codec, isi] of KODEK) { const k = { codec, width: w, height: h, framerate: FPS, bitrate: w > 800 ? 11e6 : 6.5e6, bitrateMode: 'variable', latencyMode: 'quality', ...(isi === 'avc' ? { avc: { format: 'avc' } } : {}) }; try { const r = await VideoEncoder.isConfigSupported(k); if (r.supported) return { k, isi }; } catch { /* coba yang berikutnya */ } } return null; }

// gambar(t) melukis satu gambar ke kanvas; lapor({i, n, sisa}) dipanggil berkala; kendali.jeda / kendali.batal dibaca di tiap gambar
export async function buatVideo({ kanvas, durasi, gambar, lapor, kendali }) {
  const cocok = await pilihKodek(kanvas.width, kanvas.height); if (!cocok) throw Object.assign(new Error('kodek'), { kode: 'kodek' });
  const n = Math.round(durasi * FPS), tujuan = new ArrayBufferTarget(), mux = new Muxer({ target: tujuan, video: { codec: cocok.isi, width: kanvas.width, height: kanvas.height, frameRate: FPS }, fastStart: 'in-memory' });
  let masuk = 0, galat = null, coba = 0, enc, maju = 0;
  const mulai = () => { galat = null; const e = enc = new VideoEncoder({ output: (c, m) => { if (e !== enc) return; mux.addVideoChunk(c, m); masuk++; }, error: x => { if (e === enc) galat = x; } }); e.configure(cocok.k); }; mulai();
  let kunci = null; const bangun = async () => { try { if (document.visibilityState === 'visible') kunci = await navigator.wakeLock?.request('screen'); } catch { /* tidak wajib */ } }, lihat = () => document.visibilityState === 'visible' && bangun(); document.addEventListener('visibilitychange', lihat); bangun();
  const rata = []; let lalu = performance.now(), awal = true;
  try {
    for (;;) {
      while (kendali.jeda && !kendali.batal) { await new Promise(r => setTimeout(r, 120)); lalu = performance.now(); } if (kendali.batal) return null;
      if (galat || enc.state === 'closed') { if (++coba > 4) throw galat ?? new Error('berhenti'); maju = masuk; mulai(); awal = true; } // pengode ditutup sistem: lanjut dari gambar terakhir yang selamat
      if (maju >= n) { try { await enc.flush(); } catch (x) { galat ??= x; continue; } if (masuk >= n) break; galat ??= new Error('kurang'); continue; }
      gambar(maju / FPS); let f; try { f = new VideoFrame(kanvas, { timestamp: Math.round(maju * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: awal || maju % 30 === 0 }); } catch (x) { galat ??= x; f?.close(); continue; } f.close(); awal = false; maju++;
      let tunggu = 0; while (enc.encodeQueueSize > 3 && !galat && enc.state !== 'closed' && tunggu++ < 4000) await new Promise(r => setTimeout(r, 4)); await jeda();
      const kini = performance.now(), ms = kini - lalu; lalu = kini; if (ms < 4000) rata.push(ms); if (rata.length > 45) rata.shift(); if (maju % 3 === 0 || maju === n) lapor({ i: maju, n, sisa: rata.length > 8 ? rata.reduce((a, b) => a + b, 0) / rata.length * (n - maju) / 1000 : null });
    }
    enc.close(); mux.finalize(); return new Blob([tujuan.buffer], { type: 'video/mp4' });
  } finally { document.removeEventListener('visibilitychange', lihat); try { kunci?.release(); } catch { /* sudah lepas */ } if (enc.state !== 'closed') enc.close(); }
}
