import { useMemo } from 'react';
import { FileDown, FileText, Printer } from 'lucide-react';
import { exportToMarkdown, exportToWordDoc } from '../lib/exportManuscript';
import { formatBibliographyEntry, toRoman } from '../lib/thesisTemplates';
import type { BibliographyRef, ChapterSection, Thesis } from '../types/thesis';

interface ManuscriptPreviewViewProps {
  thesis: Thesis;
  chapters: ChapterSection[];
  references: BibliographyRef[];
}

export function ManuscriptPreviewView({
  thesis,
  chapters,
  references,
}: ManuscriptPreviewViewProps) {
  const groupedBabs = useMemo(() => {
    const sorted = [...chapters].sort(
      (a, b) => a.babNumber - b.babNumber || a.orderIndex - b.orderIndex
    );
    const map = new Map<number, ChapterSection[]>();
    for (const ch of sorted) {
      const arr = map.get(ch.babNumber) || [];
      arr.push(ch);
      map.set(ch.babNumber, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [chapters]);

  const sortedRefs = useMemo(() => {
    return thesis.citationStyle === 'IEEE'
      ? references
      : [...references].sort((a, b) => a.authors.localeCompare(b.authors));
  }, [references, thesis.citationStyle]);

  const renderContentBlocks = (content: string) => {
    const blocks = content
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);

    if (blocks.length === 0) {
      return (
        <p className="text-sm italic text-zinc-400">[Bagian ini belum ditulis]</p>
      );
    }

    return blocks.map((block, idx) => {
      if (block.startsWith('### ')) {
        return (
          <h4 key={idx} className="text-base font-semibold text-zinc-900 mt-4 mb-2">
            {block.slice(4)}
          </h4>
        );
      }
      if (block.startsWith('## ')) {
        return (
          <h3 key={idx} className="text-base font-semibold text-zinc-900 mt-5 mb-2">
            {block.slice(3)}
          </h3>
        );
      }
      const lines = block.split('\n').map((l) => l.trim());
      if (lines.every((l) => /^[-*•]\s+/.test(l))) {
        return (
          <ul key={idx} className="list-disc pl-6 space-y-1 my-2 text-[15px] leading-[1.75]">
            {lines.map((l, i) => (
              <li key={i}>{l.replace(/^[-*•]\s+/, '')}</li>
            ))}
          </ul>
        );
      }
      if (lines.every((l) => /^\d+[.)]\s+/.test(l))) {
        return (
          <ol key={idx} className="list-decimal pl-6 space-y-1 my-2 text-[15px] leading-[1.75]">
            {lines.map((l, i) => (
              <li key={i}>{l.replace(/^\d+[.)]\s+/, '')}</li>
            ))}
          </ol>
        );
      }
      return (
        <p
          key={idx}
          className="text-[15px] leading-[1.8] text-justify indent-8 mb-3 whitespace-pre-line"
        >
          {block}
        </p>
      );
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-200/60">
      {/* Export Toolbar (Hidden during Print) */}
      <div className="no-print sticky top-0 z-20 bg-white border-b border-zinc-200 px-6 py-3">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-zinc-600">
            Pratinjau Tata Letak A4 · Gaya Sitasi {thesis.citationStyle}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => exportToMarkdown(thesis, chapters, references)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Ekspor Markdown</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={() => exportToWordDoc(thesis, chapters, references)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Unduh Word (.doc)</span>
            </button>
          </div>
        </div>
      </div>

      {/* A4 Manuscript Sheets */}
      <div className="print-only-container max-w-[820px] mx-auto my-8 space-y-8 px-4 pb-16 font-serif text-zinc-900">
        {/* COVER / HALAMAN JUDUL */}
        <section className="bg-white border border-zinc-300 shadow-sm px-14 py-16 text-center flex flex-col justify-between min-h-[1040px]">
          <div className="space-y-4 pt-6">
            <h1 className="font-serif text-xl font-bold uppercase tracking-wide leading-relaxed">
              {thesis.title}
            </h1>
            {thesis.subtitle && (
              <p className="text-base text-zinc-700">{thesis.subtitle}</p>
            )}
          </div>

          <div className="space-y-3 my-10">
            <p className="text-base font-bold tracking-widest">SKRIPSI</p>
            <p className="text-sm text-zinc-700 max-w-md mx-auto leading-relaxed">
              Diajukan untuk memenuhi salah satu syarat memperoleh gelar Sarjana pada Program
              Studi {thesis.programStudi || '...'}
            </p>
          </div>

          <div className="space-y-2 my-8">
            <p className="text-sm">Oleh:</p>
            <p className="text-base font-bold">{thesis.authorName}</p>
            <p className="text-sm tabular-nums">NIM. {thesis.nim || '-'}</p>
          </div>

          <div className="space-y-1 text-sm text-zinc-700">
            {thesis.supervisor1 && <p>Pembimbing I: {thesis.supervisor1}</p>}
            {thesis.supervisor2 && <p>Pembimbing II: {thesis.supervisor2}</p>}
          </div>

          <div className="pt-10 text-sm font-bold uppercase leading-relaxed">
            <p>PROGRAM STUDI {thesis.programStudi || '...'}</p>
            <p>FAKULTAS {thesis.fakultas || '...'}</p>
            <p>{thesis.universitas || 'UNIVERSITAS ...'}</p>
            <p className="tabular-nums">{thesis.year}</p>
          </div>
        </section>

        {/* ABSTRAK */}
        <section className="print-page-break bg-white border border-zinc-300 shadow-sm px-14 py-16">
          <h2 className="font-serif text-lg font-bold text-center uppercase mb-6">
            ABSTRAK
          </h2>
          <p className="font-semibold text-[15px] mb-3">{thesis.title}</p>
          <p className="text-[15px] leading-[1.8] text-justify whitespace-pre-line">
            {thesis.abstractId || '[Abstrak Bahasa Indonesia belum diisi]'}
          </p>
          {thesis.abstractKeywords.length > 0 && (
            <p className="text-[15px] mt-4">
              <strong>Kata Kunci:</strong> {thesis.abstractKeywords.join(', ')}
            </p>
          )}

          {thesis.abstractEn && (
            <div className="mt-10 pt-8 border-t border-zinc-200">
              <h2 className="font-serif text-lg font-bold text-center uppercase mb-4">
                ABSTRACT
              </h2>
              <p className="text-[15px] leading-[1.8] text-justify whitespace-pre-line">
                {thesis.abstractEn}
              </p>
            </div>
          )}
        </section>

        {/* DAFTAR ISI */}
        <section className="print-page-break bg-white border border-zinc-300 shadow-sm px-14 py-16">
          <h2 className="font-serif text-lg font-bold text-center uppercase mb-8">
            DAFTAR ISI
          </h2>
          <div className="space-y-4 text-[15px]">
            {groupedBabs.map(([babNum, items]) => (
              <div key={babNum} className="space-y-1.5">
                <p className="font-bold">
                  BAB {toRoman(babNum)} {items[0]?.babTitle}
                </p>
                <div className="pl-6 space-y-1">
                  {items.map((sec) => (
                    <div key={sec.id} className="flex items-baseline justify-between gap-4">
                      <span>
                        {sec.sectionCode} {sec.sectionTitle}
                      </span>
                      <span className="text-xs font-mono text-zinc-500 tabular-nums shrink-0">
                        {sec.wordCount} kata
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="font-bold pt-2">DAFTAR PUSTAKA</p>
          </div>
        </section>

        {/* BAB I - V */}
        {groupedBabs.map(([babNum, items]) => (
          <section
            key={babNum}
            className="print-page-break bg-white border border-zinc-300 shadow-sm px-14 py-16 space-y-6"
          >
            <div className="text-center font-bold text-lg leading-relaxed mb-8">
              <p>BAB {toRoman(babNum)}</p>
              <p className="uppercase">{items[0]?.babTitle}</p>
            </div>

            {items.map((sec) => (
              <div key={sec.id} className="space-y-2">
                <h3 className="text-base font-bold text-zinc-900 pt-2">
                  {sec.sectionCode} {sec.sectionTitle}
                </h3>
                {renderContentBlocks(sec.content)}
              </div>
            ))}
          </section>
        ))}

        {/* DAFTAR PUSTAKA */}
        <section className="print-page-break bg-white border border-zinc-300 shadow-sm px-14 py-16">
          <h2 className="font-serif text-lg font-bold text-center uppercase mb-8">
            DAFTAR PUSTAKA
          </h2>
          {sortedRefs.length === 0 ? (
            <p className="text-sm italic text-zinc-400 text-center">
              Belum ada referensi yang ditambahkan.
            </p>
          ) : (
            <div className="space-y-3">
              {sortedRefs.map((ref, idx) => (
                <p
                  key={ref.id}
                  className="text-[15px] leading-[1.7] text-justify pl-8 -indent-8"
                >
                  {formatBibliographyEntry(ref, thesis.citationStyle, idx + 1)}
                </p>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
