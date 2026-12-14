// Test files built in memory, so tests never depend on files on disk.
// The CV text is fictional (demo persona style), never a real person.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Document, Packer, Paragraph } from 'docx';

// A phrase that only appears in our fixture CVs. If the fake AI sees it,
// we know the extracted text really reached the AI.
export const DISTINCTIVE_PHRASE = 'Zephyrine Analytics';

export const CV_LINES = [
  'Ayesha Khan',
  'ayesha.demo@example.com | +92 300 0000000 | Lahore, Pakistan',
  'Education',
  'BS Computer Science, Demo University of Lahore, 2022 - Present, CGPA 3.6',
  'Skills',
  'JavaScript, React, HTML, CSS, Git, Node.js, Tailwind CSS',
  'Experience',
  `Frontend Intern, ${DISTINCTIVE_PHRASE}, June 2025 - August 2025`,
  'Built reusable React components for the customer dashboard.',
  'Improved page load time by lazy loading heavy charts.',
  'Projects',
  'StudyBuddy: a React app that helps students plan weekly revision sessions.',
];

export const PDF_MIME = 'application/pdf';
export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// A normal CV exported as a PDF with a real text layer.
export async function textPdf() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([595, 842]); // A4 in points
  let y = 800;
  for (const line of CV_LINES) {
    page.drawText(line, { x: 40, y, size: 11, font });
    y -= 20;
  }
  return Buffer.from(await pdf.save());
}

// A "scanned" PDF: only shapes, no text layer at all.
export async function imageOnlyPdf() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  page.drawRectangle({ x: 40, y: 700, width: 300, height: 80, color: rgb(0.2, 0.2, 0.2) });
  page.drawCircle({ x: 300, y: 400, size: 60, color: rgb(0.5, 0.5, 0.5) });
  page.drawLine({ start: { x: 40, y: 200 }, end: { x: 550, y: 200 }, thickness: 2 });
  return Buffer.from(await pdf.save());
}

// The same CV as a Word document.
export async function cvDocx() {
  const doc = new Document({
    sections: [{ children: CV_LINES.map((line) => new Paragraph(line)) }],
  });
  return Packer.toBuffer(doc);
}

// Named .pdf but the bytes are plain text, not a PDF.
export function fakePdf() {
  return Buffer.from('This is just text pretending to be a PDF file. '.repeat(10));
}

// Named .docx but the bytes are plain text, not a ZIP/DOCX.
export function fakeDocx() {
  return Buffer.from('This is just text pretending to be a Word file. '.repeat(10));
}

// A little over 2 MB. Starts with %PDF so only the size is wrong.
export function oversizedPdf() {
  const buffer = Buffer.alloc(2 * 1024 * 1024 + 1024, 'a');
  buffer.write('%PDF-1.7\n');
  return buffer;
}

// Starts like a PDF ("%PDF" magic bytes) but the rest is garbage,
// so it passes the upload check and the PDF library then fails to read it.
export function corruptPdf() {
  return Buffer.from(
    '%PDF-1.7\n' + 'this is not a real pdf body \x00\x01\x02 '.repeat(40),
    'latin1',
  );
}

// One short line of CV text on each of `pageCount` small pages.
export async function manyPagesPdf(pageCount) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pageCount; i++) {
    const page = pdf.addPage([300, 200]);
    page.drawText(`Page ${i}: ${DISTINCTIVE_PHRASE} project notes and results.`, {
      x: 10,
      y: 100,
      size: 8,
      font,
    });
  }
  return Buffer.from(await pdf.save());
}

// A word that only appears as filler in longTextPdf, so tests can count it.
export const FILLER_WORD = 'Quillmark';

// A 5-page PDF packed with small text: far more than 20 000 characters in total.
export async function longTextPdf(pageCount = 5) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const line = `${FILLER_WORD} built and shipped dashboards with React and Node. `.repeat(3);
  for (let p = 0; p < pageCount; p++) {
    const page = pdf.addPage([595, 842]);
    for (let y = 820; y > 20; y -= 9) {
      page.drawText(line, { x: 10, y, size: 6, font });
    }
  }
  return Buffer.from(await pdf.save());
}

// A "zip bomb" style DOCX: a valid Word file whose document.xml unzips to
// about 11 MB, but compresses to a tiny upload (the text is very repetitive).
// jszip is loaded lazily so other tests don't depend on it.
export async function hugeUnzippedDocx(unzippedBytes = 11 * 1024 * 1024) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
  );
  const head =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>';
  const tail = '</w:t></w:r></w:p></w:body></w:document>';
  const filler = 'a'.repeat(unzippedBytes - head.length - tail.length);
  zip.file('word/document.xml', head + filler + tail);
  return zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
}
