# Jejak

<img src="contoh.jpg" width="240" alt="Cuplikan video: Tugu Jogja pada malam hujan">

Web untuk mengubah tempat-tempat dalam hidupmu menjadi video tegak 9:16. Pilih 1 sampai 6 tempat di peta, dunia 3D dan gerak kameranya dibuat otomatis, lalu simpan sebagai MP4 untuk Story atau Reels.

Petanya mencakup seluruh Daerah Istimewa Yogyakarta, dari Merapi sampai pantai selatan: 1,77 juta bangunan, 152 ribu ruas jalan, serta 19 ribu nama tempat dan jalan yang bisa dicari. Pencariannya memaklumi salah ketik dan singkatan, mendahulukan yang dekat, dan menerima koordinat dari Google Maps.

## Yang menarik di dalamnya

- **Tanpa server.** Pratinjau, render, dan kompresi MP4 berjalan di perangkat pengguna (WebGL2 + WebCodecs). Tidak ada akun, dan foto tidak pernah diunggah.
- **Jalan basah yang memantul.** Genangan, riak hujan, dan pantulan jalan dihitung langsung (`basah.js`): dunia digambar sekali lagi dari kamera yang dicerminkan, lalu makin kabur makin jauh bendanya. Tiap lampu berpendar di udara lembap menurut jarak sinar pandang ke lampunya.
- **Suara dari kode.** Hujan, angin gerak kamera, mobil lewat, satwa, dan nada saat tiba dihitung di browser tanpa rekaman (`suara.js`), mengikuti posisi kamera dan mobil. Masuk ke MP4 sebagai AAC; browser tanpa pengode AAC memakai FFmpeg versi WASM.
- **Mutu mengikuti perangkat.** Saat membuat video, tiap gambar dirata-rata dari 1 sampai 6 sampel, tergantung kecepatan HP atau laptopnya.
- **Kamera otomatis.** Untuk tiap bangunan, `jalur.js` mencari tempat berdiri sejajar mata di tepi jalan sekitarnya: tidak terhalang tembok, pagar, pohon, atau tiang, papan namanya terlihat, dan ada jalan basah di depannya. Kalau tidak ada, kamera naik dan memilih dari 720 posisi di atas atap. Rutenya dihitung dengan Dijkstra di atas data jalan OpenStreetMap.
- **Kampung dari denah asli.** Denah bangunan dan jalan berasal dari OpenStreetMap. Atap, jendela, teras, dan pagar dibuat prosedural.
- **Pulih sendiri.** Kalau perangkat menghentikan gambar 3D-nya, dunia dibangun ulang dengan beban lebih ringan lalu lanjut dari detik yang sama, juga saat sedang membuat video. Permukaan besar dipecah per kawasan, dan benda yang tertelan kabut atau lebih kecil dari setengah titik layar tidak ikut digambar (`hemat.js`).
- **Satu kota di HP.** Peta dipotong menjadi petak kecil. Bangunan rinci hanya dibuat di sekitar tempat pilihan; sisanya digambar sebagai rumah ringan dengan instancing, jadi ratusan ribu bangunan muat dalam beberapa panggilan gambar.
- **Tempat yang dikenali.** Monjali, Tugu, Pagelaran Keraton, Vredeburg, Stasiun Tugu, Masjid Gedhe, Taman Sari, Gedung Pusat UGM, Grha Sabha, plengkung, stadion, dan semua SPBU punya model sendiri (`ikon.js`). Masjid, gereja, sekolah, dan mal dibentuk menurut jenisnya, dan gedung pilihan diberi papan nama.
- **Bentang alam.** Tanah berbukit, laut, dan gunung mengikuti data ketinggian. Tebing Breksi, gua, luweng, dan air terjun dibuat di `tebing.js`, dan arahnya mengikuti kemiringan lereng aslinya.
- **Ombak.** Garis ombak mengikuti lekuk pantai dari peta, meninggi, pecah jadi buih, lalu menyapu pasir (`laut.js`). Riak dan buihnya dihitung kode, tanpa berkas gambar.
- **Bandara YIA.** Denah terminal, landasan, dan tempat parkir pesawat dari OpenStreetMap; menara dan kanopi kawungnya dari keterangan tertulis (`bandara.js`).
- **Muka menurut jenis tempat.** Kafe, warung, toko, hotel, sekolah, kantor, kos, dan rumah pilihan mendapat etalase atau teras sendiri (`muka.js`): ruang sungguhan di balik kaca, plang dengan nama dari peta, parkiran, dan tanaman. Kamera lalu maju mendekati pintunya.
- **Jalan sebagai tempat.** Jalan, gang, dan kampung diceritakan lewat jalannya sendiri: kamera berdiri di badan jalan, memandang menyusurinya, dengan papan nama hijau di tepi.
- **Orang.** Pejalan kaki tanpa wajah berjalan dan mengobrol di sekitar tempat yang dikunjungi (`pejalan.js`). Letaknya dipilih di lantai yang kosong, dan geraknya hanya bergantung pada detik video.
- **Tugu dan gapura.** Tugu, patung, prasasti, dan gapura yang di peta hanya berupa titik diberi bentuk umum, bukan tiruan karya aslinya.
- **Terbang tinggi.** Tempat yang berjarak lebih dari 900 meter disambung dengan adegan terbang di atas kota.
- **Lokasi pribadi disamarkan.** Titik rumah, kos, dan kontrakan di peta penutup digeser ke jalan sekitar 45 sampai 95 meter.
- **Tahan gangguan.** Kalau pengode video ditutup sistem, render dilanjutkan dari gambar terakhir yang selamat.

## Menjalankan

Tidak ada proses build. Jalankan server statis apa pun di folder ini:

```
python3 -m http.server 8000
```

Buka `http://localhost:8000`. Untuk dipasang di internet, unggah seluruh isi folder ke hosting statis (GitHub Pages, Netlify, Vercel, atau Cloudflare Pages). WebCodecs dan tombol Bagikan butuh HTTPS.

## Mengganti atau memperluas wilayah

Ambil potongan peta berformat `.osm.pbf`, lalu jalankan:

```
pip install osmium
python3 alat/olah_peta.py potongan.osm.pbf peta
```

Titik nol koordinat ada di bagian atas skrip. Nama yang tampak seperti hunian pribadi tidak ikut ke pencarian.

## Isi berkas

| Berkas | Tugas |
| --- | --- |
| `index.html`, `app.js` | Tampilan dan alur: pembuka, peta, pratinjau, render, hasil |
| `peta.js` | Peta 2D untuk memilih bangunan |
| `kota.js` | Mengambil petak peta di sekitar tempat pilihan |
| `ikon.js` | Model ikon Jogja dan SPBU |
| `muka.js`, `gaya.js` | Etalase, lobi, dan teras untuk tempat pilihan, serta aturan memilih gayanya |
| `spbu.js` | SPBU versi dekat, dipakai kalau SPBU-nya dipilih |
| `mpv.js` | Mobil, bentuknya dari fungsi jarak tanpa berkas model |
| `basah.js` | Jalan basah, pantulan, dan gerimis |
| `udara.js` | Kota dari udara: tajuk pohon, lampu, cahaya jalan, arus kendaraan |
| `suara.js` | Suara video dan pemutar pratinjau |
| `aac-cadangan.js` | Pengode AAC cadangan (LGPL), dimuat hanya kalau perlu |
| `ringan.js` | Kota versi ringan di luar kawasan rinci |
| `peta/` | Data peta seluruh Daerah Istimewa Yogyakarta: denah OpenStreetMap dan Overture Maps, ketinggian Copernicus DEM |
| `tanah.js`, `bumi.js` | Tinggi tanah, laut, dan gunung di kejauhan. Kalau sekitar tempat pilihan nyaris datar, kotanya dibiarkan datar |
| `tebing.js` | Tebing Breksi, gua, luweng, dan air terjun |
| `bandara.js` | Bandara YIA dan pesawatnya |
| `gunung.js` | Alur lahar dan kepulan asap di puncak gunung |
| `pejalan.js` | Orang di sekitar tempat yang dikunjungi |
| `hemat.js` | Tingkat penghematan, pemecah permukaan, dan pelepas memori |
| `laut.js` | Laut: ombak yang pecah dan menyapu pasir, riak, dan buih |
| `candi.js`, `pantai.js` | Candi batu dari denah aslinya; payung dan perahu di pantai |
| `alat/` | Pengolah peta (`olah_peta.py`) dan ketinggian (`olah_tanah.py`) |
| `alat/olah_peta.py` | Mengubah berkas `.osm.pbf` menjadi isi `peta/` |
| `alat/tambah_tempat.py` | Menambahkan tempat permintaan orang dari `alat/tambahan.json`; jalankan lagi setelah peta diolah ulang |
| `jalur.js` | Rute, sudut pandang, gerak kamera |
| `film.js` | Menyusun satu gambar pada detik tertentu |
| `suasana.js`, `efek.js` | Cahaya sore dan malam hujan, kabut, pendar lampu, kabur gerak |
| `tulis.js` | Judul, nama tempat, jarak, pin, foto |
| `video.js` | Kompresi dan pembungkusan MP4 |
| `dunia.js`, `jogja.js`, `alam.js`, dan lainnya | Bangunan, jalan, pohon, kendaraan |

## Kebutuhan browser

Chrome, Edge, atau Safari terbaru dengan WebGL2 dan WebCodecs. Kalau pengode videonya tidak ada, web memberi tahu pengguna.

## Batas versi ini

- Wilayahnya baru Daerah Istimewa Yogyakarta.
- Tebing, gua, luweng, air terjun, gapura Ratu Boko, dan terminal YIA dibuat dari denah dan keterangan tertulis, belum dicocokkan dengan foto atau diukur di lapangan. Candi yang di peta hanya berupa titik memakai ukuran perkiraan.
- Muka mal, spanduknya, dan pesawat di bandara adalah karangan, tanpa logo merek.
- Di perjalanan jauh, rumah digambar sampai beberapa kilometer di kiri kanan lintasan. Letak dan ukurannya dari peta, bentuknya disederhanakan.
- Hampir semua bangunan di OpenStreetMap hanya punya denah, tanpa tinggi atau jenis, jadi bentuk rumah dan gedung biasa adalah perkiraan. Model ikon disederhanakan dan belum diukur di lapangan. Kos, gedung depan UTY, dan kontrakan dimodelkan khusus.
- Etalase, isi toko, teras, dan warna plang adalah karangan menurut jenis tempat, bukan tiruan aslinya. Tempat yang di peta hanya berupa titik diberi bangunan sederhana kalau lahannya kosong.
- Lampu jalan, mobil, dan lampu sorot bangunan adalah hiasan, bukan data peta.
- Pohon di luar kawasan rinci dan arus kendaraan yang terlihat dari udara juga hiasan.
- Belum ada lagu latar. Lagu ditambah di Instagram.

## Lisensi

Lihat `lisensi.txt`. Data peta © OpenStreetMap contributors, ODbL 1.0. Denah tambahan dari Overture Maps Foundation (Microsoft, Google Open Buildings), ODbL 1.0. Ketinggian: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 dan © Airbus Defence and Space GmbH 2014-2018, disediakan oleh COPERNICUS, Uni Eropa, dan ESA. Keterangan sumber peta di web dan di video harus tetap ada.
