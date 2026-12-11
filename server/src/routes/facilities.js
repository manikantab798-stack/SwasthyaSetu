import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { FACILITIES, DISTRICTS } from '../data/facilities.js';

const r = Router();
r.use(protect);

// GET /api/facilities : list or filter facilities
r.get('/', (req, res) => {
  const { district, q, type } = req.query;
  let list = [...FACILITIES];

  if (district && district !== 'All Districts') {
    list = list.filter((f) => f.district.toLowerCase() === district.toLowerCase());
  }

  if (type && type !== 'all') {
    list = list.filter((f) => f.type.toLowerCase() === type.toLowerCase());
  }

  if (q && q.trim()) {
    const term = q.toLowerCase();
    list = list.filter(
      (f) =>
        f.name.toLowerCase().includes(term) ||
        f.mandal.toLowerCase().includes(term) ||
        f.village.toLowerCase().includes(term) ||
        f.address.toLowerCase().includes(term) ||
        f.services.some((s) => s.toLowerCase().includes(term))
    );
  }

  res.json({ facilities: list, districts: DISTRICTS });
});

// POST /api/facilities/dispatch : generate emergency ambulance location dispatch message
r.post('/dispatch', asyncH(async (req, res) => {
  const { lat, lng, condition, landmark } = req.body || {};
  const user = req.user;

  const locText = lat && lng ? `GPS: https://maps.google.com/?q=${lat},${lng}` : 'GPS coordinates not available';
  const dispatchMessage = `🚨 EMERGENCY 108 ALERT
Patient: ${user.name} (${user.phone})
Village/Area: ${user.village || 'Local area'}, ${user.district || ''}
Landmark: ${landmark || 'Near Village Main Junction'}
Reported Condition: ${condition || 'Acute medical emergency'}
${locText}
Please dispatch nearest 108 Ambulance immediately!`;

  res.json({
    ok: true,
    message: dispatchMessage,
    ambulanceNumber: '108',
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(dispatchMessage)}`,
    smsUrl: `sms:108?body=${encodeURIComponent(dispatchMessage)}`
  });
}));

export default r;
