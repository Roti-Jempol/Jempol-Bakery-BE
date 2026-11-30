# Kamus Data Jempol Bakery (DATA DUMMY)

Seluruh data di folder ini adalah data dummy, dibangkitkan dengan `generate_data.py` dari daftar menu publik dan notulensi wawancara. Bukan data transaksi operasional UMKM. Periode: 1 Mei 2026 sampai 31 Oktober 2026. Nama kolom dan relasi mengikuti Bab 8 PRD (`produk`, `transaksi`, `detail_transaksi`).

## Folder

| Folder | Isi | Pengguna |
|---|---|---|
| `mentah/` | Data seperti hasil pencatatan manual, sengaja ada kotoran | Bahan latihan wrangling |
| `bersih/` | Hasil `bersihkan_data.py` | Dashboard, model, tim lain |
| `_kunci_jawaban/` | Data asli sebelum dikotori | Hanya untuk memeriksa hasil bersih, jangan dipakai untuk modeling |

## Tabel di `bersih/`

### produk.csv
| Kolom | Keterangan |
|---|---|
| id_produk | P01 sampai P33 |
| nama_produk | Dari foto menu. Tiga nama yang tulisannya kurang jelas sudah dikonfirmasi tim: Cream Susu Dancow, Boy, Sosis Keju |
| kategori | Disusun tim, bukan dari menu: Roti Manis Isi, Roti Gurih, Roti Spesial, Donat, Slice Sisir |
| harga_jual | Rupiah, dari menu |
| daya_tahan_hari | 2, dari notulensi (roti terjual dalam sekitar 2 hari) |

### transaksi.csv
| Kolom | Keterangan |
|---|---|
| id_transaksi | Format TRX-YYYYMMDD-nnnn |
| tanggal, waktu | YYYY-MM-DD dan HH:MM |
| jalur | toko, mobil, online |
| total_nominal | Jumlah subtotal dari detail (dihitung ulang) |
| jumlah_item | Total roti dalam transaksi |

### detail_transaksi.csv
id_transaksi, id_produk, jumlah, harga_satuan, subtotal. Satu baris per jenis roti per transaksi.

### sisa_harian.csv
tanggal, jalur (hanya toko dan mobil), id_produk, jumlah_dibawa, jumlah_terjual, jumlah_sisa. Online tidak punya sisa karena diasumsikan dipenuhi dari stok toko. Hanya produk yang terjual pada hari itu yang muncul.

### kalender.csv
| Kolom | Keterangan |
|---|---|
| tanggal, hari | |
| libur_nasional, nama_libur | Dari ingatan, perlu dicek ke SKB 3 Menteri 2026 |
| hujan_simulasi | Acak, bukan data cuaca nyata |
| mobil_kendala_simulasi | 1 jika mobil terkendala (disuruh pindah tempat), acak |
| pesanan_besar | 1 jika ada pesanan besar (misal wisuda), dicatat di jalur online |
| ada_promo | Selalu 0, notulensi: tidak ada diskon atau promosi |
| hari_tercatat | 0 untuk hari yang sengaja tidak ada catatannya |

### omzet_harian_bersih.csv
Satu baris per tanggal, siap untuk forecasting dan Looker Studio: kolom kalender ditambah omzet_toko, omzet_mobil, omzet_online, omzet_total, unit_terjual, jumlah_transaksi. Hari tidak tercatat bernilai kosong (NaN), bukan 0.

### data_flat_bersih.csv
Satu baris per item transaksi, gabungan transaksi, detail, produk, dan kalender. Cocok langsung diunggah ke Google Sheets atau Looker Studio.

### log_pembersihan.csv dan hasil_pemeriksaan.csv
Jumlah masalah yang ditemukan per langkah, dan hasil pencocokan dengan kunci jawaban.

## Kotoran yang disisipkan di `mentah/`

| Masalah | Contoh | Penanganan di `bersihkan_data.py` |
|---|---|---|
| Format tanggal campur | 2026-06-03 dan 03/06/2026 | Parse dua format |
| Format waktu campur | 07:30 dan 7.30 | Normalisasi ke HH:MM |
| Jalur salah tulis | Toko, TOKO, mobl, ol, WA/IG | Kamus pemetaan |
| Nama produk beda ejaan | huruf besar, spasi ganda, "Cokelat", salah ketik satu huruf | Normalisasi, lalu pencocokan mirip (difflib, ambang 0,85) |
| Baris duplikat | transaksi dan detail sama persis | `drop_duplicates` |
| Jumlah nol | baris jumlah 0 | Dibuang |
| Jumlah ekstrem | 300 untuk 3 | Kelipatan 100 yang menghasilkan angka kecil dianggap salah ketik, dibagi 100 |
| Harga kosong atau harga lama | kosong, atau Rp500 lebih rendah | Diganti harga menu |
| Subtotal dan total tidak cocok | selisih Rp1.000, atau kosong | Dihitung ulang dari jumlah dikali harga |
| Sisa tidak cocok | dibawa tidak sama dengan terjual + sisa | Dibawa dihitung ulang |
| Hari tidak tercatat | 4 hari kerja kosong | Dibiarkan NaN dan ditandai `hari_tercatat` = 0 |

Catatan: aturan koreksi jumlah ekstrem dibuat khusus untuk pola kotoran dummy ini. Pada data nyata, aturan ini perlu disesuaikan dengan pola kesalahan yang benar-benar muncul.

## Asumsi kalibrasi (dari notulensi dan tebakan)

Dari notulensi: sekitar 400 roti terjual per hari kerja, toko sekitar 100, online 50 sampai 100, sisanya mobil; roti laris (coklat, kacang coklat, coklat keju) sekitar 50 per hari, roti lain 20 sampai 25 per hari saat diproduksi; sisa 1 sampai 3 buah; akhir pekan sepi; tidak ada promosi; satu loyang berisi sekitar 18.

Asumsi tim yang belum dikonfirmasi: penurunan saat libur nasional (pengali 0,75), pengaruh hujan, tren naik 1 persen per bulan, jumlah item per transaksi, tipe produk premium, dan pesanan besar dua kali per bulan di jalur online. Semua ada di `CONFIG` pada `generate_data.py`.

## Keputusan atas bagian notulensi yang bertentangan

Hasil konfirmasi dengan tim (27 November 2026):

1. Jalur penjualan memang tiga: online (Instagram), offline (toko), dan mobil. Dataset memakai tiga jalur.
2. Roti laris sekitar 50 per hari dan roti lain 20 sampai 25, sementara total harian sekitar 400 untuk 33 jenis produk. Belum ada kepastian dari pemilik, jadi disusun rekayasa yang masuk akal: roti non-laris hanya diproduksi pada sebagian hari.
3. "Perbedaan penghasilan toko dan mobil sekitar 2 jutaan" ambigu (selisih atau total). Belum ada kepastian dari pemilik, jadi dipakai porsi omzet yang masuk akal: mobil sekitar 55 persen, toko 25 persen, online 20 persen.

Poin 2 dan 3 adalah asumsi tim, bukan fakta dari UMKM, dan harus disebut demikian di laporan.
