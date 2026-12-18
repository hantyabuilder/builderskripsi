import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { aiParseCitation } from '../lib/aiClient';
import {
  formatBibliographyEntry,
  formatInTextCitation,
  SOURCE_TYPE_LABELS,
} from '../lib/thesisTemplates';
import {
  SCHEMA_LIMITS,
  type BibliographyRef,
  type CitationStyle,
  type SourceType,
  type Thesis,
} from '../types/thesis';
import type { ReferenceInput } from '../lib/thesisService';

interface ReferencesViewProps {
  thesis: Thesis;
  references: BibliographyRef[];
  onChangeCitationStyle: (style: CitationStyle) => Promise<void>;
  onAddReference: (input: ReferenceInput) => Promise<string>;
  onUpdateReference: (refId: string, input: ReferenceInput) => Promise<void>;
  onDeleteReference: (refId: string) => Promise<void>;
}

const EMPTY_REF: ReferenceInput = {
  sourceType: 'jurnal',
  authors: '',
  year: String(new Date().getFullYear()),
  title: '',
  publisherOrJournal: '',
  volume: '',
  issue: '',
  pages: '',
  doiOrUrl: '',
  notes: '',
};

export function ReferencesView({
  thesis,
  references,
  onChangeCitationStyle,
  onAddReference,
  onUpdateReference,
  onDeleteReference,
}: ReferencesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | SourceType>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ReferenceInput>(EMPTY_REF);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Smart Citation Parser
  const [rawPaste, setRawPaste] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const sortedRefs = useMemo(() => {
    const base =
      thesis.citationStyle === 'IEEE'
        ? references
        : [...references].sort((a, b) => a.authors.localeCompare(b.authors));

    return base.filter((r) => {
      if (filterType !== 'all' && r.sourceType !== filterType) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.authors.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.publisherOrJournal.toLowerCase().includes(q) ||
        r.year.includes(q)
      );
    });
  }, [references, thesis.citationStyle, filterType, searchQuery]);

  const handleParseCitation = async () => {
    if (rawPaste.trim().length < 5) {
      setParseError('Tempel teks sitasi, BibTeX, atau metadata jurnal terlebih dahulu.');
      return;
    }
    setParseError(null);
    setParsing(true);
    try {
      const r = await aiParseCitation(rawPaste.trim());
      if (r) {
        setForm({
          sourceType: r.sourceType || 'jurnal',
          authors: r.authors || '',
          year: r.year || String(new Date().getFullYear()),
          title: r.title || '',
          publisherOrJournal: r.publisherOrJournal || '',
          volume: r.volume || '',
          issue: r.issue || '',
          pages: r.pages || '',
          doiOrUrl: r.doiOrUrl || '',
          notes: '',
        });
        setShowForm(true);
        setEditingId(null);
        setRawPaste('');
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal mengekstrak metadata sitasi.');
    } finally {
      setParsing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.authors.trim() || !form.year.trim() || !form.title.trim()) {
      setFormError('Penulis, tahun terbit, dan judul sumber wajib diisi.');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateReference(editingId, form);
      } else {
        await onAddReference(form);
      }
      setForm(EMPTY_REF);
      setEditingId(null);
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan referensi.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback omitted
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-zinc-200">
          <div>
            <p className="text-xs font-medium text-zinc-500 mb-1">
              Manajer Bibliografi · {references.length} sumber tersimpan
            </p>
            <h1 className="font-display text-2xl font-semibold text-zinc-900">
              Daftar Pustaka &amp; Sitasi
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg">
              {(['APA7', 'IEEE', 'Chicago'] as CitationStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onChangeCitationStyle(style)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    thesis.citationStyle === style
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {style === 'APA7' ? 'APA 7th' : style}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setForm(EMPTY_REF);
                setEditingId(null);
                setShowForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Referensi</span>
            </button>
          </div>
        </div>

        {/* Smart AI Citation Parser */}
        <div className="p-4 rounded-xl border border-zinc-200 bg-white space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
            <Sparkles className="w-4 h-4 text-[#1E3A5F]" />
            <span>Impor Cepat dari Teks Sitasi / Google Scholar / DOI</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={rawPaste}
              onChange={(e) => setRawPaste(e.target.value)}
              placeholder="Tempel sitasi mentah (mis. Creswell, J. W. (2018). Research Design... atau tautan DOI)"
              className="flex-1 px-3.5 py-2 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
            />
            <button
              type="button"
              onClick={handleParseCitation}
              disabled={parsing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#1E3A5F] bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {parsing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{parsing ? 'Mengekstrak...' : 'Ekstrak Otomatis'}</span>
            </button>
          </div>
          {parseError && (
            <p className="text-xs text-red-700">{parseError}</p>
          )}
        </div>

        {/* Add / Edit Reference Form */}
        {showForm && (
          <form
            onSubmit={handleSave}
            className="p-6 rounded-xl border border-zinc-200 bg-white space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h2 className="text-sm font-semibold text-zinc-900">
                {editingId ? 'Sunting Sumber Referensi' : 'Tambah Sumber Referensi Baru'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
                className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Jenis Sumber
                </label>
                <select
                  value={form.sourceType}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, sourceType: e.target.value as SourceType }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                >
                  {(Object.keys(SOURCE_TYPE_LABELS) as SourceType[]).map((st) => (
                    <option key={st} value={st}>
                      {SOURCE_TYPE_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Penulis <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.REF_AUTHORS_MAX}
                  value={form.authors}
                  onChange={(e) => setForm((f) => ({ ...f, authors: e.target.value }))}
                  placeholder="Sugiyono / Davis, F. D."
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Tahun <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.REF_YEAR_MAX}
                  value={form.year}
                  onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Judul Artikel / Buku <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.REF_TITLE_MAX}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div className="grid sm:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Nama Jurnal / Penerbit
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.REF_PUBLISHER_MAX}
                  value={form.publisherOrJournal}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, publisherOrJournal: e.target.value }))
                  }
                  placeholder="MIS Quarterly / Alfabeta"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Vol / Edisi
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.REF_VOL_ISSUE_MAX}
                  value={form.volume}
                  onChange={(e) => setForm((f) => ({ ...f, volume: e.target.value }))}
                  placeholder="14"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Nomor / Halaman
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.REF_PAGES_MAX}
                  value={form.pages}
                  onChange={(e) => setForm((f) => ({ ...f, pages: e.target.value }))}
                  placeholder="112-128"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F] tabular-nums"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  DOI atau URL
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.REF_URL_MAX}
                  value={form.doiOrUrl}
                  onChange={(e) => setForm((f) => ({ ...f, doiOrUrl: e.target.value }))}
                  placeholder="https://doi.org/..."
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Catatan Pribadi / Temuan Utama
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.REF_NOTES_MAX}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Ringkasan variabel atau temuan relevan untuk Bab II"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            {formError && <p className="text-xs text-red-700">{formError}</p>}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{editingId ? 'Simpan Perubahan' : 'Simpan Referensi'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                filterType === 'all'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Semua
            </button>
            {(Object.keys(SOURCE_TYPE_LABELS) as SourceType[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterType(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  filterType === st
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {SOURCE_TYPE_LABELS[st].split(' ')[0]}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari penulis, judul, tahun..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>
        </div>

        {/* Reference List */}
        {sortedRefs.length === 0 ? (
          <div className="p-12 text-center bg-white border border-zinc-200 rounded-xl">
            <p className="text-sm font-medium text-zinc-900 mb-1">
              {references.length === 0
                ? 'Daftar pustaka masih kosong'
                : 'Tidak ada referensi yang cocok dengan filter'}
            </p>
            <p className="text-xs text-zinc-500 mb-4">
              Tambahkan jurnal, buku, atau tempel sitasi mentah di atas untuk mulai menyusun daftar
              pustaka otomatis.
            </p>
            {references.length === 0 && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors cursor-pointer"
              >
                Tambah Sumber Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-200">
            {sortedRefs.map((ref, idx) => {
              const formattedBib = formatBibliographyEntry(
                ref,
                thesis.citationStyle,
                idx + 1
              );
              const inText = formatInTextCitation(ref, thesis.citationStyle, idx + 1);
              return (
                <div key={ref.id} className="p-5 hover:bg-zinc-50/70 transition-colors">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex-1 min-w-[260px] space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-zinc-500">
                        <span className="font-medium text-zinc-700">
                          {SOURCE_TYPE_LABELS[ref.sourceType]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#1E3A5F]">{inText}</span>
                      </div>
                      <p className="text-sm font-serif text-zinc-900 leading-relaxed">
                        {formattedBib}
                      </p>
                      {ref.notes && (
                        <p className="text-xs text-zinc-600 pt-1">
                          Catatan: {ref.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(`in_${ref.id}`, inText)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-md transition-colors cursor-pointer"
                      >
                        {copiedId === `in_${ref.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Salin Sitasi</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(`bib_${ref.id}`, formattedBib)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-md transition-colors cursor-pointer"
                      >
                        {copiedId === `bib_${ref.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Salin Entri</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(ref.id);
                          setForm({
                            sourceType: ref.sourceType,
                            authors: ref.authors,
                            year: ref.year,
                            title: ref.title,
                            publisherOrJournal: ref.publisherOrJournal,
                            volume: ref.volume,
                            issue: ref.issue,
                            pages: ref.pages,
                            doiOrUrl: ref.doiOrUrl,
                            notes: ref.notes,
                          });
                          setShowForm(true);
                        }}
                        title="Sunting referensi"
                        className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-md hover:bg-zinc-100 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteReference(ref.id)}
                        title="Hapus referensi"
                        className="p-1.5 text-zinc-400 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
