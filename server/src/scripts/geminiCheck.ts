/**
 * Cek koneksi ke Gemini: npm run gemini:check
 * Menampilkan daftar model, lalu mencoba satu permintaan pendek ke
 * setiap model di GEMINI_MODELS, lengkap dengan waktu respons dan petunjuk.
 */
import { GoogleGenAI } from '@google/genai';
import { env } from '../env.js';

const key = env.geminiApiKey;
console.log('GEMINI_API_KEY        :', key ? `terisi (${key.slice(0, 4)}…${key.slice(-4)}, ${key.length} karakter)` : 'KOSONG');
console.log('Daftar model (urut)   :', env.geminiModels.join(', '));
console.log('GEMINI_TIMEOUT_MS     :', env.geminiTimeoutMs);
if (!key) {
  console.log('\n✖ Isi GEMINI_API_KEY di file .env (folder utama proyek). Ambil di https://aistudio.google.com/apikey');
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: key });
let ok = 0;
for (const model of env.geminiModels) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.geminiTimeoutMs);
  const started = Date.now();
  try {
    const res = await ai.models.generateContent({
      model,
      contents: 'Balas satu kata saja: halo',
      config: { abortSignal: controller.signal, maxOutputTokens: 20 },
    });
    console.log(`\n✔ ${model}: OK dalam ${Date.now() - started} ms. Balasan: "${(res.text ?? '').trim()}"`);
    ok += 1;
  } catch (err) {
    const msg = controller.signal.aborted ? `timeout setelah ${env.geminiTimeoutMs} ms` : err instanceof Error ? err.message : String(err);
    console.log(`\n✖ ${model}: gagal (${Date.now() - started} ms): ${msg.slice(0, 300)}`);
    const m = msg.toLowerCase();
    if (m.includes('timeout')) console.log('  → Cek internet/VPN/firewall. Coba matikan VPN, atau naikkan GEMINI_TIMEOUT_MS.');
    else if (m.includes('api key') || m.includes('401') || m.includes('403')) console.log('  → API key salah atau tidak aktif. Buat key baru di AI Studio.');
    else if (m.includes('404') || m.includes('not found')) console.log('  → Nama model tidak ada. Ganti GEMINI_MODEL, mis. gemini-3.5-flash-lite.');
    else if (m.includes('429') || m.includes('quota') || m.includes('exhausted')) console.log('  → Kuota habis. Tunggu beberapa menit atau cek kuota di AI Studio.');
    else if (m.includes('fetch failed') || m.includes('enotfound') || m.includes('econn')) console.log('  → Server tidak bisa menghubungi Google. Cek internet, proxy, atau VPN.');
  } finally {
    clearTimeout(timer);
  }
}
console.log(`\n${ok}/${env.geminiModels.length} model bisa dipakai.`);
if (ok > 0 && ok < env.geminiModels.length) {
  console.log('Model yang gagal tetap boleh ada di daftar: server otomatis melewatinya. Hapus dari GEMINI_MODELS kalau mau lebih rapi.');
}
process.exit(ok > 0 ? 0 : 1);
