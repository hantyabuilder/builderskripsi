import type {
  BibliographyRef,
  ChapterStatus,
  CitationStyle,
  Methodology,
  SourceType,
  ThesisStatus,
} from '../types/thesis';

export interface ChapterBlueprintItem {
  babNumber: number;
  babTitle: string;
  sectionCode: string;
  sectionTitle: string;
  targetWords: number;
  starterPrompt: string;
}

export const METHODOLOGY_LABELS: Record<Methodology, string> = {
  kuantitatif: 'Kuantitatif',
  kualitatif: 'Kualitatif',
  rnd: 'Research & Development (R&D)',
  slr: 'Systematic Literature Review',
  campuran: 'Metode Campuran (Mixed Methods)',
};

export const THESIS_STATUS_LABELS: Record<ThesisStatus, string> = {
  proposal: 'Tahap Proposal',
  penelitian: 'Penelitian & Olah Data',
  sidang: 'Persiapan Sidang',
  selesai: 'Naskah Final',
};

export const CHAPTER_STATUS_LABELS: Record<ChapterStatus, string> = {
  belum_mulai: 'Belum Mulai',
  draf: 'Draf',
  revisi: 'Perlu Revisi',
  selesai: 'Selesai',
};

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  jurnal: 'Artikel Jurnal',
  buku: 'Buku / Monograf',
  prosiding: 'Prosiding Seminar',
  skripsi_tesis: 'Skripsi / Tesis / Disertasi',
  web: 'Sumber Daring / Laporan Resmi',
};

export const BAB_TITLES: Record<number, string> = {
  1: 'PENDAHULUAN',
  2: 'TINJAUAN PUSTAKA',
  3: 'METODOLOGI PENELITIAN',
  4: 'HASIL DAN PEMBAHASAN',
  5: 'KESIMPULAN DAN SARAN',
  6: 'LAMPIRAN',
};

export function toRoman(num: number): string {
  const map: Record<number, string> = {
    1: 'I',
    2: 'II',
    3: 'III',
    4: 'IV',
    5: 'V',
    6: 'VI',
  };
  return map[num] || String(num);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function buildChapterOutline(methodology: Methodology): ChapterBlueprintItem[] {
  const bab1: ChapterBlueprintItem[] = [
    {
      babNumber: 1,
      babTitle: BAB_TITLES[1],
      sectionCode: '1.1',
      sectionTitle: 'Latar Belakang Masalah',
      targetWords: 900,
      starterPrompt:
        'Uraikan kesenjangan fenomena empiris dan riset terdahulu (piramida terbalik dari konteks makro ke isu spesifik di lokasi penelitian).',
    },
    {
      babNumber: 1,
      babTitle: BAB_TITLES[1],
      sectionCode: '1.2',
      sectionTitle: 'Identifikasi dan Batasan Masalah',
      targetWords: 350,
      starterPrompt:
        'Petakan masalah utama yang teramati dan tentukan ruang lingkup penelitian agar tetap fokus dan terukur.',
    },
    {
      babNumber: 1,
      babTitle: BAB_TITLES[1],
      sectionCode: '1.3',
      sectionTitle: 'Rumusan Masalah',
      targetWords: 200,
      starterPrompt:
        'Susun kalimat tanya penelitian yang operasional, spesifik, dan selaras dengan variabel atau fokus kajian.',
    },
    {
      babNumber: 1,
      babTitle: BAB_TITLES[1],
      sectionCode: '1.4',
      sectionTitle: 'Tujuan Penelitian',
      targetWords: 200,
      starterPrompt:
        'Rumuskan tujuan penelitian yang berkorespondensi langsung satu-per-satu dengan poin rumusan masalah.',
    },
    {
      babNumber: 1,
      babTitle: BAB_TITLES[1],
      sectionCode: '1.5',
      sectionTitle: 'Manfaat Penelitian',
      targetWords: 250,
      starterPrompt:
        'Jelaskan kontribusi teoretis (pengembangan keilmuan) dan kontribusi praktis bagi objek penelitian atau pemangku kepentingan.',
    },
  ];

  const bab2: ChapterBlueprintItem[] = [
    {
      babNumber: 2,
      babTitle: BAB_TITLES[2],
      sectionCode: '2.1',
      sectionTitle: 'Landasan Teori',
      targetWords: 1500,
      starterPrompt:
        'Jabarkan teori utama (grand theory) serta konsep-konsep kunci yang mendasari penelitian ini.',
    },
    {
      babNumber: 2,
      babTitle: BAB_TITLES[2],
      sectionCode: '2.2',
      sectionTitle: 'Penelitian Terdahulu',
      targetWords: 800,
      starterPrompt:
        'Sintesis 5–10 studi empiris mutakhir (5 tahun terakhir) untuk menunjukkan posisi kebaruan (novelty) riset Anda.',
    },
    {
      babNumber: 2,
      babTitle: BAB_TITLES[2],
      sectionCode: '2.3',
      sectionTitle: 'Kerangka Pemikiran',
      targetWords: 450,
      starterPrompt:
        'Jelaskan alur logis hubungan antarvariabel atau proposisi teoretis yang menjadi pijakan analisis.',
    },
  ];

  if (methodology === 'kuantitatif' || methodology === 'campuran') {
    bab2.push({
      babNumber: 2,
      babTitle: BAB_TITLES[2],
      sectionCode: '2.4',
      sectionTitle: 'Hipotesis Penelitian',
      targetWords: 300,
      starterPrompt:
        'Formulasikan hipotesis penelitian (H1, H2, dst.) berdasarkan sintesis teori dan temuan terdahulu.',
    });
  }

  let bab3: ChapterBlueprintItem[] = [];
  if (methodology === 'kuantitatif') {
    bab3 = [
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.1',
        sectionTitle: 'Jenis dan Desain Penelitian',
        targetWords: 400,
        starterPrompt: 'Jelaskan pendekatan kuantitatif (survei, eksperimen, atau kausal-komparatif) beserta alasannya.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.2',
        sectionTitle: 'Populasi, Sampel, dan Teknik Sampling',
        targetWords: 450,
        starterPrompt: 'Definisikan populasi target, rumus penentuan ukuran sampel, dan prosedur pengambilan sampel.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.3',
        sectionTitle: 'Definisi Operasional Variabel',
        targetWords: 500,
        starterPrompt: 'Rinci setiap variabel, dimensi, indikator pengukuran, dan skala Likert/rasio yang dipakai.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.4',
        sectionTitle: 'Teknik Pengumpulan Data dan Uji Instrumen',
        targetWords: 450,
        starterPrompt: 'Uraikan instrumen kuesioner/observasi serta prosedur uji validitas dan reliabilitas.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.5',
        sectionTitle: 'Teknik Analisis Data',
        targetWords: 500,
        starterPrompt: 'Paparkan statistik deskriptif, uji asumsi klasik, dan model pengujian hipotesis.',
      },
    ];
  } else if (methodology === 'kualitatif') {
    bab3 = [
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.1',
        sectionTitle: 'Pendekatan dan Jenis Penelitian',
        targetWords: 400,
        starterPrompt: 'Jelaskan desain kualitatif (studi kasus, fenomenologi, etnografi, atau deskriptif) serta relevansinya.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.2',
        sectionTitle: 'Lokasi dan Informan Penelitian',
        targetWords: 400,
        starterPrompt: 'Tentukan lokasi riset dan kriteria pemilihan informan (purposive / snowball sampling).',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.3',
        sectionTitle: 'Teknik Pengumpulan Data',
        targetWords: 450,
        starterPrompt: 'Jelaskan protokol wawancara mendalam, observasi partisipatif, dan studi dokumentasi.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.4',
        sectionTitle: 'Teknik Analisis Data dan Uji Keabsahan',
        targetWords: 500,
        starterPrompt: 'Uraikan tahapan reduksi data, penyajian, penarikan kesimpulan, serta triangulasi sumber/metode.',
      },
    ];
  } else if (methodology === 'rnd') {
    bab3 = [
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.1',
        sectionTitle: 'Model Pengembangan',
        targetWords: 450,
        starterPrompt: 'Jelaskan model pengembangan yang dipilih (mis. ADDIE, Borg & Gall, 4D, atau Agile) dan alasan pemilihannya.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.2',
        sectionTitle: 'Prosedur Pengembangan',
        targetWords: 600,
        starterPrompt: 'Uraikan langkah demi langkah dari analisis kebutuhan hingga implementasi dan evaluasi.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.3',
        sectionTitle: 'Desain Uji Coba Produk',
        targetWords: 450,
        starterPrompt: 'Tetapkan subjek uji coba ahli, uji skala terbatas, instrumen kelayakan, dan kriteria keberhasilan.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.4',
        sectionTitle: 'Teknik Analisis Data Kelayakan',
        targetWords: 400,
        starterPrompt: 'Paparkan konversi skor validasi ahli dan efektivitas produk sebelum/sesudah penggunaan.',
      },
    ];
  } else if (methodology === 'slr') {
    bab3 = [
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.1',
        sectionTitle: 'Protokol Tinjauan Pustaka (PRISMA)',
        targetWords: 450,
        starterPrompt: 'Jelaskan kerangka tinjauan sistematis (PRISMA) dan pertanyaan tinjauan (Research Questions).',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.2',
        sectionTitle: 'Strategi Pencarian dan Kriteria Inklusi-Eksklusi',
        targetWords: 500,
        starterPrompt: 'Rinci basis data akademik, kata kunci pencarian (Boolean query), rentang tahun, serta kriteria seleksi.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.3',
        sectionTitle: 'Penilaian Kualitas dan Ekstraksi Data',
        targetWords: 450,
        starterPrompt: 'Uraikan rubrik penilaian mutu studi (quality assessment) dan skema ekstraksi sintesis.',
      },
    ];
  } else {
    bab3 = [
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.1',
        sectionTitle: 'Desain Metode Campuran (Mixed Methods)',
        targetWords: 450,
        starterPrompt: 'Jelaskan tipe desain (explanatory sequential, exploratory sequential, atau convergent parallel).',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.2',
        sectionTitle: 'Tahap Kuantitatif: Sampel dan Instrumen',
        targetWords: 500,
        starterPrompt: 'Rinci populasi, sampel, variabel, dan uji instrumen kuantitatif.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.3',
        sectionTitle: 'Tahap Kualitatif: Informan dan Protokol',
        targetWords: 450,
        starterPrompt: 'Rinci strategi pemilihan informan, pedoman wawancara, dan triangulasi.',
      },
      {
        babNumber: 3,
        babTitle: BAB_TITLES[3],
        sectionCode: '3.4',
        sectionTitle: 'Strategi Integrasi dan Analisis Data',
        targetWords: 450,
        starterPrompt: 'Jelaskan bagaimana temuan kuantitatif dan kualitatif diintegrasikan pada tahap interpretasi.',
      },
    ];
  }

  const bab4: ChapterBlueprintItem[] = [
    {
      babNumber: 4,
      babTitle: BAB_TITLES[4],
      sectionCode: '4.1',
      sectionTitle:
        methodology === 'rnd'
          ? 'Hasil Pengembangan Produk'
          : 'Gambaran Umum Objek dan Data Penelitian',
      targetWords: 700,
      starterPrompt:
        'Sajikan profil subjek/objek penelitian, karakteristik responden, atau artefak awal yang dihasilkan.',
    },
    {
      babNumber: 4,
      babTitle: BAB_TITLES[4],
      sectionCode: '4.2',
      sectionTitle:
        methodology === 'rnd'
          ? 'Hasil Uji Kelayakan dan Implementasi'
          : 'Hasil Analisis Data',
      targetWords: 1200,
      starterPrompt:
        'Paparkan temuan empiris secara objektif (tabel ringkasan, tema wawancara, atau hasil pengujian statistik).',
    },
    {
      babNumber: 4,
      babTitle: BAB_TITLES[4],
      sectionCode: '4.3',
      sectionTitle: 'Pembahasan',
      targetWords: 1200,
      starterPrompt:
        'Interpretasikan temuan, bandingkan dengan penelitian terdahulu pada Bab II, dan jelaskan implikasi teoretisnya.',
    },
  ];

  const bab5: ChapterBlueprintItem[] = [
    {
      babNumber: 5,
      babTitle: BAB_TITLES[5],
      sectionCode: '5.1',
      sectionTitle: 'Kesimpulan',
      targetWords: 400,
      starterPrompt:
        'Jawab setiap rumusan masalah secara ringkas, tegas, dan berbasis temuan Bab IV tanpa memasukkan data baru.',
    },
    {
      babNumber: 5,
      babTitle: BAB_TITLES[5],
      sectionCode: '5.2',
      sectionTitle: 'Keterbatasan dan Saran',
      targetWords: 350,
      starterPrompt:
        'Akui batasan metodologis penelitian secara jujur dan berikan rekomendasi aplikatif serta arah riset berikutnya.',
    },
  ];

  return [...bab1, ...bab2, ...bab3, ...bab4, ...bab5];
}

export function formatInTextCitation(
  ref: BibliographyRef,
  style: CitationStyle,
  indexNumber: number
): string {
  const firstAuthor = ref.authors.split(/[,;&]/)[0]?.trim() || ref.authors.trim();
  const hasMultiple =
    ref.authors.includes('&') ||
    ref.authors.includes(';') ||
    ref.authors.toLowerCase().includes(' dkk') ||
    ref.authors.toLowerCase().includes(' et al');

  if (style === 'IEEE') {
    return `[${indexNumber}]`;
  }
  if (style === 'Chicago') {
    return `(${firstAuthor}${hasMultiple ? ' et al.' : ''} ${ref.year})`;
  }
  // APA 7
  return `(${firstAuthor}${hasMultiple ? ' et al.' : ''}, ${ref.year})`;
}

export function formatBibliographyEntry(
  ref: BibliographyRef,
  style: CitationStyle,
  indexNumber: number
): string {
  const volIssue =
    ref.volume && ref.issue
      ? `${ref.volume}(${ref.issue})`
      : ref.volume
      ? ref.volume
      : '';
  const pages = ref.pages ? `, ${ref.pages}` : '';
  const doiPart = ref.doiOrUrl ? ` ${ref.doiOrUrl}` : '';

  if (style === 'IEEE') {
    const venue = ref.publisherOrJournal ? `, ${ref.publisherOrJournal}` : '';
    const volStr = ref.volume ? `, vol. ${ref.volume}` : '';
    const issStr = ref.issue ? `, no. ${ref.issue}` : '';
    const pgStr = ref.pages ? `, pp. ${ref.pages}` : '';
    return `[${indexNumber}] ${ref.authors}, "${ref.title}"${venue}${volStr}${issStr}${pgStr}, ${ref.year}.${doiPart}`;
  }

  if (style === 'Chicago') {
    if (ref.sourceType === 'buku') {
      return `${ref.authors}. ${ref.year}. ${ref.title}. ${ref.publisherOrJournal}.${doiPart}`.trim();
    }
    return `${ref.authors}. ${ref.year}. "${ref.title}." ${ref.publisherOrJournal}${
      volIssue ? ` ${volIssue}` : ''
    }${ref.pages ? `: ${ref.pages}` : ''}.${doiPart}`.trim();
  }

  // Default APA 7th
  if (ref.sourceType === 'buku') {
    return `${ref.authors} (${ref.year}). ${ref.title}. ${ref.publisherOrJournal}.${doiPart}`.trim();
  }
  if (ref.sourceType === 'web') {
    return `${ref.authors} (${ref.year}). ${ref.title}. ${ref.publisherOrJournal}.${doiPart}`.trim();
  }
  return `${ref.authors} (${ref.year}). ${ref.title}. ${ref.publisherOrJournal}${
    volIssue ? `, ${volIssue}` : ''
  }${pages}.${doiPart}`.trim();
}
