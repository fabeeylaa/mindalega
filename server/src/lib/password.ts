/**
 * Aturan password yang sederhana tapi cukup kuat untuk aplikasi kesehatan mental:
 * minimal 8 karakter, ada huruf dan angka, bukan password pasaran, dan tidak memuat nama email.
 * Mengembalikan pesan error (bahasa Indonesia) atau null kalau sudah aman.
 */
const COMMON = new Set([
  'password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwerty123', 'qwertyuiop',
  'iloveyou', 'sayang123', 'bismillah', 'bismillah123', 'indonesia', 'indonesia1', 'rahasia123', 'admin123',
  'admin12345', 'abc12345', 'abcd1234', 'aaaaaaaa', '11111111', 'katasandi', 'katasandi1', 'mindalega', 'mindalega1',
  'sehatjiwa', 'sehatjiwa123', 'psikolog123', 'welcome1', 'letmein1', 'asdfghjk', 'zxcvbnm1',
]);

export function passwordProblem(password: string, email = ''): string | null {
  if (password.length < 8) return 'Password minimal 8 karakter.';
  if (password.length > 100) return 'Password maksimal 100 karakter.';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Password harus berisi huruf dan angka.';
  if (/^(.)\1+$/.test(password) || COMMON.has(password.toLowerCase())) {
    return 'Password ini terlalu mudah ditebak. Coba kombinasi lain ya.';
  }
  const local = email.split('@')[0]?.toLowerCase() ?? '';
  if (local.length >= 4 && password.toLowerCase().includes(local)) {
    return 'Password jangan memuat nama email kamu.';
  }
  return null;
}
