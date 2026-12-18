import { useEffect, useState } from 'react';
import { Check, Cpu, Globe, Loader2, Server, X } from 'lucide-react';
import {
  fetchServerProviderStatus,
  loadAiConfig,
  saveAiConfig,
  testLlamaConnection,
  type AiProviderConfig,
  type AiProviderId,
  type ProviderStatusResponse,
} from '../lib/aiClient';

interface AiProviderModalProps {
  onClose: () => void;
  onSaved: (config: AiProviderConfig) => void;
}

const CLAUDE_MODELS = [
  { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
  { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet' },
  { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku' },
];

export function AiProviderModal({ onClose, onSaved }: AiProviderModalProps) {
  const [config, setConfig] = useState<AiProviderConfig>(() => loadAiConfig());
  const [serverStatus, setServerStatus] = useState<ProviderStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [testingLlama, setTestingLlama] = useState(false);
  const [llamaTestResult, setLlamaTestResult] = useState<{
    ok: boolean;
    models: string[];
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchServerProviderStatus()
      .then((res) => {
        if (active) setServerStatus(res);
      })
      .catch(() => {
        // Ignore network error
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTestLlama = async () => {
    setTestingLlama(true);
    try {
      const res = await testLlamaConnection(config.llamaBaseUrl);
      setLlamaTestResult(res);
      if (res.ok && res.models.length > 0 && config.llamaModel === 'local-model') {
        setConfig((c) => ({ ...c, llamaModel: res.models[0] }));
      }
    } finally {
      setTestingLlama(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveAiConfig(config);
    onSaved(config);
    onClose();
  };

  const selectProvider = (provider: AiProviderId) => {
    setConfig((prev) => ({ ...prev, provider }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/45 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-zinc-900">
              Koneksi Model AI (Online &amp; Lokal)
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Pilih mesin AI yang digunakan untuk menyusun judul, draf bab, parafrase, dan sitasi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan AI"
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          {/* 1. Google Gemini (Online) */}
          <div
            onClick={() => selectProvider('gemini')}
            className={`p-4 rounded-xl border transition-colors cursor-pointer ${
              config.provider === 'gemini'
                ? 'border-[#1E3A5F] bg-zinc-50 ring-1 ring-[#1E3A5F]'
                : 'border-zinc-200 bg-white hover:border-zinc-300'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <Globe className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    Google Gemini (Online)
                  </p>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Cepat, mendukung streaming dan ekstraksi struktur JSON riset secara langsung.
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-1.5">
                    Status:{' '}
                    {loadingStatus
                      ? 'Memeriksa...'
                      : serverStatus?.gemini.configured
                      ? `Terhubung (${serverStatus.gemini.model})`
                      : 'Atur GEMINI_API_KEY di Settings > Secrets'}
                  </p>
                </div>
              </div>
              {config.provider === 'gemini' && (
                <Check className="w-4 h-4 text-[#1E3A5F] shrink-0 mt-0.5" />
              )}
            </div>
          </div>

          {/* 2. Anthropic Claude (Online) */}
          <div
            onClick={() => selectProvider('claude')}
            className={`p-4 rounded-xl border transition-colors cursor-pointer space-y-3 ${
              config.provider === 'claude'
                ? 'border-[#1E3A5F] bg-zinc-50 ring-1 ring-[#1E3A5F]'
                : 'border-zinc-200 bg-white hover:border-zinc-300'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <Server className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    Anthropic Claude (Online)
                  </p>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Unggul untuk penulisan esai panjang, kohesi paragraf akademik, dan penyuntingan
                    halus.
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-1.5">
                    Status:{' '}
                    {loadingStatus
                      ? 'Memeriksa...'
                      : serverStatus?.claude.configured
                      ? 'Kunci server terdeteksi (Siap digunakan)'
                      : 'Tambahkan ANTHROPIC_API_KEY di panel Settings > Secrets'}
                  </p>
                </div>
              </div>
              {config.provider === 'claude' && (
                <Check className="w-4 h-4 text-[#1E3A5F] shrink-0 mt-0.5" />
              )}
            </div>

            {config.provider === 'claude' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="pt-2 border-t border-zinc-200 space-y-2"
              >
                <label className="block text-xs font-medium text-zinc-700">
                  Pilih Model Claude
                </label>
                <select
                  value={config.claudeModel}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, claudeModel: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                >
                  {CLAUDE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.id})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 3. Local AI / llama.cpp */}
          <div
            onClick={() => selectProvider('llama_cpp')}
            className={`p-4 rounded-xl border transition-colors cursor-pointer space-y-3 ${
              config.provider === 'llama_cpp'
                ? 'border-[#1E3A5F] bg-zinc-50 ring-1 ring-[#1E3A5F]'
                : 'border-zinc-200 bg-white hover:border-zinc-300'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <Cpu className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    llama.cpp / AI Lokal (OpenAI-Compatible)
                  </p>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Jalankan model GGUF di perangkat sendiri (privasi penuh &amp; tanpa kuota cloud).
                  </p>
                </div>
              </div>
              {config.provider === 'llama_cpp' && (
                <Check className="w-4 h-4 text-[#1E3A5F] shrink-0 mt-0.5" />
              )}
            </div>

            {config.provider === 'llama_cpp' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="pt-3 border-t border-zinc-200 space-y-3"
              >
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Alamat Endpoint Lokal / Tunnel
                    </label>
                    <input
                      type="url"
                      value={config.llamaBaseUrl}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, llamaBaseUrl: e.target.value }))
                      }
                      placeholder="http://localhost:8080"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-lg font-mono focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Nama Model
                    </label>
                    <input
                      type="text"
                      value={config.llamaModel}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, llamaModel: e.target.value }))
                      }
                      placeholder="local-model"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-lg font-mono focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="text-[11px] font-mono text-zinc-600 bg-white border border-zinc-200 px-2 py-1 rounded">
                    llama-server -m model.gguf --port 8080 --host 127.0.0.1
                  </code>
                  <button
                    type="button"
                    onClick={handleTestLlama}
                    disabled={testingLlama}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
                  >
                    {testingLlama && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>Uji Koneksi</span>
                  </button>
                </div>

                {llamaTestResult && (
                  <div
                    className={`p-2.5 rounded-lg border text-xs ${
                      llamaTestResult.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <p>{llamaTestResult.message}</p>
                    {llamaTestResult.models.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {llamaTestResult.models.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setConfig((c) => ({ ...c, llamaModel: m }))}
                            className="px-2 py-0.5 text-[11px] font-mono bg-white border border-emerald-300 rounded hover:bg-emerald-100 cursor-pointer"
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-zinc-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors cursor-pointer"
            >
              Gunakan Provider Ini
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
