const supabase = require('../config/supabase');

/**
 * Controller untuk mengelola data Produk (Katalog Roti Jempol Bakery)
 * Mengacu pada PRD: PUB-3, PROD-1, PROD-2, PROD-4, PROD-5
 */

// 1. Ambil Semua Produk (Publik - Katalog)
// GET /api/v1/products
const getAllProducts = async (req, res, next) => {
  try {
    const { kategori, q } = req.query;

    let query = supabase
      .from('produk')
      .select('*')
      .order('created_at', { ascending: false });

    // Filter berdasarkan kategori jika ada (misal: ?kategori=Roti Manis)
    if (kategori) {
      query = query.eq('kategori', kategori);
    }

    // Pencarian berdasarkan nama roti jika ada (misal: ?q=cokelat)
    if (q) {
      query = query.ilike('nama', `%${q}%`);
    }

    const { data: products, error } = await query;

    if (error) {
      throw error;
    }

    res.status(200).json({
      status: 'success',
      total: products.length,
      data: {
        products,
      },
    });
  } catch (error) {
    next(error);
  }
};

// 2. Ambil Satu Produk Berdasarkan ID
// GET /api/v1/products/:id
const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const { data: product, error } = await supabase
      .from('produk')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !product) {
      return res.status(404).json({
        status: 'fail',
        message: `Produk dengan ID '${id}' tidak ditemukan.`,
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        product,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Helper untuk mengunggah file foto produk ke Supabase Storage bucket 'produk'.
 * Melempar error jika proses upload gagal agar tidak diabaikan diam-diam.
 */
const uploadProductImage = async (file) => {
  const fileExt = file.mimetype === 'image/png' ? 'png' : 'jpg';
  const fileName = `produk-${Date.now()}-${Math.round(Math.random() * 1e6)}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from('produk')
    .upload(fileName, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (uploadError) {
    const err = new Error(`Gagal mengunggah foto produk: ${uploadError.message}`);
    err.statusCode = 502;
    throw err;
  }

  const { data: publicUrlData } = supabase.storage
    .from('produk')
    .getPublicUrl(fileName);

  return publicUrlData.publicUrl;
};

/**
 * Helper untuk menghapus file foto dari bucket 'produk' di Supabase Storage.
 * Hanya menghapus jika URL berasal dari bucket 'produk' (mengabaikan URL eksternal seperti placehold.co).
 */
const deleteProductImageByUrl = async (fotoUrl) => {
  if (!fotoUrl || typeof fotoUrl !== 'string') return;
  const marker = '/storage/v1/object/public/produk/';
  const idx = fotoUrl.indexOf(marker);
  if (idx === -1) return;

  const filePath = decodeURIComponent(fotoUrl.slice(idx + marker.length).split('?')[0]);
  if (!filePath) return;

  const { error } = await supabase.storage.from('produk').remove([filePath]);
  if (error) {
    console.warn(`[Storage Cleanup Warning]: Gagal menghapus file lama '${filePath}':`, error.message);
  }
};

/**
 * Helper untuk membuat ID produk baru berformat P01, P02, ..., P34 secara otomatis.
 */
const generateNextProductId = async () => {
  const { data: rows, error } = await supabase.from('produk').select('id');
  if (error) throw error;

  let maxNum = 0;
  (rows || []).forEach((row) => {
    const match = /^P(\d+)$/i.exec(row.id);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });

  return `P${String(maxNum + 1).padStart(2, '0')}`;
};

// 3. Tambah Produk Baru (Admin)
// POST /api/v1/products
const createProduct = async (req, res, next) => {
  try {
    const { nama, kategori, harga } = req.body;
    let foto_url = req.body.foto_url || null;

    // Jika admin mengunggah file foto fisik melalui form-data (PRD PROD-3)
    if (req.file) {
      foto_url = await uploadProductImage(req.file);
    }

    const id = await generateNextProductId();

    const { data: newProduct, error } = await supabase
      .from('produk')
      .insert([
        {
          id,
          nama,
          kategori,
          harga: Number(harga),
          foto_url,
        },
      ])
      .select()
      .single();

    if (error) {
      throw error;
    }

    res.status(201).json({
      status: 'success',
      message: 'Produk roti berhasil ditambahkan ke katalog.',
      data: {
        product: newProduct,
      },
    });
  } catch (error) {
    next(error);
  }
};

// 4. Perbarui Data Produk (Admin)
// PUT /api/v1/products/:id
const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!req.file && Object.keys(req.body).length === 0) {
      return res.status(400).json({
        status: 'fail',
        message: 'Setidaknya harus ada satu kolom atau foto yang diperbarui.',
      });
    }

    // 1. Cek produk & ambil foto_url lama sebelum mengunggah foto baru
    const { data: existingProduct, error: findError } = await supabase
      .from('produk')
      .select('id, foto_url')
      .eq('id', id)
      .single();

    if (findError || !existingProduct) {
      return res.status(404).json({
        status: 'fail',
        message: `Gagal memperbarui. Produk dengan ID '${id}' tidak ditemukan.`,
      });
    }

    const updates = {
      ...req.body,
      ...(req.body.harga !== undefined && { harga: Number(req.body.harga) }),
      updated_at: new Date().toISOString(),
    };

    // 2. Jika admin mengunggah foto baru, upload dulu ke Storage
    let uploadedNewFotoUrl = null;
    if (req.file) {
      uploadedNewFotoUrl = await uploadProductImage(req.file);
      updates.foto_url = uploadedNewFotoUrl;
    }

    // 3. Simpan perubahan ke database (saat tombol Simpan ditekan)
    const { data: updatedProduct, error: updateError } = await supabase
      .from('produk')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (updateError || !updatedProduct) {
      // Rollback: hapus foto baru jika gagal menyimpan ke DB agar tidak jadi sampah
      if (uploadedNewFotoUrl) {
        await deleteProductImageByUrl(uploadedNewFotoUrl);
      }
      throw updateError || new Error('Gagal memperbarui data produk.');
    }

    // 4. Setelah DB sukses tersimpan, barulah hapus foto lama dari Storage
    const isFotoChanged =
      Boolean(uploadedNewFotoUrl) ||
      (req.body.foto_url !== undefined && req.body.foto_url !== existingProduct.foto_url);

    if (isFotoChanged && existingProduct.foto_url) {
      await deleteProductImageByUrl(existingProduct.foto_url);
    }

    res.status(200).json({
      status: 'success',
      message: 'Data produk roti berhasil diperbarui.',
      data: {
        product: updatedProduct,
      },
    });
  } catch (error) {
    next(error);
  }
};

// 5. Hapus Produk (Admin)
// DELETE /api/v1/products/:id
const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Cek apakah produk ada sebelum dihapus (sekalian ambil foto_url)
    const { data: existingProduct } = await supabase
      .from('produk')
      .select('id, foto_url')
      .eq('id', id)
      .single();

    if (!existingProduct) {
      return res.status(404).json({
        status: 'fail',
        message: `Produk dengan ID '${id}' tidak ditemukan.`,
      });
    }

    const { error } = await supabase
      .from('produk')
      .delete()
      .eq('id', id);

    if (error) {
      // Kode Postgres 23503 = foreign key violation (produk sudah ada di detail_transaksi)
      if (error.code === '23503') {
        return res.status(409).json({
          status: 'fail',
          message: 'Produk tidak dapat dihapus karena sudah tercatat pada riwayat transaksi.',
        });
      }
      throw error;
    }

    // Hapus file foto dari Storage setelah produk sukses terhapus dari DB
    if (existingProduct.foto_url) {
      await deleteProductImageByUrl(existingProduct.foto_url);
    }

    res.status(200).json({
      status: 'success',
      message: 'Produk roti berhasil dihapus dari katalog.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
