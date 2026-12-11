"""End-to-end accuracy test: image -> same cleanup as the app -> Tesseract -> understanding engine -> compare with ground truth.
Usage: python3 run_eval.py [data_dir]      (needs: tesseract, numpy, pillow, node)
Real documents: put photo.jpg + photo.json (same JSON format as evaluation/data/*.json) in a folder and pass it as data_dir."""
import difflib, glob, json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__)); DATA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'data')
OUT = os.path.join(HERE, 'out_' + os.path.basename(os.path.normpath(DATA))); os.makedirs(OUT + '/ocr', exist_ok=True); os.makedirs(OUT + '/truth', exist_ok=True); os.makedirs(OUT + '/pre', exist_ok=True)

def preprocess(path, dst):  # mirrors client/src/services/ocr.js: grayscale, divide by blurred background, upscale
    g = ImageOps.grayscale(Image.open(path)); w, h = g.size; target = min(w * 2, 3000) if w < 1500 else min(w, 3000)
    g = g.resize((target, int(h * target / w)), Image.LANCZOS)
    bg = g.resize((max(1, g.width // 16), max(1, g.height // 16)), Image.BOX).resize(g.size, Image.BILINEAR)
    a = np.asarray(g, float); b = np.asarray(bg, float) + 1
    Image.fromarray(np.clip((a / b - 0.5) / 0.5 * 255, 0, 255).astype('uint8')).save(dst)

names = sorted(os.path.basename(p)[:-5] for p in glob.glob(DATA + '/*.json'))
for n in names:
    img = next(p for p in glob.glob(f'{DATA}/{n}.*') if not p.endswith('.json')); preprocess(img, f'{OUT}/pre/{n}.png')
    open(f'{OUT}/truth/{n}.txt', 'w').write(json.load(open(f'{DATA}/{n}.json'))['text'])
print('running OCR on', len(names), 'documents ...', flush=True)
subprocess.run(f"ls {OUT}/pre/*.png | xargs -P 4 -I{{}} sh -c 'b=$(basename {{}} .png); tesseract {{}} {OUT}/ocr/$b -l eng --psm 6 -c preserve_interword_spaces=1 >/dev/null 2>&1'", shell=True, check=True)
for mode, d in (('end_to_end', 'ocr'), ('parser_only', 'truth')):
    subprocess.run(['node', f'{HERE}/parse_batch.mjs', f'{OUT}/{d}', f'{OUT}/{mode}.json'], check=True)

norm = lambda s: re.sub(r'\s+', ' ', s.lower().strip())
def score(truth, got):
    r = {'type': got['docType'] == truth['type']}
    if 'medicines' in truth:
        tm, gm = truth['medicines'], got['medicines']; used = set(); hit = []
        for t in tm:
            m = next((g for j, g in enumerate(gm) if j not in used and norm(g['name']) == norm(t['name'])), None)
            if m: used.add(gm.index(m)); hit.append((t, m))
        r['med_recall'] = len(hit) / len(tm); r['med_precision'] = len(hit) / len(gm) if gm else 0.0
        for k, ok in (('dose', lambda t, m: norm(m['dose']).replace(' ', '') == norm(t['dose']).replace(' ', '')), ('times', lambda t, m: m['times'] == t['times']), ('food', lambda t, m: (m['food'] if m['food'] != 'with' else None) == t['food']), ('days', lambda t, m: m['days'] == t['days'])):
            r['f_' + k] = [ok(t, m) for t, m in hit]
        r['med_all_correct'] = [all(r['f_' + k][i] for k in ('dose', 'times', 'food', 'days')) for i in range(len(hit))]
        r['med_n_truth'] = len(tm)
    if 'conditions' in truth:
        T, G = set(truth['conditions']), set(got['conditions']); r['cond_exact'] = T == G; r['cond_tp'] = len(T & G); r['cond_t'] = len(T); r['cond_g'] = len(G)
    if 'followUpDays' in truth:
        m = re.search(r'(\d+)', got['followUp'] or ''); r['followup'] = bool(m) and int(m.group(1)) == truth['followUpDays']
    if 'advice' in truth:
        r['advice_recall'] = sum(any(difflib.SequenceMatcher(None, norm(a), norm(g)).ratio() > .85 for g in got['advice']) for a in truth['advice']) / len(truth['advice'])
        r['advice_translated'] = sum(got['adviceTranslated']) / len(got['adviceTranslated']) if got['adviceTranslated'] else 0
    if 'labs' in truth:
        gl = {l['key']: l for l in got['labs'] if l['key']}; v = s = 0
        for t in truth['labs']:
            g = gl.get(t['key'])
            if g and g['value'] is not None and abs(g['value'] - t['value']) < 1e-6: v += 1; s += g['status'] == t['status']
        r['lab_found'] = sum(t['key'] in gl for t in truth['labs']) / len(truth['labs']); r['lab_value'] = v / len(truth['labs']); r['lab_status'] = s / len(truth['labs'])
        r['lab_wrong_flag'] = sum(1 for t in truth['labs'] if t['key'] in gl and gl[t['key']]['value'] is not None and gl[t['key']]['status'] != t['status'] and abs(gl[t['key']]['value'] - t['value']) < 1e-6)
    return r

def mean(xs): xs = [float(x) for x in xs]; return sum(xs) / len(xs) if xs else float('nan')
def flat(rs, k): return [x for r in rs if k in r for x in (r[k] if isinstance(r[k], list) else [r[k]])]
def summarize(rs):
    o = {'documents': len(rs), 'document type correct': mean(flat(rs, 'type'))}
    for label, k in (('medicine names found (recall)', 'med_recall'), ('medicine precision (no invented medicines)', 'med_precision'), ('dose correct', 'f_dose'), ('schedule times correct', 'f_times'), ('food timing correct', 'f_food'),
                     ('days correct', 'f_days'), ('medicine fully correct', 'med_all_correct'), ('conditions exactly right', 'cond_exact'), ('follow-up days correct', 'followup'), ('advice lines found', 'advice_recall'),
                     ('advice lines translated by rules', 'advice_translated'), ('lab tests found', 'lab_found'), ('lab values exactly right', 'lab_value'), ('lab low/normal/high right', 'lab_status')):
        if flat(rs, k): o[label] = mean(flat(rs, k))
    tp, tt, tg = sum(r.get('cond_tp', 0) for r in rs), sum(r.get('cond_t', 0) for r in rs), sum(r.get('cond_g', 0) for r in rs)
    if tt: o['condition recall'], o['condition precision'] = tp / tt, tp / tg if tg else 0
    if any('lab_wrong_flag' in r for r in rs): o['wrong lab flags (value read right, status wrong)'] = sum(r.get('lab_wrong_flag', 0) for r in rs)
    return o

truths = {n: json.load(open(f'{DATA}/{n}.json')) for n in names}; report = {}
for mode in ('end_to_end', 'parser_only'):
    got = json.load(open(f'{OUT}/{mode}.json')); rows = {n: score(truths[n], got[n]) for n in names}
    report[mode] = {'all': summarize(list(rows.values())), 'by_type': {t: summarize([rows[n] for n in names if truths[n]['type'] == t]) for t in ('Prescription', 'Discharge summary', 'Medical report')},
                    'by_quality': {q: summarize([rows[n] for n in names if truths[n].get('quality') == q]) for q in ('clean', 'medium', 'phone') if any(truths[n].get('quality') == q for n in names)}}
    if mode == 'end_to_end': report['_rows'] = rows
sim = [difflib.SequenceMatcher(None, norm(truths[n]['text']), norm(open(f'{OUT}/ocr/{n}.txt').read())).ratio() for n in names]
report['ocr_text_similarity'] = {'mean': mean(sim), 'by_quality': {q: mean([s for s, n in zip(sim, names) if truths[n].get('quality') == q]) for q in ('clean', 'medium', 'phone')}}
json.dump(report, open(f'{OUT}/report.json', 'w'), indent=1)
pct = lambda v: f'{v * 100:.0f}%' if isinstance(v, float) and v <= 1.0001 else str(v)
for mode in ('end_to_end', 'parser_only'):
    print(f'\n=== {mode.upper()} ({"image -> OCR -> understanding" if mode == "end_to_end" else "perfect text -> understanding"}) ===')
    for k, v in report[mode]['all'].items(): print(f'  {k:55s} {pct(v)}')
print('\nOCR text similarity to the printed text:', pct(report['ocr_text_similarity']['mean']), {q: pct(v) for q, v in report['ocr_text_similarity']['by_quality'].items()})
