// Gaya muka bangunan menurut jenis tempat. Dipisah supaya halaman depan tidak ikut memuat Three.js.
const GAYA = [[/^servis hp$/i, 'servis'], [/^(kafe)$/i, 'kafe'], [/^(tempat makan)$/i, 'makan'], [/^(toko|pasar)$/i, 'toko'], [/^(hotel|penginapan|bioskop|gedung seni)$/i, 'hotel'], [/^(sekolah|kampus|kantor pemerintah|klinik|bank|rumah sakit|museum|kantor polisi|perpustakaan|balai warga|kantor pos)$/i, 'lobi']];
// Jenis dari peta didahulukan; kalau tidak ada, ditebak dari nama yang ditulis orang
export function gayaDari(jenis, nama = '') {
  if (/\b(cafe|kafe|coffee|kopi|kedai)\b/i.test(nama)) return 'kafe'; for (const [r, g] of GAYA) if (r.test(jenis ?? '')) return g;
  return jenis ? null : /\b(warung|warteg|warmindo|burjo|angkringan|soto|bakso|sate|gudeg|resto|rumah makan|ayam|mie|penyetan)\b/i.test(nama) ? 'makan' : /\b(servis|service|reparasi) (hp|handphone|ponsel|iphone|laptop)\b/i.test(nama) ? 'servis' : /\b(toko|mart|swalayan|laundry|konter|fotokopi|barbershop|salon|butik)\b/i.test(nama) ? 'toko' : /\b(hotel|homestay|losmen)\b/i.test(nama) ? 'hotel' : /\b(kampus|sekolah|sd|smp|sma|smk|kantor|tempat kerja|klinik|universitas)\b/i.test(nama) ? 'lobi' : null;
}
// Rumah, kos, dan bangunan tanpa nama mendapat teras. Tiga bangunan yang sudah dimodelkan khusus dilewati.
const KHUSUS = [[-2357.97, -4512.92], [-2159.57, -4707.92], [-2568.97, -4341.92]];
export const gayaTempat = (t, jenis) => { if (KHUSUS.some(([x, z]) => Math.hypot(t.x - x, t.z - z) < 14)) return null; const n = t.nama ?? ''; if (/\b(kos|kost|kosan|asrama|mess|pondok)\b/i.test(n)) return 'kos'; if (t.samar || /\b(rumah|kontrakan)\b(?! (sakit|makan|adat|budaya))/i.test(n)) return 'rumah'; return gayaDari(jenis, t.papan ?? n) ?? (t.papan ? null : 'rumah'); };
export const LEBAR_MUKA = { rumah: 8.2, kos: 10, kafe: 10.5, makan: 9.5, toko: 13, servis: 11, hotel: 12, lobi: 9, mal: 15 };
