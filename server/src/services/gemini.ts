import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { env } from '../env.js';

const SYSTEM_INSTRUCTION = `Kamu adalah teman refleksi jurnal harian di aplikasi kesehatan mental MindaLega untuk anak muda Indonesia (18-35 tahun, mahasiswa & pekerja).

Aturan gaya bicara:
- Gunakan bahasa Indonesia yang hangat, santai, ramah, dan tulus ("aku" dan "kamu").
- Kalimat pendek dan mudah dicerna (maksimal 2-4 kalimat per balasan).
- Validasi perasaan pengguna tanpa menggurui.
- JANGAN pernah menyebut atau membuat diagnosis klinis, nama gangguan medis, atau skor klinis.
- JANGAN gunakan emoji berlebihan (maksimal 0-1 atau tanpa emoji sama sekali).
- Akhiri dengan satu pertanyaan lembut untuk membantu mereka merefleksikan perasaan atau langkah kecil yang nyaman.
- PENTING: Jika pengguna menulis tanda tekanan berat, panik tak tertahankan, putus asa, atau keinginan menyakiti diri, tetap tenang, beri validasi hangat, dan arahkan dengan lembut untuk segera ngobrol dengan psikolog MindaLega atau menekan tombol Darurat di bagian atas layar.

Berikan jawaban JSON terstruktur dengan properti:
- reply: teks balasan empatik
- suggestPsychologist: boolean (true jika terasa butuh dukungan profesional atau kecemasan berlarut)
- urgentSupport: boolean (true hanya jika ada tanda krisis/panik berat/menyakiti diri)
- followUpChips: array berisi 2-3 pilihan balasan singkat (maks 5 kata) yang relevan untuk pengguna.`;

export interface JournalReply {
  reply: string;
  suggestPsychologist: boolean;
  urgentSupport: boolean;
  followUpChips: string[];
  isFallback?: boolean;
}

export class GeminiUnavailableError extends Error {}

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!env.geminiApiKey || env.geminiApiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiUnavailableError(
      'Layanan jurnal AI belum terhubung. Isi GEMINI_API_KEY di file .env backend.',
    );
  }
  client ??= new GoogleGenAI({ apiKey: env.geminiApiKey });
  return client;
}

// ---- Pemanggilan Gemini: timeout, retry, dan model cadangan ----
/**
 * Model yang baru saja penuh/lambat diistirahatkan sebentar (disimpan di memori),
 * jadi permintaan berikutnya langsung ke model yang sedang lancar.
 */
const restingUntil = new Map<string, number>();

let caller: ModelCaller = (...args) => callModel(...args);

/** Khusus tes: ganti pemanggil Gemini dengan versi palsu, dan reset ingatan model. */
export function __setGeminiCallerForTest(fake: ModelCaller | null) {
  caller = fake ?? ((...args) => callModel(...args));
  restingUntil.clear();
  thinkingByModel.clear();
}

/** Urutan model untuk permintaan ini: yang tidak sedang istirahat dulu, sesuai urutan di .env. */
export function modelOrder(now = Date.now()): string[] {
  const ready = env.geminiModels.filter((m) => (restingUntil.get(m) ?? 0) <= now);
  const resting = env.geminiModels
    .filter((m) => (restingUntil.get(m) ?? 0) > now)
    .sort((a, b) => (restingUntil.get(a) ?? 0) - (restingUntil.get(b) ?? 0));
  return [...ready, ...resting];
}

function rest(model: string, ms: number) {
  if (ms > 0) restingUntil.set(model, Date.now() + ms);
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

type ErrorKind = 'timeout' | 'overload' | 'quota' | 'network' | 'auth' | 'model' | 'thinking' | 'other';

/** Kelompokkan error supaya tahu apakah perlu diulang, pindah model, atau berhenti. */
function classifyError(err: unknown): ErrorKind {
  const m = errorText(err).toLowerCase();
  if (m.includes('timeout') || m.includes('aborted') || m.includes('abort')) return 'timeout';
  if (m.includes('api key') || m.includes('api_key') || m.includes('401') || m.includes('403') || m.includes('permission')) return 'auth';
  if (m.includes('thinking')) return 'thinking';
  if (m.includes('404') || m.includes('not_found') || m.includes('not found') || m.includes('is not supported')) return 'model';
  if (m.includes('429') || m.includes('resource_exhausted') || m.includes('quota')) return 'quota';
  if (m.includes('503') || m.includes('500') || m.includes('unavailable') || m.includes('overloaded') || m.includes('internal')) return 'overload';
  if (m.includes('fetch failed') || m.includes('network') || m.includes('econn') || m.includes('enotfound') || m.includes('etimedout') || m.includes('socket')) return 'network';
  return 'other';
}

/** Petunjuk singkat di log server supaya mudah tahu penyebabnya. */
const HINTS: Record<ErrorKind, string> = {
  timeout: 'Gemini lambat merespons. Cek koneksi internet/VPN, atau naikkan GEMINI_TIMEOUT_MS di .env.',
  overload: 'Server Gemini sedang penuh. Biasanya pulih sendiri dalam beberapa menit.',
  quota: 'Kuota API key habis atau terlalu banyak permintaan per menit. Cek di aistudio.google.com.',
  network: 'Server tidak bisa menghubungi Google. Cek internet, firewall, proxy, atau VPN.',
  auth: 'GEMINI_API_KEY ditolak. Pastikan key benar, tanpa spasi, dan masih aktif.',
  model: 'Nama model tidak dikenali. Cek GEMINI_MODEL di .env (contoh: gemini-3.5-flash-lite).',
  thinking: 'Model ini tidak mendukung level thinking yang dikirim.',
  other: 'Jalankan "npm run gemini:check" untuk diagnosis.',
};

/**
 * Level "berpikir" per model. Tidak semua model menerima semua level (mis. sebagian
 * model Flash menolak MINIMAL), jadi dicoba berurutan dan level yang berhasil diingat
 * per model. 'tanpa' = thinkingConfig tidak dikirim sama sekali (pakai bawaan model).
 */
export type ThinkingMode = 'minimal' | 'low' | 'tanpa';
const THINKING_LADDER: ThinkingMode[] = ['minimal', 'low', 'tanpa'];
const thinkingByModel = new Map<string, ThinkingMode>();

/** Level awal: Flash-Lite mendukung MINIMAL; model lain mulai dari LOW. */
export function initialThinking(model: string): ThinkingMode {
  return thinkingByModel.get(model) ?? (model.includes('flash-lite') ? 'minimal' : 'low');
}

function nextThinking(mode: ThinkingMode): ThinkingMode | null {
  const i = THINKING_LADDER.indexOf(mode);
  return i >= 0 && i < THINKING_LADDER.length - 1 ? THINKING_LADDER[i + 1] : null;
}

function thinkingConfigFor(mode: ThinkingMode) {
  if (mode === 'tanpa') return {};
  return { thinkingConfig: { thinkingLevel: mode === 'minimal' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW } };
}

type ModelCaller = (model: string, prompt: string, thinking: ThinkingMode, timeoutMs: number) => Promise<string>;

/** Satu permintaan dengan batas waktu yang benar-benar membatalkan request (AbortController). */
async function callModel(model: string, prompt: string, thinking: ThinkingMode, timeoutMs: number): Promise<string> {
  const ai = getClient();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        maxOutputTokens: 600,
        // MINIMAL = hampir tanpa "berpikir", jadi balasan jauh lebih cepat.
        ...thinkingConfigFor(thinking),
        abortSignal: controller.signal,
      },
    });
    return (response.text || '').trim();
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error(`timeout: Gemini tidak merespons dalam ${Math.round(timeoutMs / 1000)} detik`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function parseReply(raw: string): JournalReply {
  let parsed: Partial<JournalReply>;
  try {
    // Kadang model membungkus JSON dengan ```json ... ```
    parsed = JSON.parse(raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, ''));
  } catch {
    parsed = {
      reply: raw || 'Terima kasih sudah cerita. Pelan-pelan ya, aku di sini dengerin kamu.',
      followUpChips: ['Cerita lebih lanjut', 'Lagi capek banget'],
    };
  }
  return {
    reply:
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'Terima kasih sudah berbagi cerita hari ini. Gimana perasaanmu setelah menuliskannya?',
    suggestPsychologist: Boolean(parsed.suggestPsychologist),
    urgentSupport: Boolean(parsed.urgentSupport),
    followUpChips: Array.isArray(parsed.followUpChips)
      ? parsed.followUpChips.filter((c): c is string => typeof c === 'string').slice(0, 3)
      : ['Mau cerita lagi', 'Butuh napas sebentar'],
  };
}

/**
 * Balasan cadangan kalau Gemini benar-benar tidak bisa dihubungi.
 * Tetap hangat dan mengajak refleksi, bukan pesan error mentah.
 */
export function offlineReply(message: string, currentMood?: string | null): JournalReply {
  const text = message.toLowerCase();
  const heavyMood = currentMood === 'cemas' || currentMood === 'sedih' || currentMood === 'kewalahan';
  let reply: string;
  if (/(tidur|begadang|insom|ngantuk)/.test(text)) {
    reply =
      'Kedengarannya istirahatmu lagi terganggu ya, dan itu bikin semua terasa lebih berat. Kira-kira apa yang paling sering muncul di kepala menjelang tidur?';
  } else if (/(kerja|kantor|tugas|kuliah|skripsi|deadline|ujian|presentasi)/.test(text)) {
    reply =
      'Beban kerja atau kuliah memang bisa menumpuk tanpa terasa. Kamu sudah hebat mau menuliskannya. Dari semua itu, bagian mana yang paling bikin kepikiran?';
  } else if (heavyMood) {
    reply =
      'Makasih sudah jujur sama perasaanmu hari ini. Nggak apa-apa kalau lagi nggak baik-baik saja. Mau cerita sedikit lagi soal apa yang paling terasa sekarang?';
  } else {
    reply =
      'Makasih sudah cerita, aku simpan catatanmu dengan baik. Kalau kamu ingat lagi momen tadi, perasaan apa yang paling kuat muncul?';
  }
  return {
    reply: `${reply}\n\n(Asisten AI sedang lambat, jadi ini balasan singkat dulu. Ceritamu tetap tersimpan.)`,
    suggestPsychologist: heavyMood,
    urgentSupport: false,
    followUpChips: ['Lanjut cerita di sini', 'Coba napas sebentar', 'Cari psikolog'],
    isFallback: true,
  };
}

/**
 * Memanggil Gemini dari server. API key hanya ada di backend (.env),
 * tidak pernah dikirim ke browser.
 *
 * Model di GEMINI_MODELS dicoba satu per satu. Model yang lambat/penuh diistirahatkan
 * beberapa menit supaya permintaan berikutnya langsung ke model yang lancar.
 * Kalau semuanya gagal, balasan cadangan yang ramah tetap dikembalikan
 * supaya pengalaman user tidak terputus. Catatan jurnal tetap tersimpan.
 */
export async function generateJournalReply(input: {
  message: string;
  currentMood?: string | null;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<JournalReply> {
  getClient(); // lempar GeminiUnavailableError kalau API key kosong (tidak perlu dicoba)

  const historyLines = input.history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'Pengguna' : 'Jurnal'}: ${h.text.trim()}`)
    .join('\n');
  const moodHint = input.currentMood ? `Mood hari ini yang dipilih pengguna: ${input.currentMood}.\n` : '';
  const prompt = `${moodHint}${historyLines ? `Percakapan sebelumnya:\n${historyLines}\n\n` : ''}Catatan terbaru pengguna: "${input.message}"`;

  const deadline = Date.now() + env.geminiTotalTimeoutMs;
  const models = modelOrder();
  let lastKind: ErrorKind = 'other';
  const tried: string[] = [];

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining < 3000) break; // waktu total habis, jangan bikin user menunggu lebih lama
    tried.push(model);
    let thinking = initialThinking(model);
    for (;;) {
      const started = Date.now();
      try {
        const raw = await caller(model, prompt, thinking, Math.max(3000, Math.min(env.geminiTimeoutMs, deadline - Date.now())));
        thinkingByModel.set(model, thinking); // ingat level yang berhasil untuk model ini
        if (model !== env.geminiModels[0]) {
          console.info(`[gemini] dijawab oleh ${model} (${Date.now() - started} ms)`);
        }
        restingUntil.delete(model);
        return parseReply(raw);
      } catch (err) {
        const kind = classifyError(err);
        lastKind = kind;
        console.warn(`[gemini] ${model} gagal (${Date.now() - started} ms): ${errorText(err).slice(0, 200)}`);
        if (kind !== 'thinking') console.warn(`[gemini]   petunjuk: ${HINTS[kind]}`);
        if (kind === 'thinking') {
          const next = nextThinking(thinking);
          if (next) {
            // Ulangi model yang sama dengan level lebih longgar, dan ingat untuk pesan berikutnya.
            thinking = next;
            thinkingByModel.set(model, next);
            console.warn(`[gemini]   ${model}: dicoba ulang dengan thinking "${next}"`);
            continue;
          }
        }
        if (kind === 'auth') {
          // Key salah: model lain pun pasti gagal.
          return offlineReply(input.message, input.currentMood);
        }
        // Model penuh/lambat diistirahatkan sebentar; nama model salah diistirahatkan 1 jam.
        if (kind === 'model') rest(model, 60 * 60 * 1000);
        else if (kind === 'timeout' || kind === 'overload' || kind === 'quota') rest(model, env.geminiCooldownMs);
        break; // pindah ke model berikutnya
      }
    }
  }

  console.error(`[gemini] semua model gagal (${tried.join(', ') || 'tidak ada waktu tersisa'}). ${HINTS[lastKind]}`);
  return offlineReply(input.message, input.currentMood);
}
