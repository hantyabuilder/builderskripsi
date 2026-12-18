import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';
const DEFAULT_CLAUDE_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';

type ServerProvider = 'gemini' | 'claude' | 'llama_server';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getAnthropicApiKey(): string {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    throw new Error(
      'ANTHROPIC_API_KEY belum dikonfigurasi. Tambahkan kunci API Claude di panel Settings > Secrets.'
    );
  }
  return apiKey.trim();
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  return trimmed;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('401')) {
    return {
      status: 403,
      message: 'Kunci API AI tidak valid atau belum memiliki izin. Periksa Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Kuota permintaan AI sementara penuh. Coba beberapa saat lagi.',
    };
  }
  if (raw.includes('GEMINI_API_KEY') || raw.includes('ANTHROPIC_API_KEY')) {
    return { status: 400, message: raw };
  }
  return { status: 500, message: `Gagal memproses permintaan AI: ${raw}` };
}

async function callClaudeText(params: {
  system: string;
  prompt: string;
  model?: string;
}): Promise<string> {
  const apiKey = getAnthropicApiKey();
  const model = params.model?.trim() || DEFAULT_CLAUDE_MODEL;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system: params.system,
      messages: [{ role: 'user', content: params.prompt }],
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Claude API (${response.status}): ${errBody || response.statusText}`);
  }

  const data = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  return (
    data.content
      ?.filter((b) => b.type === 'text' && b.text)
      .map((b) => b.text)
      .join('')
      .trim() || ''
  );
}

async function streamClaudeToSse(params: {
  system: string;
  prompt: string;
  model?: string;
  res: Response;
}) {
  const apiKey = getAnthropicApiKey();
  const model = params.model?.trim() || DEFAULT_CLAUDE_MODEL;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      stream: true,
      system: params.system,
      messages: [{ role: 'user', content: params.prompt }],
    }),
  });

  if (!response.ok || !response.body) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Claude API (${response.status}): ${errBody || response.statusText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payload = line.slice(6).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          type?: string;
          delta?: { type?: string; text?: string };
        };
        if (
          parsed.type === 'content_block_delta' &&
          parsed.delta?.type === 'text_delta' &&
          parsed.delta.text
        ) {
          params.res.write(`data: ${JSON.stringify({ text: parsed.delta.text })}\n\n`);
        }
      } catch {
        // Ignore partial SSE lines
      }
    }
  }
}

async function callOpenAiCompatibleText(params: {
  baseUrl: string;
  system: string;
  prompt: string;
  model?: string;
}): Promise<string> {
  const cleanBase = params.baseUrl.replace(/\/+$/, '');
  const url = cleanBase.endsWith('/v1')
    ? `${cleanBase}/chat/completions`
    : `${cleanBase}/v1/chat/completions`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: params.model?.trim() || 'local-model',
      messages: [
        { role: 'system', content: params.system },
        { role: 'user', content: params.prompt },
      ],
      stream: false,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`llama.cpp (${response.status}): ${errBody || response.statusText}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || '';
}

async function streamOpenAiCompatibleToSse(params: {
  baseUrl: string;
  system: string;
  prompt: string;
  model?: string;
  res: Response;
}) {
  const cleanBase = params.baseUrl.replace(/\/+$/, '');
  const url = cleanBase.endsWith('/v1')
    ? `${cleanBase}/chat/completions`
    : `${cleanBase}/v1/chat/completions`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: params.model?.trim() || 'local-model',
      messages: [
        { role: 'system', content: params.system },
        { role: 'user', content: params.prompt },
      ],
      stream: true,
    }),
  });

  if (!response.ok || !response.body) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`llama.cpp (${response.status}): ${errBody || response.statusText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payload = line.slice(6).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const text = parsed.choices?.[0]?.delta?.content;
        if (text) {
          params.res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      } catch {
        // Ignore non-JSON chunks
      }
    }
  }
}

function resolveRemoteLlamaUrl(requestedUrl?: unknown): string {
  if (typeof requestedUrl === 'string' && /^https?:\/\//i.test(requestedUrl.trim())) {
    return requestedUrl.trim();
  }
  if (process.env.LLAMA_CPP_BASE_URL?.trim()) {
    return process.env.LLAMA_CPP_BASE_URL.trim();
  }
  throw new Error('URL endpoint llama.cpp belum diisi atau tidak valid.');
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Provider configuration status (never exposes keys)
  app.get('/api/ai/providers', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const claudeConfigured = Boolean(
      process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.trim().length > 0
    );
    const llamaServerUrl = process.env.LLAMA_CPP_BASE_URL?.trim() || '';

    res.json({
      gemini: { configured: geminiConfigured, model: GEMINI_MODEL },
      claude: { configured: claudeConfigured, model: DEFAULT_CLAUDE_MODEL },
      llamaServer: { configured: Boolean(llamaServerUrl), baseUrl: llamaServerUrl },
    });
  });

  // 1. Brainstorm Judul & Matriks Masalah
  app.post('/api/ai/brainstorm', async (req: Request, res: Response) => {
    try {
      const { topic, prodi, methodology, researchObject, provider, model, llamaBaseUrl } =
        req.body ?? {};
      if (!topic || typeof topic !== 'string' || topic.trim().length < 3) {
        res.status(400).json({ error: 'Topik penelitian wajib diisi (minimal 3 karakter).' });
        return;
      }

      const activeProvider: ServerProvider =
        provider === 'claude' || provider === 'llama_server' ? provider : 'gemini';

      const prompt = `Kamu adalah dosen pembimbing metodologi penelitian perguruan tinggi di Indonesia.
Berdasarkan informasi berikut:
- Topik / Minat Kajian: ${topic.trim()}
- Program Studi: ${typeof prodi === 'string' && prodi.trim() ? prodi.trim() : 'Umum / Lintas Disiplin'}
- Pendekatan Metodologi: ${typeof methodology === 'string' ? methodology : 'kuantitatif'}
- Objek / Lokasi Studi: ${typeof researchObject === 'string' && researchObject.trim() ? researchObject.trim() : 'Belum ditentukan secara spesifik'}

Buatkan tepat 4 rekomendasi judul skripsi yang tajam, orisinal, layak teliti (researchable), dan sesuai kaidah penulisan akademik Indonesia (EYD V).
Untuk setiap judul sertakan:
1. title: Judul skripsi lengkap dan formal.
2. problemStatement: Array berisi 2-3 poin rumusan masalah dalam bentuk kalimat tanya ilmiah.
3. objective: Tujuan penelitian yang selaras dengan rumusan masalah.
4. methodNote: Penjelasan singkat desain/teknik analisis yang paling tepat.`;

      const sysInstruction =
        'Anda adalah pembimbing akademik senior perguruan tinggi Indonesia. Gunakan bahasa Indonesia baku dan ilmiah. Kembalikan HANYA JSON array valid tanpa teks tambahan.';

      if (activeProvider === 'claude') {
        const text = await callClaudeText({
          system: sysInstruction,
          prompt: `${prompt}\n\nKembalikan hanya JSON array dengan key: title, problemStatement (string[]), objective, methodNote.`,
          model: typeof model === 'string' ? model : undefined,
        });
        const proposals = JSON.parse(stripJsonCodeFences(text) || '[]');
        res.json({ proposals });
        return;
      }

      if (activeProvider === 'llama_server') {
        const baseUrl = resolveRemoteLlamaUrl(llamaBaseUrl);
        const text = await callOpenAiCompatibleText({
          baseUrl,
          system: sysInstruction,
          prompt: `${prompt}\n\nKembalikan hanya JSON array dengan key: title, problemStatement (string[]), objective, methodNote.`,
          model: typeof model === 'string' ? model : undefined,
        });
        const proposals = JSON.parse(stripJsonCodeFences(text) || '[]');
        res.json({ proposals });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction: sysInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                problemStatement: { type: 'array', items: { type: 'string' } },
                objective: { type: 'string' },
                methodNote: { type: 'string' },
              },
              required: ['title', 'problemStatement', 'objective', 'methodNote'],
            },
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || '[]';
      const proposals = JSON.parse(rawJson);
      res.json({ proposals });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Streaming Section Drafter (SSE)
  app.post('/api/ai/draft-section', async (req: Request, res: Response) => {
    const {
      thesisTitle,
      methodology,
      programStudi,
      abstractId,
      babTitle,
      sectionCode,
      sectionTitle,
      existingContent,
      userGuidance,
      referencesSummary,
      provider,
      model,
      llamaBaseUrl,
    } = req.body ?? {};

    if (!thesisTitle || !sectionTitle) {
      res.status(400).json({ error: 'Judul skripsi dan judul sub-bab wajib tersedia.' });
      return;
    }

    const activeProvider: ServerProvider =
      provider === 'claude' || provider === 'llama_server' ? provider : 'gemini';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const systemInstruction =
      'Anda adalah asisten penulisan karya ilmiah akademik Indonesia. Tulis prosa formal, objektif, bebas plagiasi, dan hindari mengarang data empiris atau kutipan palsu.';

    const prompt = `Susun draf naskah akademik untuk bagian berikut dalam bahasa Indonesia ilmiah yang runtut, koheren, dan memenuhi standar skripsi S1 Indonesia (EYD V):

Konteks Skripsi:
- Judul: ${String(thesisTitle)}
- Program Studi: ${String(programStudi || '-')}
- Metodologi: ${String(methodology || 'kuantitatif')}
- Ringkasan Abstrak: ${abstractId ? String(abstractId).slice(0, 1200) : 'Belum diisi'}

Bagian yang Sedang Ditulis:
- Bab: ${String(babTitle || '')}
- Sub-bab: ${String(sectionCode || '')} ${String(sectionTitle)}

Referensi Tersedia (gunakan sitasi dalam teks jika relevan, JANGAN mengarang referensi fiktif di luar daftar ini atau sebutkan "[Perlu Sitasi]" bila butuh sumber tambahan):
${referencesSummary ? String(referencesSummary) : 'Belum ada referensi tersimpan.'}

Isi Draf Saat Ini (lanjutkan atau sempurnakan tanpa mengulang mentah-mentah):
${existingContent ? String(existingContent).slice(0, 3000) : '(Kosong — mulai dari paragraf pembuka)'}

Arahan Khusus Mahasiswa:
${userGuidance ? String(userGuidance) : 'Buat argumen akademik yang terstruktur rapi (3-5 paragraf padat dan mengalir).'}

Aturan Output:
- Tulis langsung isi sub-bab dalam paragraf akademik formal (boleh memakai poin bernomor bila memang tepat untuk Rumusan Masalah / Tujuan / Langkah Metodologi).
- Jangan sertakan basa-basi pembuka seperti "Berikut adalah draf...". Langsung tulis teks naskahnya.`;

    try {
      if (activeProvider === 'claude') {
        await streamClaudeToSse({
          system: systemInstruction,
          prompt,
          model: typeof model === 'string' ? model : undefined,
          res,
        });
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }

      if (activeProvider === 'llama_server') {
        const baseUrl = resolveRemoteLlamaUrl(llamaBaseUrl);
        await streamOpenAiCompatibleToSse({
          baseUrl,
          system: systemInstruction,
          prompt,
          model: typeof model === 'string' ? model : undefined,
          res,
        });
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }

      const ai = getGeminiClient();
      const stream = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
        }
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (err) {
      const formatted = formatApiError(err);
      res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
      res.end();
    }
  });

  // 3. Academic Text Refinement & Abstract Generator
  app.post('/api/ai/refine-text', async (req: Request, res: Response) => {
    try {
      const { text, mode, thesisTitle, sectionLabel, contextText, provider, model, llamaBaseUrl } =
        req.body ?? {};
      if (!mode || typeof mode !== 'string') {
        res.status(400).json({ error: 'Mode penyuntingan wajib dipilih.' });
        return;
      }

      const sourceText = typeof text === 'string' ? text.trim() : '';
      if (mode !== 'abstract' && sourceText.length < 10) {
        res.status(400).json({ error: 'Teks sumber terlalu pendek (minimal 10 karakter).' });
        return;
      }

      const activeProvider: ServerProvider =
        provider === 'claude' || provider === 'llama_server' ? provider : 'gemini';

      const modeInstructions: Record<string, string> = {
        formalize:
          'Ubah teks berikut menjadi laras bahasa ilmiah akademik Indonesia (EYD V, kalimat pasif/objektif, hindari kata ganti orang pertama seperti saya/kami, tingkatkan kohesi antarparagraf) tanpa mengubah makna substansinya.',
        paraphrase:
          'Parafrasekan teks berikut dengan struktur kalimat dan diksi akademik yang segar untuk menjaga orisinalitas dan mencegah kemiripan teks, sambil mempertahankan makna ilmiahnya.',
        expand:
          'Kembangkan dan perdalam elaborasi argumentasi teks berikut dengan penjelasan konseptual serta transisi antarparagraf yang lebih kaya namun tetap padat dan ilmiah.',
        summarize:
          'Padatkan teks berikut menjadi uraian akademik yang lebih ringkas, lugas, dan efektif tanpa menghilangkan poin temuan atau argumen utama.',
        grammar:
          'Periksa dan perbaiki ejaan (EYD V), tanda baca, struktur kalimat efektif (SPOK), serta pilihan kata baku KBBI pada teks berikut.',
        abstract:
          'Susun draf Abstrak skripsi standar Indonesia (150–250 kata, 1–2 paragraf padat mencakup latar belakang singkat, tujuan, metode, ringkasan hasil/harapan, dan implikasi) berdasarkan judul dan ringkasan isi naskah berikut.',
      };

      const instruction = modeInstructions[mode] || modeInstructions.formalize;
      const systemInstruction =
        'Anda adalah editor naskah ilmiah perguruan tinggi Indonesia. Keluarkan hanya teks hasil suntingan yang rapi.';
      const prompt = `${instruction}

Judul Skripsi: ${typeof thesisTitle === 'string' ? thesisTitle : '-'}
Bagian: ${typeof sectionLabel === 'string' ? sectionLabel : '-'}
${contextText ? `\nRingkasan Naskah:\n${String(contextText).slice(0, 4000)}\n` : ''}
${sourceText ? `\nTeks Sumber:\n${sourceText.slice(0, 8000)}` : ''}

Berikan langsung hasil teks yang sudah disunting tanpa komentar pembuka atau penutup.`;

      if (activeProvider === 'claude') {
        const result = await callClaudeText({
          system: systemInstruction,
          prompt,
          model: typeof model === 'string' ? model : undefined,
        });
        res.json({ result });
        return;
      }

      if (activeProvider === 'llama_server') {
        const baseUrl = resolveRemoteLlamaUrl(llamaBaseUrl);
        const result = await callOpenAiCompatibleText({
          baseUrl,
          system: systemInstruction,
          prompt,
          model: typeof model === 'string' ? model : undefined,
        });
        res.json({ result });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
      });

      res.json({ result: interaction.output_text?.trim() || '' });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Smart Citation Parser
  app.post('/api/ai/parse-citation', async (req: Request, res: Response) => {
    try {
      const { rawText, provider, model, llamaBaseUrl } = req.body ?? {};
      if (!rawText || typeof rawText !== 'string' || rawText.trim().length < 5) {
        res.status(400).json({ error: 'Masukkan teks sitasi, metadata, atau tautan DOI/URL.' });
        return;
      }

      const activeProvider: ServerProvider =
        provider === 'claude' || provider === 'llama_server' ? provider : 'gemini';

      const systemInstruction =
        'Ekstrak metadata referensi akademik secara akurat. Jika ada kolom yang tidak tersedia, isi string kosong "". Untuk sourceType pilih salah satu: jurnal, buku, prosiding, skripsi_tesis, web. Kembalikan HANYA objek JSON valid.';
      const prompt = `Ekstrak informasi bibliografi terstruktur dari teks sitasi mentah berikut (key JSON: sourceType, authors, year, title, publisherOrJournal, volume, issue, pages, doiOrUrl):\n\n${rawText.trim().slice(0, 2000)}`;

      if (activeProvider === 'claude') {
        const text = await callClaudeText({
          system: systemInstruction,
          prompt,
          model: typeof model === 'string' ? model : undefined,
        });
        const reference = JSON.parse(stripJsonCodeFences(text) || '{}');
        res.json({ reference });
        return;
      }

      if (activeProvider === 'llama_server') {
        const baseUrl = resolveRemoteLlamaUrl(llamaBaseUrl);
        const text = await callOpenAiCompatibleText({
          baseUrl,
          system: systemInstruction,
          prompt,
          model: typeof model === 'string' ? model : undefined,
        });
        const reference = JSON.parse(stripJsonCodeFences(text) || '{}');
        res.json({ reference });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              sourceType: {
                type: 'string',
                enum: ['jurnal', 'buku', 'prosiding', 'skripsi_tesis', 'web'],
              },
              authors: { type: 'string' },
              year: { type: 'string' },
              title: { type: 'string' },
              publisherOrJournal: { type: 'string' },
              volume: { type: 'string' },
              issue: { type: 'string' },
              pages: { type: 'string' },
              doiOrUrl: { type: 'string' },
            },
            required: [
              'sourceType',
              'authors',
              'year',
              'title',
              'publisherOrJournal',
              'volume',
              'issue',
              'pages',
              'doiOrUrl',
            ],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ reference: parsed });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NaskahSkripsi server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
