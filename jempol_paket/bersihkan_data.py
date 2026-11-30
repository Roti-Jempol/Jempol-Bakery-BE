"""
Pembersihan data (data wrangling) Jempol Bakery. DATA DUMMY.

Membaca data_dummy/mentah/, menulis data_dummy/bersih/, lalu mencocokkan hasil
dengan data_dummy/_kunci_jawaban/ untuk pemeriksaan ketepatan.
Jalankan setelah generate_data.py: python bersihkan_data.py
"""
import difflib
import os
import re

import numpy as np
import pandas as pd

BASE = "data_dummy"
M, B, K = f"{BASE}/mentah", f"{BASE}/bersih", f"{BASE}/_kunci_jawaban"
os.makedirs(B, exist_ok=True)

produk = pd.read_csv(f"{M}/produk.csv")
kal = pd.read_csv(f"{M}/kalender.csv")
trx = pd.read_csv(f"{M}/transaksi_mentah.csv")
det = pd.read_csv(f"{M}/detail_transaksi_mentah.csv")
sisa = pd.read_csv(f"{M}/sisa_harian_mentah.csv")

log = []


def catat(langkah, jumlah):
    log.append((langkah, jumlah))


# ---------- fungsi bantu ----------
def parse_tanggal(s):
    s = s.astype(str).str.strip()
    a = pd.to_datetime(s, format="%Y-%m-%d", errors="coerce")
    b = pd.to_datetime(s, format="%d/%m/%Y", errors="coerce")
    return a.fillna(b)


def norm_waktu(w):
    w = str(w).strip().replace(".", ":")
    h, m = re.match(r"^(\d{1,2}):(\d{2})$", w).groups()
    return f"{int(h):02d}:{m}"


JALUR_MAP = {
    "toko": "toko", "tk": "toko",
    "mobil": "mobil", "mobl": "mobil",
    "online": "online", "ol": "online", "wa/ig": "online",
}


def norm_jalur(s):
    out = s.astype(str).str.strip().str.lower().map(JALUR_MAP)
    return out


def norm_nama(x):
    x = re.sub(r"\s+", " ", str(x).strip().lower())
    return x.replace("cokelat", "coklat")


KUNCI_NAMA = {norm_nama(n): i for n, i in zip(produk["nama_produk"], produk["id_produk"])}


def petakan_nama(serie):
    hasil, tak_cocok = [], set()
    for x in serie:
        n = norm_nama(x)
        if n in KUNCI_NAMA:
            hasil.append(KUNCI_NAMA[n])
            continue
        dekat = difflib.get_close_matches(n, KUNCI_NAMA.keys(), n=1, cutoff=0.85)
        if dekat:
            hasil.append(KUNCI_NAMA[dekat[0]])
        else:
            hasil.append(None)
            tak_cocok.add(x)
    return hasil, tak_cocok


# ---------- transaksi ----------
catat("transaksi mentah (baris)", len(trx))
trx = trx.drop_duplicates()
catat("transaksi setelah hapus duplikat persis", len(trx))
trx["tanggal"] = parse_tanggal(trx["tanggal"])
catat("tanggal gagal di-parse", int(trx["tanggal"].isna().sum()))
trx["waktu"] = trx["waktu"].map(norm_waktu)
trx["jalur"] = norm_jalur(trx["jalur"])
catat("jalur tidak dikenal", int(trx["jalur"].isna().sum()))

# ---------- detail ----------
catat("detail mentah (baris)", len(det))
det = det.drop_duplicates()
catat("detail setelah hapus duplikat persis", len(det))
det["id_produk"], tak_cocok = petakan_nama(det["nama_produk_input"])
catat("nama produk tidak cocok", len(tak_cocok))
det = det.dropna(subset=["id_produk"])

n_nol = int((det["jumlah"] <= 0).sum())
det = det[det["jumlah"] > 0].copy()
catat("baris jumlah nol dibuang", n_nol)

# Jumlah ekstrem: kelipatan 100 yang bila dibagi 100 menjadi <= 10 dianggap salah ketik (nol berlebih)
ekstrem = (det["jumlah"] > 60) & (det["jumlah"] % 100 == 0) & (det["jumlah"] // 100 <= 10)
catat("jumlah ekstrem dikoreksi (dibagi 100)", int(ekstrem.sum()))
det.loc[ekstrem, "jumlah"] = det.loc[ekstrem, "jumlah"] // 100
sisa_ekstrem = int((det["jumlah"] > 60).sum())
catat("jumlah > 60 yang masih tersisa (cek manual, mungkin pesanan besar)", sisa_ekstrem)

harga_map = produk.set_index("id_produk")["harga_jual"]
salah_harga = det["harga_satuan"].notna() & (det["harga_satuan"] != det["id_produk"].map(harga_map))
catat("harga_satuan berbeda dari harga menu", int(salah_harga.sum()))
catat("harga_satuan kosong", int(det["harga_satuan"].isna().sum()))
det["harga_satuan"] = det["id_produk"].map(harga_map)
det["subtotal"] = det["jumlah"] * det["harga_satuan"]

# ---------- total transaksi dihitung ulang dari detail ----------
total_hitung = det.groupby("id_transaksi")["subtotal"].sum()
trx["total_mentah"] = trx["total_nominal"]
trx["total_nominal"] = trx["id_transaksi"].map(total_hitung)
catat("total_nominal berbeda dari jumlah detail (setelah koreksi)", int((trx["total_mentah"].notna() & (trx["total_mentah"] != trx["total_nominal"])).sum()))
catat("total_nominal kosong di data mentah", int(trx["total_mentah"].isna().sum()))
tanpa_detail = int(trx["total_nominal"].isna().sum())
catat("transaksi tanpa detail (dibuang)", tanpa_detail)
trx = trx.dropna(subset=["total_nominal"]).drop(columns=["total_mentah"])
trx["total_nominal"] = trx["total_nominal"].astype(int)
trx["jumlah_item"] = trx["id_transaksi"].map(det.groupby("id_transaksi")["jumlah"].sum()).astype(int)

det = det[["id_transaksi", "id_produk", "jumlah", "harga_satuan", "subtotal"]]
det[["jumlah", "harga_satuan", "subtotal"]] = det[["jumlah", "harga_satuan", "subtotal"]].astype(int)

# ---------- sisa harian ----------
catat("sisa mentah (baris)", len(sisa))
sisa = sisa.drop_duplicates()
sisa["tanggal"] = parse_tanggal(sisa["tanggal"])
sisa["jalur"] = norm_jalur(sisa["jalur"])
sisa["id_produk"], tak_cocok_s = petakan_nama(sisa["nama_produk_input"])
sisa = sisa.dropna(subset=["id_produk", "tanggal", "jalur"])
catat("jumlah_dibawa tidak sama terjual + sisa", int((sisa["jumlah_dibawa"] != sisa["jumlah_terjual"] + sisa["jumlah_sisa"]).sum()))
sisa["jumlah_dibawa"] = sisa["jumlah_terjual"] + sisa["jumlah_sisa"]
sisa = sisa[["tanggal", "jalur", "id_produk", "jumlah_dibawa", "jumlah_terjual", "jumlah_sisa"]]

# ---------- tabel turunan ----------
flat = (
    det.merge(trx[["id_transaksi", "tanggal", "waktu", "jalur"]], on="id_transaksi")
    .merge(produk[["id_produk", "nama_produk", "kategori"]], on="id_produk")
    .merge(kal.assign(tanggal=pd.to_datetime(kal["tanggal"]))[["tanggal", "hari", "libur_nasional", "hujan_simulasi", "mobil_kendala_simulasi", "pesanan_besar"]], on="tanggal")
)
flat = flat[["tanggal", "waktu", "hari", "id_transaksi", "jalur", "id_produk", "nama_produk", "kategori",
             "jumlah", "harga_satuan", "subtotal", "libur_nasional", "hujan_simulasi", "mobil_kendala_simulasi", "pesanan_besar"]]

omzet = trx.pivot_table(index="tanggal", columns="jalur", values="total_nominal", aggfunc="sum", fill_value=0)
for j in ["toko", "mobil", "online"]:
    if j not in omzet.columns:
        omzet[j] = 0
omzet = omzet[["toko", "mobil", "online"]].add_prefix("omzet_")
omzet["omzet_total"] = omzet.sum(axis=1)
omzet["unit_terjual"] = trx.groupby("tanggal")["jumlah_item"].sum()
omzet["jumlah_transaksi"] = trx.groupby("tanggal")["id_transaksi"].count()

kal2 = kal.assign(tanggal=pd.to_datetime(kal["tanggal"]))
harian = kal2.merge(omzet.reset_index(), on="tanggal", how="left")
# Hari tercatat tanpa penjualan di suatu jalur diisi 0. Hari tidak tercatat dibiarkan kosong (NaN)
kolom_isi = [c for c in omzet.columns]
harian.loc[harian["hari_tercatat"] == 1, kolom_isi] = harian.loc[harian["hari_tercatat"] == 1, kolom_isi].fillna(0)

# ---------- simpan ----------
produk.to_csv(f"{B}/produk.csv", index=False)
kal2.to_csv(f"{B}/kalender.csv", index=False)
trx.assign(tanggal=trx["tanggal"].dt.strftime("%Y-%m-%d")).to_csv(f"{B}/transaksi.csv", index=False)
det.to_csv(f"{B}/detail_transaksi.csv", index=False)
sisa.assign(tanggal=sisa["tanggal"].dt.strftime("%Y-%m-%d")).to_csv(f"{B}/sisa_harian.csv", index=False)
flat.assign(tanggal=flat["tanggal"].dt.strftime("%Y-%m-%d")).to_csv(f"{B}/data_flat_bersih.csv", index=False)
harian.assign(tanggal=harian["tanggal"].dt.strftime("%Y-%m-%d")).to_csv(f"{B}/omzet_harian_bersih.csv", index=False)
pd.DataFrame(log, columns=["langkah", "jumlah"]).to_csv(f"{B}/log_pembersihan.csv", index=False)

# ---------- pemeriksaan terhadap kunci jawaban ----------
kt = pd.read_csv(f"{K}/kunci_transaksi.csv", parse_dates=["tanggal"])
kd = pd.read_csv(f"{K}/kunci_detail_transaksi.csv")
ks = pd.read_csv(f"{K}/kunci_sisa_harian.csv", parse_dates=["tanggal"])

tercatat = set(kal2.loc[kal2["hari_tercatat"] == 1, "tanggal"])
kt = kt[kt["tanggal"].isin(tercatat)]
cek = []

a = kt.groupby("tanggal")["total_nominal"].sum()
b = trx.groupby("tanggal")["total_nominal"].sum()
selisih_hari = (a - b.reindex(a.index).fillna(0)).abs()
cek.append(("hari dengan omzet berbeda dari kunci", int((selisih_hari > 0).sum())))
cek.append(("total omzet kunci (hari tercatat)", int(a.sum())))
cek.append(("total omzet hasil bersih", int(b.sum())))
cek.append(("jumlah transaksi kunci / bersih", f"{len(kt)} / {len(trx)}"))

ka = kd[kd["id_transaksi"].isin(kt["id_transaksi"])].groupby("id_produk")["jumlah"].sum()
kb = det.groupby("id_produk")["jumlah"].sum()
cek.append(("produk dengan unit berbeda dari kunci", int((ka - kb.reindex(ka.index).fillna(0)).abs().gt(0).sum())))

ks = ks[ks["tanggal"].isin(tercatat)]
kk = ks.set_index(["tanggal", "jalur", "id_produk"])["jumlah_sisa"]
bb = sisa.set_index(["tanggal", "jalur", "id_produk"])["jumlah_sisa"]
cek.append(("baris sisa berbeda dari kunci", int((kk != bb.reindex(kk.index)).sum())))

print("== Log pembersihan ==")
for l, j in log:
    print(f"{l:<70} {j}")
print("\n== Pemeriksaan terhadap kunci jawaban ==")
for l, j in cek:
    print(f"{l:<45} {j}")
print("\nHari tidak tercatat (NaN di omzet_harian_bersih):", harian.loc[harian.hari_tercatat == 0, "tanggal"].dt.strftime("%Y-%m-%d").tolist())
pd.DataFrame(cek, columns=["pemeriksaan", "hasil"]).to_csv(f"{B}/hasil_pemeriksaan.csv", index=False)
