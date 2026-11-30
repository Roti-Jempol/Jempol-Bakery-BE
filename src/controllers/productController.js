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

// 3. Tambah Produk Baru (Admin)
// POST /api/v1/products
const createProduct = async (req, res, next) => {
  try {
    const { nama, kategori, harga } = req.body;
    let foto_url = req.body.foto_url || null;

    // Jika admin mengunggah file foto fisik melalui form-data (PRD PROD-3)
    if (req.file) {
      const fileExt = req.file.mimetype === 'image/png' ? 'png' : 'jpg';
      const fileName = `produk-${Date.now()}-${Math.round(Math.random() * 1e6)}.${fileExt}`;

      // Upload file buffer ke Supabase Storage bucket 'produk'
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('produk')
        .upload(fileName, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false,
        });

      if (!uploadError && uploadData) {
        const { data: publicUrlData } = supabase.storage
          .from('produk')
          .getPublicUrl(fileName);
        foto_url = publicUrlData.publicUrl;
      }
    }

    const { data: newProduct, error } = await supabase
      .from('produk')
      .insert([
        {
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
    const updates = {
      ...req.body,
      updated_at: new Date().toISOString(),
    };

    const { data: updatedProduct, error } = await supabase
      .from('produk')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error || !updatedProduct) {
      return res.status(404).json({
        status: 'fail',
        message: `Gagal memperbarui. Produk dengan ID '${id}' tidak ditemukan.`,
      });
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

    // Cek apakah produk ada sebelum dihapus
    const { data: existingProduct } = await supabase
      .from('produk')
      .select('id')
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
      throw error;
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
