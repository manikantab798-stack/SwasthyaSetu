// node parse_batch.mjs <input dir with .txt files> <output.json>
import fs from 'fs';
import path from 'path';
import { analyzeDocument, explainDocument } from '../client/src/services/nlp.js';
const [dir, out] = process.argv.slice(2);
const res = {};
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.txt'))) {
  const a = analyzeDocument(fs.readFileSync(path.join(dir, f), 'utf8'));
  const e = explainDocument(a, 'en');
  res[f.replace(/\.txt$/, '')] = { ...a, adviceTranslated: e.advice.map((x) => x.text !== null) };
}
fs.writeFileSync(out, JSON.stringify(res));
