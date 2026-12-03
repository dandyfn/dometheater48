// Aturan isian yang sama dengan backend, supaya kesalahan langsung terlihat tanpa menunggu server.
const ALLOWED = 'abcdefghijklmnopqrstuvwxyz0123456789._';

// Menjelaskan SEMUA masalah nama pengguna sekaligus, bukan satu per satu.
export function explainUsername(u) {
  if (!u) return 'Isi nama pengguna.';
  const problems = [];
  if (/\s/.test(u)) problems.push('tidak boleh ada spasi (ganti dengan titik atau garis bawah, misalnya dandy.fn)');
  const bad = [...new Set(u.split('').filter((c) => !ALLOWED.includes(c) && !/\s/.test(c)))];
  if (bad.length) problems.push(`karakter ${bad.map((c) => `"${c}"`).join(' ')} tidak boleh dipakai`);
  if (u.length < 3) problems.push(`terlalu pendek: minimal 3 karakter (sekarang ${u.length})`);
  if (u.length > 20) problems.push(`terlalu panjang: maksimal 20 karakter (sekarang ${u.length})`);
  if (!problems.length) return null;
  const text = problems.join('; ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}. Yang boleh: huruf a–z, angka 0–9, titik (.), dan garis bawah (_).`;
}

export function explainPassword(pw) {
  if (!pw) return 'Isi kata sandi (minimal 8 karakter).';
  if (pw.length < 8) return `Kata sandi minimal 8 karakter (sekarang ${pw.length}).`;
  return null;
}
