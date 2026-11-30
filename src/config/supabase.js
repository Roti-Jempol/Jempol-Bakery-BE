const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Memastikan .env terbaca dengan path absolut tanpa terpengaruh working directory
require('dotenv').config({ path: path.resolve(__dirname, '../../../back-end/.env') });
require('dotenv').config(); // Fallback ke default jika dijalankan langsung di folder back-end

// Mengambil URL dan Key dari environment variables
const supabaseUrl = process.env.SUPABASE_URL;
// Gunakan SERVICE_ROLE_KEY jika tersedia agar backend memiliki akses penuh untuk kelola data
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn('[Peringatan] SUPABASE_URL atau SUPABASE_KEY belum diisi di file .env');
}

// Inisialisasi client Supabase
const supabase = createClient(supabaseUrl || 'https://placeholder.supabase.co', supabaseKey || 'placeholder');

module.exports = supabase;
