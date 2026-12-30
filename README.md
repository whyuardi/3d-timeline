# Jejak

<img src="contoh.jpg" width="240" alt="Cuplikan video Jejak Wahyu: kampung beratap genteng saat senja">

Web untuk mengubah tempat-tempat dalam hidupmu menjadi video tegak 9:16. Pilih 2 sampai 6 bangunan di peta, dunia 3D dan gerak kameranya dibuat otomatis, lalu simpan sebagai MP4 untuk Story atau Reels.

Versi pertama mencakup sekitar 0,9 x 0,9 km di sekitar kampus UTY, Sleman, Yogyakarta.

## Yang menarik di dalamnya

- **Tanpa server.** Pratinjau, render, dan kompresi MP4 berjalan di perangkat pengguna (WebGL2 + WebCodecs). Tidak ada akun, dan foto tidak pernah diunggah.
- **Kamera otomatis.** Untuk tiap bangunan, `jalur.js` menilai 480 posisi kamera: terhalang atap atau pohon, arah jalan, dan arah matahari. Rutenya dihitung dengan Dijkstra di atas data jalan OpenStreetMap.
- **Kampung dari denah asli.** Denah bangunan dan jalan berasal dari OpenStreetMap. Atap, jendela, teras, dan pagar dibuat prosedural.
- **Lokasi pribadi disamarkan.** Titik rumah, kos, dan kontrakan di peta penutup digeser ke jalan sekitar 45 sampai 95 meter.
- **Tahan gangguan.** Kalau pengode video ditutup sistem, render dilanjutkan dari gambar terakhir yang selamat.

## Menjalankan

Tidak ada proses build. Jalankan server statis apa pun di folder ini:

```
python3 -m http.server 8000
```

Buka `http://localhost:8000`. Untuk dipasang di internet, unggah seluruh isi folder ke hosting statis (GitHub Pages, Netlify, Vercel, atau Cloudflare Pages). WebCodecs dan tombol Bagikan butuh HTTPS.

## Isi berkas

| Berkas | Tugas |
| --- | --- |
| `index.html`, `app.js` | Tampilan dan alur: pembuka, peta, pratinjau, render, hasil |
| `peta.js` | Peta 2D untuk memilih bangunan |
| `jalur.js` | Rute, sudut pandang, gerak kamera |
| `film.js` | Menyusun satu gambar pada detik tertentu |
| `suasana.js`, `efek.js` | Cahaya sore dan malam, kabut, bloom, kabur gerak |
| `tulis.js` | Judul, nama tempat, jarak, pin, foto |
| `video.js` | Kompresi dan pembungkusan MP4 |
| `dunia.js`, `jogja.js`, `alam.js`, dan lainnya | Bangunan, jalan, pohon, kendaraan |

## Kebutuhan browser

Chrome, Edge, atau Safari terbaru dengan WebGL2 dan WebCodecs. Kalau pengode videonya tidak ada, web memberi tahu pengguna.

## Batas versi ini

- Wilayahnya baru sekitar UTY.
- Tampilan bangunan dibuat otomatis, jadi bentuknya mendekati, bukan salinan. Kos, gedung depan UTY, dan kontrakan dimodelkan khusus.
- Letak kos dan kontrakan di contoh "Jejak Wahyu" sengaja bukan letak aslinya.
- Video belum berisi suara. Lagu ditambah di Instagram.

## Lisensi

Lihat `lisensi.txt`. Data peta © OpenStreetMap contributors, ODbL 1.0. Keterangan sumber peta di web dan di video harus tetap ada.
