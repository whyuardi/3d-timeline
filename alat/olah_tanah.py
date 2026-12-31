"""Mengolah ketinggian tanah Copernicus DEM GLO-30 dan rupa bumi menjadi berkas kecil untuk Jejak. Dijalankan setelah olah_peta.py.

    pip install rasterio scipy pillow numpy
    python3 alat/olah_tanah.py peta S08_E110.tif S09_E110.tif

  peta/t_i_j.bin  ketinggian per 8 km, titik tiap 40 m, bilangan 16 bit dalam desimeter; laut bernilai negatif
  peta/jauh.bin   ketinggian seluruh kawasan, titik tiap 400 m, dalam meter, untuk gunung dan bukit di kejauhan
  peta/rupa.jpg   warna lahan dan kepadatan bangunan, 40 m per piksel
Ketinggian: (c) DLR e.V. 2010-2014 dan (c) Airbus Defence and Space GmbH 2014-2018, disediakan oleh COPERNICUS, Uni Eropa, dan ESA.
"""
import sys, os, json, glob, math, re, struct
import numpy as np
import rasterio
from scipy import ndimage as nd
from PIL import Image, ImageDraw

NOL = (110.375, -7.79); F = math.cos(math.radians(7.75)) * 111320; G = 110574
UBIN, RAPAT = 8000, 40


def buka(a, i):
    P, x, z = [], 0, 0
    for k in range(i, len(a), 2): x += a[k]; z += a[k + 1]; P.append((x / 10, z / 10))
    return P


def main(peta, *tif):
    U = json.load(open(f'{peta}/utama.json')); x0, x1, z0, z1 = (v / 10 for v in U['batas'])
    D = [rasterio.open(t) for t in tif]; D.sort(key=lambda d: -d.bounds.top); A = np.vstack([d.read(1).astype(np.float32) for d in D]); kiri, atas = D[0].bounds.left, D[0].bounds.top; dl = 1 / 3600
    halus = nd.gaussian_filter(nd.percentile_filter(A, 25, size=3), 1.1)  # model permukaan memuat pohon dan atap; diredam
    def tinggi(H, X, Z):
        lo, la = X / F + NOL[0], NOL[1] - Z / G; return nd.map_coordinates(H, [(atas - la) / dl - 0.5, (lo - kiri) / dl - 0.5], order=1, mode='nearest')
    # Laut: di selatan garis pantai
    P = max((buka(a, 0) for a in U['pantai']), key=len); P = P if P[0][0] < P[-1][0] else P[::-1]
    def laut(X0, Z0, w, h, r):  # topeng 1 = laut
        im = Image.new('L', (w, h), 0); T = [((x - X0) / r, (z - Z0) / r) for x, z in P]; ImageDraw.Draw(im).polygon([(T[0][0] - 1e5, T[0][1]), *T, (T[-1][0] + 1e5, T[-1][1]), (T[-1][0] + 1e5, 1e6), (T[0][0] - 1e5, 1e6)], fill=1); return np.array(im, bool)
    i0, i1, j0, j1 = (math.floor(v / UBIN) for v in (x0 - 3000, x1 + 3000, z0 - 3000, z1 + 6000)); n = UBIN // RAPAT
    X = np.arange(i0 * UBIN, (i1 + 1) * UBIN + 1, RAPAT, float); Z = np.arange(j0 * UBIN, (j1 + 1) * UBIN + 1, RAPAT, float); ZZ, XX = np.meshgrid(Z, X, indexing='ij')
    H = tinggi(halus, XX, ZZ); L = laut(X[0] - RAPAT / 2, Z[0] - RAPAT / 2, len(X), len(Z), RAPAT); dalam = nd.distance_transform_edt(L) * RAPAT; H = np.where(L, -np.minimum(14, 0.6 + dalam * 0.035), np.maximum(H, 0.5))
    ada = []; kotak = {(math.floor(i * 2000 / UBIN), math.floor(j * 2000 / UBIN)) for i, j in U['k']}
    for f in glob.glob(f'{peta}/t_*.bin'): os.remove(f)
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            if not any((i + a, j + b) in kotak for a in (-1, 0, 1) for b in (-1, 0, 1)): continue
            q = H[(j - j0) * n:(j - j0) * n + n + 1, (i - i0) * n:(i - i0) * n + n + 1]; ada.append([i, j]); np.round(q * 10).astype('<i2').tofile(f'{peta}/t_{i}_{j}.bin')
    # Kejauhan
    r = 400; JX = np.arange(-41000, 67001, r, float); JZ = np.arange(-56000, 56001, r, float); zz, xx = np.meshgrid(JZ, JX, indexing='ij'); h = tinggi(nd.gaussian_filter(nd.maximum_filter(A, 5), 3), xx, zz); l = laut(JX[0] - r / 2, JZ[0] - r / 2, len(JX), len(JZ), r); h = np.where(l, -20, h); np.round(h).astype('<i2').tofile(f'{peta}/jauh.bin')
    # Rupa bumi
    s = 40; w, t = math.ceil((x1 - x0 + 8000) / s), math.ceil((z1 - z0 + 12000) / s); bx, bz = x0 - 4000, z0 - 4000; im = Image.new('RGB', (w * 2, t * 2), (112, 122, 80)); g = ImageDraw.Draw(im); WARNA = {0: (124, 150, 80), 1: (74, 104, 52), 2: (104, 134, 74), 3: (88, 124, 140)}; padat = np.zeros((t * 2, w * 2), np.float32); lahan = {0: {}, 1: {}, 2: {}, 3: {}}; jl = []
    ke = lambda p: ((p[0] - bx) / s * 2, (p[1] - bz) / s * 2)
    for f in glob.glob(f'{peta}/k_*.json'):
        d = json.load(open(f)); i, j = map(int, re.findall(r'-?\d+', os.path.basename(f))[:2])
        for a in d['l']: lahan[a[1]][a[0]] = buka(a, 2)
        for a in d['a']:
            if a[1]: jl.append(((88, 118, 128), 2, buka(a, 2)))
        b = f[:-5] + '.bin'
        if os.path.exists(b):
            q = np.frombuffer(open(b, 'rb').read(), np.dtype([('x', '<u2'), ('z', '<u2'), ('a', '<u2'), ('b', '<u2'), ('r', 'u1'), ('f', 'u1')])); u = ((i * 2000 + q['x'] / 10 - bx) / s * 2).astype(int); v = ((j * 2000 + q['z'] / 10 - bz) / s * 2).astype(int); k = (u >= 0) & (v >= 0) & (u < w * 2) & (v < t * 2); np.add.at(padat, (v[k], u[k]), (q['a'].astype(float) * q['b'] / 25)[k])
    for k in (0, 2, 1, 3):
        for p in lahan[k].values(): g.polygon([ke(v) for v in p], fill=WARNA[k])
    X2 = bx + (np.arange(w * 2) + 0.5) * s / 2; Z2 = bz + (np.arange(t * 2) + 0.5) * s / 2; zz, xx = np.meshgrid(Z2, X2, indexing='ij'); h = tinggi(halus, xx, zz); a = np.array(im, np.float32)
    lereng = np.hypot(*np.gradient(nd.gaussian_filter(h, 1.5), s / 2)); hutan = np.clip((lereng - 0.10) / 0.22, 0, 1) * 0.8; hutan = np.maximum(hutan, np.clip((h - 700) / 500, 0, 0.85)); a += (np.array([70, 98, 50]) - a) * hutan[..., None]; botak = np.clip((h - 1900) / 700, 0, 1); a += (np.array([120, 110, 98]) - a) * botak[..., None]  # lereng curam dan gunung: hutan, puncak Merapi: pasir dan batu
    p = np.clip(nd.gaussian_filter(padat, 0.8) / (s * s / 4), 0, 0.75)[..., None]; a += (np.array([168, 116, 92]) - a) * p; im = Image.fromarray(np.clip(a, 0, 255).astype('uint8')); g = ImageDraw.Draw(im)
    for c, l, p in jl: g.line([ke(v) for v in p], fill=c, width=l)
    for q in U['j']:
        if q[0] <= 3: g.line([ke(v) for v in buka(q, 2)], fill=(176, 170, 158) if q[0] > 1 else (196, 190, 178), width=1 if q[0] > 1 else 2)
    a = np.array(im, np.float32); m_ = laut(bx, bz, w * 2, t * 2, s / 2); d = nd.distance_transform_edt(m_) * s / 2; darat = nd.distance_transform_edt(~m_) * s / 2; biru = np.array([46, 110, 122]) + (np.array([22, 66, 92]) - np.array([46, 110, 122])) * np.clip(d / 900, 0, 1)[..., None]; pasir = (darat < 45) & (h < 9); a[pasir] = a[pasir] * 0.3 + np.array([206, 186, 146]) * 0.7; a = np.where(m_[..., None], biru, a); derau = nd.gaussian_filter(np.random.default_rng(5).normal(0, 1, a.shape[:2]), 1) * 9; a = a + np.where(m_, derau * 0.3, derau)[..., None]; abu = a.mean(-1, keepdims=True); a = np.clip(np.where(m_[..., None], a, (abu + (a - abu) * 1.2) * 1.22), 0, 255); Image.fromarray(a.astype('uint8')).resize((w, t), Image.LANCZOS).save(f'{peta}/rupa.jpg', quality=84)
    U['t'] = sorted(ada); U['jauh'] = [float(JX[0]), float(JZ[0]), len(JX), len(JZ), r]; U['rupa'] = [bx, bx + w * s, bz, bz + t * s]; json.dump(U, open(f'{peta}/utama.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(len(ada), 'ubin,', (w, t), 'rupa')


if __name__ == '__main__': main(*sys.argv[1:])
