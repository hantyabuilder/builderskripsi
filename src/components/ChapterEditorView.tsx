import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  FilePlus2,
  Heading2,
  Lightbulb,
  List,
  ListOrdered,
  Loader2,
  LogOut,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Quote,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  aiBrainstormTitles,
  aiDraftSectionStream,
  aiRefineText,
  getProviderDisplayLabel,
  loadAiConfig,
  type AiProviderConfig,
} from '../lib/aiClient';
import {
  BAB_TITLES,
  CHAPTER_STATUS_LABELS,
  countWords,
  formatInTextCitation,
  toRoman,
} from '../lib/thesisTemplates';
import { AiProviderModal } from './AiProviderModal';
import { CoverAbstractEditor } from './CoverAbstractEditor';
import type {
  BibliographyRef,
  BrainstormProposal,
  ChapterSection,
  ChapterStatus,
  Thesis,
} from '../types/thesis';

interface ChapterEditorViewProps {
  isSignedIn: boolean;
  userEmail: string;
  userName: string;
  authError: string | null;
  theses: Thesis[];
  activeThesis: Thesis;
  chapters: ChapterSection[];
  references: BibliographyRef[];
  activeChapterId: string | null;
  onSelectThesis: (thesisId: string) => void;
  onOpenNewThesisModal: () => void;
  onSelectChapter: (chapterId: string | null) => void;
  onSaveChapterContent: (
    chapterId: string,
    content: string,
    status: ChapterStatus
  ) => Promise<void>;
  onUpdateChapterMeta: (
    chapterId: string,
    updates: {
      sectionCode?: string;
      sectionTitle?: string;
      targetWords?: number;
      status?: ChapterStatus;
    }
  ) => Promise<void>;
  onAddChapter: (input: {
    babNumber: number;
    babTitle: string;
    sectionCode: string;
    sectionTitle: string;
    orderIndex: number;
  }) => Promise<string>;
  onDeleteChapter: (chapterId: string) => Promise<void>;
  onSaveThesisMetadata: (updates: Partial<Thesis>) => Promise<void>;
  onDeleteThesis: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ChapterEditorView({
  isSignedIn,
  userEmail,
  userName,
  authError,
  theses,
  activeThesis,
  chapters,
  references,
  activeChapterId,
  onSelectThesis,
  onOpenNewThesisModal,
  onSelectChapter,
  onSaveChapterContent,
  onUpdateChapterMeta,
  onAddChapter,
  onDeleteChapter,
  onSaveThesisMetadata,
  onDeleteThesis,
  onSignIn,
  onSignOut,
}: ChapterEditorViewProps) {
  const [expandedBabs, setExpandedBabs] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
    5: true,
    6: true,
  });

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === activeChapterId) || null,
    [chapters, activeChapterId]
  );

  const [draftContent, setDraftContent] = useState('');
  const [draftStatus, setDraftStatus] = useState<ChapterStatus>('belum_mulai');
  const [draftTitle, setDraftTitle] = useState('');
  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const [useSerifEditor, setUseSerifEditor] = useState(true);
  const [showCitePicker, setShowCitePicker] = useState(false);
  const [confirmDeleteSub, setConfirmDeleteSub] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastSavedRef = useRef<{ id: string; content: string; status: ChapterStatus }>({
    id: '',
    content: '',
    status: 'belum_mulai',
  });

  // Add Sub-Bab inline state
  const [addingBab, setAddingBab] = useState<number | null>(null);
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubTitle, setNewSubTitle] = useState('');

  // Right AI panel state (2 tabs: 'draft' | 'title')
  const [showAiPanel, setShowAiPanel] = useState(true);
  const [aiPanelTab, setAiPanelTab] = useState<'draft' | 'title'>('draft');
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(() => loadAiConfig());
  const [showProviderModal, setShowProviderModal] = useState(false);
  const [aiGuidance, setAiGuidance] = useState('');
  const [streamingDraft, setStreamingDraft] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [refineResult, setRefineResult] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [activeRefineLabel, setActiveRefineLabel] = useState('');

  // Inline AI Title Brainstormer state
  const [ideaTopic, setIdeaTopic] = useState('');
  const [ideaObject, setIdeaObject] = useState('');
  const [ideaProposals, setIdeaProposals] = useState<BrainstormProposal[]>([]);
  const [brainstorming, setBrainstorming] = useState(false);
  const [appliedIdeaIdx, setAppliedIdeaIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!activeChapter) {
      setDraftContent('');
      setDraftTitle('');
      setSaveState('saved');
      setConfirmDeleteSub(false);
      return;
    }
    setDraftContent(activeChapter.content);
    setDraftStatus(activeChapter.status);
    setDraftTitle(activeChapter.sectionTitle);
    lastSavedRef.current = {
      id: activeChapter.id,
      content: activeChapter.content,
      status: activeChapter.status,
    };
    setSaveState('saved');
    setConfirmDeleteSub(false);
    setStreamingDraft('');
    setRefineResult('');
    setAiError(null);
  }, [activeChapter?.id]);

  // Debounced auto-save (>= 1200ms) skipping no-op writes
  useEffect(() => {
    if (!activeChapter) return;
    if (
      lastSavedRef.current.id === activeChapter.id &&
      lastSavedRef.current.content === draftContent &&
      lastSavedRef.current.status === draftStatus
    ) {
      return;
    }
    setSaveState('dirty');
    const timer = setTimeout(async () => {
      setSaveState('saving');
      try {
        await onSaveChapterContent(activeChapter.id, draftContent, draftStatus);
        lastSavedRef.current = {
          id: activeChapter.id,
          content: draftContent,
          status: draftStatus,
        };
        setSaveState('saved');
      } catch {
        setSaveState('dirty');
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [draftContent, draftStatus, activeChapter?.id]);

  const handleManualSave = async () => {
    if (!activeChapter) return;
    setSaveState('saving');
    try {
      await onSaveChapterContent(activeChapter.id, draftContent, draftStatus);
      if (draftTitle.trim() && draftTitle.trim() !== activeChapter.sectionTitle) {
        await onUpdateChapterMeta(activeChapter.id, { sectionTitle: draftTitle.trim() });
      }
      lastSavedRef.current = {
        id: activeChapter.id,
        content: draftContent,
        status: draftStatus,
      };
      setSaveState('saved');
    } catch {
      setSaveState('dirty');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        if (activeChapter) {
          e.preventDefault();
          handleManualSave();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleContentChange = (nextVal: string) => {
    setDraftContent(nextVal);
    if (draftStatus === 'belum_mulai' && nextVal.trim().length > 0) {
      setDraftStatus('draf');
    }
  };

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      handleContentChange(draftContent + (draftContent ? '\n\n' : '') + snippet);
      return;
    }
    const start = el.selectionStart ?? draftContent.length;
    const end = el.selectionEnd ?? draftContent.length;
    const next = draftContent.slice(0, start) + snippet + draftContent.slice(end);
    handleContentChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const groupedBabs = useMemo(() => {
    const map = new Map<number, ChapterSection[]>();
    for (const ch of chapters) {
      const list = map.get(ch.babNumber) || [];
      list.push(ch);
      map.set(ch.babNumber, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [chapters]);

  const totalWords = useMemo(
    () =>
      chapters.reduce(
        (acc, ch) =>
          acc + (ch.id === activeChapter?.id ? countWords(draftContent) : ch.wordCount),
        0
      ),
    [chapters, activeChapter?.id, draftContent]
  );

  const completedCount = useMemo(
    () => chapters.filter((c) => c.status === 'selesai').length,
    [chapters]
  );

  const handleAddSubBab = async (babNum: number) => {
    if (!newSubCode.trim() || !newSubTitle.trim()) return;
    const babChapters = chapters.filter((c) => c.babNumber === babNum);
    const maxOrder = babChapters.reduce((m, c) => Math.max(m, c.orderIndex), 0);
    const newId = await onAddChapter({
      babNumber: babNum,
      babTitle: BAB_TITLES[babNum] || `BAB ${toRoman(babNum)}`,
      sectionCode: newSubCode.trim(),
      sectionTitle: newSubTitle.trim(),
      orderIndex: maxOrder + 1,
    });
    setAddingBab(null);
    setNewSubCode('');
    setNewSubTitle('');
    onSelectChapter(newId);
  };

  const handleStreamDraft = async () => {
    if (!activeChapter) return;
    setAiError(null);
    setStreamingDraft('');
    setIsStreaming(true);

    try {
      const refsSummary = references
        .slice(0, 15)
        .map((r, i) => `[${i + 1}] ${r.authors} (${r.year}). ${r.title}`)
        .join('\n');

      await aiDraftSectionStream(
        {
          thesisTitle: activeThesis.title,
          methodology: activeThesis.methodology,
          programStudi: activeThesis.programStudi,
          abstractId: activeThesis.abstractId,
          babTitle: activeChapter.babTitle,
          sectionCode: activeChapter.sectionCode,
          sectionTitle: draftTitle || activeChapter.sectionTitle,
          existingContent: draftContent,
          userGuidance: aiGuidance.trim(),
          referencesSummary: refsSummary,
        },
        (delta) => setStreamingDraft((prev) => prev + delta)
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menyusun draf sub-bab.');
    } finally {
      setIsStreaming(false);
    }
  };

  const handleRefine = async (
    mode: 'formalize' | 'paraphrase' | 'expand' | 'summarize' | 'grammar',
    label: string
  ) => {
    if (!activeChapter) return;
    const el = textareaRef.current;
    const selectedText =
      el && el.selectionStart !== el.selectionEnd
        ? draftContent.slice(el.selectionStart, el.selectionEnd)
        : draftContent;

    if (selectedText.trim().length < 10) {
      setAiError('Tulis atau pilih minimal 10 karakter pada editor sebelum menyunting.');
      return;
    }

    setAiError(null);
    setRefineResult('');
    setActiveRefineLabel(label);
    setIsRefining(true);

    try {
      const result = await aiRefineText({
        text: selectedText,
        mode,
        thesisTitle: activeThesis.title,
        sectionLabel: `${activeChapter.sectionCode} ${draftTitle}`,
      });
      setRefineResult(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menyunting teks.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleInlineBrainstorm = async () => {
    if (ideaTopic.trim().length < 3) {
      setAiError('Masukkan topik atau minat kajian minimal 3 karakter.');
      return;
    }
    setAiError(null);
    setAppliedIdeaIdx(null);
    setBrainstorming(true);
    try {
      const list = await aiBrainstormTitles({
        topic: ideaTopic.trim(),
        prodi: activeThesis.programStudi,
        methodology: activeThesis.methodology,
        researchObject: ideaObject.trim(),
      });
      setIdeaProposals(list);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menghubungi generator judul.');
    } finally {
      setBrainstorming(false);
    }
  };

  const handleApplyProposalToActive = async (proposal: BrainstormProposal, idx: number) => {
    await onSaveThesisMetadata({ title: proposal.title });
    const rumusan = chapters.find((c) => c.sectionCode === '1.3');
    if (rumusan && proposal.problemStatement.length > 0) {
      const qText = proposal.problemStatement.map((q, i) => `${i + 1}. ${q}`).join('\n');
      await onSaveChapterContent(rumusan.id, qText, 'draf');
      if (activeChapter?.id === rumusan.id) {
        setDraftContent(qText);
        setDraftStatus('draf');
      }
    }
    const tujuan = chapters.find((c) => c.sectionCode === '1.4');
    if (tujuan && proposal.objective) {
      await onSaveChapterContent(tujuan.id, proposal.objective, 'draf');
      if (activeChapter?.id === tujuan.id) {
        setDraftContent(proposal.objective);
        setDraftStatus('draf');
      }
    }
    setAppliedIdeaIdx(idx);
  };

  const liveWordCount = countWords(draftContent);
  const progressPct = chapters.length
    ? Math.round((completedCount / chapters.length) * 100)
    : 0;

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* LEFT SIDEBAR: Project switcher & BAB I-V Navigation */}
      <aside className="w-[272px] shrink-0 border-r border-zinc-200 bg-white flex flex-col min-h-0">
        <div className="p-4 border-b border-zinc-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-500">Naskah Aktif</span>
            <button
              onClick={onOpenNewThesisModal}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Skripsi Baru</span>
            </button>
          </div>
          <select
            value={activeThesis.id}
            onChange={(e) => onSelectThesis(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs font-medium text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#1E3A5F] truncate"
          >
            {theses.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>

          <div className="pt-1">
            <div className="flex items-center justify-between text-xs text-zinc-600 tabular-nums mb-1.5">
              <span>{totalWords.toLocaleString('id-ID')} kata</span>
              <span>
                {completedCount}/{chapters.length} sub-bab ({progressPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1E3A5F] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Outline Tree */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <button
            onClick={() => onSelectChapter(null)}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between gap-2 cursor-pointer ${
              activeChapterId === null
                ? 'bg-[#1E3A5F] text-white'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <span className="truncate">Halaman Sampul &amp; Abstrak</span>
            <BookMarked className="w-3.5 h-3.5 shrink-0 opacity-80" />
          </button>

          {groupedBabs.map(([babNum, items]) => {
            const expanded = expandedBabs[babNum] ?? true;
            const babTitle = items[0]?.babTitle || BAB_TITLES[babNum] || '';
            return (
              <div key={babNum} className="space-y-1">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedBabs((prev) => ({ ...prev, [babNum]: !expanded }))
                  }
                  className="w-full flex items-center justify-between px-2 py-1.5 text-left text-xs font-semibold text-zinc-800 hover:bg-zinc-100 rounded-md transition-colors cursor-pointer"
                >
                  <span className="truncate">
                    BAB {toRoman(babNum)} · {babTitle}
                  </span>
                  {expanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  )}
                </button>

                {expanded && (
                  <div className="space-y-0.5 pl-1.5">
                    {items.map((sec) => {
                      const isActive = activeChapterId === sec.id;
                      const words = isActive ? liveWordCount : sec.wordCount;
                      return (
                        <button
                          key={sec.id}
                          onClick={() => onSelectChapter(sec.id)}
                          className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-zinc-100 text-zinc-900 font-medium border border-zinc-200'
                              : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              {sec.sectionCode} {sec.sectionTitle}
                            </span>
                            {sec.status === 'selesai' && (
                              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                            <span>{words} kata</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                sec.status === 'selesai'
                                  ? 'text-emerald-700'
                                  : sec.status === 'revisi'
                                  ? 'text-amber-700'
                                  : 'text-zinc-500'
                              }
                            >
                              {CHAPTER_STATUS_LABELS[sec.status]}
                            </span>
                          </div>
                        </button>
                      );
                    })}

                    {addingBab === babNum ? (
                      <div className="p-2 mt-1 border border-zinc-200 rounded-lg bg-zinc-50 space-y-2">
                        <input
                          type="text"
                          value={newSubCode}
                          onChange={(e) => setNewSubCode(e.target.value)}
                          placeholder={`Kode (mis. ${babNum}.${items.length + 1})`}
                          className="w-full px-2 py-1 text-xs bg-white border border-zinc-300 rounded focus:outline-none focus:border-[#1E3A5F]"
                        />
                        <input
                          type="text"
                          value={newSubTitle}
                          onChange={(e) => setNewSubTitle(e.target.value)}
                          placeholder="Judul sub-bab"
                          className="w-full px-2 py-1 text-xs bg-white border border-zinc-300 rounded focus:outline-none focus:border-[#1E3A5F]"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAddingBab(null)}
                            className="px-2 py-1 text-[11px] text-zinc-600 hover:text-zinc-900 cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddSubBab(babNum)}
                            className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#1E3A5F] rounded cursor-pointer"
                          >
                            Tambah
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingBab(babNum);
                          setNewSubCode(`${babNum}.${items.length + 1}`);
                          setNewSubTitle('');
                        }}
                        className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] text-zinc-500 hover:text-[#1E3A5F] transition-colors cursor-pointer"
                      >
                        <FilePlus2 className="w-3 h-3" />
                        <span>Tambah Sub-Bab</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Account / Cloud Sync footer inside sidebar */}
        <div className="p-3 border-t border-zinc-200 bg-zinc-50 space-y-2">
          {authError && (
            <p className="text-[11px] text-red-700 leading-snug">{authError}</p>
          )}
          {isSignedIn ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-900 truncate">{userName}</p>
                <p className="text-[11px] text-zinc-500 truncate">{userEmail}</p>
              </div>
              <button
                onClick={onSignOut}
                title="Keluar akun"
                className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-md hover:bg-zinc-200/70 transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-[11px] text-zinc-500">
                Draf tersimpan lokal di browser ini
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Masuk Google (Simpan Cloud)</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* CENTER WRITING CANVAS */}
      <div className="flex-1 min-w-0 overflow-y-auto bg-zinc-50">
        {!activeChapter ? (
          <CoverAbstractEditor
            thesis={activeThesis}
            chapters={chapters}
            canDelete={theses.length > 1}
            onSaveMetadata={onSaveThesisMetadata}
            onDeleteThesis={onDeleteThesis}
          />
        ) : (
          <div className="max-w-3xl mx-auto px-6 py-7 flex flex-col min-h-full">
            {/* Active Title Banner */}
            <div className="mb-4 pb-3 border-b border-zinc-200 flex items-center justify-between gap-4">
              <p className="text-xs text-zinc-600 truncate">
                <span className="font-medium text-zinc-800">Judul:</span> {activeThesis.title}
              </p>
              <button
                type="button"
                onClick={() => onSelectChapter(null)}
                className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ubah Identitas
              </button>
            </div>

            {/* Section Header */}
            <div className="pb-4 border-b border-zinc-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <span>
                    BAB {toRoman(activeChapter.babNumber)} · {activeChapter.babTitle}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {liveWordCount} / {activeChapter.targetWords} kata
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-500">
                    {saveState === 'saving'
                      ? 'Menyimpan...'
                      : saveState === 'dirty'
                      ? 'Belum tersimpan'
                      : 'Tersimpan'}
                  </span>
                  <button
                    type="button"
                    onClick={handleManualSave}
                    disabled={saveState === 'saving'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAiPanel((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {showAiPanel ? (
                      <PanelRightClose className="w-3.5 h-3.5" />
                    ) : (
                      <PanelRightOpen className="w-3.5 h-3.5" />
                    )}
                    <span>AI Builder</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                  <span className="font-mono text-lg font-medium text-zinc-500 shrink-0">
                    {activeChapter.sectionCode}
                  </span>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onBlur={() => {
                      if (
                        draftTitle.trim() &&
                        draftTitle.trim() !== activeChapter.sectionTitle
                      ) {
                        onUpdateChapterMeta(activeChapter.id, {
                          sectionTitle: draftTitle.trim(),
                        });
                      }
                    }}
                    className="w-full font-display text-2xl font-semibold text-zinc-900 bg-transparent border-b border-transparent focus:border-zinc-300 focus:outline-none py-0.5"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as ChapterStatus)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  >
                    {(Object.keys(CHAPTER_STATUS_LABELS) as ChapterStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {CHAPTER_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>

                  {!confirmDeleteSub ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSub(true)}
                      title="Hapus sub-bab ini"
                      className="p-1.5 text-zinc-400 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                      <button
                        type="button"
                        onClick={() => onDeleteChapter(activeChapter.id)}
                        className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                      <span className="text-zinc-300">|</span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSub(false)}
                        className="text-xs text-zinc-600 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Formatting & Citation Toolbar */}
            <div className="py-2.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2 relative">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => insertAtCursor('\n\n### Judul Bagian\n')}
                  title="Sisipkan Sub-bagian"
                  className="p-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 rounded-md transition-colors cursor-pointer"
                >
                  <Heading2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('\n- Poin pertama\n- Poin kedua\n')}
                  title="Sisipkan Daftar Poin"
                  className="p-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 rounded-md transition-colors cursor-pointer"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertAtCursor('\n1. Poin pertama\n2. Poin kedua\n')}
                  title="Sisipkan Daftar Bernomor"
                  className="p-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 rounded-md transition-colors cursor-pointer"
                >
                  <ListOrdered className="w-4 h-4" />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCitePicker((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 ml-1 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-100 rounded-md transition-colors cursor-pointer"
                  >
                    <Quote className="w-3.5 h-3.5 text-[#1E3A5F]" />
                    <span>Sisipkan Sitasi</span>
                  </button>

                  {showCitePicker && (
                    <div className="absolute left-0 top-full mt-1.5 w-80 bg-white border border-zinc-200 rounded-xl shadow-lg z-30 p-2 max-h-64 overflow-y-auto">
                      {references.length === 0 ? (
                        <p className="text-xs text-zinc-500 p-3 text-center">
                          Belum ada referensi. Tambahkan sumber di tab Daftar Pustaka terlebih
                          dahulu.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {references.map((ref, idx) => {
                            const citeStr = formatInTextCitation(
                              ref,
                              activeThesis.citationStyle,
                              idx + 1
                            );
                            return (
                              <button
                                key={ref.id}
                                type="button"
                                onClick={() => {
                                  insertAtCursor(` ${citeStr}`);
                                  setShowCitePicker(false);
                                }}
                                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
                              >
                                <p className="text-xs font-medium text-[#1E3A5F]">
                                  {citeStr}
                                </p>
                                <p className="text-xs text-zinc-700 truncate">{ref.title}</p>
                                <p className="text-[11px] text-zinc-500 truncate">
                                  {ref.authors} · {ref.year}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setUseSerifEditor((v) => !v)}
                className="px-2.5 py-1 text-xs text-zinc-600 hover:text-zinc-900 rounded-md hover:bg-zinc-200/60 transition-colors cursor-pointer"
              >
                {useSerifEditor ? 'Font: Serif Akademik' : 'Font: Sans Modern'}
              </button>
            </div>

            {/* Prose Writing Area */}
            <div className="flex-1 py-5">
              <textarea
                ref={textareaRef}
                value={draftContent}
                onChange={(e) => handleContentChange(e.target.value)}
                placeholder={`Mulai menulis isi ${activeChapter.sectionCode} ${draftTitle} di sini...\n\nTips: Gunakan panel AI Builder di sebelah kanan untuk mencari ide judul, menyusun draf paragraf akademik secara otomatis, atau menyunting bahasa sesuai EYD V.`}
                className={`w-full min-h-[520px] bg-white border border-zinc-200 rounded-xl p-7 text-zinc-900 leading-[1.8] text-[15.5px] focus:outline-none focus:border-zinc-400 resize-y ${
                  useSerifEditor ? 'font-serif' : 'font-sans'
                }`}
              />
            </div>
          </div>
        )}
      </div>

      {/* RIGHT CONTEXTUAL AI BUILDER PANEL */}
      {showAiPanel && (
        <aside className="w-[356px] shrink-0 border-l border-zinc-200 bg-white flex flex-col min-h-0 overflow-y-auto">
          <div className="p-4 border-b border-zinc-200 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900">AI Builder Skripsi</h3>
                <p className="text-xs text-zinc-500 mt-0.5 truncate">
                  {activeChapter
                    ? `Aktif: ${activeChapter.sectionCode} ${draftTitle}`
                    : 'Mode Halaman Sampul & Abstrak'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowProviderModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#1E3A5F] bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{getProviderDisplayLabel(aiConfig)}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-100 rounded-lg">
              <button
                type="button"
                onClick={() => setAiPanelTab('draft')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  aiPanelTab === 'draft'
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Draf &amp; Sunting
              </button>
              <button
                type="button"
                onClick={() => setAiPanelTab('title')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  aiPanelTab === 'title'
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Generator Judul
              </button>
            </div>
          </div>

          <div className="p-4 space-y-6">
            {aiError && (
              <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
                {aiError}
              </div>
            )}

            {aiPanelTab === 'title' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                  <Lightbulb className="w-3.5 h-3.5 text-[#1E3A5F]" />
                  <span>Buat Ide Judul &amp; Rumusan Masalah</span>
                </div>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={ideaTopic}
                    onChange={(e) => setIdeaTopic(e.target.value)}
                    placeholder="Topik riset (mis. adopsi AI di sektor UMKM)"
                    className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                  <input
                    type="text"
                    value={ideaObject}
                    onChange={(e) => setIdeaObject(e.target.value)}
                    placeholder="Objek/lokasi (mis. Mahasiswa di Jakarta)"
                    className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                  <button
                    type="button"
                    onClick={handleInlineBrainstorm}
                    disabled={brainstorming}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {brainstorming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{brainstorming ? 'Merumuskan Judul...' : 'Generate 4 Judul Skripsi'}</span>
                  </button>
                </div>

                {ideaProposals.length > 0 && (
                  <div className="space-y-3 pt-2">
                    {ideaProposals.map((p, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-zinc-200 bg-zinc-50 space-y-2"
                      >
                        <p className="text-xs font-semibold text-zinc-900 leading-snug">
                          {p.title}
                        </p>
                        <p className="text-[11px] text-zinc-600 leading-relaxed">
                          <span className="font-medium">Tujuan:</span> {p.objective}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleApplyProposalToActive(p, idx)}
                          className="w-full px-2.5 py-1.5 text-[11px] font-medium text-[#1E3A5F] bg-white border border-zinc-300 hover:bg-zinc-100 rounded-md transition-colors cursor-pointer"
                        >
                          {appliedIdeaIdx === idx
                            ? 'Diterapkan ke Judul & Bab 1'
                            : 'Terapkan ke Skripsi Ini'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : !activeChapter ? (
              <div className="p-4 rounded-lg border border-zinc-200 bg-zinc-50 text-xs text-zinc-600 leading-relaxed space-y-2">
                <p className="font-medium text-zinc-900">
                  Pilih sub-bab di sidebar kiri untuk mulai menulis dengan AI.
                </p>
                <p>
                  Atau gunakan tombol <strong>Buat Draf Abstrak dari Naskah</strong> pada halaman
                  Sampul &amp; Abstrak di tengah layar.
                </p>
              </div>
            ) : (
              <>
                {/* Section Drafter */}
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                    <Sparkles className="w-3.5 h-3.5 text-[#1E3A5F]" />
                    <span>Susun Draf Sub-Bab</span>
                  </div>
                  <textarea
                    rows={3}
                    value={aiGuidance}
                    onChange={(e) => setAiGuidance(e.target.value)}
                    placeholder="Arahan fokus (opsional): mis. Tekankan kesenjangan fenomena empiris dan kaitkan dengan teori utama."
                    className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                  />
                  <button
                    type="button"
                    onClick={handleStreamDraft}
                    disabled={isStreaming}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {isStreaming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isStreaming ? 'Menulis Draf...' : 'Buat Draf Akademik'}</span>
                  </button>

                  {streamingDraft && (
                    <div className="p-3 rounded-lg border border-zinc-200 bg-zinc-50 space-y-3">
                      <div className="max-h-64 overflow-y-auto text-xs text-zinc-800 leading-relaxed whitespace-pre-wrap">
                        {streamingDraft}
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-zinc-200">
                        <button
                          type="button"
                          onClick={() => {
                            const prefix = draftContent.trim()
                              ? `${draftContent.trim()}\n\n`
                              : '';
                            handleContentChange(prefix + streamingDraft.trim());
                            setStreamingDraft('');
                          }}
                          className="flex-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-md transition-colors cursor-pointer"
                        >
                          Tambahkan ke Naskah
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleContentChange(streamingDraft.trim());
                            setStreamingDraft('');
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-100 rounded-md transition-colors cursor-pointer"
                        >
                          Ganti Isi
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Academic Text Refiner */}
                <div className="pt-5 border-t border-zinc-200 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                    <Wand2 className="w-3.5 h-3.5 text-[#1E3A5F]" />
                    <span>Sunting &amp; Parafrase Teks</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    Blok sebagian kalimat di editor untuk menyunting bagian tertentu, atau biarkan
                    kosong untuk memproses seluruh isi sub-bab.
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isRefining}
                      onClick={() => handleRefine('formalize', 'Bahasa Baku')}
                      className="px-2.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-lg text-left transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Perhalus Baku
                    </button>
                    <button
                      type="button"
                      disabled={isRefining}
                      onClick={() => handleRefine('paraphrase', 'Parafrase')}
                      className="px-2.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-lg text-left transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Parafrase Orisinal
                    </button>
                    <button
                      type="button"
                      disabled={isRefining}
                      onClick={() => handleRefine('expand', 'Elaborasi')}
                      className="px-2.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-lg text-left transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Perdalam Argumen
                    </button>
                    <button
                      type="button"
                      disabled={isRefining}
                      onClick={() => handleRefine('grammar', 'Cek EYD V')}
                      className="px-2.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-lg text-left transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Koreksi EYD V
                    </button>
                  </div>

                  {isRefining && (
                    <div className="flex items-center gap-2 text-xs text-zinc-600 py-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1E3A5F]" />
                      <span>Memproses {activeRefineLabel}...</span>
                    </div>
                  )}

                  {refineResult && (
                    <div className="p-3 rounded-lg border border-zinc-200 bg-zinc-50 space-y-3">
                      <p className="text-[11px] font-semibold text-zinc-700">
                        Hasil Suntingan ({activeRefineLabel})
                      </p>
                      <div className="max-h-56 overflow-y-auto text-xs text-zinc-800 leading-relaxed whitespace-pre-wrap">
                        {refineResult}
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-zinc-200">
                        <button
                          type="button"
                          onClick={() => {
                            const el = textareaRef.current;
                            if (el && el.selectionStart !== el.selectionEnd) {
                              const next =
                                draftContent.slice(0, el.selectionStart) +
                                refineResult +
                                draftContent.slice(el.selectionEnd);
                              handleContentChange(next);
                            } else {
                              handleContentChange(refineResult);
                            }
                            setRefineResult('');
                          }}
                          className="flex-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-md transition-colors cursor-pointer"
                        >
                          Terapkan Hasil
                        </button>
                        <button
                          type="button"
                          onClick={() => setRefineResult('')}
                          className="px-2.5 py-1.5 text-xs text-zinc-600 hover:text-zinc-900 cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </aside>
      )}

      {showProviderModal && (
        <AiProviderModal
          onClose={() => setShowProviderModal(false)}
          onSaved={(nextCfg) => setAiConfig(nextCfg)}
        />
      )}
    </div>
  );
}
