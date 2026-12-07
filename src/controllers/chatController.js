const supabase = require('../config/supabase');

/**
 * Kontak resmi UMKM Jempol Bakery
 * Sesuai PRD CHAT-6 & Bab 10:
 * - Instagram @jempolbakery.smd diutamakan
 * - WhatsApp 082323625549 sebagai alternatif
 */
const KONTAK_PENGAMAN = {
  instagram: '@jempolbakery.smd',
  instagram_url: 'https://instagram.com/jempolbakery.smd',
  whatsapp: '082323625549',
  whatsapp_url: 'https://wa.me/6282323625549',
};

/**
 * 1. Klasifikasi Intent (Maksud Pertanyaan)
 * Sesuai PRD CHAT-8: Minimal 4 jenis intent:
 * - 'pemesanan'
 * - 'keluhan'
 * - 'tanya_produk'
 * - 'lainnya' (di luar topik)
 */
const classifyIntent = (pesan) => {
  const text = pesan.toLowerCase();

  // Kata kunci Pemesanan
  const bookingKeywords = ['pesan', 'order', 'beli banyak', 'konsumsi', 'acara', 'catering', 'katering', 'borong', 'kotak', 'box', 'h-2'];
  if (bookingKeywords.some((keyword) => text.includes(keyword))) {
    return 'pemesanan';
  }

  // Kata kunci Keluhan
  const complaintKeywords = ['komplain', 'keluhan', 'basi', 'rusak', 'jamur', 'kecewa', 'jelek', 'keras', 'gosong', 'salah'];
  if (complaintKeywords.some((keyword) => text.includes(keyword))) {
    return 'keluhan';
  }

  // Kata kunci Tanya Produk & Rekomendasi
  const productKeywords = [
    'roti', 'katalog', 'menu', 'harga', 'rekomendasi', 'varian', 'rasa', 'manis', 'asin',
    'gurih', 'cokelat', 'keju', 'sosis', 'abon', 'sobek', 'favorit', 'terlaris', 'produk'
  ];
  if (productKeywords.some((keyword) => text.includes(keyword))) {
    return 'tanya_produk';
  }

  // Di luar topik toko roti (CHAT-5)
  return 'lainnya';
};

/**
 * 2. Controller Pengendali Chatbot AI
 * Mengacu pada PRD: CHAT-1 s/d CHAT-8
 */

// POST /api/v1/chat
const handleChat = async (req, res, next) => {
  try {
    const { pesan } = req.body;

    // Langkah A: Identifikasi Intent (CHAT-8)
    const intent = classifyIntent(pesan);
    let responsAi = '';

    // Langkah B: Jalankan alur respon berdasarkan Intent
    switch (intent) {
      case 'pemesanan':
        responsAi =
          `Untuk pemesanan dalam jumlah banyak, pesanan acara/konsumsi, atau pesanan khusus, Anda dapat memesan minimal H-2 sebelum acara langsung melalui WhatsApp resmi kami di ${KONTAK_PENGAMAN.whatsapp} atau DM Instagram kami di ${KONTAK_PENGAMAN.instagram}. Tim kami siap membantu!`;
        break;

      case 'keluhan':
        responsAi =
          `Mohon maaf yang sebesar-besarnya atas ketidaknyamanan yang Anda alami. Kualitas roti dan kepuasan Anda adalah prioritas utama Jempol Bakery. Mohon hubungi kami langsung via WhatsApp di ${KONTAK_PENGAMAN.whatsapp} atau Instagram ${KONTAK_PENGAMAN.instagram} agar tim pengelola kami dapat segera menindaklanjuti keluhan Anda.`;
        break;

      case 'lainnya':
        // CHAT-5: Pertanyaan di luar topik toko roti ditolak secara sopan
        responsAi =
          `Mohon maaf, saya adalah asisten virtual khusus Jempol Bakery. Saya hanya dapat membantu menjawab seputar rekomendasi roti, katalog produk, dan harga di Jempol Bakery. Ada varian roti manis atau gurih yang ingin Anda tanyakan?`;
        break;

      case 'tanya_produk':
      default: {
        // CHAT-3: Menjawab berdasarkan data katalog dan harga
        // Ambil data katalog roti aktif dari Supabase
        const { data: rawProducts } = await supabase
          .from('produk')
          .select('nama_produk, kategori, harga_jual')
          .order('harga_jual', { ascending: true });

        const products = (rawProducts || []).map((p) => ({
          nama: p.nama_produk,
          kategori: p.kategori,
          harga: p.harga_jual,
        }));

        // Upayakan memanggil Service Model AI eksternal/tim AI jika tersedia (PRD Bab 5 & 10)
        let aiModelResponded = false;
        const aiServiceUrl = process.env.AI_SERVICE_URL;

        if (aiServiceUrl && aiServiceUrl !== 'http://localhost:8000/api/predict') {
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4500); // Batas target < 5 detik (CHAT-3)

            const aiResponse = await fetch(aiServiceUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                pesan,
                katalog: products,
              }),
              signal: controller.signal,
            });
            clearTimeout(timeoutId);

            if (aiResponse.ok) {
              const aiData = await aiResponse.json();
              if (aiData && aiData.jawaban) {
                responsAi = aiData.jawaban;
                aiModelResponded = true;
              }
            }
          } catch (aiError) {
            console.warn('[AI Service Warning]: Gagal menghubungi model AI tim:', aiError.message);
          }
        }

        // CHAT-6: Jika model AI eksternal belum siap/offline, gunakan mesin rekomendasi cerdas katalog
        if (!aiModelResponded) {
          const productListText = products && products.length > 0
            ? products.map((p) => `• ${p.nama} (${p.kategori}) - Rp${p.harga.toLocaleString('id-ID')}`).join('\n')
            : 'Belum ada produk roti aktif di katalog.';

          responsAi =
            `Halo! Berikut beberapa pilihan roti lezat di Jempol Bakery:\n\n${productListText}\n\n` +
            `Untuk informasi lebih lanjut atau pesanan khusus, Anda juga dapat menghubungi Instagram kami di ${KONTAK_PENGAMAN.instagram} atau WhatsApp di ${KONTAK_PENGAMAN.whatsapp}. Selamat menikmati!`;
        }
        break;
      }
    }

    // Langkah C: Simpan percakapan ke tabel riwayat_chat di database Supabase (PRD Bab 8)
    await supabase.from('riwayat_chat').insert([
      {
        pesan_pengguna: pesan,
        intent,
        respons_ai: responsAi,
      },
    ]);

    // Kembalikan respon ke widget chatbot frontend
    res.status(200).json({
      status: 'success',
      data: {
        intent,
        jawaban: responsAi,
        kontak_pengaman: KONTAK_PENGAMAN,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/chat/history (Khusus Admin untuk evaluasi performa AI)
const getChatHistory = async (req, res, next) => {
  try {
    const { limit = 50 } = req.query;

    const { data: history, error } = await supabase
      .from('riwayat_chat')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(Number(limit));

    if (error) throw error;

    res.status(200).json({
      status: 'success',
      total: history.length,
      data: {
        history,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  handleChat,
  getChatHistory,
};
