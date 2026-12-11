import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });

export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Please log in.' });
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id);
    if (!user) return res.status(401).json({ message: 'Account no longer exists.' });
    if (user.active === false) return res.status(403).json({ message: 'This account is disabled.' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired. Please log in again.' });
  }
}

export const restrictTo = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'You do not have access to this.' });

export const requireVerified = (req, res, next) =>
  req.user.verified === false ? res.status(403).json({ message: 'Your account is waiting for approval by an administrator.' }) : next();

// Third-party AI services only get a user's text or images after the user has agreed.
export const requireAiConsent = (req, res, next) =>
  req.user.consent?.ai ? next() : res.status(403).json({ code: 'AI_CONSENT_REQUIRED', message: 'Please allow AI processing first.' });
