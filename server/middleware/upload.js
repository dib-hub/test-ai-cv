import path from 'node:path';
import multer from 'multer';
import { httpError } from '../lib/httpError.js';

const MAX_SIZE = 2 * 1024 * 1024; // 2 MB: well under Vercel's ~4.5 MB request limit
const UPLOAD_FAILED = 'Upload failed. Please try again';

// What we accept, and how each real file starts ("magic bytes").
// Checking the bytes stops a renamed .exe/.png from pretending to be a CV.
const FILE_TYPES = {
  '.pdf': {
    type: 'pdf',
    mime: 'application/pdf',
    magic: '%PDF',
  },
  '.docx': {
    type: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    magic: 'PK', // a DOCX is a zip file
  },
};

// Memory storage: Vercel has no disk, and we never keep the file anyway.
const receiveFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE, files: 1 },
  defParamCharset: 'utf8', // keep non-English file names readable
}).single('file');

// Runs multer, then checks the file. Sets req.fileType to 'pdf' or 'docx'.
export function uploadCv(req, res, next) {
  receiveFile(req, res, (err) => {
    if (err) return next(toHttpError(err));
    if (!req.file) return next(httpError(400, 'Please choose a PDF or DOCX file'));

    const fileType = detectType(req.file);
    if (!fileType) return next(httpError(400, 'Only PDF and DOCX files are supported'));

    req.fileType = fileType;
    next();
  });
}

function detectType(file) {
  const rule = FILE_TYPES[path.extname(file.originalname).toLowerCase()];
  if (!rule) return null;

  // Some browsers send a generic MIME type; then the extension + magic bytes must decide.
  const mimeOk = file.mimetype === rule.mime || file.mimetype === 'application/octet-stream';
  const bytesOk = file.buffer.subarray(0, rule.magic.length).toString('latin1') === rule.magic;

  return mimeOk && bytesOk ? rule.type : null;
}

// Multer's own errors become friendly messages.
function toHttpError(err) {
  // Anything else went wrong while receiving the file, e.g. the upload was cut off
  // ("Unexpected end of form"). That's a bad request, not a server crash.
  if (!(err instanceof multer.MulterError)) return httpError(400, UPLOAD_FAILED);
  if (err.code === 'LIMIT_FILE_SIZE') return httpError(413, 'File is too large (max 2 MB)');
  // Wrong field name, or more than one file.
  if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
    return httpError(400, 'Please choose a PDF or DOCX file');
  }
  return httpError(400, UPLOAD_FAILED);
}
