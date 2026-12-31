"""Mengolah peta OpenStreetMap satu provinsi (.osm.pbf) menjadi berkas kecil untuk Jejak.

    pip install osmium numpy shapely pyarrow
    python3 alat/olah_peta.py yogyakarta.osm.pbf peta overture.parquet

Berkas ketiga boleh tidak ada: denah bangunan dari Overture Maps, dipakai hanya di petak yang bangunannya belum banyak dipetakan di OpenStreetMap.
Ketinggian tanah dan gambar rupa bumi dibuat oleh alat/olah_tanah.py.

Satuan desimeter dari titik nol kota; x ke timur, z ke selatan. Titik koordinat ditulis sebagai selisih dari titik sebelumnya.
  peta/r_i_j.json  bangunan rinci dan pohon, per 1 km
  peta/j_i_j.bin   letak, ukuran, dan arah kasar tiap bangunan, 4 byte per bangunan, per 8 km, untuk perjalanan jauh
  peta/k_i_j.json  jalan, air, lahan, dan bangunan berdenah rumit, per 2 km
  peta/k_i_j.bin   kotak pembungkus tiap bangunan, 10 byte per bangunan, per 2 km
  peta/utama.json  jalan besar dan sungai untuk peta yang diperkecil
  peta/tempat.json nama tempat umum untuk pencarian
Data turunan tetap berlisensi ODbL, (c) OpenStreetMap contributors, dengan denah tambahan dari Overture Maps (Microsoft dan Google Open Buildings).
"""
import sys, os, re, json, math, struct, collections, shutil
import osmium
import shapely
from shapely import wkb

tanda = id  # penanda objek tag, karena nama `id` dipakai untuk model ikon
NOL = (110.375, -7.79)
F = math.cos(math.radians(7.75)) * 111320
RINCI, KASAR, UBIN = 10000, 20000, 80000
JALAN = {'trunk': 0, 'motorway': 0, 'primary': 1, 'secondary': 1, 'trunk_link': 2, 'motorway_link': 2, 'primary_link': 2, 'secondary_link': 2, 'tertiary': 3, 'tertiary_link': 3, 'unclassified': 4, 'residential': 5, 'living_street': 6, 'service': 7, 'footway': 8, 'path': 8, 'pedestrian': 8, 'steps': 8, 'cycleway': 8, 'track': 9, 'construction': 10}
LAHAN = {'farmland': 0, 'orchard': 1, 'wood': 1, 'forest': 1, 'scrub': 1, 'grassland': 2, 'grass': 2, 'meadow': 2, 'park': 2, 'garden': 2, 'pitch': 2, 'cemetery': 2, 'greenery': 2, 'water': 3, 'aquaculture': 3, 'basin': 3, 'reservoir': 3}
# Bangunan dan jalan yang diganti model khusus: persegi [x0, x1, z0, z1] dalam meter
GANTI = [(-2210, -2113, -4745, -4688), (-2575, -2558, -4348, -4334)]


# Ikon: (model, nama di pencarian, denah, arah muka [timur, selatan], tinggi, keterangan). Denah: nama bangunan di peta, titik di dalam
# bangunan, atau (x, z, lebar, dalam). Tambahan "buang": persegi [x0, x1, z0, z1] yang bangunannya diganti.
IKON = [
    ('monjali', r'monumen jogja kembali|monjali theme park', 'Monumen Jogja Kembali', (0.17, 0.98), 32, '', []),
    ('tugu', r'tugu pal putih', (-874.3, -784, 6, 6), (0, 1), 15.3, '', []),
    ('keraton', r'karaton ngayog|bangsal pagelaran|siti hinggil', 'Bangsal Pagelaran', (0, -1), 14, '', [(-1210, -1180, 1760, 1792)]),
    ('vredeburg', r'benteng vredeburg|^museum fort vredeburg$', (-1005, 1104), (-1, 0), 11.5, 'benteng', []),
    ('stasiun', r'^(stasiun )?yogyakarta$', 'Stasiun Yogyakarta', (1, 0), 13.5, '', []),
    ('beringin', r'alun.?alun kidul$', (-1301, 2416.7, 42, 13), (0, 1), 15, '', []),
    ('beringin', r'alun.?alun utara', (-1168, 1550.5, 42, 13), (0, -1), 15, '', []),
    ('masjidgedhe', r'masjid gedh?e kauman', (-1393, 1541.5, 40, 62), (1, 0.07), 20, '', [(-1427, -1359, 1514, 1573)]),
    ('plengkung', r'plengkung nirbaya', 'Plengkung Nirbaya', (0.1, 1), 9.5, '', []),
    ('plengkung', r'plengkung tarunasura', 'Plengkung Tarunasura', (0, -1), 9.5, '', []),
    ('tamansari', r'^taman ?sari|^water castle', (-1764.5, 2212.5, 34, 66), (-0.17, 0.985), 10, '', [(-1783, -1746, 2180, 2246)]),
    ('yia', r'^bandar udara internasional yogyakarta$', (-34858, 12042, 470, 376), (0.35, -0.937), 24, '', []),
    ('boko', r'ratu ?boko', (12601.5, -2187.5, 27, 42), (-1, 0), 10, '', []),
    ('prambanan', r'^(candi|kompleks candi|taman wisata candi) prambanan$|^candi (siwa|shiva)$', (12829, -4201.5, 104, 104), (1, 0), 47, 'candi', []),
    ('gsp', r'grha sabha', 'Grha Sabha Pramana UGM', (-0.286, 0.958), 30, '', []),
    ('gedungpusat', r'^universitas gadjah mada$|kantor pusat universitas gadjah|balairung ugm', 'Kantor Pusat Universitas Gadjah Mada', (-0.286, 0.958), 24, '', []),
    ('stadion', r'mandala krida', (1023.5, 655, 97, 178), (1, 0), 13, 'penuh lari', [(960, 1087, 551, 759)]),
    ('stadion', r'stadion maguwoharjo', (4763, -4357.5, 86, 117), (1, 0), 17, 'penuh', [(4700, 4826, -4436, -4279)]),
    ('stadion', r'stadion kridosono', (-78, -247, 92, 118), (1, 0), 5, 'satu', []),
    ('stadion', r'stadion pancasila', (1080.5, -2292, 95, 172), (1, 0), 5, 'satu lari', []),
    ('stadion', r'stadion sepak bola dan atletik', (1163.5, -1482, 117, 176), (1, 0), 6, 'satu lari', []),
]


def dalam(P, x, z):
    d = False; j = len(P) - 1
    for i in range(len(P)):
        (a, b), (c, e) = P[i], P[j]
        if (b > z) != (e > z) and x < (c - a) * (z - b) / (e - b) + a: d = not d
        j = i
    return d


def titik_dalam(P):
    """Titik di dalam denah yang paling dekat dengan tengahnya."""
    x, z = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    if dalam(P, x, z): return x, z
    X, Z = [p[0] for p in P], [p[1] for p in P]; C = [(min(X) + (max(X) - min(X)) * i / 24, min(Z) + (max(Z) - min(Z)) * j / 24) for i in range(1, 24) for j in range(1, 24)]
    return min((q for q in C if dalam(P, *q)), key=lambda q: math.hypot(q[0] - x, q[1] - z), default=(x, z))


def persegi(x, z, t, l, d):
    """Sudut persegi dengan muka menghadap (sin t, cos t); lebar l, dalam d."""
    s, c = math.sin(t), math.cos(t); return [(round(x + u * l / 2 * c + v * d / 2 * s), round(z - u * l / 2 * s + v * d / 2 * c)) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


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


WKB = osmium.geom.WKBFactory()
DIY = {'Kota Yogyakarta': 'Kota Jogja', 'Sleman': 'Sleman', 'Bantul': 'Bantul', 'Kulonprogo': 'Kulon Progo', 'Gunungkidul': 'Gunungkidul'}


def tambal(berkas, B, batas):
    """Denah Overture yang bukan dari OpenStreetMap, untuk petak 250 m yang isi OpenStreetMap-nya di bawah 60 persen."""
    import numpy as np, pyarrow.parquet as pq
    S = 2500; osm, lain, calon = collections.Counter(), collections.Counter(), []; shapely.prepare(batas); f = pq.ParquetFile(berkas)
    for P, _ in B.b: osm[P[0][0] // S, P[0][1] // S] += 1
    for bagian in f.iter_batches(batch_size=100000, columns=['g', 'src']):
        G = shapely.from_wkb(bagian['g'].to_numpy(zero_copy_only=False)); asal = np.array([v[0]['dataset'] != 'OpenStreetMap' for v in bagian['src'].to_pylist()]); c = shapely.centroid(G); pakai = asal & shapely.contains_xy(batas, shapely.get_x(c), shapely.get_y(c)) & (shapely.area(G) * 1.22e10 > 18)
        for q in G[pakai]:
            if q.geom_type == 'MultiPolygon': q = max(q.geoms, key=lambda v: v.area)
            P = [m(*v) for v in q.exterior.coords][:-1]; P = [p for i, p in enumerate(P) if p != P[i - 1]]
            if len(P) > 2: calon.append(P); lain[P[0][0] // S, P[0][1] // S] += 1
    def kurang(i, j):
        a = sum(osm[i + u, j + v] for u in (-1, 0, 1) for v in (-1, 0, 1)); b = sum(lain[i + u, j + v] for u in (-1, 0, 1) for v in (-1, 0, 1)); return a < 0.6 * (a + b)
    boleh = {k for k in lain if kurang(*k)}; n = 0
    for P in calon:
        if (P[0][0] // S, P[0][1] // S) in boleh: B.b.append((P, {'building': 'yes'})); n += 1
    return n


class Baca(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.b, s.j, s.p, s.air, s.lahan, s.pohon, s.benteng, s.pantai, s.wilayah, s.bandara = [], [], [], [], [], [], [], [], {}, []
    def node(s, n):
        if not n.tags: return
        t = dict(n.tags); q = m(n.location.lon, n.location.lat)
        if t.get('natural') == 'tree': s.pohon.append(q)
        elif 'name' in t: s.p.append((q, t))
    def way(s, w):
        t = dict(w.tags)
        if t.get('natural') == 'coastline': s.pantai.append([m(n.lon, n.lat) for n in w.nodes if n.location.valid()])
        if t.get('aeroway') in ('runway', 'taxiway') and t.get('area') != 'yes': s.bandara.append([0 if t['aeroway'] == 'runway' else 1, [m(n.lon, n.lat) for n in w.nodes if n.location.valid()]])
        if t.get('wall') == 'castle_wall' and 'barrier' in t: s.benteng.append([m(n.lon, n.lat) for n in w.nodes if n.location.valid()])
        if t.get('highway') in JALAN or t.get('waterway') in ('river', 'canal', 'stream') or t.get('natural') == 'tree_row':
            P = [m(n.lon, n.lat) for n in w.nodes if n.location.valid()]; P = [p for i, p in enumerate(P) if not i or p != P[i - 1]]
            if len(P) < 2: return
            if 'highway' in t:
                if t.get('tunnel') != 'yes' and t.get('area') != 'yes': s.j.append((P, t))
            elif 'waterway' in t:
                if t.get('tunnel') != 'culvert': s.air.append((P, t))
            else: s.pohon += P
    def area(s, a):
        t = dict(a.tags)
        if t.get('boundary') == 'administrative' and t.get('admin_level') in ('5', '6') and 'name' in t: s.wilayah[t['admin_level'], t['name'], a.orig_id()] = wkb.loads(WKB.create_multipolygon(a), hex=True)
        if t.get('aeroway') == 'apron': s.bandara += [[2, [m(n.lon, n.lat) for n in r][:-1]] for r in a.outer_rings()]
        gedung = t.get('building') not in (None, 'no'); jenis = next((LAHAN[t[k]] for k in ('landuse', 'natural', 'leisure') if t.get(k) in LAHAN), None)
        if not gedung and jenis is None and 'name' not in t: return
        for r in a.outer_rings():
            P = [m(n.lon, n.lat) for n in r][:-1]; P = [p for i, p in enumerate(P) if p != P[i - 1]]
            if len(P) < 3: continue
            if gedung: s.b.append((P, t))
            else: s.lahan.append((P, t, jenis))


TINGGI_CANDI = {'Candi Siwa': 47, 'Candi Wisnu': 33, 'Candi Brahma': 33, 'Candi Nandi': 27, 'Candi Garuda': 23, 'Candi Angsa': 23, 'Candi Kalasan': 24}


# Candi yang di peta hanya berupa titik atau lahan: lebar kaki dan tinggi dalam meter (perkiraan dari keterangan tertulis; tinggi 3 = tinggal reruntuhan)
TITIK_NOL = (-1130, 1258)  # simpang Margo Mulyo, Panembahan Senopati, KH Ahmad Dahlan, dan Pangurakan, dalam meter
CANDI = {'sambi ?sari': (14, 8), r'sari\b': (17, 17), 'kedulan': (13, 9), 'gebang': (6, 8), 'kadisoka': (7, 3), 'miri': (8, 3), 'abang': (11, 3), 'palgading': (6, 3), 'morangan': (8, 3), 'gampingan': (6, 3), 'kimpulan': (6, 3), 'losari': (7, 3), 'pringtali': (6, 3)}
NAMA_CANDI = re.compile(r'(kompleks? |kawasan |situs |museum )?candi (.+)', re.I)


def jenis_bangunan(t, L):
    """(jenis, lantai) untuk pembuat rumah: 0 rumah, 1 gedung, 2 masjid, 3 toko, 4 atap saja, 5 parkir."""
    b, nama = t['building'], t.get('name', '')
    try: n = int(float(t.get('building:levels') or 0))
    except ValueError: n = 0
    if not n:
        try: n = max(1, round(float(str(t.get('height') or 0).split()[0]) / 3.3)) if t.get('height') else 0
        except ValueError: n = 0
    n = min(n, 25); fungsi = t.get('amenity') or t.get('tourism') or t.get('office') or ''
    if re.search(r'\b(mall|supermarket|hypermart|transmart|superindo|plaza|pakuwon)\b', nama, re.I) and L > 500 and b != 'roof': return 3, n or 2
    if t.get('tourism') == 'museum' or re.match(r'museum\b', nama, re.I): return 1, min(n or 2, 3)
    if 'tinggi_candi' in t: return 6, t['tinggi_candi']
    if b == 'temple' or t.get('historic') == 'temple': return 6, 3 if t.get('ruins') else TINGGI_CANDI.get(nama) or max(2, round(math.sqrt(L) * (1.9 if L > 60 else 2)))
    if b == 'church' or (t.get('amenity') == 'place_of_worship' and t.get('religion') in ('christian', 'catholic')): return 7, n
    if b == 'mosque' or (fungsi == 'place_of_worship' and t.get('religion', 'muslim') == 'muslim'): return 2, n
    if b == 'roof': return 4, 1
    if b == 'parking' or 'Parkir' in nama: return 5, n
    if b in ('college', 'university', 'apartments') or fungsi in ('university', 'college'): return 1, n or (4 if L > 400 else 2)
    if b == 'hotel' or fungsi == 'hotel': return 1, n or (6 if L > 700 else 4 if L > 300 else 2)
    if b in ('hospital', 'hotel', 'office') or fungsi in ('hospital', 'hotel'): return 1, n or (3 if L > 350 else 2)
    if b in ('school', 'government_office', 'public', 'clinic', 'government') or fungsi in ('school', 'clinic', 'government', 'townhall'): return 1, n or (2 if L > 260 else 1)
    if b in ('commercial', 'retail', 'marketplace', 'supermarket', 'shop') or fungsi in ('marketplace', 'restaurant', 'cafe', 'fast_food', 'bank', 'pharmacy') or t.get('shop'): return 3, n or (2 if L < 260 else 1)
    return 0, n


PRIBADI = re.compile(r'\b(kos|kost|kosan|kontrakan|basecamp|base camp|omah(e)? (pak|bu|mbah)|kediaman|keluarga|rumah(?! sakit| makan| budaya| zakat| tahfi| batik| seni| susu| kopi| warna| dinas| tahanan| singgah| jabatan| raminten)|pak \w+ (rt|rw)|rt ?\d|rw ?\d)\b', re.I)
JENIS = [('place', None, 'Kampung'), ('amenity', 'university', 'Kampus'), ('amenity', 'college', 'Kampus'), ('amenity', 'school', 'Sekolah'), ('amenity', 'kindergarten', 'Sekolah'), ('amenity', 'place_of_worship', 'Tempat ibadah'), ('building', 'mosque', 'Tempat ibadah'), ('amenity', 'hospital', 'Rumah sakit'), ('amenity', 'clinic', 'Klinik'), ('amenity', 'restaurant', 'Tempat makan'), ('amenity', 'fast_food', 'Tempat makan'), ('amenity', 'food_court', 'Tempat makan'), ('amenity', 'cafe', 'Kafe'), ('amenity', 'bank', 'Bank'), ('amenity', 'fuel', 'SPBU'), ('amenity', 'marketplace', 'Pasar'), ('building', 'marketplace', 'Pasar'), ('amenity', 'bus_station', 'Terminal atau halte'), ('amenity', 'library', 'Perpustakaan'), ('amenity', 'cinema', 'Bioskop'), ('amenity', 'theatre', 'Gedung seni'), ('amenity', 'post_office', 'Kantor pos'), ('amenity', 'police', 'Kantor polisi'), ('amenity', 'townhall', 'Kantor pemerintah'), ('office', 'government', 'Kantor pemerintah'), ('building', 'government_office', 'Kantor pemerintah'), ('amenity', 'community_centre', 'Balai warga'), ('tourism', 'hotel', 'Hotel'), ('tourism', 'guest_house', 'Penginapan'), ('tourism', 'hostel', 'Penginapan'), ('tourism', 'museum', 'Museum'), ('natural', 'beach', 'Pantai'), ('natural', 'peak', 'Bukit'), ('natural', 'volcano', 'Gunung'), ('waterway', 'waterfall', 'Air terjun'), ('natural', 'cave_entrance', 'Gua'), ('aeroway', 'aerodrome', 'Bandara'), ('tourism', None, 'Wisata'), ('historic', None, 'Bersejarah'), ('railway', 'station', 'Stasiun'), ('leisure', 'stadium', 'Stadion'), ('leisure', 'sports_centre', 'Olahraga'), ('leisure', 'park', 'Taman'), ('shop', None, 'Toko'), ('building', 'university', 'Kampus'), ('building', 'school', 'Sekolah'), ('building', 'hotel', 'Hotel'), ('building', 'hospital', 'Rumah sakit')]


def jenis_tempat(t):
    if re.match(r'pantai ', t.get('name', ''), re.I) and (t.get('tourism') or t.get('natural') or t.get('place') or t.get('leisure')): return 'Pantai'
    if re.match(r'museum ', t.get('name', ''), re.I) and not t.get('highway'): return 'Museum'
    if (t.get('historic') or t.get('building') == 'temple') and re.match(r'candi ', t.get('name', ''), re.I): return 'Candi'
    for k, v, n in JENIS:
        if t.get(k) and (v is None or t[k] == v): return n


def sambung(L):
    """Menyambung potongan garis pantai yang berurutan."""
    L = [list(P) for P in L]; ulang = True
    while ulang:
        ulang = False
        for a in L:
            b = next((b for b in L if b is not a and b[0] == a[-1]), None)
            if b: a += b[1:]; L.remove(b); ulang = True; break
    return L


def main(sumber, tujuan, overture=None):
    B = Baca(); B.apply_file(sumber, locations=True, idx='flex_mem'); kab = {DIY[n]: g for (l, n, _), g in B.wilayah.items() if l == '5' and n in DIY}; diy = shapely.union_all(list(kab.values()))
    kec = [(re.sub(r'^(Kecamatan|Kapanewon|Kemantren) ', '', n), g) for (l, n, _), g in sorted(B.wilayah.items(), key=lambda v: v[0]) if l == '6']; [shapely.prepare(g) for _, g in kec]; print(len(B.b), 'bangunan OpenStreetMap;', tambal(overture, B, diy.buffer(0.003)) if overture else 0, 'dari Overture', flush=True)
    shutil.rmtree(tujuan, ignore_errors=True); os.makedirs(tujuan)
    tulis = lambda f, d: open(os.path.join(tujuan, f), 'w').write(json.dumps(d, separators=(',', ':'), ensure_ascii=False))
    diganti = lambda x, z: any(a <= x / 10 <= b and c <= z / 10 <= d for a, b, c, d in GANTI)
    rinci = collections.defaultdict(lambda: {'b': [], 'p': []}); kasar = collections.defaultdict(lambda: {'n': [''], 'j': [], 'a': [], 'l': [], 'g': []}); biner = collections.defaultdict(bytearray)
    dibuang = 0; pusat = {}
    # Jenis tempat dari titik dan lahan di peta diteruskan ke bangunan yang memuatnya
    jauhB = collections.defaultdict(bytearray); KUNCI = ('amenity', 'shop', 'tourism', 'religion', 'office', 'leisure'); sel = collections.defaultdict(list); tengah = lambda P: (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P))
    boko = next((P for P, t, _ in B.lahan if 'Ratu Boko' in t.get('name', '')), None)  # yang tersisa di Ratu Boko batur dan reruntuhan, bukan candi menjulang
    for P, t in B.b:
        if boko and t['building'] == 'temple' and dalam(boko, *P[0]): t['ruins'] = 'yes'
    candi = lambda x, z, r: [(math.dist((x, z), tengah(P)), P, t) for P, t in B.b if t['building'] == 'temple' and math.dist((x, z), P[0]) < r + 400 and math.dist((x, z), tengah(P)) < r]
    for nama, (x, z) in [(t['name'], tengah(P)) for P, t in B.b if 'name' in t] + [(t['name'], q) for q, t in B.p] + [(t['name'], tengah(P)) for P, t, _ in B.lahan if 'name' in t]:
        c = NAMA_CANDI.fullmatch(nama.strip()); u = next((v for k, v in CANDI.items() if c and re.match(k, c[2], re.I)), None)
        if u and not candi(x, z, 1500): s = u[0] * 5; x, z = round(x), round(z); B.b = [(P, t) for P, t in B.b if math.dist(tengah(P), (x, z)) > s * 1.6]; B.b.append(([(x - s, z - s), (x - s, z + s), (x + s, z + s), (x + s, z - s)], {'building': 'temple', 'tinggi_candi': u[1]})); print('candi ditambahkan:', nama)
    for k, (P, t) in enumerate(B.b):
        for i in range(min(p[0] for p in P) // 500, max(p[0] for p in P) // 500 + 1):
            for j in range(min(p[1] for p in P) // 500, max(p[1] for p in P) // 500 + 1): sel[i, j].append(k)
    titik_lahan = []; wakil = {}  # gedung utama untuk tiap tempat bernama
    def terap(k, t):
        q = B.b[k][1]
        if not any(x in q for x in KUNCI) and q['building'] in ('yes', 'public', 'commercial'): q.update({x: t[x] for x in KUNCI if x in t})
    for P, t, _ in sorted(B.lahan, key=lambda v: abs(luas(v[0]))):
        if t.get('amenity') not in ('place_of_worship', 'school', 'university', 'college', 'hospital', 'marketplace', 'clinic', 'townhall', 'cinema', 'bus_station') and t.get('tourism') not in ('hotel', 'museum') and t.get('shop') not in ('mall', 'supermarket') and not re.match(r'museum ', t.get('name', ''), re.I): continue
        isi = {k for i in range(min(p[0] for p in P) // 500, max(p[0] for p in P) // 500 + 1) for j in range(min(p[1] for p in P) // 500, max(p[1] for p in P) // 500 + 1) for k in sel[i, j] if dalam(P, *tengah(B.b[k][0])) and abs(luas(B.b[k][0])) > 40}
        if not isi: titik_lahan.append((tengah(P), t))
        if isi: wakil[tanda(t)] = max(isi, key=lambda k: abs(luas(B.b[k][0])) ** 0.5 - math.dist(tengah(B.b[k][0]), tengah(P)) / 10 * 0.12)
        if t.get('amenity') == 'place_of_worship': isi = sorted(isi, key=lambda k: -abs(luas(B.b[k][0])))[:1]
        for k in isi:
            if abs(luas(B.b[k][0])) > 60: terap(k, t)
            if re.match(r'museum ', t.get('name', ''), re.I): B.b[k][1].setdefault('tourism', 'museum')
    for (x, z), t in B.p + titik_lahan:
        x, z = int(x), int(z)
        if t.get('amenity') in ('parking', 'fuel', 'atm', 'bench', 'toilets') or not (t.get('amenity') or t.get('shop') or t.get('tourism') in ('hotel', 'museum', 'guest_house')): continue
        o = next((k for k in sel[x // 500, z // 500] if dalam(B.b[k][0], x, z)), None)
        if o is None:  # titik di halaman: ambil gedung terdekat, untuk hotel dan sejenisnya gedung besar didahulukan
            luasnya = t.get('tourism') == 'hotel' or t.get('amenity') in ('hospital', 'school', 'university', 'college', 'marketplace', 'cinema', 'bus_station', 'place_of_worship') or t.get('shop') in ('mall', 'supermarket'); BESAR = 2 if t.get('amenity') == 'place_of_worship' else 12; r = 400 if luasnya else 200; C = {k for i in (-1, 0, 1) for j in (-1, 0, 1) for k in sel[x // 500 + i, z // 500 + j]}; n = 1e9
            for k in C:
                P = B.b[k][0]; D = min(math.hypot(x - a - (e - a) * g, z - b - (f - b) * g) for (a, b), (e, f) in zip(P, P[1:] + P[:1]) for g in [min(1, max(0, ((x - a) * (e - a) + (z - b) * (f - b)) / ((e - a) ** 2 + (f - b) ** 2 or 1)))])
                if D < r and D - (abs(luas(P)) ** 0.5 * BESAR if luasnya else 0) < n: n = D - (abs(luas(P)) ** 0.5 * BESAR if luasnya else 0); o = k
        if o is not None: wakil[tanda(t)] = o; terap(o, t)
    # Ikon dan SPBU: letak, arah muka, dan ukuran
    ikon, buang, alih, tindih = [], [], [], set()
    def sampel(x, z, t, l, d, rapat=20):  # titik-titik rapat di atas lahan persegi
        s, c = math.sin(t), math.cos(t); A, C = max(2, round(l / rapat)), max(2, round(d / rapat)); return [(x + u * c + v * s, z - u * s + v * c) for i in range(A + 1) for j in range(C + 1) for u, v in [(-l / 2 + l * i / A, -d / 2 + d * j / C)]]
    def bertindih(S):  # bangunan yang denahnya terkena, dengan jumlah titik yang kena
        o = collections.Counter()
        for x, z in S:
            for k in sel[int(x // 500), int(z // 500)]:
                if dalam(B.b[k][0], x, z): o[k] += 1
        return o
    def tambah_ikon(id, x, z, t, l, d, h, ket, pola, lain=()):
        tindih.update(bertindih(sampel(x, z, t, l, d))); ikon.append([id, round(x), round(z), round(t, 4), round(l), round(d), round(h * 10), ket]); buang.append(persegi(x, z, t, l + 20, d + 20)); buang.extend([(a, c), (b, c), (b, e), (a, e)] for a, b, c, e in ([v * 10 for v in q] for q in lain)); alih.append((pola, x / 10, z / 10))
    for id, pola, denah, (fx, fz), h, ket, lain in IKON:
        if isinstance(denah, tuple) and len(denah) == 4: x, z, l, d = (v * 10 for v in denah); tambah_ikon(id, x, z, math.atan2(fx, fz), l, d, h, ket, pola, lain); continue
        P = next(P for P, t in B.b if (t.get('name') == denah if isinstance(denah, str) else dalam(P, denah[0] * 10, denah[1] * 10))); x, z, a, b, r, _ = kotak(P); v = max(((math.cos(r + i * math.pi / 2), math.sin(r + i * math.pi / 2), i) for i in range(4)), key=lambda q: q[0] * fx + q[1] * fz); l, d = (b, a) if v[2] % 2 == 0 else (a, b)
        if id == 'monjali': x, z = -5917, -4465.2 * 10; l = d = 380
        if ket == 'benteng': W = max((p for p in B.benteng if p[0] == p[-1] or len(p) > 40), key=lambda p: (min(q[0] for q in p) > -10370, len(p))); ket = [c for p in ringkas(W, 12) for c in p]
        tambah_ikon(id, x, z, math.atan2(v[0], v[1]), l * 2, d * 2, h, ket, pola, lain)
    pompa = [(tuple(map(int, tengah(P))), P, t) for P, t in B.b if t.get('amenity') == 'fuel'] + [(tuple(map(int, tengah(P))), P, t) for P, t, _ in B.lahan if t.get('amenity') == 'fuel'] + [(q, None, t) for q, t in B.p if t.get('amenity') == 'fuel']; sudah = []
    jsel = collections.defaultdict(list)
    for Q, tj in B.j:
        for q_ in {(i, j) for i in range((min(p[0] for p in Q) - 1000) // 4000, (max(p[0] for p in Q) + 1000) // 4000 + 1) for j in range((min(p[1] for p in Q) - 1000) // 4000, (max(p[1] for p in Q) + 1000) // 4000 + 1)}: jsel[q_].append((Q, tj))
    for (x, z), P, t in pompa:
        if re.search(r'pertamini|eceran', t.get('name', ''), re.I): continue
        kembar = next((v for v in sudah if math.hypot(x - v[0], z - v[1]) < 700), None)
        if kembar:
            if t.get('name'): alih.append((re.escape(t['name']) + '$', kembar[2] / 10, kembar[3] / 10))
            continue
        o = None
        for Q, tj in jsel[x // 4000, z // 4000]:
            c = JALAN[tj['highway']]
            if c > 5: continue
            for (a, b), (e, f) in zip(Q, Q[1:]):
                if min(a, e) - 900 > x or max(a, e) + 900 < x or min(b, f) - 900 > z or max(b, f) + 900 < z: continue
                L = (e - a) ** 2 + (f - b) ** 2 or 1; g = min(1, max(0, ((x - a) * (e - a) + (z - b) * (f - b)) / L)); jx, jz = a + (e - a) * g, b + (f - b) * g; D = math.hypot(x - jx, z - jz); n = D + c * 40
                if o is None or n < o[0]: o = (n, jx, jz, D, a, b, e, f, [7.4, 8, 5, 5.8, 4.8, 4.6][c])
        if o is None: continue
        asal = x, z; _, jx, jz, D, a, b, e, f, lj = o; q = math.hypot(e - a, f - b); nx, nz = -(f - b) / q, (e - a) / q
        if nx * (x - jx) + nz * (z - jz) < 0: nx, nz = -nx, -nz
        l, d = (340, 290); pusat_ = lj * 5 + 25 + d / 2; x, z = jx + nx * pusat_, jz + nz * pusat_
        # Geser sepanjang jalan sampai lahannya paling sedikit mengenai bangunan dan jalan lain
        dekat = [(p, q_, [7.4, 8, 5, 5.8, 4.8, 4.6, 2.8, 3.2][JALAN[tj['highway']]] * 5) for Q, tj in jsel[int(x // 4000), int(z // 4000)] if JALAN[tj['highway']] < 7 for p, q_ in zip(Q, Q[1:]) if min(p[0], q_[0]) - 700 < x < max(p[0], q_[0]) + 700 and min(p[1], q_[1]) - 700 < z < max(p[1], q_[1]) + 700]
        def nilai(g):
            S = sampel(x + (e - a) / q * g, z + (f - b) / q * g, math.atan2(-nx, -nz), l, d, 30); n = sum(bertindih(S).values()) + abs(g) * 0.12
            for (a0, b0), (a1, b1), w in dekat:
                L = (a1 - a0) ** 2 + (b1 - b0) ** 2 or 1
                for u, v in S:
                    h = min(1, max(0, ((u - a0) * (a1 - a0) + (v - b0) * (b1 - b0)) / L)); n += 2 * (math.hypot(u - a0 - (a1 - a0) * h, v - b0 - (b1 - b0) * h) < w)
            return n
        g = min(range(-240, 241, 30), key=nilai); x, z = x + (e - a) / q * g, z + (f - b) / q * g; sudah.append((*asal, x, z)); nomor = re.search(r'\d\d\.\d{3}\.\d\d', t.get('name', '')); tambah_ikon('spbu', x, z, math.atan2(-nx, -nz), l, d, 6.6, 'SPBU ' + nomor[0] if nomor else 'SPBU', re.escape(t['name']) + '$' if t.get('name') else None)
    diganti0 = diganti; kisi = collections.defaultdict(list)
    for P in buang:
        for i in range(min(p[0] for p in P) // 1000, max(p[0] for p in P) // 1000 + 1):
            for j in range(min(p[1] for p in P) // 1000, max(p[1] for p in P) // 1000 + 1): kisi[i, j].append(P)
    diganti = lambda x, z: diganti0(x, z) or any(dalam(P, x, z) for P in kisi[int(x // 1000), int(z // 1000)])
    for n, (id, x, z, t, l, d, h, _) in enumerate(ikon): P = persegi(x, z, t, l, d); rinci[int(x // RINCI), int(z // RINCI)]['b'].append([9, n, *selisih(P)])
    for k, (P, t) in enumerate(B.b):
        P = ringkas(P + [P[0]], 2.5)[:-1]
        if len(P) < 3: continue
        A = luas(P)
        if abs(A) < 6: continue
        if A < 0: P = P[::-1]
        cx, cz = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
        if k in tindih or diganti(cx, cz): dibuang += 1; continue
        A = abs(A); j, n = jenis_bangunan(t, A); K = kotak(P)
        if K is None: continue
        rinci[int(cx // RINCI), int(cz // RINCI)]['b'].append([j, n, *selisih(P)]); x, z, a, b, r, LK = K; q = (int(x // KASAR), int(z // KASAR)); pusat[k] = (cx, cz)
        if A > 28: u, v = int(x // UBIN), int(z // UBIN); jauhB[u, v] += struct.pack('<I', int((x - u * UBIN) / UBIN * 4095.9) | int((z - v * UBIN) / UBIN * 4095.9) << 12 | min(15, int(math.sqrt(A) / 3)) << 24 | int(r / math.pi * 15.9) << 28)
        if A / LK < 0.62 and A > 90: kasar[q]['g'].append([j, n, *selisih(P)]); continue
        biner[q] += struct.pack('<HHHHBB', round(x) - q[0] * KASAR, round(z) - q[1] * KASAR, min(65535, round(a)), min(65535, round(b)), round(r / math.pi * 255), min(31, n) | j << 5)
    for x, z in B.pohon: rinci[x // RINCI, z // RINCI]['p'] += [x, z]
    pakai = collections.Counter(p for P, _ in B.j for p in set(P)); simpul = {p for p, n in pakai.items() if n > 1}; pakai3 = collections.Counter(p for P, t in B.j if JALAN[t['highway']] <= 3 for p in {P[0], P[-1], *P}); simpul3 = {p for p, n in pakai3.items() if n > 1}; utama = {'n': [''], 'j': [], 'a': []}
    def petak(P): return {(x, z) for x in range(min(p[0] for p in P) // KASAR, max(p[0] for p in P) // KASAR + 1) for z in range(min(p[1] for p in P) // KASAR, max(p[1] for p in P) // KASAR + 1)}
    nomor_ = {}
    def indeks(l, s):
        d = nomor_.setdefault(tanda(l), {v: i for i, v in enumerate(l)})
        if s not in d: d[s] = len(l); l.append(s)
        return d[s]
    for i, (P, t) in enumerate(B.j):
        c = JALAN[t['highway']]
        if c in (7, 8) and any(diganti0(*p) for p in P): continue
        nama = t.get('name', '') if not PRIBADI.search(t.get('name', '')) else ''; satu = 1 if t.get('oneway') == 'yes' else 0; Q = ringkas(P, 4, simpul)
        for q in {(p[0] // KASAR, p[1] // KASAR) for p in Q}: T = kasar[q]; T['j'].append([i, c, satu, indeks(T['n'], nama), *selisih(Q)])
        if c <= 3: utama['j'].append([c, satu, *selisih(ringkas(P, 30, simpul3))])
    for i, (P, t) in enumerate(B.air):
        besar = 1 if t['waterway'] == 'river' else 0; Q = ringkas(P, 6)
        for q in {(p[0] // KASAR, p[1] // KASAR) for p in Q}: kasar[q]['a'].append([i, besar, *selisih(Q)])
        if besar or len(P) > 90: utama['a'].append([besar, *selisih(ringkas(P, 60))])
    for i, (P, t, j) in enumerate(B.lahan):
        if j is None or abs(luas(P)) < 60: continue
        Q = ringkas(P + [P[0]], 8)[:-1]
        if len(Q) > 2:
            for q in petak(Q): kasar[q]['l'].append([i, j, *selisih(Q)])
    # Nama tempat umum. Nama yang tampak seperti hunian pribadi tidak ikut.
    ada, tempat = {}, []
    def ke_pasir(x, z):
        """Titik pantai digeser ke pasir, 32 m dari garis air. Daratan selalu di kiri arah garis pantai OpenStreetMap."""
        o = None
        for P in B.pantai:
            for (a, b), (c, d) in zip(P, P[1:]):
                if min(a, c) - 12000 > x or max(a, c) + 12000 < x or min(b, d) - 12000 > z or max(b, d) + 12000 < z: continue
                L = (c - a) ** 2 + (d - b) ** 2 or 1; t = min(1, max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / L)); u, v = a + (c - a) * t, b + (d - b) * t; D = math.hypot(x - u, z - v)
                if o is None or D < o[0]: o = (D, u, v, (d - b) / L ** 0.5, -(c - a) / L ** 0.5)
        return (x, z) if o is None else (round(o[1] + o[3] * 320), round(o[2] + o[4] * 320))
    def di_kec(x, z):
        lo, la = x / 10 / F + NOL[0], NOL[1] - z / 10 / 110574
        return next((i for i, (_, g) in enumerate(kec) if shapely.contains_xy(g, lo, la)), -1)
    def catat(nama, t, x, z, bobot):
        nama = nama.strip(); g = jenis_tempat(t); q = next((q for q in alih if q[0] and re.search(q[0], nama, re.I) and math.hypot(x / 10 - q[1], z / 10 - q[2]) < 2500 and not re.match(r'(parkir|simpang|gapura|perpustakaan|halte|pos |toko|loket)', nama, re.I)), None)
        if q and 'stasiun' in q[0] and g != 'Stasiun': q = None
        if q: x, z = q[1] * 10, q[2] * 10; bobot = 3
        if not re.search(r'[A-Za-z]{2}', nama) or re.fullmatch(r'(park|taman|playground|warung|masjid|mushola|toko|hotel|parkir)', nama, re.I): return  # terlalu umum untuk dicari
        if not q and tanda(t) in wakil: x, z = titik_dalam(B.b[wakil[tanda(t)]][0])
        if g == 'SPBU' and not q: return  # pompa eceran, bukan SPBU
        if NAMA_CANDI.fullmatch(nama) and not q and g in ('Candi', 'Tempat ibadah', 'Wisata', 'Bersejarah', 'Museum'):  # titik dipindah ke candinya sendiri
            c = [v for v in candi(x, z, 900)]; c = min(c, key=lambda v: v[0] / 10 - 2 * jenis_bangunan(v[2], abs(luas(v[1])))[1]) if c else None
            if c: x, z = tengah(c[1]); g = 'Candi' if g != 'Museum' else g; bobot = max(bobot, 2)
        if g == 'Pantai': x, z = ke_pasir(x, z)
        if not g or PRIBADI.search(nama) or not 2 < len(nama) < 60: return
        kunci = nama.lower()
        if any(math.hypot(x - a, z - b) < 2500 for a, b in ada.get(kunci, [])): return
        ada.setdefault(kunci, []).append((x, z)); tempat.append([nama, g, round(x / 10), round(z / 10), bobot, di_kec(x, z)])
    for P, t, j in sorted(B.lahan, key=lambda v: -abs(luas(v[0]))):
        if 'name' in t: catat(t['name'], t, *tengah(P), 3)
    for P, t in sorted(B.b, key=lambda v: -abs(luas(v[0]))):
        if 'name' in t: catat(t['name'], t, *tengah(P), 2 if abs(luas(P)) > 600 else 1)
    for (x, z), t in B.p: catat(t['name'], t, x, z, 3 if jenis_tempat(t) in ('Pantai', 'Gunung', 'Bandara', 'Candi') or t.get('place') in ('town', 'city') or t.get('railway') == 'station' else 2 if t.get('place') in ('village', 'suburb') or jenis_tempat(t) in ('Air terjun', 'Bukit', 'Gua') else 1)
    # Nama jalan: satu titik di ruas terpanjang, diulang tiap 2 km untuk jalan yang panjang
    ruas = collections.defaultdict(list)
    for P, t in B.j:
        n = t.get('name', '').strip()
        if 3 < len(n) < 50 and re.search(r'[A-Za-z]{3}', n) and not PRIBADI.search(n): ruas[n].append((sum(math.dist(a, b) for a, b in zip(P, P[1:])), P))
    for n, l in ruas.items():
        pakai_ = []
        for L, P in sorted(l, key=lambda v: -v[0]):
            x, z = P[len(P) // 2]
            if all(math.hypot(x - a, z - b) > 20000 for a, b in pakai_): pakai_.append((x, z)); tempat.append([n, 'Jalan', round(x / 10), round(z / 10), 0, di_kec(x, z)])
    for (i, j), d in rinci.items(): tulis(f'r_{i}_{j}.json', d)
    for (i, j), d in kasar.items(): tulis(f'k_{i}_{j}.json', d)
    for i, j in kasar: open(os.path.join(tujuan, f'k_{i}_{j}.bin'), 'wb').write(biner.get((i, j), b''))
    for (i, j), d in jauhB.items(): open(os.path.join(tujuan, f'j_{i}_{j}.bin'), 'wb').write(d)
    X = [p[0] for p in pusat.values()]; Z = [p[1] for p in pusat.values()]
    utama.update(ikon=ikon, batas=[min(X), max(X), min(Z), max(Z)], r=sorted(map(list, rinci)), k=sorted(map(list, kasar)), jb=sorted(map(list, jauhB)), kec=[n for n, _ in kec], kab=[[n, *[[v for lo, la in max(getattr(g, 'geoms', [g]), key=lambda q: q.area).simplify(0.0012).exterior.coords for v in m(lo, la)]]] for n, g in kab.items()],
        bandara=[[k, *selisih(ringkas(P, 10))] for k, P in B.bandara if len(P) > 1],
        pantai=[selisih(ringkas(P, 25)) for P in sambung(B.pantai)], sumber='(c) OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright; Overture Maps Foundation, Microsoft, Google Open Buildings')
    for i in ikon:
        x, z = i[1] / 10, i[2] / 10; pola = i[0]
        if i[0] != 'spbu' and not any(math.hypot(t[2] - x, t[3] - z) < 3 for t in tempat): tempat.append([{'vredeburg': 'Benteng Vredeburg', 'prambanan': 'Candi Prambanan', 'yia': 'Bandar Udara Internasional Yogyakarta', 'boko': 'Kawasan Candi Ratu Boko'}.get(i[0]) or sys.exit('Belum ada nama untuk ikon ' + pola), 'Bersejarah', round(x), round(z), 3, di_kec(x * 10, z * 10)])
    # Persimpangan terkenal yang di OpenStreetMap tidak punya nama sendiri
    for n, x, z in [('Titik Nol Kilometer Yogyakarta', TITIK_NOL[0], TITIK_NOL[1])]: tempat.append([n, 'Wisata', x, z, 3, di_kec(x * 10, z * 10)])
    tulis('utama.json', utama); tulis('tempat.json', sorted(tempat, key=lambda v: -v[4]))
    print(len(ikon), 'ikon,', len(pusat), 'bangunan,', dibuang, 'diganti model,', len(B.j), 'jalan,', len(tempat), 'tempat,', len(rinci), 'petak rinci,', len(kasar), 'petak kasar')


if __name__ == '__main__': main(*sys.argv[1:4])
