import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { buildChapterOutline, countWords } from './thesisTemplates';
import {
  SCHEMA_LIMITS,
  type AdvisorNote,
  type BibliographyRef,
  type ChapterSection,
  type ChapterStatus,
  type CitationStyle,
  type Methodology,
  type NoteSource,
  type SourceType,
  type Thesis,
  type ThesisStatus,
} from '../types/thesis';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function subscribeUserTheses(
  uid: string,
  onData: (theses: Thesis[]) => void
): () => void {
  const path = 'theses';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(25)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Thesis[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Thesis, 'id'>),
        }))
        .sort((a, b) => {
          const aSec = (a.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const bSec = (b.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return bSec - aSec;
        });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeThesisSubcollections(
  uid: string,
  thesisId: string,
  callbacks: {
    onChapters: (chapters: ChapterSection[]) => void;
    onReferences: (refs: BibliographyRef[]) => void;
    onNotes: (notes: AdvisorNote[]) => void;
  }
): () => void {
  const chaptersPath = `theses/${thesisId}/chapters`;
  const refsPath = `theses/${thesisId}/references`;
  const notesPath = `theses/${thesisId}/notes`;

  const unsubChapters = onSnapshot(
    query(
      collection(db, chaptersPath),
      where('ownerId', '==', uid),
      limit(100)
    ),
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ChapterSection, 'id'>) }))
        .sort((a, b) => a.babNumber - b.babNumber || a.orderIndex - b.orderIndex);
      callbacks.onChapters(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, chaptersPath)
  );

  const unsubRefs = onSnapshot(
    query(collection(db, refsPath), where('ownerId', '==', uid), limit(200)),
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BibliographyRef, 'id'>),
      }));
      callbacks.onReferences(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, refsPath)
  );

  const unsubNotes = onSnapshot(
    query(collection(db, notesPath), where('ownerId', '==', uid), limit(200)),
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdvisorNote, 'id'>),
      }));
      callbacks.onNotes(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, notesPath)
  );

  return () => {
    unsubChapters();
    unsubRefs();
    unsubNotes();
  };
}

export interface CreateThesisInput {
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
  initialProblemStatements?: string[];
  initialObjective?: string;
}

export async function createThesisWithOutline(
  uid: string,
  input: CreateThesisInput
): Promise<string> {
  const thesisId = makeDocId('thesis');
  const thesisPath = `theses/${thesisId}`;

  const thesisPayload = {
    ownerId: uid,
    title: input.title.trim().slice(0, SCHEMA_LIMITS.THESIS_TITLE_MAX),
    subtitle: input.subtitle.trim().slice(0, SCHEMA_LIMITS.THESIS_SUBTITLE_MAX),
    authorName: input.authorName.trim().slice(0, SCHEMA_LIMITS.AUTHOR_NAME_MAX) || 'Mahasiswa',
    nim: input.nim.trim().slice(0, SCHEMA_LIMITS.NIM_MAX),
    programStudi: input.programStudi.trim().slice(0, SCHEMA_LIMITS.PRODI_MAX),
    fakultas: input.fakultas.trim().slice(0, SCHEMA_LIMITS.FAKULTAS_MAX),
    universitas: input.universitas.trim().slice(0, SCHEMA_LIMITS.UNIVERSITAS_MAX),
    year: input.year.trim().slice(0, SCHEMA_LIMITS.YEAR_MAX) || String(new Date().getFullYear()),
    supervisor1: input.supervisor1.trim().slice(0, SCHEMA_LIMITS.SUPERVISOR_MAX),
    supervisor2: input.supervisor2.trim().slice(0, SCHEMA_LIMITS.SUPERVISOR_MAX),
    methodology: input.methodology,
    citationStyle: input.citationStyle,
    abstractId: '',
    abstractEn: '',
    abstractKeywords: [] as string[],
    status: 'proposal' as ThesisStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'theses', thesisId), thesisPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, thesisPath);
  }

  const blueprint = buildChapterOutline(input.methodology);
  const batch = writeBatch(db);

  blueprint.forEach((item, idx) => {
    const chId = makeDocId(`ch_${item.babNumber}`);
    let starterContent = '';
    if (item.sectionCode === '1.3' && input.initialProblemStatements?.length) {
      starterContent = input.initialProblemStatements
        .map((q, i) => `${i + 1}. ${q}`)
        .join('\n');
    } else if (item.sectionCode === '1.4' && input.initialObjective) {
      starterContent = input.initialObjective;
    }

    batch.set(doc(db, 'theses', thesisId, 'chapters', chId), {
      thesisId,
      ownerId: uid,
      babNumber: item.babNumber,
      babTitle: item.babTitle.slice(0, SCHEMA_LIMITS.CHAPTER_BAB_TITLE_MAX),
      sectionCode: item.sectionCode.slice(0, SCHEMA_LIMITS.CHAPTER_CODE_MAX),
      sectionTitle: item.sectionTitle.slice(0, SCHEMA_LIMITS.CHAPTER_TITLE_MAX),
      orderIndex: idx,
      content: starterContent.slice(0, SCHEMA_LIMITS.CHAPTER_CONTENT_MAX),
      targetWords: item.targetWords,
      wordCount: countWords(starterContent),
      status: starterContent ? ('draf' as ChapterStatus) : ('belum_mulai' as ChapterStatus),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `theses/${thesisId}/chapters`);
  }

  return thesisId;
}

export async function updateThesisMetadata(
  thesisId: string,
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
): Promise<void> {
  const path = `theses/${thesisId}`;
  const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (updates.title !== undefined)
    sanitized.title = updates.title.trim().slice(0, SCHEMA_LIMITS.THESIS_TITLE_MAX);
  if (updates.subtitle !== undefined)
    sanitized.subtitle = updates.subtitle.trim().slice(0, SCHEMA_LIMITS.THESIS_SUBTITLE_MAX);
  if (updates.authorName !== undefined)
    sanitized.authorName = updates.authorName.trim().slice(0, SCHEMA_LIMITS.AUTHOR_NAME_MAX);
  if (updates.nim !== undefined)
    sanitized.nim = updates.nim.trim().slice(0, SCHEMA_LIMITS.NIM_MAX);
  if (updates.programStudi !== undefined)
    sanitized.programStudi = updates.programStudi.trim().slice(0, SCHEMA_LIMITS.PRODI_MAX);
  if (updates.fakultas !== undefined)
    sanitized.fakultas = updates.fakultas.trim().slice(0, SCHEMA_LIMITS.FAKULTAS_MAX);
  if (updates.universitas !== undefined)
    sanitized.universitas = updates.universitas.trim().slice(0, SCHEMA_LIMITS.UNIVERSITAS_MAX);
  if (updates.year !== undefined)
    sanitized.year = updates.year.trim().slice(0, SCHEMA_LIMITS.YEAR_MAX);
  if (updates.supervisor1 !== undefined)
    sanitized.supervisor1 = updates.supervisor1.trim().slice(0, SCHEMA_LIMITS.SUPERVISOR_MAX);
  if (updates.supervisor2 !== undefined)
    sanitized.supervisor2 = updates.supervisor2.trim().slice(0, SCHEMA_LIMITS.SUPERVISOR_MAX);
  if (updates.methodology !== undefined) sanitized.methodology = updates.methodology;
  if (updates.citationStyle !== undefined) sanitized.citationStyle = updates.citationStyle;
  if (updates.status !== undefined) sanitized.status = updates.status;
  if (updates.abstractId !== undefined)
    sanitized.abstractId = updates.abstractId.slice(0, SCHEMA_LIMITS.ABSTRACT_MAX);
  if (updates.abstractEn !== undefined)
    sanitized.abstractEn = updates.abstractEn.slice(0, SCHEMA_LIMITS.ABSTRACT_MAX);
  if (updates.abstractKeywords !== undefined)
    sanitized.abstractKeywords = updates.abstractKeywords
      .map((k) => k.trim().slice(0, SCHEMA_LIMITS.KEYWORD_ITEM_MAX))
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.KEYWORDS_MAX_COUNT);

  try {
    await updateDoc(doc(db, 'theses', thesisId), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteThesisCascade(uid: string, thesisId: string): Promise<void> {
  const subcollections = ['chapters', 'references', 'notes'] as const;
  for (const sub of subcollections) {
    const subPath = `theses/${thesisId}/${sub}`;
    try {
      const snap = await getDocs(
        query(collection(db, subPath), where('ownerId', '==', uid), limit(200))
      );
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, subPath);
    }
  }

  try {
    await deleteDoc(doc(db, 'theses', thesisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `theses/${thesisId}`);
  }
}

export async function saveChapterContent(
  thesisId: string,
  chapterId: string,
  content: string,
  status: ChapterStatus
): Promise<void> {
  const path = `theses/${thesisId}/chapters/${chapterId}`;
  const trimmedSafe = content.slice(0, SCHEMA_LIMITS.CHAPTER_CONTENT_MAX);
  const words = countWords(trimmedSafe);

  try {
    await updateDoc(doc(db, 'theses', thesisId, 'chapters', chapterId), {
      content: trimmedSafe,
      wordCount: words,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChapterMeta(
  thesisId: string,
  chapterId: string,
  updates: {
    sectionCode?: string;
    sectionTitle?: string;
    targetWords?: number;
    status?: ChapterStatus;
  }
): Promise<void> {
  const path = `theses/${thesisId}/chapters/${chapterId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.sectionCode !== undefined)
    payload.sectionCode = updates.sectionCode.trim().slice(0, SCHEMA_LIMITS.CHAPTER_CODE_MAX);
  if (updates.sectionTitle !== undefined)
    payload.sectionTitle = updates.sectionTitle.trim().slice(0, SCHEMA_LIMITS.CHAPTER_TITLE_MAX);
  if (updates.targetWords !== undefined)
    payload.targetWords = Math.max(0, Math.min(50000, Math.round(updates.targetWords)));
  if (updates.status !== undefined) payload.status = updates.status;

  try {
    await updateDoc(doc(db, 'theses', thesisId, 'chapters', chapterId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addChapterSection(
  uid: string,
  thesisId: string,
  input: {
    babNumber: number;
    babTitle: string;
    sectionCode: string;
    sectionTitle: string;
    orderIndex: number;
    targetWords?: number;
  }
): Promise<string> {
  const chapterId = makeDocId(`ch_${input.babNumber}`);
  const path = `theses/${thesisId}/chapters/${chapterId}`;
  try {
    await setDoc(doc(db, 'theses', thesisId, 'chapters', chapterId), {
      thesisId,
      ownerId: uid,
      babNumber: input.babNumber,
      babTitle: input.babTitle.slice(0, SCHEMA_LIMITS.CHAPTER_BAB_TITLE_MAX),
      sectionCode: input.sectionCode.trim().slice(0, SCHEMA_LIMITS.CHAPTER_CODE_MAX),
      sectionTitle: input.sectionTitle.trim().slice(0, SCHEMA_LIMITS.CHAPTER_TITLE_MAX),
      orderIndex: input.orderIndex,
      content: '',
      targetWords: input.targetWords ?? 400,
      wordCount: 0,
      status: 'belum_mulai' as ChapterStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return chapterId;
}

export async function deleteChapterSection(
  thesisId: string,
  chapterId: string
): Promise<void> {
  const path = `theses/${thesisId}/chapters/${chapterId}`;
  try {
    await deleteDoc(doc(db, 'theses', thesisId, 'chapters', chapterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface ReferenceInput {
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
}

export async function addReference(
  uid: string,
  thesisId: string,
  input: ReferenceInput
): Promise<string> {
  const refId = makeDocId('ref');
  const path = `theses/${thesisId}/references/${refId}`;
  try {
    await setDoc(doc(db, 'theses', thesisId, 'references', refId), {
      thesisId,
      ownerId: uid,
      sourceType: input.sourceType,
      authors: input.authors.trim().slice(0, SCHEMA_LIMITS.REF_AUTHORS_MAX),
      year: input.year.trim().slice(0, SCHEMA_LIMITS.REF_YEAR_MAX),
      title: input.title.trim().slice(0, SCHEMA_LIMITS.REF_TITLE_MAX),
      publisherOrJournal: input.publisherOrJournal.trim().slice(0, SCHEMA_LIMITS.REF_PUBLISHER_MAX),
      volume: input.volume.trim().slice(0, SCHEMA_LIMITS.REF_VOL_ISSUE_MAX),
      issue: input.issue.trim().slice(0, SCHEMA_LIMITS.REF_VOL_ISSUE_MAX),
      pages: input.pages.trim().slice(0, SCHEMA_LIMITS.REF_PAGES_MAX),
      doiOrUrl: input.doiOrUrl.trim().slice(0, SCHEMA_LIMITS.REF_URL_MAX),
      notes: input.notes.trim().slice(0, SCHEMA_LIMITS.REF_NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return refId;
}

export async function updateReference(
  thesisId: string,
  refId: string,
  input: ReferenceInput
): Promise<void> {
  const path = `theses/${thesisId}/references/${refId}`;
  try {
    await updateDoc(doc(db, 'theses', thesisId, 'references', refId), {
      sourceType: input.sourceType,
      authors: input.authors.trim().slice(0, SCHEMA_LIMITS.REF_AUTHORS_MAX),
      year: input.year.trim().slice(0, SCHEMA_LIMITS.REF_YEAR_MAX),
      title: input.title.trim().slice(0, SCHEMA_LIMITS.REF_TITLE_MAX),
      publisherOrJournal: input.publisherOrJournal.trim().slice(0, SCHEMA_LIMITS.REF_PUBLISHER_MAX),
      volume: input.volume.trim().slice(0, SCHEMA_LIMITS.REF_VOL_ISSUE_MAX),
      issue: input.issue.trim().slice(0, SCHEMA_LIMITS.REF_VOL_ISSUE_MAX),
      pages: input.pages.trim().slice(0, SCHEMA_LIMITS.REF_PAGES_MAX),
      doiOrUrl: input.doiOrUrl.trim().slice(0, SCHEMA_LIMITS.REF_URL_MAX),
      notes: input.notes.trim().slice(0, SCHEMA_LIMITS.REF_NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReference(thesisId: string, refId: string): Promise<void> {
  const path = `theses/${thesisId}/references/${refId}`;
  try {
    await deleteDoc(doc(db, 'theses', thesisId, 'references', refId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addAdvisorNote(
  uid: string,
  thesisId: string,
  input: {
    chapterId: string;
    chapterLabel: string;
    source: NoteSource;
    content: string;
  }
): Promise<string> {
  const noteId = makeDocId('note');
  const path = `theses/${thesisId}/notes/${noteId}`;
  try {
    await setDoc(doc(db, 'theses', thesisId, 'notes', noteId), {
      thesisId,
      ownerId: uid,
      chapterId: input.chapterId.slice(0, 128),
      chapterLabel: input.chapterLabel.slice(0, 120),
      source: input.source,
      content: input.content.trim().slice(0, SCHEMA_LIMITS.NOTE_CONTENT_MAX),
      resolved: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return noteId;
}

export async function toggleAdvisorNoteResolved(
  thesisId: string,
  noteId: string,
  resolved: boolean
): Promise<void> {
  const path = `theses/${thesisId}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, 'theses', thesisId, 'notes', noteId), {
      resolved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdvisorNote(thesisId: string, noteId: string): Promise<void> {
  const path = `theses/${thesisId}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'theses', thesisId, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
