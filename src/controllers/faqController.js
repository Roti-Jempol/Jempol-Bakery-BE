const supabase = require('../config/supabase');

/**
 * Controller FAQ (Pertanyaan yang Sering Diajukan)
 * Mengacu pada PRD: FAQ-1 (Accordion FAQ Publik)
 */

// GET /api/v1/faq (Publik)
const getAllFaq = async (req, res, next) => {
  try {
    const { data: faqs, error } = await supabase
      .from('faq')
      .select('id, pertanyaan, jawaban, urutan')
      .order('urutan', { ascending: true });

    if (error) throw error;

    res.status(200).json({
      status: 'success',
      total: faqs.length,
      data: {
        faqs,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllFaq,
};
