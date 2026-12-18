import { useEffect, useState } from 'react';
import { Check, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { aiRefineText } from '../lib/aiClient';
import { METHODOLOGY_LABELS, THESIS_STATUS_LABELS } from '../lib/thesisTemplates';
import {
  SCHEMA_LIMITS,
  type ChapterSection,
  type CitationStyle,
  type Methodology,
  type Thesis,
  type ThesisStatus,
} from '../types/thesis';

interface CoverAbstractEditorProps {
  thesis: Thesis;
  chapters: ChapterSection[];
  canDelete: boolean;
  onSaveMetadata: (
    updates: Partial<
      Pick<
        Thesis,
        | 'title'
        | 'subtitle'
        | 'authorName'
        | 'nim'
        | 'programStudi'
        | 'fakultas'
        | 'universitas'
        | 'year'
        | 'supervisor1'
        | 'supervisor2'
        | 'methodology'
        | 'citationStyle'
        | 'status'
        | 'abstractId'
        | 'abstractEn'
        | 'abstractKeywords'
      >
    >
  ) => Promise<void>;
  onDeleteThesis: () => Promise<void>;
}

export function CoverAbstractEditor({
  thesis,
  chapters,
  canDelete,
  onSaveMetadata,
  onDeleteThesis,
}: CoverAbstractEditorProps) {
  const [title, setTitle] = useState(thesis.title);
  const [subtitle, setSubtitle] = useState(thesis.subtitle);
  const [authorName, setAuthorName] = useState(thesis.authorName);
  const [nim, setNim] = useState(thesis.nim);
  const [programStudi, setProgramStudi] = useState(thesis.programStudi);
  const [fakultas, setFakultas] = useState(thesis.fakultas);
  const [universitas, setUniversitas] = useState(thesis.universitas);
  const [year, setYear] = useState(thesis.year);
  const [supervisor1, setSupervisor1] = useState(thesis.supervisor1);
  const [supervisor2, setSupervisor2] = useState(thesis.supervisor2);
  const [methodology, setMethodology] = useState<Methodology>(thesis.methodology);
  const [citationStyle, setCitationStyle] = useState<CitationStyle>(thesis.citationStyle);
  const [status, setStatus] = useState<ThesisStatus>(thesis.status);
  const [abstractId, setAbstractId] = useState(thesis.abstractId);
  const [abstractEn, setAbstractEn] = useState(thesis.abstractEn);
  const [keywordsText, setKeywordsText] = useState(thesis.abstractKeywords.join(', '));

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [generatingAbstract, setGeneratingAbstract] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setTitle(thesis.title);
    setSubtitle(thesis.subtitle);
    setAuthorName(thesis.authorName);
    setNim(thesis.nim);
    setProgramStudi(thesis.programStudi);
    setFakultas(thesis.fakultas);
    setUniversitas(thesis.universitas);
    setYear(thesis.year);
    setSupervisor1(thesis.supervisor1);
    setSupervisor2(thesis.supervisor2);
    setMethodology(thesis.methodology);
    setCitationStyle(thesis.citationStyle);
    setStatus(thesis.status);
    setAbstractId(thesis.abstractId);
    setAbstractEn(thesis.abstractEn);
    setKeywordsText(thesis.abstractKeywords.join(', '));
    setConfirmDelete(false);
  }, [thesis.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !authorName.trim()) {
      setErrorMsg('Judul skripsi dan nama mahasiswa wajib diisi.');
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const keywords = keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, SCHEMA_LIMITS.KEYWORDS_MAX_COUNT);

      await onSaveMetadata({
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
        status,
        abstractId,
        abstractEn,
        abstractKeywords: keywords,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan identitas skripsi.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAbstract = async () => {
    setErrorMsg(null);
    setGeneratingAbstract(true);
    try {
      const summary = chapters
        .filter((c) => c.content.trim().length > 0)
        .slice(0, 8)
        .map((c) => `${c.sectionCode} ${c.sectionTitle}: ${c.content.slice(0, 450)}`)
        .join('\n\n');

      const result = await aiRefineText({
        mode: 'abstract',
        thesisTitle: title,
        sectionLabel: 'Abstrak Bahasa Indonesia',
        contextText: summary || `Metodologi: ${methodology}. Prodi: ${programStudi}`,
      });
      if (result) {
        setAbstractId(result);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghasilkan abstrak.');
    } finally {
      setGeneratingAbstract(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await onDeleteThesis();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <div className="mb-6 pb-5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-zinc-500 mb-1">
            Bagian Awal Naskah · Halaman Judul &amp; Abstrak
          </p>
          <h2 className="font-display text-2xl font-semibold text-zinc-900">
            Identitas Skripsi &amp; Abstrak
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <Check className="w-4 h-4" />
              Tersimpan
            </span>
          )}
          <button
            type="submit"
            form="cover-abstract-form"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      <form id="cover-abstract-form" onSubmit={handleSave} className="space-y-8">
        {/* Identitas Naskah */}
        <section className="space-y-4">
          <h3 className="text-sm font-semibold text-zinc-900">01. Halaman Sampul &amp; Metadata</h3>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Judul Lengkap Skripsi
            </label>
            <textarea
              rows={2}
              required
              maxLength={SCHEMA_LIMITS.THESIS_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Subjudul (Opsional)
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.THESIS_SUBTITLE_MAX}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Contoh: Studi Kasus pada Sektor Perbankan Syariah"
              className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Tahap Penyusunan
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ThesisStatus)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              >
                {(Object.keys(THESIS_STATUS_LABELS) as ThesisStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {THESIS_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Metodologi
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
                Gaya Sitasi
              </label>
              <select
                value={citationStyle}
                onChange={(e) => setCitationStyle(e.target.value as CitationStyle)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              >
                <option value="APA7">APA 7th Edition</option>
                <option value="IEEE">IEEE</option>
                <option value="Chicago">Chicago Author-Date</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Nama Mahasiswa
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.AUTHOR_NAME_MAX}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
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
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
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
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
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
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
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
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Dosen Pembimbing I
              </label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.SUPERVISOR_MAX}
                value={supervisor1}
                onChange={(e) => setSupervisor1(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Dosen Pembimbing II
              </label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.SUPERVISOR_MAX}
                value={supervisor2}
                onChange={(e) => setSupervisor2(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Tahun
              </label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.YEAR_MAX}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F] tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Abstrak */}
        <section className="pt-6 border-t border-zinc-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-zinc-900">
              02. Abstrak &amp; Kata Kunci
            </h3>
            <button
              type="button"
              onClick={handleGenerateAbstract}
              disabled={generatingAbstract}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {generatingAbstract ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {generatingAbstract ? 'Menyusun Abstrak...' : 'Buat Draf Abstrak dari Naskah'}
              </span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Abstrak (Bahasa Indonesia)
            </label>
            <textarea
              rows={6}
              maxLength={SCHEMA_LIMITS.ABSTRACT_MAX}
              value={abstractId}
              onChange={(e) => setAbstractId(e.target.value)}
              placeholder="Ringkasan 150–250 kata mencakup latar belakang singkat, tujuan penelitian, metode, temuan utama, dan implikasi..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg leading-relaxed focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Abstract (Bahasa Inggris — Opsional)
            </label>
            <textarea
              rows={5}
              maxLength={SCHEMA_LIMITS.ABSTRACT_MAX}
              value={abstractEn}
              onChange={(e) => setAbstractEn(e.target.value)}
              placeholder="English translation of the thesis abstract..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg leading-relaxed focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Kata Kunci (pisahkan dengan koma, maksimal 10 kata kunci)
            </label>
            <input
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="Contoh: literasi keuangan, UMKM, pembayaran digital, kinerja usaha"
              className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>
        </section>

        {/* Danger zone */}
        {canDelete && (
          <section className="pt-6 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-zinc-900">Hapus Proyek Skripsi Ini</p>
              <p className="text-xs text-zinc-500">
                Menghapus seluruh bab, daftar pustaka, dan catatan bimbingan secara permanen.
              </p>
            </div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 bg-white hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Skripsi</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDeleteConfirm}
                  disabled={deleting}
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                </button>
              </div>
            )}
          </section>
        )}
      </form>
    </div>
  );
}
