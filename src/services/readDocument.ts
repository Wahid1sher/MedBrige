import { createWorker, PSM, type Worker } from 'tesseract.js';
export interface ReadDocumentResult {
  readonly text: string;
  readonly pages: number;
  readonly ocrPages: number;
  readonly confidence: number | null;
}
export interface ReadOptions {
  readonly signal?: AbortSignal;
  readonly language?: 'eng' | 'spa' | 'eng+spa';
  readonly rotation?: number;
  readonly onProgress?: (message: string) => void;
}
/**
 * Tidy text that came from a scan or a PDF, without changing its meaning:
 * re-join words a line break split, drop trailing spaces, keep paragraph breaks.
 */
export function cleanDocumentText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/(\p{Ll})-[\n](?=\p{Ll})/gu, '$1')
    .replace(/([^\n])\n(?=[a-z(\[{])/g, '$1 ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Turn a photo into the page a scanner would hand the recogniser: enlarged until the print is
 * about 30 px tall, grey, then split into ink and paper with a local (per-window) threshold, so
 * shadows, uneven light and a grey background do not swallow the small letters.
 */
function prepareForOcr(source: HTMLCanvasElement): HTMLCanvasElement {
  const longest = Math.max(source.width, source.height);
  const maxPixels = 2_200_000;
  let scale = Math.min(3, Math.max(1, 1800 / Math.max(1, longest)));
  if (source.width * source.height * scale * scale > maxPixels)
    scale = Math.sqrt(maxPixels / Math.max(1, source.width * source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return source;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  const image = context.getImageData(0, 0, width, height);
  const pixels = image.data;
  const grey = new Float32Array(width * height);
  let average = 0;
  for (let i = 0, g = 0; i < pixels.length; i += 4, g++) {
    const value = pixels[i]! * 0.299 + pixels[i + 1]! * 0.587 + pixels[i + 2]! * 0.114;
    grey[g] = value;
    average += value;
  }
  average /= grey.length;
  // Print is dark on light; a dark photo is read inverted rather than as noise.
  const invert = average < 110;
  const radius = Math.max(12, Math.round(Math.min(width, height) * 0.03));
  // Horizontal window sums, then vertical sums over those, give the local mean without
  // slicing the page into tiles that could cut a line of print in half.
  const rowSums = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let x = 0; x <= Math.min(radius, width - 1); x++) sum += grey[row + x]!;
    for (let x = 0; x < width; x++) {
      rowSums[row + x] = sum;
      if (x - radius >= 0) sum -= grey[row + x - radius]!;
      if (x + radius + 1 < width) sum += grey[row + x + radius + 1]!;
    }
  }
  const local = new Float32Array(width * height);
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = 0; y <= Math.min(radius, height - 1); y++) sum += rowSums[y * width + x]!;
    for (let y = 0; y < height; y++) {
      const top = Math.max(0, y - radius);
      const bottom = Math.min(height - 1, y + radius);
      const left = Math.max(0, x - radius);
      const right = Math.min(width - 1, x + radius);
      local[y * width + x] = sum / ((bottom - top + 1) * (right - left + 1));
      if (y - radius >= 0) sum -= rowSums[(y - radius) * width + x]!;
      if (y + radius + 1 < height) sum += rowSums[(y + radius + 1) * width + x]!;
    }
  }
  for (let i = 0, g = 0; i < pixels.length; i += 4, g++) {
    const value = invert ? 255 - grey[g]! : grey[g]!;
    const paper = invert ? 255 - local[g]! : local[g]!;
    const shade = value < paper * 0.85 ? 0 : 255;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = shade;
    pixels[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export function validateDocumentFile(
  file: Pick<File, 'size' | 'name' | 'type'>,
): 'text' | 'pdf' | 'image' | 'docx' {
  if (file.size === 0) throw new Error('This file is empty. Choose another file.');
  if (file.size > MAX_FILE_BYTES) throw new Error('Choose a file no larger than 20 MB.');
  if (file.type === 'text/plain' || /\.txt$/iu.test(file.name)) return 'text';
  if (file.type === 'application/pdf' || /\.pdf$/iu.test(file.name)) return 'pdf';
  if (
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    /\.docx$/iu.test(file.name)
  )
    return 'docx';
  if (/\.doc$/iu.test(file.name) || file.type === 'application/msword')
    throw new Error('Older .doc files are not supported. Save it as .docx or PDF first.');
  if (
    /^image\/(jpeg|png|webp|bmp)$/iu.test(file.type) ||
    /\.(jpg|jpeg|png|webp|bmp)$/iu.test(file.name)
  )
    return 'image';
  throw new Error(
    'Choose a JPEG, PNG, WebP, PDF, Word (.docx) or TXT file. Export HEIC photos as JPEG first.',
  );
}
/** Read word/document.xml from a .docx (a zip) in this tab, with no library or upload. */
export async function readDocxText(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (eocd < 0) throw new Error('This Word file could not be opened. Save it as PDF and retry.');
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  for (let n = 0; n < count && offset + 46 <= bytes.length; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const size = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extra = view.getUint16(offset + 30, true);
    const comment = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + extra + comment;
    if (name !== 'word/document.xml') continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    let xml: string;
    if (method === 0) xml = decoder.decode(data);
    else if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      xml = await new Response(stream).text();
    } else throw new Error('This Word file uses an unsupported format. Save it as PDF and retry.');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    /** The text of one paragraph or cell, with its own tabs and line breaks. */
    const textOf = (element: Element) => {
      let line = '';
      for (const node of Array.from(element.getElementsByTagNameNS(W, '*'))) {
        if (node.localName === 't') line += node.textContent ?? '';
        else if (node.localName === 'tab') line += '\t';
        else if (node.localName === 'br') line += '\n';
      }
      return line;
    };
    const paragraphs: string[] = [];
    // Walk the body in order: a table stays a table, one line per row with its cells kept
    // apart, so a medication table does not turn into a pile of loose words.
    const walk = (element: Element) => {
      for (const child of Array.from(element.children)) {
        const name = child.localName;
        if (name === 'p') paragraphs.push(textOf(child));
        else if (name === 'tbl') {
          for (const row of Array.from(child.children)) {
            if (row.localName !== 'tr') continue;
            const cells = Array.from(row.children)
              .filter((cell) => cell.localName === 'tc')
              .map((cell) =>
                textOf(cell)
                  .replace(/\s*\n\s*/gu, ' ')
                  .trim(),
              );
            if (cells.some(Boolean)) paragraphs.push(cells.join(' | '));
          }
        } else if (name !== 'tblPr' && name !== 'tblGrid') walk(child);
      }
    };
    const body = doc.getElementsByTagNameNS(W, 'body')[0];
    walk(body ?? doc.documentElement);
    return paragraphs
      .join('\n')
      .replace(/\n{3,}/gu, '\n\n')
      .trim();
  }
  throw new Error('No document text was found in this Word file.');
}
function aborted(signal?: AbortSignal) {
  if (signal?.aborted)
    throw new DOMException('Scanning cancelled. Your original text is unchanged.', 'AbortError');
}
/** All pixels are decoded in this tab and passed to a same-origin OCR worker. No upload API exists here. */
export async function readDocument(
  file: File,
  options: ReadOptions = {},
): Promise<ReadDocumentResult> {
  const kind = validateDocumentFile(file);
  aborted(options.signal);
  let worker: Worker | undefined;
  let initializing: Promise<Worker> | undefined;
  let rejectInitialization: ((reason: Error) => void) | undefined;
  const stop = () => {
    rejectInitialization?.(new DOMException('Scanning cancelled.', 'AbortError'));
    void worker?.terminate();
  };
  options.signal?.addEventListener('abort', stop, { once: true });
  let ocrPages = 0;
  const confidences: number[] = [];
  async function scan(canvas: HTMLCanvasElement): Promise<string> {
    aborted(options.signal);
    if (!initializing) {
      const languages = (options.language ?? 'eng+spa').split('+');
      if (import.meta.env.DEV)
        for (const language of languages) {
          const response = await fetch(
            `${import.meta.env.BASE_URL}ocr/lang/${language}.traineddata.gz`,
            { method: 'HEAD', signal: options.signal ?? null },
          );
          if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
            throw new Error(
              'Local scanning files are unavailable. Reload the app online once, then retry.',
            );
        }
      let expired = false;
      const failure = new Promise<Worker>((_, reject) => {
        rejectInitialization = reject;
      });
      const timer = setTimeout(() => {
        expired = true;
        rejectInitialization?.(
          new Error('Local scanning took too long to start. Reload the app and try again.'),
        );
      }, 90000);
      const creating = createWorker(options.language ?? 'eng+spa', 1, {
        workerPath: new URL(import.meta.env.BASE_URL + 'ocr/worker.min.js', location.origin).href,
        corePath: new URL(import.meta.env.BASE_URL + 'ocr/core/', location.origin).href,
        langPath: new URL(import.meta.env.BASE_URL + 'ocr/lang/', location.origin).href,
        workerBlobURL: false,
        cacheMethod: 'none',
        errorHandler: () =>
          rejectInitialization?.(
            new Error(
              'Local scanning could not start (its files did not load). Reload the app and try again; your photo was not the problem.',
            ),
          ),
        logger: (message) => {
          if (!options.signal?.aborted)
            options.onProgress?.(
              `Local scan · ${message.status}${typeof message.progress === 'number' ? ' ' + Math.round(message.progress * 100) + '%' : ''}`,
            );
        },
      });
      void creating
        .then((created) => {
          if (expired || options.signal?.aborted) void created.terminate();
        })
        .catch(() => {});
      initializing = Promise.race([creating, failure]).finally(() => {
        clearTimeout(timer);
        rejectInitialization = undefined;
      });
    }
    worker = await initializing;
    aborted(options.signal);
    // Print reads best as one block of text; keep spacing so columns do not merge words.
    await worker
      .setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
        user_defined_dpi: '300',
      })
      .catch(() => {});
    const prepared = prepareForOcr(canvas);
    const { data } = await worker.recognize(prepared);
    if (prepared !== canvas) {
      prepared.width = 0;
      prepared.height = 0;
    }
    aborted(options.signal);
    ocrPages++;
    confidences.push(data.confidence);
    return cleanDocumentText(data.text);
  }
  try {
    if (kind === 'text') {
      const text = await file.text();
      aborted(options.signal);
      if (text.length > 200000) throw new Error('Use up to 200,000 characters per review.');
      if (!text.trim()) throw new Error('This file has no text.');
      return { text: cleanDocumentText(text), pages: 1, ocrPages: 0, confidence: null };
    }
    if (kind === 'docx') {
      const text = await readDocxText(await file.arrayBuffer());
      aborted(options.signal);
      if (text.length > 200000) throw new Error('Use up to 200,000 characters per review.');
      if (text.length < 5) throw new Error('This Word file has no readable text.');
      return { text: cleanDocumentText(text), pages: 1, ocrPages: 0, confidence: null };
    }
    if (kind === 'image') {
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(file);
      } catch {
        throw new Error('This photo could not be opened. Try a clear JPEG or PNG.');
      }
      const angle = (((options.rotation ?? 0) % 360) + 360) % 360;
      const rotated = angle === 90 || angle === 270;
      const scale = Math.min(1, 2600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round((rotated ? bitmap.height : bitmap.width) * scale));
      canvas.height = Math.max(1, Math.round((rotated ? bitmap.width : bitmap.height) * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        bitmap.close();
        throw new Error('This browser cannot prepare the photo.');
      }
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.translate(canvas.width / 2, canvas.height / 2);
      context.rotate((angle * Math.PI) / 180);
      context.drawImage(
        bitmap,
        (-bitmap.width * scale) / 2,
        (-bitmap.height * scale) / 2,
        bitmap.width * scale,
        bitmap.height * scale,
      );
      bitmap.close();
      try {
        const text = await scan(canvas);
        if (text.length < 5)
          throw new Error(
            'No readable text found. Retake the photo with better light and fill the frame.',
          );
        return { text, pages: 1, ocrPages, confidence: confidences[0] ?? null };
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
    const pdfjs = await import('pdfjs-dist');
    const { default: pdfWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const cancelPdf = () => {
      void task.destroy();
    };
    options.signal?.addEventListener('abort', cancelPdf, { once: true });
    try {
      const pdf = await task.promise;
      if (pdf.numPages > 12)
        throw new Error('Use up to 12 pages per review. Split longer packets first.');
      const pages: string[] = [];
      for (let number = 1; number <= pdf.numPages; number++) {
        aborted(options.signal);
        options.onProgress?.(`Reading page ${number} of ${pdf.numPages} on this device…`);
        const page = await pdf.getPage(number);
        const content = await page.getTextContent();
        let text = content.items
          .map((item) =>
            'str' in item ? item.str + ('hasEOL' in item && item.hasEOL ? '\n' : ' ') : '',
          )
          .join('')
          .trim();
        if (text.length < 30) {
          const base = page.getViewport({ scale: 1 });
          const scale = Math.min(2, 2600 / Math.max(base.width, base.height));
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Cannot prepare scanned PDF.');
          try {
            await page.render({ canvas, canvasContext: context, viewport }).promise;
            text = await scan(canvas);
          } finally {
            canvas.width = 0;
            canvas.height = 0;
          }
        }
        if (text.length < 5)
          throw new Error(`Page ${number} has no readable text. No partial document was imported.`);
        pages.push(`--- Source page ${number} ---\n${cleanDocumentText(text)}`);
        page.cleanup();
        if (pages.join('\n\n').length > 200000)
          throw new Error('This document exceeds 200,000 characters. Choose a smaller section.');
      }
      return {
        text: pages.join('\n\n'),
        pages: pages.length,
        ocrPages,
        confidence: confidences.length ? Math.min(...confidences) : null,
      };
    } finally {
      options.signal?.removeEventListener('abort', cancelPdf);
      await task.destroy();
    }
  } catch (error) {
    aborted(options.signal);
    throw error;
  } finally {
    options.signal?.removeEventListener('abort', stop);
    if (worker) await worker.terminate();
    else if (initializing) void initializing.then((created) => created.terminate()).catch(() => {});
  }
}
