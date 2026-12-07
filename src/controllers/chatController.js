const supabase = require('../config/supabase');
const {
  sendChatMessage,
  checkChatbotHealth,
  ChatbotServiceError,
} = require('../services/chatbotService');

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

const FALLBACK_REPLY =
  `Mohon maaf, layanan asisten virtual Jempol Bakery sedang sibuk atau mengalami gangguan sementara. ` +
  `Silakan hubungi kami langsung melalui Instagram ${KONTAK_PENGAMAN.instagram} atau WhatsApp ${KONTAK_PENGAMAN.whatsapp} untuk informasi menu, stok, dan pemesanan roti.`;

/**
 * Menyimpan log percakapan ke tabel riwayat_chat secara non-fatal
 * agar gangguan database tidak menggagalkan respons chatbot ke pelanggan.
 */
const saveChatHistorySafely = async (userMessage, intent, reply) => {
  try {
    const { error: logError } = await supabase.from('riwayat_chat').insert([
      {
        pesan_pengguna: userMessage,
        intent: String(intent || 'fallback').slice(0, 50),
        respons_ai: reply,
      },
    ]);
    if (logError) {
      console.warn('[Chatbot History Warning]: Gagal menyimpan riwayat chat:', logError.message);
    }
  } catch (dbError) {
    console.warn('[Chatbot History Warning]:', dbError.message);
  }
};

// POST /api/v1/chat
const handleChat = async (req, res, next) => {
  try {
    const userMessage = req.body.message || req.body.pesan;

    let chatResult;
    try {
      chatResult = await sendChatMessage(userMessage);
    } catch (err) {
      if (err instanceof ChatbotServiceError && err.code === 'VALIDATION_ERROR') {
        return res.status(422).json({
          status: 'fail',
          message: 'Pesan chat harus berupa teks 1–500 karakter dan tidak boleh kosong.',
        });
      }

      console.warn('[Chatbot Fallback]:', err.code || 'ERROR', err.statusCode || '');
      chatResult = {
        reply: FALLBACK_REPLY,
        intent: 'fallback',
        confidence: 0,
        confident: false,
        items: [],
        source: 'fallback',
      };
    }

    await saveChatHistorySafely(userMessage, chatResult.intent, chatResult.reply);

    return res.status(200).json({
      status: 'success',
      data: {
        reply: chatResult.reply,
        intent: chatResult.intent,
        confidence: chatResult.confidence,
        confident: chatResult.confident,
        items: chatResult.items,
        source: chatResult.source,
        kontak_pengaman: KONTAK_PENGAMAN,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/chat/health (Publik untuk cek koneksi ke layanan Python AI)
const checkHealth = async (req, res) => {
  try {
    const result = await checkChatbotHealth();
    return res.status(200).json({
      status: 'success',
      message: 'Koneksi ke layanan AI Chatbot aktif dan normal.',
      data: {
        reachable: true,
        service: result.service,
      },
    });
  } catch (err) {
    console.warn('[Chatbot Health Warning]:', err.code || 'ERROR', err.statusCode || '');
    return res.status(503).json({
      status: 'error',
      message: 'Layanan AI Chatbot sedang tidak dapat dijangkau.',
      data: {
        reachable: false,
      },
    });
  }
};

// GET /api/v1/chat/history (Khusus Admin untuk evaluasi performa AI)
const getChatHistory = async (req, res, next) => {
  try {
    const parsedLimit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 50), 100);

    const { data: history, error } = await supabase
      .from('riwayat_chat')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(parsedLimit);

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
  checkHealth,
  getChatHistory,
};
