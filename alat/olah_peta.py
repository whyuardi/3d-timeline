"""Mengolah potongan OpenStreetMap (.osm.pbf) menjadi berkas kecil untuk Jejak.

    pip install osmium numpy
    python3 alat/olah_peta.py jogja.osm.pbf peta

Satuan desimeter dari titik nol kota; x ke timur, z ke selatan. Titik koordinat ditulis sebagai selisih dari titik sebelumnya.
  peta/r_i_j.json  bangunan rinci dan pohon, per 500 m
  peta/k_i_j.json  jalan, air, lahan, dan bangunan berdenah rumit, per 2 km
  peta/k_i_j.bin   kotak pembungkus tiap bangunan, 10 byte per bangunan, per 2 km
  peta/utama.json  jalan besar dan sungai untuk peta yang diperkecil
  peta/tempat.json nama tempat umum untuk pencarian
Data turunan tetap berlisensi ODbL, (c) OpenStreetMap contributors.
"""
import sys, os, re, json, math, struct, collections, shutil
import osmium

NOL = (110.375, -7.79)
F = math.cos(math.radians(7.75)) * 111320
RINCI, KASAR = 5000, 20000
JALAN = {'trunk': 0, 'motorway': 0, 'primary': 1, 'secondary': 1, 'trunk_link': 2, 'motorway_link': 2, 'primary_link': 2, 'secondary_link': 2, 'tertiary': 3, 'tertiary_link': 3, 'unclassified': 4, 'residential': 5, 'living_street': 6, 'service': 7, 'footway': 8, 'path': 8, 'pedestrian': 8, 'steps': 8, 'cycleway': 8, 'track': 9, 'construction': 10}
LAHAN = {'farmland': 0, 'orchard': 1, 'wood': 1, 'forest': 1, 'scrub': 1, 'grassland': 2, 'grass': 2, 'meadow': 2, 'park': 2, 'garden': 2, 'pitch': 2, 'cemetery': 2, 'greenery': 2, 'water': 3, 'aquaculture': 3, 'basin': 3, 'reservoir': 3}
# Bangunan dan jalan yang diganti model khusus: persegi [x0, x1, z0, z1] dalam meter
GANTI = [(-2210, -2113, -4745, -4688), (-2575, -2558, -4348, -4334)]


def m(lon, lat):
    return round((lon - NOL[0]) * F * 10), round(-(lat - NOL[1]) * 110574 * 10)


def luas(P):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) / 200


def ringkas(P, tol, simpan=()):
    """Douglas-Peucker; titik dalam `simpan` tidak pernah dibuang."""
    if len(P) < 3: return P
    tetap = {0, len(P) - 1} | {i for i, p in enumerate(P) if p in simpan}
    urut = sorted(tetap); tumpuk = list(zip(urut, urut[1:]))
    while tumpuk:
        a, b = tumpuk.pop()
        if b - a < 2: continue
        (x0, z0), (x1, z1) = P[a], P[b]; dx, dz = x1 - x0, z1 - z0; L = math.hypot(dx, dz) or 1
        jauh, k = max((abs((P[i][0] - x0) * dz - (P[i][1] - z0) * dx) / L if L > 1 else math.hypot(P[i][0] - x0, P[i][1] - z0), i) for i in range(a + 1, b))
        if jauh > tol: tetap.add(k); tumpuk += [(a, k), (k, b)]
    return [P[i] for i in sorted(tetap)]


def selisih(P):
    o, x, z = [], 0, 0
    for a, b in P: o += [a - x, b - z]; x, z = a, b
    return o


def kotak(P):
    """Persegi panjang terkecil yang membungkus denah: pusat, setengah sisi, arah."""
    o = None
    for (a, b), (c, d) in zip(P, P[1:] + P[:1]):
        l = math.hypot(c - a, d - b)
        if l < 3: continue
        ux, uz = (c - a) / l, (d - b) / l; p = [x * ux + z * uz for x, z in P]; q = [-x * uz + z * ux for x, z in P]
        A = (max(p) - min(p)) * (max(q) - min(q))
        if o is None or A < o[0]: o = (A, ux, uz, (max(p) + min(p)) / 2, (max(q) + min(q)) / 2, (max(p) - min(p)) / 2, (max(q) - min(q)) / 2)
    if o is None: return None
    A, ux, uz, p, q, a, b = o; x, z = p * ux - q * uz, p * uz + q * ux
    if b > a: a, b, ux, uz = b, a, -uz, ux
    return x, z, a, b, math.atan2(uz, ux) % math.pi, A / 100


class Baca(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.b, s.j, s.p, s.air, s.lahan, s.pohon = [], [], [], [], [], []
    def node(s, n):
        if not n.tags: return
        t = dict(n.tags); q = m(n.location.lon, n.location.lat)
        if t.get('natural') == 'tree': s.pohon.append(q)
        elif 'name' in t: s.p.append((q, t))
    def way(s, w):
        t = dict(w.tags)
        if t.get('highway') in JALAN or t.get('waterway') in ('river', 'canal', 'stream') or t.get('natural') == 'tree_row':
            P = [m(n.lon, n.lat) for n in w.nodes]; P = [p for i, p in enumerate(P) if not i or p != P[i - 1]]
            if len(P) < 2: return
            if 'highway' in t:
                if t.get('tunnel') != 'yes' and t.get('area') != 'yes': s.j.append((P, t))
            elif 'waterway' in t:
                if t.get('tunnel') != 'culvert': s.air.append((P, t))
            else: s.pohon += P
    def area(s, a):
        t = dict(a.tags); gedung = t.get('building') not in (None, 'no'); jenis = next((LAHAN[t[k]] for k in ('landuse', 'natural', 'leisure') if t.get(k) in LAHAN), None)
        if not gedung and jenis is None and 'name' not in t: return
        for r in a.outer_rings():
            P = [m(n.lon, n.lat) for n in r][:-1]; P = [p for i, p in enumerate(P) if p != P[i - 1]]
            if len(P) < 3: continue
            if gedung: s.b.append((P, t))
            else: s.lahan.append((P, t, jenis))


def jenis_bangunan(t, L):
    """(jenis, lantai) untuk pembuat rumah: 0 rumah, 1 gedung, 2 masjid, 3 toko, 4 atap saja, 5 parkir."""
    b, nama = t['building'], t.get('name', '')
    try: n = int(float(t.get('building:levels') or 0))
    except ValueError: n = 0
    if not n:
        try: n = max(1, round(float(str(t.get('height') or 0).split()[0]) / 3.3)) if t.get('height') else 0
        except ValueError: n = 0
    n = min(n, 25); fungsi = t.get('amenity') or t.get('tourism') or t.get('office') or ''
    if b == 'mosque' or (fungsi == 'place_of_worship' and t.get('religion', 'muslim') == 'muslim'): return 2, n
    if b == 'roof': return 4, 1
    if b == 'parking' or 'Parkir' in nama: return 5, n
    if b in ('college', 'university', 'apartments') or fungsi in ('university', 'college'): return 1, n or (4 if L > 400 else 2)
    if b in ('hospital', 'hotel', 'office') or fungsi in ('hospital', 'hotel'): return 1, n or (3 if L > 350 else 2)
    if b in ('school', 'government_office', 'public', 'clinic', 'government') or fungsi in ('school', 'clinic', 'government', 'townhall'): return 1, n or (2 if L > 260 else 1)
    if b in ('commercial', 'retail', 'marketplace', 'supermarket', 'shop'): return 3, n or (2 if L < 260 else 1)
    return 0, n


PRIBADI = re.compile(r'\b(kos|kost|kosan|kontrakan|basecamp|base camp|omah(e)? (pak|bu|mbah)|kediaman|keluarga|rumah(?! sakit| makan| budaya| zakat| tahfi| batik| seni| susu| kopi| warna| dinas| tahanan| singgah| jabatan| raminten)|pak \w+ (rt|rw)|rt ?\d|rw ?\d)\b', re.I)
JENIS = [('place', None, 'Kampung'), ('amenity', 'university', 'Kampus'), ('amenity', 'college', 'Kampus'), ('amenity', 'school', 'Sekolah'), ('amenity', 'kindergarten', 'Sekolah'), ('amenity', 'place_of_worship', 'Tempat ibadah'), ('building', 'mosque', 'Tempat ibadah'), ('amenity', 'hospital', 'Rumah sakit'), ('amenity', 'clinic', 'Klinik'), ('amenity', 'restaurant', 'Tempat makan'), ('amenity', 'fast_food', 'Tempat makan'), ('amenity', 'food_court', 'Tempat makan'), ('amenity', 'cafe', 'Kafe'), ('amenity', 'bank', 'Bank'), ('amenity', 'fuel', 'SPBU'), ('amenity', 'marketplace', 'Pasar'), ('building', 'marketplace', 'Pasar'), ('amenity', 'bus_station', 'Terminal atau halte'), ('amenity', 'library', 'Perpustakaan'), ('amenity', 'cinema', 'Bioskop'), ('amenity', 'theatre', 'Gedung seni'), ('amenity', 'post_office', 'Kantor pos'), ('amenity', 'police', 'Kantor polisi'), ('amenity', 'townhall', 'Kantor pemerintah'), ('office', 'government', 'Kantor pemerintah'), ('building', 'government_office', 'Kantor pemerintah'), ('amenity', 'community_centre', 'Balai warga'), ('tourism', 'hotel', 'Hotel'), ('tourism', 'guest_house', 'Penginapan'), ('tourism', 'hostel', 'Penginapan'), ('tourism', 'museum', 'Museum'), ('tourism', None, 'Wisata'), ('historic', None, 'Bersejarah'), ('railway', 'station', 'Stasiun'), ('leisure', 'stadium', 'Stadion'), ('leisure', 'sports_centre', 'Olahraga'), ('leisure', 'park', 'Taman'), ('shop', None, 'Toko'), ('building', 'university', 'Kampus'), ('building', 'school', 'Sekolah'), ('building', 'hotel', 'Hotel'), ('building', 'hospital', 'Rumah sakit')]


def jenis_tempat(t):
    for k, v, n in JENIS:
        if t.get(k) and (v is None or t[k] == v): return n


def main(sumber, tujuan):
    B = Baca(); B.apply_file(sumber, locations=True, idx='flex_mem'); shutil.rmtree(tujuan, ignore_errors=True); os.makedirs(tujuan)
    tulis = lambda f, d: open(os.path.join(tujuan, f), 'w').write(json.dumps(d, separators=(',', ':'), ensure_ascii=False))
    diganti = lambda x, z: any(a <= x / 10 <= b and c <= z / 10 <= d for a, b, c, d in GANTI)
    rinci = collections.defaultdict(lambda: {'b': [], 'p': []}); kasar = collections.defaultdict(lambda: {'n': [''], 'j': [], 'a': [], 'l': [], 'g': []}); biner = collections.defaultdict(bytearray)
    dibuang = 0; pusat = {}
    for k, (P, t) in enumerate(B.b):
        P = ringkas(P + [P[0]], 2.5)[:-1]
        if len(P) < 3: continue
        A = luas(P)
        if abs(A) < 6: continue
        if A < 0: P = P[::-1]
        cx, cz = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
        if diganti(cx, cz): dibuang += 1; continue
        A = abs(A); j, n = jenis_bangunan(t, A); K = kotak(P)
        if K is None: continue
        rinci[int(cx // RINCI), int(cz // RINCI)]['b'].append([j, n, *selisih(P)]); x, z, a, b, r, LK = K; q = (int(x // KASAR), int(z // KASAR)); pusat[k] = (cx, cz)
        if A / LK < 0.62 and A > 90: kasar[q]['g'].append([j, n, *selisih(P)]); continue
        biner[q] += struct.pack('<HHHHBB', round(x) - q[0] * KASAR, round(z) - q[1] * KASAR, min(65535, round(a)), min(65535, round(b)), round(r / math.pi * 255), min(31, n) | j << 5)
    for x, z in B.pohon: rinci[x // RINCI, z // RINCI]['p'] += [x, z]
    pakai = collections.Counter(p for P, _ in B.j for p in set(P)); simpul = {p for p, n in pakai.items() if n > 1}; utama = {'n': [''], 'j': [], 'a': []}
    def petak(P): return {(x, z) for x in range(min(p[0] for p in P) // KASAR, max(p[0] for p in P) // KASAR + 1) for z in range(min(p[1] for p in P) // KASAR, max(p[1] for p in P) // KASAR + 1)}
    def indeks(l, s):
        if s not in l: l.append(s)
        return l.index(s)
    for i, (P, t) in enumerate(B.j):
        c = JALAN[t['highway']]
        if c in (7, 8) and any(diganti(*p) for p in P): continue
        nama = t.get('name', '') if not PRIBADI.search(t.get('name', '')) else ''; satu = 1 if t.get('oneway') == 'yes' else 0; Q = ringkas(P, 4, simpul)
        for q in {(p[0] // KASAR, p[1] // KASAR) for p in Q}: T = kasar[q]; T['j'].append([i, c, satu, indeks(T['n'], nama), *selisih(Q)])
        if c <= 3: utama['j'].append([c, indeks(utama['n'], nama), *selisih(ringkas(P, 25))])
    for i, (P, t) in enumerate(B.air):
        besar = 1 if t['waterway'] == 'river' else 0; Q = ringkas(P, 6)
        for q in {(p[0] // KASAR, p[1] // KASAR) for p in Q}: kasar[q]['a'].append([i, besar, *selisih(Q)])
        if besar or len(P) > 40: utama['a'].append([besar, *selisih(ringkas(P, 40))])
    for i, (P, t, j) in enumerate(B.lahan):
        if j is None or abs(luas(P)) < 60: continue
        Q = ringkas(P + [P[0]], 8)[:-1]
        if len(Q) > 2:
            for q in petak(Q): kasar[q]['l'].append([i, j, *selisih(Q)])
    # Nama tempat umum. Nama yang tampak seperti hunian pribadi tidak ikut.
    ada, tempat = {}, []
    def catat(nama, t, x, z, bobot):
        nama = nama.strip(); g = jenis_tempat(t)
        if not re.search(r'[A-Za-z]{2}', nama) or re.fullmatch(r'(park|taman|playground|warung|masjid|mushola|toko|hotel|parkir)', nama, re.I): return  # terlalu umum untuk dicari
        if not g or PRIBADI.search(nama) or not 2 < len(nama) < 60: return
        kunci = nama.lower()
        if any(math.hypot(x - a, z - b) < 2500 for a, b in ada.get(kunci, [])): return
        ada.setdefault(kunci, []).append((x, z)); tempat.append([nama, g, round(x / 10), round(z / 10), bobot])
    def tengah(P): return sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    for P, t, j in sorted(B.lahan, key=lambda v: -abs(luas(v[0]))):
        if 'name' in t: catat(t['name'], t, *tengah(P), 3)
    for P, t in sorted(B.b, key=lambda v: -abs(luas(v[0]))):
        if 'name' in t: catat(t['name'], t, *tengah(P), 2 if abs(luas(P)) > 600 else 1)
    for (x, z), t in B.p: catat(t['name'], t, x, z, 3 if t.get('place') in ('village', 'suburb', 'town') or t.get('railway') == 'station' else 1)
    for (i, j), d in rinci.items(): tulis(f'r_{i}_{j}.json', d)
    for (i, j), d in kasar.items(): tulis(f'k_{i}_{j}.json', d)
    for (i, j), d in biner.items(): open(os.path.join(tujuan, f'k_{i}_{j}.bin'), 'wb').write(d)
    X = [p[0] for p in pusat.values()]; Z = [p[1] for p in pusat.values()]
    utama.update(batas=[min(X), max(X), min(Z), max(Z)], r=sorted(map(list, rinci)), k=sorted(map(list, kasar)), sumber='(c) OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright')
    tulis('utama.json', utama); tulis('tempat.json', sorted(tempat, key=lambda v: -v[4]))
    print(len(pusat), 'bangunan,', dibuang, 'diganti model,', len(B.j), 'jalan,', len(tempat), 'tempat,', len(rinci), 'petak rinci,', len(kasar), 'petak kasar')


if __name__ == '__main__': main(*sys.argv[1:3])
