import { buildChapterOutline, countWords } from './thesisTemplates';
import type {
  AdvisorNote,
  BibliographyRef,
  ChapterSection,
  ChapterStatus,
  NoteSource,
  Thesis,
} from '../types/thesis';
import type { CreateThesisInput, ReferenceInput } from './thesisService';

const STORAGE_KEY = 'naskah_skripsi_local_workspace_v1';

export interface LocalWorkspaceData {
  theses: Thesis[];
  chaptersByThesis: Record<string, ChapterSection[]>;
  referencesByThesis: Record<string, BibliographyRef[]>;
  notesByThesis: Record<string, AdvisorNote[]>;
}

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialWorkspace(): LocalWorkspaceData {
  const thesisId = 'local_thesis_default';
  const now = new Date().toISOString();

  const defaultThesis: Thesis = {
    id: thesisId,
    ownerId: 'local_user',
    title: 'Judul Skripsi Anda (Klik untuk Mengubah atau Gunakan Generator Judul AI)',
    subtitle: '',
    authorName: 'Nama Mahasiswa',
    nim: '',
    programStudi: 'Teknik Informatika / Manajemen',
    fakultas: '',
    universitas: '',
    year: String(new Date().getFullYear()),
    supervisor1: '',
    supervisor2: '',
    methodology: 'kuantitatif',
    citationStyle: 'APA7',
    abstractId: '',
    abstractEn: '',
    abstractKeywords: [],
    status: 'proposal',
    createdAt: now,
    updatedAt: now,
  };

  const outline = buildChapterOutline('kuantitatif');
  const chapters: ChapterSection[] = outline.map((item, idx) => ({
    id: `local_ch_${item.babNumber}_${idx}`,
    thesisId,
    ownerId: 'local_user',
    babNumber: item.babNumber,
    babTitle: item.babTitle,
    sectionCode: item.sectionCode,
    sectionTitle: item.sectionTitle,
    orderIndex: idx,
    content: '',
    targetWords: item.targetWords,
    wordCount: 0,
    status: 'belum_mulai',
    createdAt: now,
    updatedAt: now,
  }));

  return {
    theses: [defaultThesis],
    chaptersByThesis: { [thesisId]: chapters },
    referencesByThesis: { [thesisId]: [] },
    notesByThesis: { [thesisId]: [] },
  };
}

export function loadLocalWorkspace(): LocalWorkspaceData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = createInitialWorkspace();
      saveLocalWorkspace(init);
      return init;
    }
    const parsed = JSON.parse(raw) as LocalWorkspaceData;
    if (!Array.isArray(parsed.theses) || parsed.theses.length === 0) {
      const init = createInitialWorkspace();
      saveLocalWorkspace(init);
      return init;
    }
    return parsed;
  } catch {
    return createInitialWorkspace();
  }
}

export function saveLocalWorkspace(data: LocalWorkspaceData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function createLocalThesis(
  data: LocalWorkspaceData,
  input: CreateThesisInput
): { next: LocalWorkspaceData; thesisId: string } {
  const thesisId = makeLocalId('local_thesis');
  const now = new Date().toISOString();
  const thesis: Thesis = {
    id: thesisId,
    ownerId: 'local_user',
    title: input.title.trim(),
    subtitle: input.subtitle.trim(),
    authorName: input.authorName.trim() || 'Mahasiswa',
    nim: input.nim.trim(),
    programStudi: input.programStudi.trim(),
    fakultas: input.fakultas.trim(),
    universitas: input.universitas.trim(),
    year: input.year.trim() || String(new Date().getFullYear()),
    supervisor1: input.supervisor1.trim(),
    supervisor2: input.supervisor2.trim(),
    methodology: input.methodology,
    citationStyle: input.citationStyle,
    abstractId: '',
    abstractEn: '',
    abstractKeywords: [],
    status: 'proposal',
    createdAt: now,
    updatedAt: now,
  };

  const outline = buildChapterOutline(input.methodology);
  const chapters: ChapterSection[] = outline.map((item, idx) => {
    let starterContent = '';
    if (item.sectionCode === '1.3' && input.initialProblemStatements?.length) {
      starterContent = input.initialProblemStatements
        .map((q, i) => `${i + 1}. ${q}`)
        .join('\n');
    } else if (item.sectionCode === '1.4' && input.initialObjective) {
      starterContent = input.initialObjective;
    }
    return {
      id: makeLocalId(`local_ch_${item.babNumber}`),
      thesisId,
      ownerId: 'local_user',
      babNumber: item.babNumber,
      babTitle: item.babTitle,
      sectionCode: item.sectionCode,
      sectionTitle: item.sectionTitle,
      orderIndex: idx,
      content: starterContent,
      targetWords: item.targetWords,
      wordCount: countWords(starterContent),
      status: starterContent ? ('draf' as ChapterStatus) : ('belum_mulai' as ChapterStatus),
      createdAt: now,
      updatedAt: now,
    };
  });

  const next: LocalWorkspaceData = {
    theses: [thesis, ...data.theses],
    chaptersByThesis: { ...data.chaptersByThesis, [thesisId]: chapters },
    referencesByThesis: { ...data.referencesByThesis, [thesisId]: [] },
    notesByThesis: { ...data.notesByThesis, [thesisId]: [] },
  };
  saveLocalWorkspace(next);
  return { next, thesisId };
}

export function addLocalChapter(
  data: LocalWorkspaceData,
  thesisId: string,
  input: {
    babNumber: number;
    babTitle: string;
    sectionCode: string;
    sectionTitle: string;
    orderIndex: number;
  }
): { next: LocalWorkspaceData; chapterId: string } {
  const chapterId = makeLocalId(`local_ch_${input.babNumber}`);
  const now = new Date().toISOString();
  const newCh: ChapterSection = {
    id: chapterId,
    thesisId,
    ownerId: 'local_user',
    babNumber: input.babNumber,
    babTitle: input.babTitle,
    sectionCode: input.sectionCode.trim(),
    sectionTitle: input.sectionTitle.trim(),
    orderIndex: input.orderIndex,
    content: '',
    targetWords: 400,
    wordCount: 0,
    status: 'belum_mulai',
    createdAt: now,
    updatedAt: now,
  };
  const existing = data.chaptersByThesis[thesisId] || [];
  const next: LocalWorkspaceData = {
    ...data,
    chaptersByThesis: {
      ...data.chaptersByThesis,
      [thesisId]: [...existing, newCh].sort(
        (a, b) => a.babNumber - b.babNumber || a.orderIndex - b.orderIndex
      ),
    },
  };
  saveLocalWorkspace(next);
  return { next, chapterId };
}

export function addLocalReference(
  data: LocalWorkspaceData,
  thesisId: string,
  input: ReferenceInput
): { next: LocalWorkspaceData; refId: string } {
  const refId = makeLocalId('local_ref');
  const now = new Date().toISOString();
  const item: BibliographyRef = {
    id: refId,
    thesisId,
    ownerId: 'local_user',
    ...input,
    createdAt: now,
    updatedAt: now,
  };
  const existing = data.referencesByThesis[thesisId] || [];
  const next: LocalWorkspaceData = {
    ...data,
    referencesByThesis: {
      ...data.referencesByThesis,
      [thesisId]: [item, ...existing],
    },
  };
  saveLocalWorkspace(next);
  return { next, refId };
}

export function addLocalNote(
  data: LocalWorkspaceData,
  thesisId: string,
  input: {
    chapterId: string;
    chapterLabel: string;
    source: NoteSource;
    content: string;
  }
): { next: LocalWorkspaceData; noteId: string } {
  const noteId = makeLocalId('local_note');
  const now = new Date().toISOString();
  const item: AdvisorNote = {
    id: noteId,
    thesisId,
    ownerId: 'local_user',
    chapterId: input.chapterId,
    chapterLabel: input.chapterLabel,
    source: input.source,
    content: input.content,
    resolved: false,
    createdAt: now,
    updatedAt: now,
  };
  const existing = data.notesByThesis[thesisId] || [];
  const next: LocalWorkspaceData = {
    ...data,
    notesByThesis: {
      ...data.notesByThesis,
      [thesisId]: [item, ...existing],
    },
  };
  saveLocalWorkspace(next);
  return { next, noteId };
}
