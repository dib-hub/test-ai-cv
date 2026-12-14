import JSZip from 'jszip';
import mammoth from 'mammoth';
import { httpError } from './httpError.js';

// Limits that keep one upload from using too much memory or CPU.
const MAX_PAGES = 10; // a CV is 1–3 pages; more is almost certainly not a CV
const MAX_TEXT_CHARS = 20_000; // parseCv never sends more than this to the AI anyway
const MAX_UNZIPPED_BYTES = 10 * 1024 * 1024; // a 2 MB "zip bomb" could unpack to gigabytes

const UNREADABLE = "We couldn't read this file. Please upload a text-based PDF or DOCX";

// Turns an uploaded file (kept in memory, never on disk) into plain text.
// fileType is 'pdf' or 'docx' (already checked by middleware/upload.js).
export async function extractText(buffer, fileType) {
  try {
    if (fileType === 'pdf') return await extractPdf(buffer);
    return await extractDocx(buffer);
  } catch (err) {
    if (err.expose) throw err; // our own friendly error (e.g. too many pages)
    // Corrupt or password-protected files make the libraries throw.
    throw httpError(400, UNREADABLE);
  }
}

async function extractPdf(buffer) {
  // Loaded only when a PDF arrives: pdf.js is big and most requests don't need it.
  const { getDocumentProxy, extractText: readPdfText } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  try {
    if (pdf.numPages > MAX_PAGES) throw httpError(400, 'Your CV is too long (max 10 pages)');

    // One page at a time, so we can stop as soon as we have enough text.
    const pages = [];
    let length = 0;
    for (let page = 1; page <= pdf.numPages && length <= MAX_TEXT_CHARS; page++) {
      const { text } = await readPdfText(pdf, { pages: [page], mergePages: false });
      pages.push(text[0]);
      length += text[0].length;
    }
    return tidyPdfText(pages).slice(0, MAX_TEXT_CHARS);
  } finally {
    // Free pdf.js memory even if something failed (this is how unpdf itself cleans up).
    await pdf.loadingTask.destroy();
  }
}

// Joins pages the same way unpdf's `mergePages: true` does: collapse spaces,
// keep line breaks, and allow at most one blank line in a row.
function tidyPdfText(pages) {
  return pages
    .join('\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n');
}

async function extractDocx(buffer) {
  await checkUnzippedSize(buffer);
  const { value } = await mammoth.extractRawText({ buffer });
  return value.slice(0, MAX_TEXT_CHARS);
}

// A DOCX is a zip. Before unpacking it, add up how big its files say they are.
async function checkUnzippedSize(buffer) {
  const zip = await JSZip.loadAsync(buffer); // reads the file list only, nothing is unpacked yet
  let total = 0;
  for (const file of Object.values(zip.files)) {
    // JSZip has no public field for this; `_data.uncompressedSize` is the size
    // stored in the zip's own file list (folders have no `_data`).
    total += file._data?.uncompressedSize ?? 0;
  }
  if (total > MAX_UNZIPPED_BYTES) throw httpError(400, UNREADABLE);
}
