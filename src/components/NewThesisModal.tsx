import { useState } from 'react';
import { Check, Lightbulb, Loader2, X } from 'lucide-react';
import { aiBrainstormTitles } from '../lib/aiClient';
import { METHODOLOGY_LABELS } from '../lib/thesisTemplates';
import {
  SCHEMA_LIMITS,
  type BrainstormProposal,
  type CitationStyle,
  type Methodology,
} from '../types/thesis';
import type { CreateThesisInput } from '../lib/thesisService';

interface NewThesisModalProps {
  defaultAuthorName: string;
  onClose: () => void;
  onCreate: (input: CreateThesisInput) => Promise<void>;
}

export function NewThesisModal({
  defaultAuthorName,
  onClose,
  onCreate,
}: NewThesisModalProps) {
  // Brainstorm AI state
  const [topic, setTopic] = useState('');
  const [researchObject, setResearchObject] = useState('');
  const [proposals, setProposals] = useState<BrainstormProposal[]>([]);
  const [selectedProposalIdx, setSelectedProposalIdx] = useState<number | null>(null);
  const [brainstorming, setBrainstorming] = useState(false);
  const [brainstormError, setBrainstormError] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [authorName, setAuthorName] = useState(defaultAuthorName || '');
  const [nim, setNim] = useState('');
  const [programStudi, setProgramStudi] = useState('');
  const [fakultas, setFakultas] = useState('');
  const [universitas, setUniversitas] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [supervisor1, setSupervisor1] = useState('');
  const [supervisor2, setSupervisor2] = useState('');
  const [methodology, setMethodology] = useState<Methodology>('kuantitatif');
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('APA7');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleBrainstorm = async () => {
    if (topic.trim().length < 3) {
      setBrainstormError('Masukkan topik atau minat kajian minimal 3 karakter.');
      return;
    }
    setBrainstormError(null);
    setBrainstorming(true);
    try {
      const list = await aiBrainstormTitles({
        topic: topic.trim(),
        prodi: programStudi.trim(),
        methodology,
        researchObject: researchObject.trim(),
      });
      setProposals(list);
      setSelectedProposalIdx(null);
    } catch (err) {
      setBrainstormError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi asisten judul.'
      );
    } finally {
      setBrainstorming(false);
    }
  };

  const applyProposal = (idx: number) => {
    const p = proposals[idx];
    if (!p) return;
    setSelectedProposalIdx(idx);
    setTitle(p.title);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul skripsi wajib diisi.');
      return;
    }
    if (!authorName.trim()) {
      setFormError('Nama mahasiswa wajib diisi.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const chosen = selectedProposalIdx !== null ? proposals[selectedProposalIdx] : null;
      await onCreate({
        title,
        subtitle,
        authorName,
        nim,
        programStudi,
        fakultas,
        universitas,
        year,
        supervisor1,
        supervisor2,
        methodology,
        citationStyle,
        initialProblemStatements: chosen?.problemStatement,
        initialObjective: chosen?.objective,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal membuat proyek skripsi baru.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/45 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-zinc-900">
              Buat Proyek Skripsi Baru
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Kerangka Bab I–V otomatis dibuat menyesuaikan pendekatan metodologi pilihan Anda.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* AI Brainstorm Helper */}
          <div className="p-4 rounded-lg border border-zinc-200 bg-zinc-50 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <Lightbulb className="w-4 h-4 text-[#1E3A5F]" />
              <span>Generator Judul &amp; Rumusan Masalah (Opsional)</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Topik/isu riset (mis. adopsi QRIS pada UMKM)"
                className="px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              />
              <input
                type="text"
                value={researchObject}
                onChange={(e) => setResearchObject(e.target.value)}
                placeholder="Objek/lokasi (mis. Kota Bandung, Siswa SMA)"
                className="px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500">
                Memakai Program Studi &amp; Metodologi yang dipilih di bawah sebagai konteks.
              </p>
              <button
                type="button"
                onClick={handleBrainstorm}
                disabled={brainstorming}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
              >
                {brainstorming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{brainstorming ? 'Merumuskan Judul...' : 'Cari Rekomendasi Judul'}</span>
              </button>
            </div>

            {brainstormError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {brainstormError}
              </p>
            )}

            {proposals.length > 0 && (
              <div className="space-y-2 pt-2">
                {proposals.map((p, idx) => {
                  const active = selectedProposalIdx === idx;
                  return (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => applyProposal(idx)}
                      className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1E3A5F] bg-white ring-1 ring-[#1E3A5F]'
                          : 'border-zinc-200 bg-white hover:border-zinc-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium text-zinc-900 leading-snug">{p.title}</p>
                        {active && (
                          <Check className="w-4 h-4 text-[#1E3A5F] shrink-0 mt-0.5" />
                        )}
                      </div>
                      <p className="text-xs text-zinc-600 mt-1.5">
                        Tujuan: {p.objective}
                      </p>
                      <p className="text-xs text-zinc-500 mt-1">
                        Catatan Metode: {p.methodNote}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Core Thesis Metadata */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Judul Skripsi <span className="text-red-600">*</span>
              </label>
              <textarea
                rows={2}
                required
                maxLength={SCHEMA_LIMITS.THESIS_TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Pengaruh Literasi Keuangan Digital terhadap Kinerja UMKM Sektor Kuliner di Kota Bandung"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Metodologi Penelitian
                </label>
                <select
                  value={methodology}
                  onChange={(e) => setMethodology(e.target.value as Methodology)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                >
                  {(Object.keys(METHODOLOGY_LABELS) as Methodology[]).map((m) => (
                    <option key={m} value={m}>
                      {METHODOLOGY_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Gaya Sitasi &amp; Daftar Pustaka
                </label>
                <select
                  value={citationStyle}
                  onChange={(e) => setCitationStyle(e.target.value as CitationStyle)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                >
                  <option value="APA7">APA 7th Edition (Penulis, Tahun)</option>
                  <option value="IEEE">IEEE ([1], [2])</option>
                  <option value="Chicago">Chicago Author-Date</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Nama Mahasiswa <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.AUTHOR_NAME_MAX}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  NIM / NPM
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.NIM_MAX}
                  value={nim}
                  onChange={(e) => setNim(e.target.value)}
                  placeholder="Contoh: 2104110045"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Program Studi
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.PRODI_MAX}
                  value={programStudi}
                  onChange={(e) => setProgramStudi(e.target.value)}
                  placeholder="Sistem Informasi"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Fakultas
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.FAKULTAS_MAX}
                  value={fakultas}
                  onChange={(e) => setFakultas(e.target.value)}
                  placeholder="Ilmu Komputer"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Universitas
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.UNIVERSITAS_MAX}
                  value={universitas}
                  onChange={(e) => setUniversitas(e.target.value)}
                  placeholder="Universitas Indonesia"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Pembimbing I
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.SUPERVISOR_MAX}
                  value={supervisor1}
                  onChange={(e) => setSupervisor1(e.target.value)}
                  placeholder="Dr. Budi Santoso, M.Kom."
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Pembimbing II
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.SUPERVISOR_MAX}
                  value={supervisor2}
                  onChange={(e) => setSupervisor2(e.target.value)}
                  placeholder="Opsional"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Tahun Penyusunan
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.YEAR_MAX}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F] tabular-nums"
                />
              </div>
            </div>
          </div>

          {formError && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="pt-4 border-t border-zinc-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-700 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Membuat Kerangka...' : 'Buat Skripsi & Kerangka Bab'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
