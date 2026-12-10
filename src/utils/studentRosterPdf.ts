import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parseStudentRosterLines, type ParsedStudentRosterEntry } from './studentRosterParser';

export { parseStudentRosterLines, type ParsedStudentRosterEntry } from './studentRosterParser';

interface PdfTextItem {
  str: string;
  transform: number[];
}

interface PositionedText {
  x: number;
  text: string;
}

interface TextLine {
  y: number;
  items: PositionedText[];
}

function isPdfTextItem(item: unknown): item is PdfTextItem {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<PdfTextItem>;
  return (
    typeof candidate.str === 'string' &&
    Array.isArray(candidate.transform) &&
    typeof candidate.transform[4] === 'number' &&
    typeof candidate.transform[5] === 'number'
  );
}

export async function extractStudentRosterFromPdf(file: File): Promise<ParsedStudentRosterEntry[]> {
  if (file.size === 0) throw new Error('The selected PDF is empty.');
  if (file.size > 20 * 1024 * 1024) throw new Error('PDF files must be 20 MB or smaller.');

  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await loadingTask.promise;
  try {
    const orderedLines: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageLines: TextLine[] = [];

      for (const item of content.items) {
        if (!isPdfTextItem(item) || !item.str.trim()) continue;
        const x = item.transform[4];
        const y = item.transform[5];
        let line = pageLines.find((candidate) => Math.abs(candidate.y - y) < 3);
        if (!line) {
          line = { y, items: [] };
          pageLines.push(line);
        }
        line.items.push({ x, text: item.str });
      }

      orderedLines.push(
        ...pageLines
          .sort((a, b) => b.y - a.y)
          .map((line) =>
            line.items
              .sort((a, b) => a.x - b.x)
              .map((item) => item.text)
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim(),
          )
          .filter(Boolean),
      );
    }

    return parseStudentRosterLines(orderedLines);
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }
}
