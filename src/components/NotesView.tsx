import { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Circle, Loader2, Plus, Trash2 } from 'lucide-react';
import {
  SCHEMA_LIMITS,
  type AdvisorNote,
  type ChapterSection,
  type NoteSource,
} from '../types/thesis';

interface NotesViewProps {
  chapters: ChapterSection[];
  notes: AdvisorNote[];
  onAddNote: (input: {
    chapterId: string;
    chapterLabel: string;
    source: NoteSource;
    content: string;
  }) => Promise<string>;
  onToggleResolved: (noteId: string, resolved: boolean) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onJumpToChapter: (chapterId: string) => void;
}

const SOURCE_LABELS: Record<NoteSource, string> = {
  dosen_pembimbing: 'Revisi Dosen Pembimbing',
  catatan_pribadi: 'Catatan Riset Pribadi',
  revisi_sidang: 'Catatan Penguji / Sidang',
};

export function NotesView({
  chapters,
  notes,
  onAddNote,
  onToggleResolved,
  onDeleteNote,
  onJumpToChapter,
}: NotesViewProps) {
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [chapterId, setChapterId] = useState('');
  const [source, setSource] = useState<NoteSource>('dosen_pembimbing');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (filter === 'open') return !n.resolved;
      if (filter === 'resolved') return n.resolved;
      return true;
    });
  }, [notes, filter]);

  const openCount = notes.filter((n) => !n.resolved).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);
    try {
      const selectedChapter = chapters.find((c) => c.id === chapterId);
      const chapterLabel = selectedChapter
        ? `${selectedChapter.sectionCode} ${selectedChapter.sectionTitle}`
        : 'Umum / Seluruh Naskah';
      await onAddNote({
        chapterId: selectedChapter ? selectedChapter.id : '',
        chapterLabel,
        source,
        content: content.trim(),
      });
      setContent('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-zinc-200">
          <div>
            <p className="text-xs font-medium text-zinc-500 mb-1 tabular-nums">
              Pelacak Revisi · {openCount} catatan belum selesai
            </p>
            <h1 className="font-display text-2xl font-semibold text-zinc-900">
              Catatan Bimbingan &amp; Revisi
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setFilter('open')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                filter === 'open'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Terbuka
            </button>
            <button
              type="button"
              onClick={() => setFilter('resolved')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                filter === 'resolved'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Selesai
            </button>
          </div>
        </div>

        {/* Add Note Form */}
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-xl border border-zinc-200 bg-white space-y-4"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Sumber Catatan
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as NoteSource)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              >
                {(Object.keys(SOURCE_LABELS) as NoteSource[]).map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Terkait Sub-Bab
              </label>
              <select
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
              >
                <option value="">Umum / Seluruh Naskah</option>
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.sectionCode} {ch.sectionTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <textarea
              rows={3}
              required
              maxLength={SCHEMA_LIMITS.NOTE_CONTENT_MAX}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tuliskan arahan revisi dosen pembimbing atau pengingat teknis..."
              className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>Simpan Catatan</span>
            </button>
          </div>
        </form>

        {/* Notes List */}
        {filteredNotes.length === 0 ? (
          <div className="p-12 text-center bg-white border border-zinc-200 rounded-xl">
            <p className="text-sm font-medium text-zinc-900 mb-1">
              Belum ada catatan bimbingan
            </p>
            <p className="text-xs text-zinc-500">
              Catat masukan pembimbing atau daftar revisi agar proses perbaikan bab tetap terpantau.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-200">
            {filteredNotes.map((note) => (
              <div
                key={note.id}
                className={`p-5 flex items-start justify-between gap-4 ${
                  note.resolved ? 'bg-zinc-50/70' : ''
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleResolved(note.id, !note.resolved)}
                    aria-label={note.resolved ? 'Tandai belum selesai' : 'Tandai selesai'}
                    className="mt-0.5 text-zinc-400 hover:text-[#1E3A5F] transition-colors shrink-0 cursor-pointer"
                  >
                    {note.resolved ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <span className="font-medium text-zinc-700">
                        {SOURCE_LABELS[note.source]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{note.chapterLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className={note.resolved ? 'text-emerald-700' : 'text-amber-700'}>
                        {note.resolved ? 'Selesai' : 'Terbuka'}
                      </span>
                    </div>
                    <p
                      className={`text-sm leading-relaxed whitespace-pre-wrap ${
                        note.resolved ? 'text-zinc-500 line-through' : 'text-zinc-900'
                      }`}
                    >
                      {note.content}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {note.chapterId && (
                    <button
                      type="button"
                      onClick={() => onJumpToChapter(note.chapterId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-zinc-100 rounded-md transition-colors cursor-pointer"
                    >
                      <span>Buka Bab</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    title="Hapus catatan"
                    className="p-1.5 text-zinc-400 hover:text-red-700 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
