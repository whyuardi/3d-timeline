// Membuat file MP4 langsung di perangkat: tiap gambar dirender, dikompres WebCodecs, lalu dibungkus jadi MP4.
import { Muxer, ArrayBufferTarget } from './mp4-muxer.js';
const FPS = 30, KODEK = [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.64001f', 'avc'], ['avc1.42E01F', 'avc'], ['vp09.00.40.08', 'vp9']];
const jeda = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

// Suara selalu AAC supaya diterima WhatsApp, Instagram, dan iPhone. Browser tanpa pengode AAC memakai cadangan.
const SR = 48000, LAJU = 160000;
// Safari dan semua browser di iPhone memberi keterangan AAC dalam bungkus ES_Descriptor, padahal berkas MP4 hanya butuh isinya (AudioSpecificConfig)
export function isiAac(d) {
  const b = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d); if (b[0] !== 3) return b; let p = 0;
  const kepala = jenis => { if (b[p++] !== jenis) throw new Error('keterangan aac'); let l = 0, c; do { c = b[p++]; l = l << 7 | c & 127; } while (c & 128); return l; };
  kepala(3); const f = b[p + 2]; p += 3 + (f & 128 ? 2 : 0) + (f & 64 ? 1 + b[p + 3] : 0) + (f & 32 ? 2 : 0); kepala(4); p += 13; const l = kepala(5); if (l < 2 || p + l > b.length) throw new Error('keterangan aac'); return b.slice(p, p + l);
}
async function kodeSuara({ kiri, kanan, n }, mux) {
  const k = { codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 2, bitrate: LAJU }; let bisa = false; try { bisa = 'AudioEncoder' in self && (await AudioEncoder.isConfigSupported(k)).supported; } catch { /* pakai cadangan */ }
  if (bisa) { const S = []; try { let galat = null; const e = new AudioEncoder({ output: (c, m) => S.push([c, m]), error: x => galat = x }); e.configure(k); for (let i = 0; i < n && !galat; i += 4800) { const l = Math.min(4800, n - i), d = new Float32Array(l * 2); d.set(kiri.subarray(i, i + l)); d.set(kanan.subarray(i, i + l), l); const a = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: l, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / SR), data: d }); e.encode(a); a.close(); } await e.flush(); e.close(); if (galat || !S.length || !S[0][1]?.decoderConfig?.description) throw galat ?? new Error('kosong'); const awal = S[0][0].timestamp, P = S.map(([c, m]) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); return [d, 'key', Math.max(0, c.timestamp - awal), c.duration || Math.round(1024e6 / SR), m?.decoderConfig ? { decoderConfig: { ...m.decoderConfig, codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 2, description: isiAac(m.decoderConfig.description) } } : undefined]; }); for (const p of P) mux.addAudioChunkRaw(...p); return 'browser'; } catch (x) { console.info('Pengode suara bawaan gagal, pakai cadangan.', x?.message); } }
  const m = await (await import('./aac-cadangan.js')).default(), f = (nama, b, a) => m.cwrap(nama, b, a), N = 'number', c = f('init_encoder', N, [N, N, N])(2, SR, LAJU); if (!c) throw new Error('aac');
  const F = f('get_encoder_frame_size', N, [N])(c), xp = f('get_encoder_extradata', N, [N])(c), description = m.HEAPU8.slice(xp, xp + f('get_encoder_extradata_size', N, [N])(c)), masukan = f('get_encode_input_ptr', N, [N, N]), kirim = f('send_frame', N, [N, N]), ambil = f('receive_packet', N, [N]), data = f('get_encoded_data', N, [N]); let ke = 0;
  const kuras = () => { for (let u; (u = ambil(c)) > 0;) { const p = data(c); mux.addAudioChunkRaw(m.HEAPU8.slice(p, p + u), 'key', Math.round(ke * F * 1e6 / SR), Math.round(F * 1e6 / SR), ke ? undefined : { decoderConfig: { codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 2, description } }); ke++; } };
  const x = new Float32Array(F * 2); for (let i = 0, q = 0; i < n; i += F, q++) { for (let j = 0; j < F; j++) { x[j * 2] = kiri[i + j] ?? 0; x[j * 2 + 1] = kanan[i + j] ?? 0; } const p = masukan(c, x.byteLength); m.HEAPU8.set(new Uint8Array(x.buffer), p); if (kirim(c, BigInt(i)) < 0) throw new Error('aac'); kuras(); if (q % 60 === 59) await jeda(); } f('flush_encoder_start', null, [N])(c); kuras(); return 'cadangan';
}

export async function pilihKodek(w, h) { if (!('VideoEncoder' in self)) return null; for (const [codec, isi] of KODEK) { const k = { codec, width: w, height: h, framerate: FPS, bitrate: w > 800 ? 11e6 : 6.5e6, bitrateMode: 'variable', latencyMode: 'quality', ...(isi === 'avc' ? { avc: { format: 'avc' } } : {}) }; try { const r = await VideoEncoder.isConfigSupported(k); if (r.supported) return { k, isi }; } catch { /* coba yang berikutnya */ } } return null; }

// gambar(t) melukis satu gambar ke kanvas; lapor({i, n, sisa}) dipanggil berkala; kendali.jeda / kendali.batal dibaca di tiap gambar
export async function buatVideo({ kanvas, durasi, gambar, lapor, kendali, suara }) {
  const cocok = await pilihKodek(kanvas.width, kanvas.height); if (!cocok) throw Object.assign(new Error('kodek'), { kode: 'kodek' });
  const n = Math.round(durasi * FPS), tujuan = new ArrayBufferTarget(), mux = new Muxer({ target: tujuan, video: { codec: cocok.isi, width: kanvas.width, height: kanvas.height, frameRate: FPS }, ...(suara ? { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: SR } } : {}), fastStart: 'in-memory' });
  if (suara) try { buatVideo.jalurSuara = await kodeSuara(suara, mux); } catch (e) { console.error(e); if (kendali.batal) return null; return buatVideo({ kanvas, durasi, gambar, lapor, kendali, suara: null }).then(b => { if (b) b.bisu = true; return b; }); }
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
