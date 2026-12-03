import { createApp } from './app.js';
import { env } from './env.js';

const app = createApp();
app.listen(env.port, () => {
  console.log(`SehatJiwa API jalan di http://localhost:${env.port}`);
  if (!env.geminiApiKey) {
    console.warn('⚠ GEMINI_API_KEY belum diisi: fitur Jurnal AI akan membalas 503.');
  }
});
