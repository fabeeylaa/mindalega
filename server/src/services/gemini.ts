import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { env } from '../env.js';

const SYSTEM_INSTRUCTION = `Kamu adalah teman refleksi jurnal harian di aplikasi kesehatan mental SehatJiwa untuk anak muda Indonesia (18-35 tahun, mahasiswa & pekerja).

Aturan gaya bicara:
- Gunakan bahasa Indonesia yang hangat, santai, ramah, dan tulus ("aku" dan "kamu").
- Kalimat pendek dan mudah dicerna (maksimal 2-4 kalimat per balasan).
- Validasi perasaan pengguna tanpa menggurui.
- JANGAN pernah menyebut atau membuat diagnosis klinis, nama gangguan medis, atau skor klinis.
- JANGAN gunakan emoji berlebihan (maksimal 0-1 atau tanpa emoji sama sekali).
- Akhiri dengan satu pertanyaan lembut untuk membantu mereka merefleksikan perasaan atau langkah kecil yang nyaman.
- PENTING: Jika pengguna menulis tanda tekanan berat, panik tak tertahankan, putus asa, atau keinginan menyakiti diri, tetap tenang, beri validasi hangat, dan arahkan dengan lembut untuk segera ngobrol dengan psikolog SehatJiwa atau menekan tombol Darurat di bagian atas layar.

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

/**
 * Memanggil Gemini dari server. API key hanya ada di backend (.env),
 * tidak pernah dikirim ke browser.
 */
export async function generateJournalReply(input: {
  message: string;
  currentMood?: string | null;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<JournalReply> {
  const ai = getClient();

  const historyLines = input.history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'Pengguna' : 'Jurnal'}: ${h.text.trim()}`)
    .join('\n');
  const moodHint = input.currentMood ? `Mood hari ini yang dipilih pengguna: ${input.currentMood}.\n` : '';
  const prompt = `${moodHint}${historyLines ? `Percakapan sebelumnya:\n${historyLines}\n\n` : ''}Catatan terbaru pengguna: "${input.message}"`;

  const response = await ai.models.generateContent({
    model: env.geminiModel,
    contents: prompt,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const raw = (response.text || '').trim();
  let parsed: Partial<JournalReply>;
  try {
    parsed = JSON.parse(raw);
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
