export type Methodology = 'kualitatif' | 'kuantitatif' | 'rnd' | 'slr' | 'campuran';
export type CitationStyle = 'APA7' | 'IEEE' | 'Chicago';
export type ThesisStatus = 'proposal' | 'penelitian' | 'sidang' | 'selesai';
export type ChapterStatus = 'belum_mulai' | 'draf' | 'revisi' | 'selesai';
export type SourceType = 'jurnal' | 'buku' | 'prosiding' | 'skripsi_tesis' | 'web';
export type NoteSource = 'dosen_pembimbing' | 'catatan_pribadi' | 'revisi_sidang';

// Synchronized verbatim bounds from firebase-blueprint.json
export const SCHEMA_LIMITS = {
  THESIS_TITLE_MAX: 400,
  THESIS_SUBTITLE_MAX: 300,
  AUTHOR_NAME_MAX: 150,
  NIM_MAX: 50,
  PRODI_MAX: 150,
  FAKULTAS_MAX: 150,
  UNIVERSITAS_MAX: 180,
  YEAR_MAX: 10,
  SUPERVISOR_MAX: 150,
  ABSTRACT_MAX: 10000,
  KEYWORDS_MAX_COUNT: 10,
  KEYWORD_ITEM_MAX: 80,
  CHAPTER_BAB_TITLE_MAX: 120,
  CHAPTER_CODE_MAX: 20,
  CHAPTER_TITLE_MAX: 200,
  CHAPTER_CONTENT_MAX: 150000,
  REF_AUTHORS_MAX: 300,
  REF_YEAR_MAX: 15,
  REF_TITLE_MAX: 500,
  REF_PUBLISHER_MAX: 300,
  REF_VOL_ISSUE_MAX: 30,
  REF_PAGES_MAX: 40,
  REF_URL_MAX: 500,
  REF_NOTES_MAX: 2000,
  NOTE_CONTENT_MAX: 5000,
} as const;

export interface Thesis {
  id: string;
  ownerId: string;
  title: string;
  subtitle: string;
  authorName: string;
  nim: string;
  programStudi: string;
  fakultas: string;
  universitas: string;
  year: string;
  supervisor1: string;
  supervisor2: string;
  methodology: Methodology;
  citationStyle: CitationStyle;
  abstractId: string;
  abstractEn: string;
  abstractKeywords: string[];
  status: ThesisStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChapterSection {
  id: string;
  thesisId: string;
  ownerId: string;
  babNumber: number;
  babTitle: string;
  sectionCode: string;
  sectionTitle: string;
  orderIndex: number;
  content: string;
  targetWords: number;
  wordCount: number;
  status: ChapterStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BibliographyRef {
  id: string;
  thesisId: string;
  ownerId: string;
  sourceType: SourceType;
  authors: string;
  year: string;
  title: string;
  publisherOrJournal: string;
  volume: string;
  issue: string;
  pages: string;
  doiOrUrl: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdvisorNote {
  id: string;
  thesisId: string;
  ownerId: string;
  chapterId: string;
  chapterLabel: string;
  source: NoteSource;
  content: string;
  resolved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BrainstormProposal {
  title: string;
  problemStatement: string[];
  objective: string;
  methodNote: string;
}

export type WorkspaceTab = 'editor' | 'references' | 'notes' | 'preview';
