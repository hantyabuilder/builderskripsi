import type { BrainstormProposal, SourceType } from '../types/thesis';

export type AiProviderId = 'gemini' | 'claude' | 'llama_cpp';

export interface AiProviderConfig {
  provider: AiProviderId;
  claudeModel: string;
  llamaBaseUrl: string;
  llamaModel: string;
}

export interface ProviderStatusResponse {
  gemini: { configured: boolean; model: string };
  claude: { configured: boolean; model: string };
  llamaServer: { configured: boolean; baseUrl: string };
}

const AI_CONFIG_KEY = 'naskah_skripsi_ai_provider_v1';

export const DEFAULT_AI_CONFIG: AiProviderConfig = {
  provider: 'gemini',
  claudeModel: 'claude-sonnet-4-20250514',
  llamaBaseUrl: 'http://localhost:8080',
  llamaModel: 'local-model',
};

export function loadAiConfig(): AiProviderConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AiProviderConfig>;
    return {
      provider:
        parsed.provider === 'claude' || parsed.provider === 'llama_cpp'
          ? parsed.provider
          : 'gemini',
      claudeModel: parsed.claudeModel || DEFAULT_AI_CONFIG.claudeModel,
      llamaBaseUrl: parsed.llamaBaseUrl || DEFAULT_AI_CONFIG.llamaBaseUrl,
      llamaModel: parsed.llamaModel || DEFAULT_AI_CONFIG.llamaModel,
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAiConfig(cfg: AiProviderConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage error
  }
}

export function getProviderDisplayLabel(cfg: AiProviderConfig): string {
  if (cfg.provider === 'claude') return 'Claude (Online)';
  if (cfg.provider === 'llama_cpp') return 'llama.cpp (Lokal)';
  return 'Gemini (Online)';
}

function isLocalBrowserTarget(baseUrl: string): boolean {
  try {
    const parsed = new URL(baseUrl);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      host.endsWith('.local')
    );
  } catch {
    return true;
  }
}

function buildChatCompletionsUrl(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  return clean.endsWith('/v1')
    ? `${clean}/chat/completions`
    : `${clean}/v1/chat/completions`;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  return trimmed;
}

export async function fetchServerProviderStatus(): Promise<ProviderStatusResponse> {
  const res = await fetch('/api/ai/providers');
  if (!res.ok) {
    throw new Error('Gagal memeriksa status provider AI server.');
  }
  return res.json();
}

export async function testLlamaConnection(
  baseUrl: string
): Promise<{ ok: boolean; models: string[]; message: string }> {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(clean)) {
    return {
      ok: false,
      models: [],
      message: 'URL harus diawali http:// atau https:// (contoh: http://localhost:8080).',
    };
  }

  try {
    const modelsUrl = clean.endsWith('/v1') ? `${clean}/models` : `${clean}/v1/models`;
    const res = await fetch(modelsUrl, { method: 'GET' });
    if (res.ok) {
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const models = (data.data || []).map((m) => m.id).filter(Boolean) as string[];
      return {
        ok: true,
        models,
        message:
          models.length > 0
            ? `Terhubung ke llama.cpp (${models.length} model terdeteksi).`
            : 'Terhubung ke endpoint llama.cpp.',
      };
    }

    const healthRes = await fetch(`${clean}/health`, { method: 'GET' });
    if (healthRes.ok) {
      return { ok: true, models: [], message: 'Server llama.cpp aktif (/health OK).' };
    }

    return {
      ok: false,
      models: [],
      message: `Server merespons status ${res.status}. Pastikan llama-server aktif.`,
    };
  } catch {
    return {
      ok: false,
      models: [],
      message:
        'Tidak dapat menjangkau endpoint lokal. Pastikan llama-server berjalan di perangkat Anda dengan CORS aktif.',
    };
  }
}

async function callBrowserLlama(params: {
  baseUrl: string;
  model: string;
  system: string;
  prompt: string;
}): Promise<string> {
  const url = buildChatCompletionsUrl(params.baseUrl);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: params.model || 'local-model',
      messages: [
        { role: 'system', content: params.system },
        { role: 'user', content: params.prompt },
      ],
      stream: false,
    }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Gagal memanggil llama.cpp (${res.status}): ${txt || res.statusText}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || '';
}

export async function aiBrainstormTitles(params: {
  topic: string;
  prodi: string;
  methodology: string;
  researchObject: string;
}): Promise<BrainstormProposal[]> {
  const cfg = loadAiConfig();

  if (cfg.provider === 'llama_cpp' && isLocalBrowserTarget(cfg.llamaBaseUrl)) {
    const system =
      'Anda adalah pembimbing akademik senior perguruan tinggi Indonesia. Kembalikan HANYA JSON array valid tanpa teks tambahan.';
    const prompt = `Buatkan tepat 4 rekomendasi judul skripsi bahasa Indonesia baku (EYD V) untuk topik "${params.topic}", program studi "${params.prodi || 'Umum'}", metodologi "${params.methodology}", objek "${params.researchObject || 'Umum'}".
Format JSON array dengan key: title (string), problemStatement (array 2-3 pertanyaan string), objective (string), methodNote (string).`;
    const raw = await callBrowserLlama({
      baseUrl: cfg.llamaBaseUrl,
      model: cfg.llamaModel,
      system,
      prompt,
    });
    return JSON.parse(stripJsonCodeFences(raw) || '[]');
  }

  const res = await fetch('/api/ai/brainstorm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      provider: cfg.provider === 'llama_cpp' ? 'llama_server' : cfg.provider,
      model: cfg.provider === 'claude' ? cfg.claudeModel : cfg.llamaModel,
      llamaBaseUrl: cfg.llamaBaseUrl,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menghasilkan rekomendasi judul.');
  }
  return Array.isArray(data.proposals) ? data.proposals : [];
}

export async function aiDraftSectionStream(
  params: {
    thesisTitle: string;
    methodology: string;
    programStudi: string;
    abstractId: string;
    babTitle: string;
    sectionCode: string;
    sectionTitle: string;
    existingContent: string;
    userGuidance: string;
    referencesSummary: string;
  },
  onChunk: (deltaText: string) => void
): Promise<void> {
  const cfg = loadAiConfig();

  if (cfg.provider === 'llama_cpp' && isLocalBrowserTarget(cfg.llamaBaseUrl)) {
    const url = buildChatCompletionsUrl(cfg.llamaBaseUrl);
    const system =
      'Anda adalah asisten penulisan karya ilmiah akademik Indonesia. Tulis prosa formal (EYD V), objektif, tanpa basa-basi pembuka.';
    const prompt = `Susun draf naskah akademik untuk:
- Judul Skripsi: ${params.thesisTitle}
- Program Studi: ${params.programStudi || '-'}
- Metodologi: ${params.methodology}
- Bab: ${params.babTitle}
- Sub-bab: ${params.sectionCode} ${params.sectionTitle}
- Referensi: ${params.referencesSummary || 'Belum ada'}
- Isi saat ini: ${params.existingContent ? params.existingContent.slice(0, 2500) : '(Kosong)'}
- Arahan: ${params.userGuidance || 'Buat 3-5 paragraf akademik terstruktur rapi.'}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: cfg.llamaModel || 'local-model',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ],
        stream: true,
      }),
    });

    if (!res.ok || !res.body) {
      throw new Error(
        `Tidak dapat terhubung ke llama.cpp (${cfg.llamaBaseUrl}). Pastikan server lokal aktif.`
      );
    }

    const reader = res.body.getReader();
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
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) onChunk(delta);
        } catch {
          // Ignore partial SSE JSON
        }
      }
    }
    return;
  }

  const res = await fetch('/api/ai/draft-section', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      provider: cfg.provider === 'llama_cpp' ? 'llama_server' : cfg.provider,
      model: cfg.provider === 'claude' ? cfg.claudeModel : cfg.llamaModel,
      llamaBaseUrl: cfg.llamaBaseUrl,
    }),
  });

  if (!res.ok || !res.body) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || 'Gagal memulai pembuatan draf AI.');
  }

  const reader = res.body.getReader();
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
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        if (parsed.error) throw new Error(parsed.error);
        if (parsed.text) onChunk(parsed.text);
      } catch (e) {
        if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
          throw e;
        }
      }
    }
  }
}

export async function aiRefineText(params: {
  text?: string;
  mode: 'formalize' | 'paraphrase' | 'expand' | 'summarize' | 'grammar' | 'abstract';
  thesisTitle: string;
  sectionLabel: string;
  contextText?: string;
}): Promise<string> {
  const cfg = loadAiConfig();

  if (cfg.provider === 'llama_cpp' && isLocalBrowserTarget(cfg.llamaBaseUrl)) {
    const system =
      'Anda adalah editor naskah ilmiah perguruan tinggi Indonesia. Keluarkan hanya teks hasil suntingan yang rapi tanpa komentar pembuka.';
    const prompt = `Mode penyuntingan: ${params.mode}.
Judul Skripsi: ${params.thesisTitle}
Bagian: ${params.sectionLabel}
${params.contextText ? `Ringkasan:\n${params.contextText.slice(0, 3000)}\n` : ''}
${params.text ? `Teks Sumber:\n${params.text.slice(0, 6000)}` : ''}`;
    return callBrowserLlama({
      baseUrl: cfg.llamaBaseUrl,
      model: cfg.llamaModel,
      system,
      prompt,
    });
  }

  const res = await fetch('/api/ai/refine-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      provider: cfg.provider === 'llama_cpp' ? 'llama_server' : cfg.provider,
      model: cfg.provider === 'claude' ? cfg.claudeModel : cfg.llamaModel,
      llamaBaseUrl: cfg.llamaBaseUrl,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menyunting teks.');
  }
  return data.result || '';
}

export async function aiParseCitation(rawText: string): Promise<{
  sourceType: SourceType;
  authors: string;
  year: string;
  title: string;
  publisherOrJournal: string;
  volume: string;
  issue: string;
  pages: string;
  doiOrUrl: string;
}> {
  const cfg = loadAiConfig();

  if (cfg.provider === 'llama_cpp' && isLocalBrowserTarget(cfg.llamaBaseUrl)) {
    const system =
      'Ekstrak metadata referensi akademik menjadi HANYA objek JSON valid dengan key: sourceType (jurnal|buku|prosiding|skripsi_tesis|web), authors, year, title, publisherOrJournal, volume, issue, pages, doiOrUrl.';
    const raw = await callBrowserLlama({
      baseUrl: cfg.llamaBaseUrl,
      model: cfg.llamaModel,
      system,
      prompt: rawText,
    });
    return JSON.parse(stripJsonCodeFences(raw) || '{}');
  }

  const res = await fetch('/api/ai/parse-citation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rawText,
      provider: cfg.provider === 'llama_cpp' ? 'llama_server' : cfg.provider,
      model: cfg.provider === 'claude' ? cfg.claudeModel : cfg.llamaModel,
      llamaBaseUrl: cfg.llamaBaseUrl,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Gagal mengurai sitasi.');
  }
  return data.reference;
}
