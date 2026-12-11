import multer from 'multer';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';

export const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const dir = path.resolve('uploads');
fs.mkdirSync(dir, { recursive: true });
const ALLOWED = ['application/pdf', 'image/png', 'image/jpeg', 'text/plain'];
export const upload = multer({
  storage: multer.diskStorage({
    destination: dir,
    filename: (_req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (ALLOWED.includes(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Only PDF, PNG, JPG or text files are allowed.'))),
});

export function notFound(_req, res) { res.status(404).json({ message: 'Not found.' }); }

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong.';
  if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors).map((e) => e.message).join(' '); }
  if (err.code === 11000) { status = 409; message = 'This record already exists.'; }
  if (err.name === 'CastError') { status = 400; message = 'Invalid id.'; }
  if (err.code === 'LIMIT_FILE_SIZE') { status = 400; message = 'File is too large. Maximum size is 5 MB.'; }
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? 'Something went wrong on the server.' : message });
}
