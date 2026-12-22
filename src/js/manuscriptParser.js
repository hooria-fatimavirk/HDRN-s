import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export function splitManuscriptIntoChapters(rawText) {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [
      {
        title: 'Chapter 1: Uploaded Manuscript',
        narratorVoice: 'Multi-Character Cast',
        rawText: 'Narrator: Empty file uploaded.',
      },
    ];
  }

  const chapterRegex =
    /(?=^(?:Chapter|CHAPTER|Prologue|PROLOGUE|Epilogue|EPILOGUE)\s*(?:\d+|[IVXLCDM]+|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten)?[^\n]*$)/gm;
  const parts = normalized
    .split(chapterRegex)
    .map((p) => p.trim())
    .filter((p) => p.length > 20);

  if (parts.length > 1) {
    return parts.slice(0, 15).map((section, idx) => {
      const lines = section
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const heading = lines[0]?.slice(0, 100) || `Chapter ${idx + 1}`;
      const body = lines.slice(1).join('\n') || section;
      return {
        title: heading,
        narratorVoice: 'Multi-Character Cast',
        rawText: body.slice(0, 12000),
      };
    });
  }

  const sentences = normalized.split(/(?<=[.!?])\s+/);
  const chunks = [];
  let buffer = '';
  let chNum = 1;

  for (const s of sentences) {
    if ((buffer + ' ' + s).length > 1800 && buffer.length > 400) {
      chunks.push({
        title: `Chapter ${chNum}`,
        narratorVoice: 'Multi-Character Cast',
        rawText: buffer.trim(),
      });
      buffer = s;
      chNum += 1;
      if (chunks.length >= 14) break;
    } else {
      buffer = buffer ? `${buffer}\n${s}` : s;
    }
  }
  if (buffer.trim()) {
    chunks.push({
      title: `Chapter ${chNum}`,
      narratorVoice: 'Multi-Character Cast',
      rawText: buffer.trim().slice(0, 12000),
    });
  }

  return chunks;
}

export async function parseUploadedManuscriptFile(file) {
  const suggestedTitle = file.name
    .replace(/\.(pdf|txt|md)$/i, '')
    .replace(/[_-]+/g, ' ')
    .slice(0, 120);

  if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const maxPages = Math.min(pdf.numPages, 120);
    const pageTexts = [];

    for (let pageNum = 1; pageNum <= maxPages; pageNum += 1) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const lines = [];
      let currentLine = '';
      for (const item of content.items) {
        if ('str' in item) {
          currentLine += (currentLine && !currentLine.endsWith(' ') ? ' ' : '') + item.str;
          if ('hasEOL' in item && item.hasEOL) {
            if (currentLine.trim()) lines.push(currentLine.trim());
            currentLine = '';
          }
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pageTexts.push(lines.join('\n'));
    }

    const fullText = pageTexts.join('\n\n');
    return {
      suggestedTitle,
      chapters: splitManuscriptIntoChapters(fullText),
    };
  }

  const text = await file.text();
  return {
    suggestedTitle,
    chapters: splitManuscriptIntoChapters(text),
  };
}
