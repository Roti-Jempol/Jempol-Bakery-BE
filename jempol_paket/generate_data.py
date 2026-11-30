"""
Generator data DUMMY Jempol Bakery (Tim A26-CS083)

PENTING: seluruh data hasil skrip ini adalah DATA DUMMY. Dibangkitkan dari
daftar menu publik dan notulensi wawancara, bukan data transaksi asli UMKM.
Semua parameter ada di CONFIG di bawah, ubah di sana jika hasil wawancara
berikutnya mengoreksi angka.

Jalankan: python generate_data.py
Keluaran (folder data_dummy/):
  mentah/          data seperti hasil pencatatan manual (sengaja ada kotoran)
  _kunci_jawaban/  data asli sebelum dikotori, hanya untuk memeriksa hasil wrangling
"""
import os
from collections import Counter

import numpy as np
import pandas as pd

SEED = 2026
OUT = "data_dummy"

CONFIG = {
    "tanggal_mulai": "2026-05-01",
    "tanggal_akhir": "2026-10-31",
    # Porsi unit terjual per jalur pada hari kerja (notulensi: toko ~100, online 50-100, sisanya mobil dari ~400)
    "porsi_jalur": {"toko": 0.25, "online": 0.15, "mobil": 0.60},
    # Pengali volume per hari dalam minggu (0 = Senin). Notulensi: akhir pekan sepi, ramai Senin sampai Jumat
    "faktor_hari": {0: 1.0, 1: 1.0, 2: 1.0, 3: 1.0, 4: 1.05, 5: 0.55, 6: 0.45},
    # Pengali tambahan per jalur saat akhir pekan (mobil ke masjid hari kerja pukul 07-09)
    "faktor_jalur_akhir_pekan": {"toko": 1.0, "online": 1.2, "mobil": 0.6},
    "faktor_libur_hari_kerja": 0.75,   # ASUMSI, belum ditanyakan ke pemilik
    "faktor_hujan": {"toko": 0.90, "online": 1.05, "mobil": 0.85},  # ASUMSI
    "prob_hujan": 0.35,                 # ASUMSI, hujan hanya simulasi
    "prob_mobil_kendala": 0.08,         # notulensi: mobil kadang disuruh pindah
    "faktor_mobil_kendala": 0.60,
    "tren_per_bulan": 0.01,             # ASUMSI, tren naik pelan
    "noise_harian_sigma": 0.10,
    # Per tipe produk: rata-rata dan simpangan unit saat diproduksi, peluang diproduksi pada hari itu
    "tipe_produk": {
        "laris":   {"mean": 50, "sd": 8, "p_buat": 1.00},   # notulensi: roti laris ~50an
        "biasa":   {"mean": 22, "sd": 5, "p_buat": 0.40},   # notulensi: roti lain 20-25an
        "premium": {"mean": 12, "sd": 4, "p_buat": 0.30},   # ASUMSI untuk harga >= 8.000
    },
    "rata_item_per_transaksi": {"toko": 2.5, "online": 3.5, "mobil": 3.5},  # ASUMSI
    "pesanan_besar_per_bulan": 2,       # notulensi: pesanan wisuda, tidak kontrak. Dicatat di jalur online
    "sisa_nilai": [0, 1, 2, 3],         # notulensi: sisa 1-3 buah
    "sisa_prob": [0.15, 0.35, 0.30, 0.20],
    "hari_tidak_tercatat": 4,
    "kotoran": {
        "tanggal_format_lain": 0.06,
        "waktu_format_lain": 0.08,
        "jalur_variasi": 0.12,
        "nama_variasi": 0.12,
        "nama_typo": 0.015,
        "harga_kosong": 0.01,
        "harga_lama": 0.005,
        "subtotal_salah": 0.005,
        "total_salah": 0.005,
        "total_kosong": 0.003,
        "duplikat": 0.004,
        "jumlah_nol_baris": 10,
        "jumlah_ekstrem_baris": 8,
        "sisa_dibawa_salah": 0.005,
    },
}

# (nama, kategori, harga, tipe). Nama dan harga dari foto menu. Kategori disusun tim, bukan dari menu.
PRODUK = [
    ("Abon Saos Tomat", "Roti Gurih", 7000, "biasa"),
    ("Boy", "Roti Spesial", 7000, "biasa"),
    ("Butter Mesis", "Roti Spesial", 6000, "biasa"),
    ("Coklat", "Roti Manis Isi", 5000, "laris"),
    ("Coklat Keju", "Roti Manis Isi", 6000, "laris"),
    ("Keju Susu", "Roti Manis Isi", 6000, "biasa"),
    ("Kacang Keju", "Roti Manis Isi", 6000, "biasa"),
    ("Kacang Coklat", "Roti Manis Isi", 5000, "laris"),
    ("Kacang Ori", "Roti Manis Isi", 5000, "biasa"),
    ("Kacang Hijau", "Roti Manis Isi", 5000, "biasa"),
    ("Kacang Merah", "Roti Manis Isi", 5000, "biasa"),
    ("Nanas", "Roti Manis Isi", 5000, "biasa"),
    ("Durian", "Roti Manis Isi", 5000, "biasa"),
    ("Blueberry", "Roti Manis Isi", 5000, "biasa"),
    ("Strawberry", "Roti Manis Isi", 5000, "biasa"),
    ("Srikaya", "Roti Manis Isi", 5000, "biasa"),
    ("Kelapa", "Roti Manis Isi", 5000, "biasa"),
    ("Cream Susu Dancow", "Roti Manis Isi", 6000, "biasa"),
    ("Cream Mocca", "Roti Manis Isi", 5000, "biasa"),
    ("Sosis Keju", "Roti Gurih", 6000, "biasa"),
    ("CumCum Fla", "Roti Spesial", 7000, "biasa"),
    ("Donat Mesis Coklat", "Donat", 5000, "biasa"),
    ("Donat Mesis Rainbow", "Donat", 5000, "biasa"),
    ("Donat Keju", "Donat", 5000, "biasa"),
    ("Slice Sisir Keju", "Slice Sisir", 7000, "biasa"),
    ("Slice Sisir Mesis Coklat", "Slice Sisir", 7000, "biasa"),
    ("Slice Sisir Gula", "Slice Sisir", 7000, "biasa"),
    ("Slice Sisir Cokju", "Slice Sisir", 7000, "biasa"),
    ("Roti Goreng Ayamsuir", "Roti Gurih", 7000, "biasa"),
    ("Vanilla Oreo", "Roti Spesial", 7000, "biasa"),
    ("Roll Abon Sapi Mayo", "Roti Gurih", 10000, "premium"),
    ("Burger Daging", "Roti Gurih", 8000, "premium"),
    ("Roti Gembong", "Roti Spesial", 13000, "premium"),
]

# ASUMSI: tanggal merah dari ingatan, perlu dicek ke SKB 3 Menteri 2026 sebelum dipakai di laporan
LIBUR = {
    "2026-05-14": "Kenaikan Yesus Kristus",
    "2026-05-27": "Idul Adha",
    "2026-05-31": "Waisak",
    "2026-06-01": "Hari Lahir Pancasila",
    "2026-06-16": "Tahun Baru Islam",
    "2026-08-17": "Hari Kemerdekaan",
    "2026-08-25": "Maulid Nabi",
}
HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
JALUR = ["toko", "online", "mobil"]


def buat_produk():
    df = pd.DataFrame(PRODUK, columns=["nama_produk", "kategori", "harga_jual", "tipe"])
    df.insert(0, "id_produk", [f"P{i+1:02d}" for i in range(len(df))])
    df["daya_tahan_hari"] = 2  # notulensi: roti terjual dalam sekitar 2 hari
    return df


def buat_kalender(rng, tanggal):
    rows = []
    for t in tanggal:
        rows.append({
            "tanggal": t.strftime("%Y-%m-%d"),
            "hari": HARI[t.dayofweek],
            "dow": t.dayofweek,
            "libur_nasional": int(t.strftime("%Y-%m-%d") in LIBUR),
            "nama_libur": LIBUR.get(t.strftime("%Y-%m-%d"), ""),
            "hujan_simulasi": int(rng.random() < CONFIG["prob_hujan"]),
            "mobil_kendala_simulasi": int(rng.random() < CONFIG["prob_mobil_kendala"]),
            "pesanan_besar": 0,
            "ada_promo": 0,  # notulensi: tidak ada diskon atau promosi
        })
    kal = pd.DataFrame(rows)
    kal["bulan"] = pd.to_datetime(kal["tanggal"]).dt.to_period("M").astype(str)
    for _, g in kal[(kal["dow"] < 5) & (kal["libur_nasional"] == 0)].groupby("bulan"):
        pilih = rng.choice(g.index, size=min(CONFIG["pesanan_besar_per_bulan"], len(g)), replace=False)
        kal.loc[pilih, "pesanan_besar"] = 1
    return kal.drop(columns=["bulan"])


def waktu_transaksi(rng, jalur):
    if jalur == "mobil":
        m = rng.uniform(7 * 60, 9 * 60)
    elif jalur == "toko":
        m = rng.triangular(8 * 60, 15 * 60, 20 * 60)
    else:
        m = rng.triangular(9 * 60, 19 * 60, 22 * 60)
    m = int(m)
    return f"{m // 60:02d}:{m % 60:02d}"


def bangkitkan(rng, produk, kal):
    cfg = CONFIG
    harga = produk["harga_jual"].to_numpy()
    n_prod = len(produk)
    trx_rows, det_rows, sisa_rows = [], [], []
    tanggal0 = pd.to_datetime(kal["tanggal"].iloc[0])

    for _, k in kal.iterrows():
        t = pd.to_datetime(k["tanggal"])
        dow = int(k["dow"])
        bulan_ke = (t.year - tanggal0.year) * 12 + t.month - tanggal0.month
        f_hari = cfg["faktor_hari"][dow] * (1 + cfg["tren_per_bulan"] * bulan_ke)
        if k["libur_nasional"] and dow < 5:
            f_hari *= cfg["faktor_libur_hari_kerja"]
        f_hari *= rng.lognormal(0, cfg["noise_harian_sigma"])

        f_jalur = {}
        for j in JALUR:
            f = 1.0
            if dow >= 5:
                f *= cfg["faktor_jalur_akhir_pekan"][j]
            if k["hujan_simulasi"]:
                f *= cfg["faktor_hujan"][j]
            if j == "mobil" and k["mobil_kendala_simulasi"]:
                f *= cfg["faktor_mobil_kendala"]
            f_jalur[j] = f

        unit = {j: np.zeros(n_prod, dtype=int) for j in JALUR}
        for i, p in produk.iterrows():
            tp = cfg["tipe_produk"][p["tipe"]]
            p_buat = tp["p_buat"] * (0.7 if dow >= 5 else 1.0)
            if p["tipe"] != "laris" and rng.random() >= p_buat:
                continue
            u = max(1, round(rng.normal(tp["mean"], tp["sd"]) * f_hari))
            for j in JALUR:
                unit[j][i] = rng.poisson(u * cfg["porsi_jalur"][j] * f_jalur[j])

        hari_trx = []
        for j in JALUR:
            unit_list = np.repeat(np.arange(n_prod), unit[j])
            rng.shuffle(unit_list)
            idx = 0
            while idx < len(unit_list):
                size = int(rng.geometric(1 / cfg["rata_item_per_transaksi"][j]))
                keranjang = Counter(unit_list[idx: idx + size].tolist())
                idx += size
                hari_trx.append((waktu_transaksi(rng, j), j, keranjang))

        if k["pesanan_besar"]:
            pilih = rng.choice(n_prod, size=int(rng.integers(3, 5)), replace=False)
            keranjang = Counter({int(i): 18 * int(rng.integers(1, 4)) for i in pilih})
            m = int(rng.uniform(9 * 60, 15 * 60))
            hari_trx.append((f"{m // 60:02d}:{m % 60:02d}", "online", keranjang))

        hari_trx.sort(key=lambda x: x[0])
        for no, (wkt, j, keranjang) in enumerate(hari_trx, start=1):
            id_trx = f"TRX-{t.strftime('%Y%m%d')}-{no:04d}"
            total = 0
            for i, q in keranjang.items():
                sub = int(q * harga[i])
                total += sub
                det_rows.append((id_trx, produk.loc[i, "id_produk"], int(q), int(harga[i]), sub))
            trx_rows.append((id_trx, k["tanggal"], wkt, j, total))

        # Sisa harian hanya untuk toko dan mobil. Online dianggap dipenuhi dari stok toko
        for j in ["toko", "mobil"]:
            for i in np.nonzero(unit[j])[0]:
                sisa = int(rng.choice(cfg["sisa_nilai"], p=cfg["sisa_prob"]))
                terjual = int(unit[j][i])
                sisa_rows.append((k["tanggal"], j, produk.loc[i, "id_produk"], terjual + sisa, terjual, sisa))

    trx = pd.DataFrame(trx_rows, columns=["id_transaksi", "tanggal", "waktu", "jalur", "total_nominal"])
    det = pd.DataFrame(det_rows, columns=["id_transaksi", "id_produk", "jumlah", "harga_satuan", "subtotal"])
    sisa = pd.DataFrame(sisa_rows, columns=["tanggal", "jalur", "id_produk", "jumlah_dibawa", "jumlah_terjual", "jumlah_sisa"])
    return trx, det, sisa


def variasi_nama(rng, nama, kot):
    r = rng.random()
    out = nama
    if r < kot["nama_variasi"]:
        out = rng.choice([nama.lower(), nama.upper(), f" {nama} ", nama.replace(" ", "  ")])
    if "coklat" in out.lower() and rng.random() < 0.06:
        out = out.replace("Coklat", "Cokelat").replace("coklat", "cokelat").replace("COKLAT", "COKELAT")
    if len(nama) >= 8 and rng.random() < kot["nama_typo"]:
        pos = int(rng.integers(2, len(nama) - 1))
        out = out[:pos] + out[pos + 1:]
    return str(out)


def kotori(rng, produk, kal, trx, det, sisa):
    kot = CONFIG["kotoran"]
    nama_by_id = produk.set_index("id_produk")["nama_produk"].to_dict()

    # Hari tidak tercatat: hari kerja tanpa pesanan besar
    kandidat = kal[(kal["dow"] < 5) & (kal["pesanan_besar"] == 0)]["tanggal"].to_numpy()
    kosong = set(rng.choice(kandidat, size=CONFIG["hari_tidak_tercatat"], replace=False).tolist())
    kal = kal.copy()
    kal["hari_tercatat"] = (~kal["tanggal"].isin(kosong)).astype(int)

    trx = trx[~trx["tanggal"].isin(kosong)].copy()
    det = det[det["id_transaksi"].isin(trx["id_transaksi"])].copy()
    sisa = sisa[~sisa["tanggal"].isin(kosong)].copy()

    # Detail: nama sebagai teks bebas, harga/subtotal bisa salah, jumlah ekstrem dan nol
    det["nama_produk_input"] = [variasi_nama(rng, nama_by_id[p], kot) for p in det["id_produk"]]
    det = det.reset_index(drop=True)

    kecil = det.index[det["jumlah"] <= 3].to_numpy()
    ekstrem = rng.choice(kecil, size=kot["jumlah_ekstrem_baris"], replace=False)
    delta = {}
    for i in ekstrem:
        lama = det.loc[i, "jumlah"]
        det.loc[i, "jumlah"] = lama * 100
        det.loc[i, "subtotal"] = lama * 100 * det.loc[i, "harga_satuan"]
        delta[det.loc[i, "id_transaksi"]] = delta.get(det.loc[i, "id_transaksi"], 0) + lama * 99 * det.loc[i, "harga_satuan"]

    n = len(det)
    harga_kosong = rng.random(n) < kot["harga_kosong"]
    harga_lama = rng.random(n) < kot["harga_lama"]
    sub_salah = rng.random(n) < kot["subtotal_salah"]
    det["harga_satuan"] = det["harga_satuan"].astype("float")
    det.loc[harga_lama, "harga_satuan"] -= 500
    det.loc[sub_salah, "subtotal"] += 1000
    det.loc[harga_kosong, "harga_satuan"] = np.nan

    nol = det.sample(kot["jumlah_nol_baris"], random_state=SEED).copy()
    nol["jumlah"] = 0
    nol["subtotal"] = 0
    det = pd.concat([det, nol], ignore_index=True)
    det = det.drop(columns=["id_produk"])

    # Transaksi: total ikut delta ekstrem, lalu dikotori
    trx = trx.reset_index(drop=True)
    trx["total_nominal"] = trx["total_nominal"].astype("float")
    trx["total_nominal"] += trx["id_transaksi"].map(delta).fillna(0)
    n = len(trx)
    trx.loc[rng.random(n) < kot["total_salah"], "total_nominal"] += 1000
    trx.loc[rng.random(n) < kot["total_kosong"], "total_nominal"] = np.nan

    alt = {
        "toko": ["Toko", "TOKO", "toko ", "tk"],
        "mobil": ["Mobil", "MOBIL", "mobl", "mobil "],
        "online": ["Online", "ONLINE", "ol", "WA/IG"],
    }
    trx["jalur"] = [rng.choice(alt[j]) if rng.random() < kot["jalur_variasi"] else j for j in trx["jalur"]]
    trx["tanggal"] = [
        pd.to_datetime(t).strftime("%d/%m/%Y") if rng.random() < kot["tanggal_format_lain"] else t
        for t in trx["tanggal"]
    ]
    trx["waktu"] = [
        f"{int(w[:2])}.{w[3:]}" if rng.random() < kot["waktu_format_lain"] else w for w in trx["waktu"]
    ]

    dup_id = rng.choice(trx["id_transaksi"], size=max(1, int(len(trx) * kot["duplikat"])), replace=False)
    trx = pd.concat([trx, trx[trx["id_transaksi"].isin(dup_id)]], ignore_index=True)
    det = pd.concat([det, det[det["id_transaksi"].isin(dup_id)]], ignore_index=True)

    # Sisa harian
    sisa = sisa.reset_index(drop=True)
    sisa["nama_produk_input"] = [variasi_nama(rng, nama_by_id[p], kot) for p in sisa["id_produk"]]
    sisa = sisa.drop(columns=["id_produk"])
    sisa.loc[rng.random(len(sisa)) < kot["sisa_dibawa_salah"], "jumlah_dibawa"] += 1
    sisa["jalur"] = [rng.choice(alt[j]) if rng.random() < kot["jalur_variasi"] else j for j in sisa["jalur"]]
    sisa["tanggal"] = [
        pd.to_datetime(t).strftime("%d/%m/%Y") if rng.random() < kot["tanggal_format_lain"] else t
        for t in sisa["tanggal"]
    ]
    dup_s = sisa.sample(frac=0.003, random_state=SEED)
    sisa = pd.concat([sisa, dup_s], ignore_index=True)
    sisa = sisa[["tanggal", "jalur", "nama_produk_input", "jumlah_dibawa", "jumlah_terjual", "jumlah_sisa"]]
    det = det[["id_transaksi", "nama_produk_input", "jumlah", "harga_satuan", "subtotal"]]
    return kal, trx, det, sisa


def main():
    rng = np.random.default_rng(SEED)
    os.makedirs(f"{OUT}/mentah", exist_ok=True)
    os.makedirs(f"{OUT}/_kunci_jawaban", exist_ok=True)

    produk = buat_produk()
    tanggal = pd.date_range(CONFIG["tanggal_mulai"], CONFIG["tanggal_akhir"])
    kal = buat_kalender(rng, tanggal)
    trx, det, sisa = bangkitkan(rng, produk, kal)

    produk.drop(columns=["tipe"]).to_csv(f"{OUT}/mentah/produk.csv", index=False)
    trx.to_csv(f"{OUT}/_kunci_jawaban/kunci_transaksi.csv", index=False)
    det.to_csv(f"{OUT}/_kunci_jawaban/kunci_detail_transaksi.csv", index=False)
    sisa.to_csv(f"{OUT}/_kunci_jawaban/kunci_sisa_harian.csv", index=False)

    rng2 = np.random.default_rng(SEED + 1)
    kal2, trx_m, det_m, sisa_m = kotori(rng2, produk, kal, trx, det, sisa)
    kal2.drop(columns=["dow"]).to_csv(f"{OUT}/mentah/kalender.csv", index=False)
    trx_m.to_csv(f"{OUT}/mentah/transaksi_mentah.csv", index=False)
    det_m.to_csv(f"{OUT}/mentah/detail_transaksi_mentah.csv", index=False)
    sisa_m.to_csv(f"{OUT}/mentah/sisa_harian_mentah.csv", index=False)

    # Ringkasan kalibrasi
    t = trx.copy()
    t["tanggal"] = pd.to_datetime(t["tanggal"])
    t["akhir_pekan"] = t["tanggal"].dt.dayofweek >= 5
    harian = t.groupby(["tanggal", "akhir_pekan"])["total_nominal"].sum().reset_index()
    d = det.merge(trx[["id_transaksi", "tanggal"]], on="id_transaksi")
    unit_harian = d.groupby("tanggal")["jumlah"].sum()
    unit_harian.index = pd.to_datetime(unit_harian.index)
    kerja = ~unit_harian.index.dayofweek.isin([5, 6])
    print("Transaksi:", len(trx), "| baris detail:", len(det), "| baris sisa:", len(sisa))
    print("Omzet harian rata-rata hari kerja :", int(harian[~harian.akhir_pekan].total_nominal.mean()))
    print("Omzet harian rata-rata akhir pekan:", int(harian[harian.akhir_pekan].total_nominal.mean()))
    print("Unit per hari kerja / akhir pekan  :", int(unit_harian[kerja].mean()), "/", int(unit_harian[~kerja].mean()))
    t["bulan"] = t["tanggal"].dt.to_period("M")
    print("Omzet per bulan:\n", t.groupby("bulan")["total_nominal"].sum().to_string())
    por = trx.groupby("jalur")["total_nominal"].sum()
    print("Porsi omzet per jalur:\n", (por / por.sum()).round(3).to_string())
    print("Hari tidak tercatat:", sorted(kal2.loc[kal2.hari_tercatat == 0, "tanggal"].tolist()))


if __name__ == "__main__":
    main()
