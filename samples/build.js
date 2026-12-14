// Builds the demo CVs: each samples/*.md becomes a .pdf and a .docx.
// Also builds scanned.pdf: a "photo" of a CV with no text layer (for the error demo).
// Run with: npm run samples
//
// The .md files use a tiny subset of Markdown:
//   # Name   ## Section   ### Job / degree / project   - bullet   plain lines

import fs from 'node:fs';
import path from 'node:path';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const DIR = import.meta.dirname;
const SAMPLES = ['weak', 'average', 'strong'];

// Turn the Markdown into a list of blocks: { kind, text }.
function readBlocks(name) {
  const lines = fs.readFileSync(path.join(DIR, `${name}.md`), 'utf8').split('\n');
  const blocks = [];
  for (const line of lines) {
    if (line.trim() === '') continue;
    if (line.startsWith('### ')) blocks.push({ kind: 'subheading', text: line.slice(4) });
    else if (line.startsWith('## ')) blocks.push({ kind: 'heading', text: line.slice(3) });
    else if (line.startsWith('# ')) blocks.push({ kind: 'title', text: line.slice(2) });
    else if (line.startsWith('- ')) blocks.push({ kind: 'bullet', text: line.slice(2) });
    else blocks.push({ kind: 'text', text: line });
  }
  return blocks;
}

// --- PDF ---------------------------------------------------------------------

const PAGE = { width: 595, height: 842, margin: 50 }; // A4 in points
const STYLE = {
  title: { size: 20, bold: true, spaceBefore: 0 },
  heading: { size: 13, bold: true, spaceBefore: 14 },
  subheading: { size: 11, bold: true, spaceBefore: 8 },
  bullet: { size: 10, bold: false, spaceBefore: 2 },
  text: { size: 10, bold: false, spaceBefore: 2 },
};

// Split text into lines that fit `maxWidth`, breaking between words.
function wrap(text, font, size, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  lines.push(line);
  return lines;
}

async function buildPdf(blocks) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let page = pdf.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;

  for (const block of blocks) {
    const style = STYLE[block.kind];
    const font = style.bold ? bold : regular;
    const indent = block.kind === 'bullet' ? 14 : 0;
    const lineHeight = style.size * 1.35;
    const maxWidth = PAGE.width - 2 * PAGE.margin - indent;

    y -= style.spaceBefore;
    wrap(block.text, font, style.size, maxWidth).forEach((line, i) => {
      // Out of room: start a new page.
      if (y - lineHeight < PAGE.margin) {
        page = pdf.addPage([PAGE.width, PAGE.height]);
        y = PAGE.height - PAGE.margin;
      }
      y -= lineHeight;
      if (block.kind === 'bullet' && i === 0) {
        page.drawText('-', { x: PAGE.margin + 4, y, size: style.size, font });
      }
      page.drawText(line, { x: PAGE.margin + indent, y, size: style.size, font });
    });

    // A thin line under each section heading.
    if (block.kind === 'heading') {
      y -= 3;
      page.drawLine({
        start: { x: PAGE.margin, y },
        end: { x: PAGE.width - PAGE.margin, y },
        thickness: 0.5,
        color: rgb(0.6, 0.6, 0.6),
      });
    }
  }

  return pdf.save();
}

// --- DOCX --------------------------------------------------------------------

function buildDocx(blocks) {
  const paragraphs = blocks.map((block) => {
    switch (block.kind) {
      case 'title':
        return new Paragraph({ text: block.text, heading: HeadingLevel.TITLE });
      case 'heading':
        return new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_1 });
      case 'subheading':
        return new Paragraph({ children: [new TextRun({ text: block.text, bold: true })] });
      case 'bullet':
        return new Paragraph({ text: block.text, bullet: { level: 0 } });
      default:
        return new Paragraph({ text: block.text });
    }
  });

  const doc = new Document({ sections: [{ children: paragraphs }] });
  return Packer.toBuffer(doc);
}

// --- Scanned PDF -------------------------------------------------------------
// Only shapes, no text: like a photo of a CV. Text extraction finds nothing here.

async function buildScannedPdf() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([PAGE.width, PAGE.height]);
  const grey = rgb(0.35, 0.35, 0.35);
  const left = PAGE.margin;
  let y = PAGE.height - PAGE.margin - 20;

  // "Name" bar and a photo box.
  page.drawRectangle({ x: left, y, width: 220, height: 18, color: grey });
  page.drawRectangle({
    x: PAGE.width - left - 80,
    y: y - 70,
    width: 80,
    height: 90,
    borderColor: grey,
    borderWidth: 1,
  });
  y -= 40;

  // Three "sections": a heading bar, then grey lines that look like text.
  for (let section = 0; section < 3; section++) {
    y -= 30;
    page.drawRectangle({ x: left, y, width: 120, height: 12, color: grey });
    for (let line = 0; line < 6; line++) {
      y -= 18;
      const width = 300 + ((section * 7 + line * 13) % 5) * 30; // vary line lengths
      page.drawRectangle({ x: left, y, width, height: 6, color: rgb(0.7, 0.7, 0.7) });
    }
  }

  return pdf.save();
}

// --- Build everything --------------------------------------------------------

for (const name of SAMPLES) {
  const blocks = readBlocks(name);
  fs.writeFileSync(path.join(DIR, `${name}.pdf`), await buildPdf(blocks));
  fs.writeFileSync(path.join(DIR, `${name}.docx`), await buildDocx(blocks));
  console.log(`Built ${name}.pdf and ${name}.docx`);
}

fs.writeFileSync(path.join(DIR, 'scanned.pdf'), await buildScannedPdf());
console.log('Built scanned.pdf');
