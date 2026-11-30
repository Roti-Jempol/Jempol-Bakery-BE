# Paket Data Jempol Bakery (DATA DUMMY)

Tim A26-CS083. Disusun oleh Jen (Data Science).

Semua data di sini adalah data dummy yang dibangkitkan dari daftar menu publik dan notulensi wawancara. Bukan data operasional nyata UMKM, jangan disajikan sebagai data asli di laporan atau demo.

## Isi paket

| File | Fungsi |
|---|---|
| `generate_data.py` | Membangkitkan data dummy. Parameter ada di `CONFIG` |
| `bersihkan_data.py` | Membersihkan data mentah dan memeriksa hasil terhadap kunci jawaban |
| `kamus_data.md` | Kamus kolom, daftar kotoran, asumsi, dan hal yang belum jelas |
| `data_dummy/mentah/` | Data berkotoran, bahan latihan wrangling |
| `data_dummy/bersih/` | Data siap pakai |
| `data_dummy/_kunci_jawaban/` | Data asli sebelum dikotori, hanya untuk pemeriksaan |

## Cara menjalankan ulang

```
pip install pandas numpy
python generate_data.py
python bersihkan_data.py
```

Hasil sama setiap kali dijalankan karena memakai seed tetap. Untuk mengganti kalibrasi, ubah `CONFIG` di `generate_data.py`, lalu jalankan keduanya lagi.

## Cara pakai per anggota tim

| Siapa | Pakai file | Cara |
|---|---|---|
| Dwi (database) | `bersih/produk.csv`, `transaksi.csv`, `detail_transaksi.csv` | Impor ke Supabase untuk data uji. Nama kolom mengikuti Bab 8 PRD. Tambahkan kolom `created_by` jika perlu |
| Adel (rekap, katalog) | `bersih/produk.csv`, `omzet_harian_bersih.csv` | Katalog awal dan angka pembanding untuk menguji rekap per jalur |
| Dani dan Loren (chatbot) | `bersih/produk.csv` | Knowledge base nama, kategori, dan harga. Tidak ada foto atau deskripsi, itu perlu dari klien |
| Shafa (dashboard) | `bersih/data_flat_bersih.csv` | Unggah ke Google Sheets sebagai sumber Looker Studio sementara, sampai koneksi ke Supabase diputuskan |
| Jen (dashboard Streamlit, model) | `bersih/omzet_harian_bersih.csv`, `data_flat_bersih.csv`, `sisa_harian.csv` | Dashboard dan model prediksi |

## Aturan pakai

1. Angka dashboard di laporan harus diberi label "data dummy" dan menyebut cara pembuatannya.
2. Model yang dilatih di data ini hanya membuktikan pipeline berjalan. Pola di dalamnya (akhir pekan sepi, efek hujan, dan lainnya) dimasukkan oleh generator, sehingga akurasi model tidak boleh diklaim sebagai kemampuan memprediksi bisnis nyata.
3. Hari dengan `hari_tercatat` = 0 bernilai kosong. Tentukan perlakuannya secara eksplisit (hapus atau interpolasi) saat forecasting, dan tulis di laporan.
4. Jangan memakai `_kunci_jawaban/` sebagai data latih atau tampilan dashboard. Folder itu hanya untuk memeriksa hasil pembersihan.
5. Ganti sumber ke data pencatatan nyata saat sudah tersedia. Skema kolomnya sama, jadi dashboard dan model tidak perlu dirombak.

## Pemeriksaan ketepatan

`bersihkan_data.py` mencocokkan hasil bersih dengan kunci jawaban pada hari yang tercatat: omzet harian, jumlah transaksi, unit per produk, dan sisa. Hasil terakhir: 0 selisih di semua pemeriksaan (rincian di `bersih/hasil_pemeriksaan.csv`). Ini membuktikan langkah wrangling mengembalikan data ke kondisi asal, bukan bahwa data dummy sesuai bisnis nyata.

## Ringkasan kalibrasi hasil generate

| Ukuran | Nilai |
|---|---|
| Rata-rata omzet hari kerja | sekitar Rp2,34 juta |
| Rata-rata omzet akhir pekan | sekitar Rp0,74 juta |
| Unit per hari kerja | sekitar 400 |
| Omzet bulanan | sekitar Rp53 juta sampai Rp63 juta |
| Porsi omzet | mobil 55 persen, toko 25 persen, online 20 persen |

Omzet bulanan di data ini sudah di atas 40 juta. Karena itu arti target 40 juta dari pemilik (omzet atau laba) perlu dipastikan dulu, sebab menentukan pertanyaan bisnis yang masuk akal.

## Yang masih perlu dikonfirmasi

- Arti target 40 juta (omzet atau laba), belum terjawab.
- Harga di daftar produk dibaca dari foto menu, cocokkan sekali lagi dengan menu asli. Tiga nama yang kurang jelas sudah dikonfirmasi tim.
- Tanggal merah 2026 yang dipakai di kalender.

Sudah diputuskan: jalur penjualan tiga (Instagram, toko, mobil). Apakah semua jenis roti dibuat setiap hari dan porsi omzet per jalur disusun sebagai rekayasa yang masuk akal, bukan data dari pemilik. Pengali libur, hujan, dan tren juga asumsi tim.
