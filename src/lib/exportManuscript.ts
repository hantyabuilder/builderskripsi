import {
  formatBibliographyEntry,
  toRoman,
} from './thesisTemplates';
import type {
  BibliographyRef,
  ChapterSection,
  Thesis,
} from '../types/thesis';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatProseParagraphs(content: string): string {
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) {
    return '<p style="color:#666;font-style:italic;">[Bagian ini belum diisi]</p>';
  }

  return blocks
    .map((block) => {
      if (block.startsWith('### ')) {
        return `<h4 style="font-size:12pt;font-weight:bold;margin:12pt 0 6pt 0;">${escapeHtml(
          block.slice(4)
        )}</h4>`;
      }
      if (block.startsWith('## ')) {
        return `<h3 style="font-size:12pt;font-weight:bold;margin:14pt 0 6pt 0;">${escapeHtml(
          block.slice(3)
        )}</h3>`;
      }
      const lines = block.split('\n').map((l) => l.trim());
      const isBullet = lines.every((l) => /^[-*•]\s+/.test(l));
      if (isBullet) {
        const items = lines
          .map((l) => `<li>${escapeHtml(l.replace(/^[-*•]\s+/, ''))}</li>`)
          .join('');
        return `<ul style="margin:6pt 0 6pt 18pt;line-height:1.5;">${items}</ul>`;
      }
      const isOrdered = lines.every((l) => /^\d+[.)]\s+/.test(l));
      if (isOrdered) {
        const items = lines
          .map((l) => `<li>${escapeHtml(l.replace(/^\d+[.)]\s+/, ''))}</li>`)
          .join('');
        return `<ol style="margin:6pt 0 6pt 18pt;line-height:1.5;">${items}</ol>`;
      }
      return `<p style="text-align:justify;text-indent:1.25cm;line-height:1.5;margin:0 0 8pt 0;">${escapeHtml(
        block
      ).replace(/\n/g, '<br />')}</p>`;
    })
    .join('\n');
}

export function exportToWordDoc(
  thesis: Thesis,
  chapters: ChapterSection[],
  references: BibliographyRef[]
) {
  const sortedChapters = [...chapters].sort(
    (a, b) => a.babNumber - b.babNumber || a.orderIndex - b.orderIndex
  );

  const groupedByBab = new Map<number, ChapterSection[]>();
  for (const ch of sortedChapters) {
    const arr = groupedByBab.get(ch.babNumber) || [];
    arr.push(ch);
    groupedByBab.set(ch.babNumber, arr);
  }

  const sortedRefs =
    thesis.citationStyle === 'IEEE'
      ? references
      : [...references].sort((a, b) => a.authors.localeCompare(b.authors));

  const tocItems = Array.from(groupedByBab.entries())
    .map(([babNum, items]) => {
      const babTitle = items[0]?.babTitle || '';
      const subItems = items
        .map(
          (item) =>
            `<div style="margin-left:18pt;line-height:1.5;">${escapeHtml(
              item.sectionCode
            )} ${escapeHtml(item.sectionTitle)}</div>`
        )
        .join('');
      return `<div style="margin-top:6pt;font-weight:bold;line-height:1.5;">BAB ${toRoman(
        babNum
      )} ${escapeHtml(babTitle)}</div>${subItems}`;
    })
    .join('\n');

  const babBlocks = Array.from(groupedByBab.entries())
    .map(([babNum, items]) => {
      const babTitle = items[0]?.babTitle || '';
      const sectionHtml = items
        .map(
          (sec) => `
          <h3 style="font-size:12pt;font-weight:bold;margin:16pt 0 8pt 0;">
            ${escapeHtml(sec.sectionCode)} ${escapeHtml(sec.sectionTitle)}
          </h3>
          ${formatProseParagraphs(sec.content)}
        `
        )
        .join('\n');

      return `
        <br clear="all" style="page-break-before:always" />
        <div style="text-align:center;font-weight:bold;font-size:14pt;line-height:1.5;margin-bottom:18pt;">
          BAB ${toRoman(babNum)}<br />
          ${escapeHtml(babTitle.toUpperCase())}
        </div>
        ${sectionHtml}
      `;
    })
    .join('\n');

  const bibliographyHtml =
    sortedRefs.length > 0
      ? sortedRefs
          .map(
            (ref, idx) =>
              `<p style="text-align:justify;padding-left:1.25cm;text-indent:-1.25cm;line-height:1.5;margin:0 0 8pt 0;">${escapeHtml(
                formatBibliographyEntry(ref, thesis.citationStyle, idx + 1)
              )}</p>`
          )
          .join('\n')
      : '<p style="color:#666;font-style:italic;">Belum ada referensi pada daftar pustaka.</p>';

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(thesis.title)}</title>
  <style>
    @page WordSection1 {
      size: 21cm 29.7cm;
      margin: 4cm 3cm 3cm 4cm;
    }
    div.WordSection1 {
      page: WordSection1;
    }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 12pt;
      color: #000000;
    }
  </style>
</head>
<body>
  <div class="WordSection1">
    <!-- COVER / HALAMAN JUDUL -->
    <div style="text-align:center;line-height:1.5;">
      <p style="font-size:14pt;font-weight:bold;text-transform:uppercase;margin:0 0 12pt 0;">
        ${escapeHtml(thesis.title)}
      </p>
      ${
        thesis.subtitle
          ? `<p style="font-size:12pt;margin:0 0 28pt 0;">${escapeHtml(thesis.subtitle)}</p>`
          : '<div style="height:28pt;"></div>'
      }
      <p style="font-size:12pt;font-weight:bold;margin:24pt 0;">SKRIPSI</p>
      <p style="font-size:11pt;margin:0 0 36pt 0;">
        Diajukan untuk memenuhi salah satu syarat memperoleh gelar Sarjana<br />
        pada Program Studi ${escapeHtml(thesis.programStudi || '...')}
      </p>
      <p style="font-size:12pt;margin:36pt 0 6pt 0;">Oleh:</p>
      <p style="font-size:12pt;font-weight:bold;margin:0;">${escapeHtml(thesis.authorName)}</p>
      <p style="font-size:12pt;margin:0 0 36pt 0;">NIM. ${escapeHtml(thesis.nim || '-')}</p>
      ${
        thesis.supervisor1
          ? `<p style="font-size:11pt;margin:0 0 4pt 0;">Pembimbing I: ${escapeHtml(
              thesis.supervisor1
            )}</p>`
          : ''
      }
      ${
        thesis.supervisor2
          ? `<p style="font-size:11pt;margin:0 0 28pt 0;">Pembimbing II: ${escapeHtml(
              thesis.supervisor2
            )}</p>`
          : '<div style="height:24pt;"></div>'
      }
      <p style="font-size:12pt;font-weight:bold;text-transform:uppercase;margin:36pt 0 0 0;">
        PROGRAM STUDI ${escapeHtml((thesis.programStudi || '...').toUpperCase())}<br />
        FAKULTAS ${escapeHtml((thesis.fakultas || '...').toUpperCase())}<br />
        ${escapeHtml((thesis.universitas || 'UNIVERSITAS ...').toUpperCase())}<br />
        ${escapeHtml(thesis.year || String(new Date().getFullYear()))}
      </p>
    </div>

    <!-- ABSTRAK -->
    <br clear="all" style="page-break-before:always" />
    <div style="text-align:center;font-weight:bold;font-size:14pt;margin-bottom:16pt;">ABSTRAK</div>
    <p style="font-weight:bold;margin-bottom:8pt;">${escapeHtml(thesis.title)}</p>
    <p style="text-align:justify;line-height:1.5;">
      ${escapeHtml(thesis.abstractId || '[Abstrak Bahasa Indonesia belum diisi]')}
    </p>
    ${
      thesis.abstractKeywords.length > 0
        ? `<p style="margin-top:10pt;"><strong>Kata Kunci:</strong> ${escapeHtml(
            thesis.abstractKeywords.join(', ')
          )}</p>`
        : ''
    }

    <!-- DAFTAR ISI -->
    <br clear="all" style="page-break-before:always" />
    <div style="text-align:center;font-weight:bold;font-size:14pt;margin-bottom:16pt;">DAFTAR ISI</div>
    ${tocItems}
    <div style="margin-top:6pt;font-weight:bold;">DAFTAR PUSTAKA</div>

    <!-- ISI BAB I - V -->
    ${babBlocks}

    <!-- DAFTAR PUSTAKA -->
    <br clear="all" style="page-break-before:always" />
    <div style="text-align:center;font-weight:bold;font-size:14pt;margin-bottom:18pt;">DAFTAR PUSTAKA</div>
    ${bibliographyHtml}
  </div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFile = thesis.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '_')
    .slice(0, 48);
  a.href = url;
  a.download = `${safeFile || 'naskah_skripsi'}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToMarkdown(
  thesis: Thesis,
  chapters: ChapterSection[],
  references: BibliographyRef[]
) {
  const sortedChapters = [...chapters].sort(
    (a, b) => a.babNumber - b.babNumber || a.orderIndex - b.orderIndex
  );
  const groupedByBab = new Map<number, ChapterSection[]>();
  for (const ch of sortedChapters) {
    const arr = groupedByBab.get(ch.babNumber) || [];
    arr.push(ch);
    groupedByBab.set(ch.babNumber, arr);
  }

  const lines: string[] = [
    `# ${thesis.title}`,
    thesis.subtitle ? `*${thesis.subtitle}*` : '',
    '',
    `**Penulis:** ${thesis.authorName} (${thesis.nim || '-'})`,
    `**Program Studi:** ${thesis.programStudi || '-'} · **Fakultas:** ${thesis.fakultas || '-'}`,
    `**Universitas:** ${thesis.universitas || '-'} (${thesis.year})`,
    thesis.supervisor1 ? `**Pembimbing I:** ${thesis.supervisor1}` : '',
    thesis.supervisor2 ? `**Pembimbing II:** ${thesis.supervisor2}` : '',
    '',
    '---',
    '',
    '## ABSTRAK',
    thesis.abstractId || '_Belum diisi_',
    thesis.abstractKeywords.length > 0
      ? `\n**Kata Kunci:** ${thesis.abstractKeywords.join(', ')}`
      : '',
    '',
  ];

  for (const [babNum, items] of groupedByBab.entries()) {
    const babTitle = items[0]?.babTitle || '';
    lines.push(`## BAB ${toRoman(babNum)}: ${babTitle}`);
    lines.push('');
    for (const sec of items) {
      lines.push(`### ${sec.sectionCode} ${sec.sectionTitle}`);
      lines.push('');
      lines.push(sec.content.trim() || '_Bagian ini belum diisi._');
      lines.push('');
    }
  }

  lines.push('## DAFTAR PUSTAKA');
  lines.push('');
  const sortedRefs =
    thesis.citationStyle === 'IEEE'
      ? references
      : [...references].sort((a, b) => a.authors.localeCompare(b.authors));
  sortedRefs.forEach((ref, idx) => {
    lines.push(`- ${formatBibliographyEntry(ref, thesis.citationStyle, idx + 1)}`);
  });

  const blob = new Blob([lines.filter((l) => l !== undefined).join('\n')], {
    type: 'text/markdown;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFile = thesis.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '_')
    .slice(0, 48);
  a.href = url;
  a.download = `${safeFile || 'naskah_skripsi'}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
