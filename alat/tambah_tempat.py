"""Menambahkan tempat yang diminta orang tetapi belum ada di OpenStreetMap.

Pakai: python3 alat/tambah_tempat.py   (jalankan lagi setiap kali peta diolah ulang dengan olah_peta.py)
Isinya di alat/tambahan.json: nama, jenis, x dan z (meter dari titik nol peta), bobot, lalu denah dan jumlah lantai kalau bangunannya perlu dibetulkan.
Denah menggantikan semua bangunan yang titik tengahnya ada di dalamnya.
"""
import json, math, os
AKAR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); PETA = os.path.join(AKAR, 'peta')
baca = lambda f: json.load(open(os.path.join(PETA, f), encoding='utf-8'))
def tulis(f, d): open(os.path.join(PETA, f), 'w', encoding='utf-8').write(json.dumps(d, separators=(',', ':'), ensure_ascii=False))
def buka(a):
    x = z = 0; p = []
    for i in range(2, len(a), 2): x += a[i]; z += a[i + 1]; p.append((x, z))
    return p
def selisih(P):
    o, x, z = [], 0, 0
    for a, b in P: a, b = round(a * 10), round(b * 10); o += [a - x, b - z]; x, z = a, b
    return o
def dalam(P, x, z):
    d = False
    for (a, b), (c, e) in zip(P, P[1:] + P[:1]):
        if (b > z) != (e > z) and x < (c - a) * (z - b) / (e - b) + a: d = not d
    return d

tempat = baca('tempat.json')
for t in json.load(open(os.path.join(AKAR, 'alat', 'tambahan.json'), encoding='utf-8')):
    terdekat = min((q for q in tempat if q[5] >= 0), key=lambda q: math.hypot(q[2] - t['x'], q[3] - t['z']))
    tempat = [q for q in tempat if not (q[0] == t['nama'] and math.hypot(q[2] - t['x'], q[3] - t['z']) < 200)]
    tempat.append([t['nama'], t['jenis'], t['x'], t['z'], t['bobot'], terdekat[5]])
    if 'denah' in t:
        P = [tuple(p) for p in t['denah']]; f = f"r_{math.floor(t['x'] / 1000)}_{math.floor(t['z'] / 1000)}.json"; r = baca(f); sisa = []
        for a in r['b']:
            q = buka(a); x = sum(p[0] for p in q) / len(q) / 10; z = sum(p[1] for p in q) / len(q) / 10
            if not dalam(P, x, z): sisa.append(a)
        print(t['nama'], f, len(r['b']) - len(sisa), 'bangunan diganti'); r['b'] = sisa + [[0, t.get('lantai', 0), *selisih(P)]]; tulis(f, r)
tulis('tempat.json', sorted(tempat, key=lambda v: -v[4]))
