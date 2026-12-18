import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { BookOpen, Loader2, Plus } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  addAdvisorNote,
  addChapterSection,
  addReference,
  createThesisWithOutline,
  deleteAdvisorNote,
  deleteChapterSection,
  deleteReference,
  deleteThesisCascade,
  saveChapterContent,
  subscribeThesisSubcollections,
  subscribeUserTheses,
  toggleAdvisorNoteResolved,
  updateChapterMeta,
  updateReference,
  updateThesisMetadata,
  type CreateThesisInput,
  type ReferenceInput,
} from './lib/thesisService';
import {
  addLocalChapter,
  addLocalNote,
  addLocalReference,
  createLocalThesis,
  loadLocalWorkspace,
  saveLocalWorkspace,
  type LocalWorkspaceData,
} from './lib/localStore';
import { countWords } from './lib/thesisTemplates';
import { exportToWordDoc } from './lib/exportManuscript';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NewThesisModal } from './components/NewThesisModal';
import { ChapterEditorView } from './components/ChapterEditorView';
import { ReferencesView } from './components/ReferencesView';
import { NotesView } from './components/NotesView';
import { ManuscriptPreviewView } from './components/ManuscriptPreviewView';
import type {
  AdvisorNote,
  BibliographyRef,
  ChapterSection,
  ChapterStatus,
  CitationStyle,
  NoteSource,
  Thesis,
  WorkspaceTab,
} from './types/thesis';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Local workspace state (available immediately without login)
  const [localData, setLocalData] = useState<LocalWorkspaceData>(() => loadLocalWorkspace());
  const [localThesisId, setLocalThesisId] = useState<string>(() => {
    const initial = loadLocalWorkspace();
    return initial.theses[0]?.id || 'local_thesis_default';
  });

  // Cloud workspace state (when signed in)
  const [cloudTheses, setCloudTheses] = useState<Thesis[]>([]);
  const [cloudThesesLoaded, setCloudThesesLoaded] = useState(false);
  const [cloudThesisId, setCloudThesisId] = useState<string | null>(null);
  const [cloudChapters, setCloudChapters] = useState<ChapterSection[]>([]);
  const [cloudReferences, setCloudReferences] = useState<BibliographyRef[]>([]);
  const [cloudNotes, setCloudNotes] = useState<AdvisorNote[]>([]);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('editor');
  const [activeChapterId, setActiveChapterId] = useState<string | null>(() => {
    const initial = loadLocalWorkspace();
    const firstId = initial.theses[0]?.id;
    return firstId ? initial.chaptersByThesis[firstId]?.[0]?.id || null : null;
  });
  const [showNewModal, setShowNewModal] = useState(false);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudTheses([]);
        setCloudThesesLoaded(false);
        setCloudThesisId(null);
        setCloudChapters([]);
        setCloudReferences([]);
        setCloudNotes([]);
      }
    });
    return unsub;
  }, []);

  // Subscribe user's cloud theses when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeUserTheses(user.uid, (list) => {
      setCloudTheses(list);
      setCloudThesesLoaded(true);
      setCloudThesisId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev;
        return list[0]?.id || null;
      });
    });
    return unsub;
  }, [authReady, user?.uid]);

  // Subscribe active cloud thesis subcollections
  useEffect(() => {
    if (!authReady || !user || !cloudThesisId) {
      setCloudChapters([]);
      setCloudReferences([]);
      setCloudNotes([]);
      return;
    }
    const unsub = subscribeThesisSubcollections(user.uid, cloudThesisId, {
      onChapters: (chs) => {
        setCloudChapters(chs);
        setActiveChapterId((prev) => {
          if (prev && chs.some((c) => c.id === prev)) return prev;
          return chs[0]?.id || null;
        });
      },
      onReferences: setCloudReferences,
      onNotes: setCloudNotes,
    });
    return unsub;
  }, [authReady, user?.uid, cloudThesisId]);

  const isCloud = Boolean(user);
  const theses = isCloud ? cloudTheses : localData.theses;
  const activeThesisId = isCloud ? cloudThesisId : localThesisId;
  const activeThesis = useMemo(
    () => theses.find((t) => t.id === activeThesisId) || null,
    [theses, activeThesisId]
  );

  const chapters = useMemo(() => {
    if (isCloud) return cloudChapters;
    return activeThesisId ? localData.chaptersByThesis[activeThesisId] || [] : [];
  }, [isCloud, cloudChapters, localData, activeThesisId]);

  const references = useMemo(() => {
    if (isCloud) return cloudReferences;
    return activeThesisId ? localData.referencesByThesis[activeThesisId] || [] : [];
  }, [isCloud, cloudReferences, localData, activeThesisId]);

  const notes = useMemo(() => {
    if (isCloud) return cloudNotes;
    return activeThesisId ? localData.notesByThesis[activeThesisId] || [] : [];
  }, [isCloud, cloudNotes, localData, activeThesisId]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan akun Google. Pastikan popup tidak diblokir.'
      );
    }
  };

  const handleCreateThesis = async (input: CreateThesisInput) => {
    if (user) {
      const newId = await createThesisWithOutline(user.uid, input);
      setCloudThesisId(newId);
      setActiveTab('editor');
    } else {
      const { next, thesisId } = createLocalThesis(localData, input);
      setLocalData(next);
      setLocalThesisId(thesisId);
      setActiveChapterId(next.chaptersByThesis[thesisId]?.[0]?.id || null);
      setActiveTab('editor');
    }
  };

  const handleDeleteActiveThesis = async () => {
    if (!activeThesis) return;
    if (user) {
      const remaining = cloudTheses.filter((t) => t.id !== activeThesis.id);
      await deleteThesisCascade(user.uid, activeThesis.id);
      setCloudThesisId(remaining[0]?.id || null);
      setActiveChapterId(null);
    } else {
      const remaining = localData.theses.filter((t) => t.id !== activeThesis.id);
      const next: LocalWorkspaceData = {
        theses: remaining,
        chaptersByThesis: { ...localData.chaptersByThesis },
        referencesByThesis: { ...localData.referencesByThesis },
        notesByThesis: { ...localData.notesByThesis },
      };
      delete next.chaptersByThesis[activeThesis.id];
      delete next.referencesByThesis[activeThesis.id];
      delete next.notesByThesis[activeThesis.id];
      saveLocalWorkspace(next);
      setLocalData(next);
      const nextId = remaining[0]?.id || '';
      setLocalThesisId(nextId);
      setActiveChapterId(nextId ? next.chaptersByThesis[nextId]?.[0]?.id || null : null);
    }
  };

  const handleSaveChapterContent = async (
    chapterId: string,
    content: string,
    status: ChapterStatus
  ) => {
    if (!activeThesis) return;
    if (user) {
      await saveChapterContent(activeThesis.id, chapterId, content, status);
    } else {
      const list = localData.chaptersByThesis[activeThesis.id] || [];
      const updated = list.map((ch) =>
        ch.id === chapterId
          ? {
              ...ch,
              content,
              wordCount: countWords(content),
              status,
              updatedAt: new Date().toISOString(),
            }
          : ch
      );
      const next: LocalWorkspaceData = {
        ...localData,
        chaptersByThesis: {
          ...localData.chaptersByThesis,
          [activeThesis.id]: updated,
        },
      };
      saveLocalWorkspace(next);
      setLocalData(next);
    }
  };

  const handleUpdateChapterMeta = async (
    chapterId: string,
    updates: {
      sectionCode?: string;
      sectionTitle?: string;
      targetWords?: number;
      status?: ChapterStatus;
    }
  ) => {
    if (!activeThesis) return;
    if (user) {
      await updateChapterMeta(activeThesis.id, chapterId, updates);
    } else {
      const list = localData.chaptersByThesis[activeThesis.id] || [];
      const updated = list.map((ch) =>
        ch.id === chapterId
          ? { ...ch, ...updates, updatedAt: new Date().toISOString() }
          : ch
      );
      const next: LocalWorkspaceData = {
        ...localData,
        chaptersByThesis: { ...localData.chaptersByThesis, [activeThesis.id]: updated },
      };
      saveLocalWorkspace(next);
      setLocalData(next);
    }
  };

  const handleAddChapter = async (input: {
    babNumber: number;
    babTitle: string;
    sectionCode: string;
    sectionTitle: string;
    orderIndex: number;
  }): Promise<string> => {
    if (!activeThesis) return '';
    if (user) {
      return addChapterSection(user.uid, activeThesis.id, input);
    }
    const { next, chapterId } = addLocalChapter(localData, activeThesis.id, input);
    setLocalData(next);
    return chapterId;
  };

  const handleDeleteChapter = async (chapterId: string) => {
    if (!activeThesis) return;
    if (user) {
      await deleteChapterSection(activeThesis.id, chapterId);
    } else {
      const list = (localData.chaptersByThesis[activeThesis.id] || []).filter(
        (c) => c.id !== chapterId
      );
      const next: LocalWorkspaceData = {
        ...localData,
        chaptersByThesis: { ...localData.chaptersByThesis, [activeThesis.id]: list },
      };
      saveLocalWorkspace(next);
      setLocalData(next);
      setActiveChapterId(list[0]?.id || null);
    }
  };

  const handleSaveThesisMetadata = async (updates: Partial<Thesis>) => {
    if (!activeThesis) return;
    if (user) {
      await updateThesisMetadata(activeThesis.id, updates);
    } else {
      const nextTheses = localData.theses.map((t) =>
        t.id === activeThesis.id
          ? { ...t, ...updates, updatedAt: new Date().toISOString() }
          : t
      );
      const next: LocalWorkspaceData = { ...localData, theses: nextTheses };
      saveLocalWorkspace(next);
      setLocalData(next);
    }
  };

  const handleAddReference = async (input: ReferenceInput): Promise<string> => {
    if (!activeThesis) return '';
    if (user) {
      return addReference(user.uid, activeThesis.id, input);
    }
    const { next, refId } = addLocalReference(localData, activeThesis.id, input);
    setLocalData(next);
    return refId;
  };

  const handleUpdateReference = async (refId: string, input: ReferenceInput) => {
    if (!activeThesis) return;
    if (user) {
      await updateReference(activeThesis.id, refId, input);
    } else {
      const list = (localData.referencesByThesis[activeThesis.id] || []).map((r) =>
        r.id === refId ? { ...r, ...input, updatedAt: new Date().toISOString() } : r
      );
      const next: LocalWorkspaceData = {
        ...localData,
        referencesByThesis: { ...localData.referencesByThesis, [activeThesis.id]: list },
      };
      saveLocalWorkspace(next);
      setLocalData(next);
    }
  };

  const handleDeleteReference = async (refId: string) => {
    if (!activeThesis) return;
    if (user) {
      await deleteReference(activeThesis.id, refId);
    } else {
      const list = (localData.referencesByThesis[activeThesis.id] || []).filter(
        (r) => r.id !== refId
      );
      const next: LocalWorkspaceData = {
        ...localData,
        referencesByThesis: { ...localData.referencesByThesis, [activeThesis.id]: list },
      };
      saveLocalWorkspace(next);
      setLocalData(next);
    }
  };

  const handleAddNote = async (input: {
    chapterId: string;
    chapterLabel: string;
    source: NoteSource;
    content: string;
  }): Promise<string> => {
    if (!activeThesis) return '';
    if (user) {
      return addAdvisorNote(user.uid, activeThesis.id, input);
    }
    const { next, noteId } = addLocalNote(localData, activeThesis.id, input);
    setLocalData(next);
    return noteId;
  };

  const handleToggleNoteResolved = async (noteId: string, resolved: boolean) => {
    if (!activeThesis) return;
    if (user) {
      await toggleAdvisorNoteResolved(activeThesis.id, noteId, resolved);
    } else {
      const list = (localData.notesByThesis[activeThesis.id] || []).map((n) =>
        n.id === noteId ? { ...n, resolved, updatedAt: new Date().toISOString() } : n
      );
      const next: LocalWorkspaceData = {
        ...localData,
        notesByThesis: { ...localData.notesByThesis, [activeThesis.id]: list },
      };
      saveLocalWorkspace(next);
      setLocalData(next);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!activeThesis) return;
    if (user) {
      await deleteAdvisorNote(activeThesis.id, noteId);
    } else {
      const list = (localData.notesByThesis[activeThesis.id] || []).filter(
        (n) => n.id !== noteId
      );
      const next: LocalWorkspaceData = {
        ...localData,
        notesByThesis: { ...localData.notesByThesis, [activeThesis.id]: list },
      };
      saveLocalWorkspace(next);
      setLocalData(next);
    }
  };

  if (!authReady || (user && !cloudThesesLoaded)) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E3A5F]" />
        <p className="text-sm text-zinc-600">Memuat AI Builder Skripsi...</p>
      </div>
    );
  }

  // Empty state if signed-in user has no cloud thesis yet
  if (!activeThesis) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col">
        <header className="border-b border-zinc-200 bg-white">
          <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
            <span className="font-display text-xl font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0">
              NaskahSkripsi
            </span>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
              <span className="whitespace-nowrap shrink-0">Naskah &amp; Bab</span>
              <span className="whitespace-nowrap shrink-0">Daftar Pustaka</span>
              <span className="whitespace-nowrap shrink-0">Catatan Bimbingan</span>
              <span className="whitespace-nowrap shrink-0">Pratinjau A4</span>
            </nav>
            <button
              onClick={() => setShowNewModal(true)}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buat Skripsi
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-zinc-200 rounded-xl p-8 text-center space-y-5">
            <BookOpen className="w-10 h-10 text-[#1E3A5F] mx-auto" />
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-semibold text-zinc-900">
                Mulai Proyek Skripsi Cloud Anda
              </h1>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Susun judul baru dengan bantuan generator rumusan masalah atau masukkan judul
                skripsi Anda untuk langsung membuat kerangka Bab I–V di akun cloud.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setShowNewModal(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Proyek Skripsi</span>
              </button>
              {user && (
                <button
                  onClick={() => signOut(auth)}
                  className="px-4 py-2.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
                >
                  Kembali ke Mode Lokal
                </button>
              )}
            </div>
          </div>
        </main>

        {showNewModal && (
          <NewThesisModal
            defaultAuthorName={user?.displayName || ''}
            onClose={() => setShowNewModal(false)}
            onCreate={handleCreateThesis}
          />
        )}
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-zinc-50 overflow-hidden">
      {/* Strict 3-Zone Top Bar Contract (hidden during print) */}
      <header className="no-print border-b border-zinc-200 bg-white shrink-0">
        <div className="px-6 py-3.5 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className="font-display text-lg font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            NaskahSkripsi
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activeTab === 'editor'
                  ? 'text-[#1E3A5F] border-b-2 border-[#1E3A5F]'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Naskah &amp; Bab
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('references')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activeTab === 'references'
                  ? 'text-[#1E3A5F] border-b-2 border-[#1E3A5F]'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Daftar Pustaka
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('notes')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activeTab === 'notes'
                  ? 'text-[#1E3A5F] border-b-2 border-[#1E3A5F]'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Catatan Bimbingan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activeTab === 'preview'
                  ? 'text-[#1E3A5F] border-b-2 border-[#1E3A5F]'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Pratinjau A4
            </button>
          </nav>

          <button
            type="button"
            onClick={() => exportToWordDoc(activeThesis, chapters, references)}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ekspor Word
          </button>
        </div>
      </header>

      {/* Main Workspace Viewport */}
      {activeTab === 'editor' && (
        <ChapterEditorView
          isSignedIn={Boolean(user)}
          userEmail={user?.email || ''}
          userName={user?.displayName || 'Mahasiswa'}
          authError={authError}
          theses={theses}
          activeThesis={activeThesis}
          chapters={chapters}
          references={references}
          activeChapterId={activeChapterId}
          onSelectThesis={(id) => {
            if (user) {
              setCloudThesisId(id);
            } else {
              setLocalThesisId(id);
              setActiveChapterId(localData.chaptersByThesis[id]?.[0]?.id || null);
            }
          }}
          onOpenNewThesisModal={() => setShowNewModal(true)}
          onSelectChapter={setActiveChapterId}
          onSaveChapterContent={handleSaveChapterContent}
          onUpdateChapterMeta={handleUpdateChapterMeta}
          onAddChapter={handleAddChapter}
          onDeleteChapter={handleDeleteChapter}
          onSaveThesisMetadata={handleSaveThesisMetadata}
          onDeleteThesis={handleDeleteActiveThesis}
          onSignIn={handleSignIn}
          onSignOut={() => signOut(auth)}
        />
      )}

      {activeTab === 'references' && (
        <ReferencesView
          thesis={activeThesis}
          references={references}
          onChangeCitationStyle={(citationStyle: CitationStyle) =>
            handleSaveThesisMetadata({ citationStyle })
          }
          onAddReference={handleAddReference}
          onUpdateReference={handleUpdateReference}
          onDeleteReference={handleDeleteReference}
        />
      )}

      {activeTab === 'notes' && (
        <NotesView
          chapters={chapters}
          notes={notes}
          onAddNote={handleAddNote}
          onToggleResolved={handleToggleNoteResolved}
          onDeleteNote={handleDeleteNote}
          onJumpToChapter={(chId) => {
            setActiveChapterId(chId);
            setActiveTab('editor');
          }}
        />
      )}

      {activeTab === 'preview' && (
        <ManuscriptPreviewView
          thesis={activeThesis}
          chapters={chapters}
          references={references}
        />
      )}

      {showNewModal && (
        <NewThesisModal
          defaultAuthorName={user?.displayName || ''}
          onClose={() => setShowNewModal(false)}
          onCreate={handleCreateThesis}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
