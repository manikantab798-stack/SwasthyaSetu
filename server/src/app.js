import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import auth from './routes/auth.js';
import documents from './routes/documents.js';
import translate from './routes/translate.js';
import assistant from './routes/assistant.js';
import content from './routes/content.js';
import medications from './routes/medications.js';
import notifications from './routes/notifications.js';
import patients from './routes/patients.js';
import admin from './routes/admin.js';
import visits from './routes/visits.js';
import prescriptions from './routes/prescriptions.js';
import ocr from './routes/ocr.js';
import privacy from './routes/privacy.js';
import symptoms from './routes/symptoms.js';
import facilities from './routes/facilities.js';
import recommendations from './routes/recommendations.js';
import care from './routes/care.js';
import { notFound, errorHandler } from './middleware/misc.js';

const app = express();
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1); // behind nginx, Caddy or a platform proxy
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, hsts: process.env.NODE_ENV === 'production' ? { maxAge: 15552000, includeSubDomains: true } : false }));
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim());
const mobileCapOrigins = ['http://localhost', 'https://localhost', 'capacitor://localhost', 'ionic://localhost'];
const lanOriginRe = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;
app.use(cors({
  origin: (origin, cb) => {
    if (
      !origin
      || allowedOrigins.includes(origin)
      || mobileCapOrigins.includes(origin)
      || (process.env.NODE_ENV !== 'production' && lanOriginRe.test(origin))
    ) {
      return cb(null, true);
    }
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/auth', auth);
app.use('/api/documents', documents);
app.use('/api/translate', translate);
app.use('/api/assistant', assistant);
app.use('/api/content', content);
app.use('/api/medications', medications);
app.use('/api/notifications', notifications);
app.use('/api/patients', patients);
app.use('/api/admin', admin);
app.use('/api/visits', visits);
app.use('/api/prescriptions', prescriptions);
app.use('/api/ocr', ocr);
app.use('/api/symptoms', symptoms);
app.use('/api/facilities', facilities);
app.use('/api/recommendations', recommendations);
app.use('/api/care', care);
app.use('/api/me', privacy);
app.use('/api', notFound);
app.use(errorHandler);

export default app;
