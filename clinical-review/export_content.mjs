// node export_content.mjs  ->  content.json (all medical text and UI strings in four languages)
import fs from 'fs';
import { REVIEW } from '../client/src/services/nlp.js';
import { FAQ, FALLBACK, FIRST_AID, EDU } from '../client/src/pages/kb.js';
import { EMERGENCY, DISCLAIMER } from '../server/src/services/medicalBot.js';
const s = fs.readFileSync(new URL('../client/src/i18n.js', import.meta.url), 'utf8');
const T = new Function('return ' + s.slice(s.indexOf('const T = {') + 10, s.indexOf('};\nexport const makeT') + 1))();
const L = (o) => [o.en, o.hi, o.te, o.ta];
const out = {
  drugs: REVIEW.drugs.map((x) => [x.pattern, ...L(x.text)]), conditions: REVIEW.conditions.map((x) => [x.key, ...L(x.text)]), advice: REVIEW.advice.map((x) => [x.pattern, ...L(x.text)]),
  labs: [...REVIEW.labs, ...REVIEW.labStatus].map((x) => [x.key, ...L(x.text)]), labels: REVIEW.labels.map((x) => [x.key, ...L(x.text)]),
  firstAid: FIRST_AID.flatMap((f) => [[f.title.en + ' (title)', ...L(f.title)], [f.title.en + ' (steps)', ...L(f.steps)]]),
  education: Object.entries(EDU).flatMap(([cat, tips]) => tips.map((t, i) => [`${cat} ${i + 1}`, ...L(t)])),
  faq: [...FAQ.map((f) => [f.keys[0] + ' (answer)', ...L(f.a)]), ['No answer found', ...L(FALLBACK)]],
  safety: [['Emergency message (shown for red-flag symptoms)', ...L(EMERGENCY)], ['Disclaimer added to every AI answer', ...L(DISCLAIMER)]],
  ui: Object.entries(T).map(([k, a]) => [k, ...a]),
};
fs.writeFileSync(new URL('./content.json', import.meta.url), JSON.stringify(out));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
