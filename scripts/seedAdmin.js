const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const supabase = require('../src/config/supabase');

/**
 * Script untuk membuat akun Admin Jempol Bakery pertama kali.
 * Sesuai PRD Bab 8: Password disimpan dalam bentuk hash (bcrypt).
 */
const seedAdmin = async () => {
  const username = 'admin';
  const email = 'admin@jempolbakery.com';
  const plainPassword = 'adminJempol2026!'; // Password default untuk pengembangan

  console.log('⏳ Sedang menyiapkan akun Admin Jempol Bakery...');

  // Hash password dengan salt 10 rounds
  const password_hash = await bcrypt.hash(plainPassword, 10);

  // Cek apakah admin sudah ada
  const { data: existingAdmin } = await supabase
    .from('admins')
    .select('id, username, email')
    .or(`email.eq.${email},username.eq.${username}`)
    .single();

  if (existingAdmin) {
    console.log(`ℹ️  Akun admin '${existingAdmin.username}' (${existingAdmin.email}) sudah ada di database.`);
    return;
  }

  // Masukkan admin ke tabel admins
  const { data: newAdmin, error } = await supabase
    .from('admins')
    .insert([
      {
        username,
        email,
        password_hash,
      },
    ])
    .select('id, username, email')
    .single();

  if (error) {
    console.error('❌ Gagal membuat akun admin:', error.message);
  } else {
    console.log('✅ Akun Admin berhasil dibuat!');
    console.log(`   ID: ${newAdmin.id}`);
    console.log(`   Username: ${newAdmin.username}`);
    console.log(`   Email: ${newAdmin.email}`);
    console.log(`   Password Default: ${plainPassword}`);
    console.log('   (Gunakan kredensial ini untuk login di POST /api/v1/auth/login)');
  }
};

seedAdmin();
