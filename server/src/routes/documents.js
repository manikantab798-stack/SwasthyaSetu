import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import Document from '../models/Document.js';
import { protect } from '../middleware/auth.js';
import { asyncH, upload, HttpError } from '../middleware/misc.js';

const r = Router();
r.use(protect);
const TYPES = ['Prescription', 'Discharge summary', 'Medical report'];

r.get('/', asyncH(async (req, res) => {
  const docs = await Document.find({ user: req.user.id }).sort({ createdAt: -1 });
  res.json({ documents: docs });
}));

r.post('/', upload.single('file'), asyncH(async (req, res) => {
  const { type, name, text, ocrConfidence, ocrMethod } = req.body || {};
  if (!TYPES.includes(type)) throw new HttpError(400, 'Choose a document type.');
  const file = req.file;
  let body = typeof text === 'string' ? text.slice(0, 20000) : '';
  if (file && file.mimetype === 'text/plain') body = fs.readFileSync(file.path, 'utf8').slice(0, 20000);
  const doc = await Document.create({
    user: req.user.id, type,
    name: (name || file?.originalname || 'Untitled').slice(0, 200),
    size: file?.size || body.length, text: body,
    filePath: file?.filename || '', mimeType: file?.mimetype || '',
    ocrConfidence: Number.isFinite(Number(ocrConfidence)) && ocrConfidence !== '' ? Math.max(0, Math.min(100, Number(ocrConfidence))) : null,
    ocrMethod: String(ocrMethod || '').slice(0, 30),
  });
  res.status(201).json({ document: doc });
}));

r.get('/:id/file', asyncH(async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, user: req.user.id });
  if (!doc || !doc.filePath) throw new HttpError(404, 'File not found.');
  res.type(doc.mimeType).sendFile(path.resolve('uploads', doc.filePath));
}));

r.delete('/:id', asyncH(async (req, res) => {
  const doc = await Document.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!doc) throw new HttpError(404, 'Document not found.');
  if (doc.filePath) fs.unlink(path.resolve('uploads', doc.filePath), () => {});
  res.json({ ok: true });
}));

export default r;
