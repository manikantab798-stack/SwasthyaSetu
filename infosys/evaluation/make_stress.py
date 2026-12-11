"""Harder test set: different notations, brand names, upper/lower case, messy lab layouts, worse photos.
Usage: python3 make_stress.py [count_per_type] [seed]"""
import json, os, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
N = int(sys.argv[1]) if len(sys.argv) > 1 else 12; random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 21)
OUT = os.path.join(os.path.dirname(__file__), 'data_stress'); os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/truetype/dejavu/'; FONTS = ['DejaVuSans.ttf', 'DejaVuSerif.ttf', 'DejaVuSansMono.ttf', 'DejaVuSansCondensed.ttf']
# (printed name, truth name, doses, form prefix or None)
DRUGS = [('Metformin', 'Metformin', ['500 mg', '1000 mg'], 'Tab'), ('Dolo', 'Dolo', ['650 mg'], None), ('Augmentin', 'Augmentin', ['625 mg'], 'Tab'), ('Azithral', 'Azithral', ['500 mg'], 'Tab'),
 ('Ecosprin', 'Ecosprin', ['75 mg'], None), ('Glycomet', 'Glycomet', ['500 mg'], 'Tab'), ('Telma', 'Telma', ['40 mg'], 'Tab'), ('Cetzine', 'Cetzine', ['10 mg'], None), ('Combiflam', 'Combiflam', ['400 mg'], 'Tab'),
 ('Pan-D', 'Pan-D', ['40 mg'], None), ('Amoxicillin', 'Amoxicillin', ['500 mg'], 'Cap'), ('Atorvastatin', 'Atorvastatin', ['10 mg', '20 mg'], 'Tab'), ('Ambroxol', 'Ambroxol', ['5 ml'], 'Syp'),
 ('Levothyroxine', 'Levothyroxine', ['50 mcg', '100 mcg'], 'Tab'), ('Losartan', 'Losartan', ['50 mg'], 'Tab'), ('Omeprazole', 'Omeprazole', ['20 mg'], 'Cap'), ('Salbutamol', 'Salbutamol', ['2 mg'], 'Tab')]
FREQ = [('twice a day', ['08:00', '20:00']), ('twice daily', ['08:00', '20:00']), ('thrice a day', ['08:00', '14:00', '20:00']), ('three times a day', ['08:00', '14:00', '20:00']), ('once a day', ['08:00']),
 ('at night', ['21:30']), ('at bedtime', ['21:30']), ('every morning', ['08:00']), ('morning and night', ['08:00', '20:00']), ('1-0-1', ['08:00', '20:00']), ('1-1-1', ['08:00', '14:00', '20:00']), ('0-1-0', ['14:00']),
 ('BD', ['08:00', '20:00']), ('TDS', ['08:00', '14:00', '20:00']), ('daily', ['08:00']), ('if needed', [])]
FOOD = [('after meals', 'after'), ('before meals', 'before'), ('after food', 'after'), ('with food', None), ('on empty stomach', 'before'), ('', None)]
DX = {'Hypertension': ['hypertension'], 'Diabetes mellitus type 2': ['diabetes'], 'Viral fever': ['fever'], 'Bronchial asthma': ['asthma'], 'Iron deficiency anaemia': ['anaemia'], 'Acute gastritis': ['gastritis'], 'Pneumonia': ['pneumonia'], 'Dengue': ['dengue']}
ADV = ['Drink plenty of water.', 'Take adequate rest for 3 days.', 'Do not skip medicines.', 'Avoid fried food.', 'Reduce salt intake.', 'Light diet advised.', 'Check blood sugar regularly.', 'No heavy lifting for 2 weeks.']
LABS = [('hemoglobin', 'Hemoglobin', 'g/dL', 12.0, 15.5, 1), ('hba1c', 'HbA1c', '%', 4.0, 5.6, 1), ('glucose', 'Blood Sugar (Fasting)', 'mg/dL', 70, 100, 0), ('wbc', 'WBC', 'cells/cumm', 4000, 11000, 0),
 ('cholesterol', 'Cholesterol', 'mg/dL', None, 200, 0), ('triglycerides', 'Triglycerides', 'mg/dL', None, 150, 0), ('creatinine', 'Creatinine', 'mg/dL', 0.6, 1.3, 1), ('tsh', 'TSH', 'uIU/mL', 0.4, 4.0, 1), ('urea', 'Urea', 'mg/dL', 15, 40, 0), ('hdl', 'HDL', 'mg/dL', 40, None, 0)]
NAMES = ['Ramesh Naidu', 'Savitri Bai', 'Imran Khan', 'Padma Latha', 'Gopal Krishna', 'Zainab Fatima']
def fmt(v, d, comma=False): return (f'{int(round(v)):,}' if comma and not d else f'{v:.{d}f}' if d else str(int(round(v))))
def rng(lo, hi, d): return (f'{fmt(lo, d)}-{fmt(hi, d)}' if lo is not None and hi is not None else f'< {fmt(hi, d)}' if hi is not None else f'> {fmt(lo, d)}')

class Page:
    def __init__(self, fi, size): self.im = Image.new('RGB', (1240, 1754), (248, 247, 243)); self.d = ImageDraw.Draw(self.im); self.y = 80; self.f = ImageFont.truetype(FD + FONTS[fi], size); self.lines = []
    def line(self, t, ind=0): self.d.text((60 + ind, self.y), t, font=self.f, fill=(25, 25, 25)); self.y += int(self.f.size * 1.75); self.lines.append(t)
    def gap(self, n): self.y += n

def degrade(im):
    W, H = im.size; lo = random.choice([150, 165, 185]); g = Image.linear_gradient('L').resize((W, H)).rotate(random.choice([0, 90, 180])).point(lambda v: int(lo + v * (255 - lo) / 255))
    im = ImageChops.multiply(im, Image.merge('RGB', (g, g, g))).filter(ImageFilter.GaussianBlur(random.uniform(.7, 1.3)))
    im = Image.blend(im, Image.new('RGB', im.size, (170, 170, 170)), random.uniform(0, .25)).rotate(random.uniform(-3, 3), expand=True, fillcolor=(205, 205, 200), resample=Image.BICUBIC)
    px = im.load()
    for _ in range(40000): x, y = random.randrange(im.width), random.randrange(im.height); v = random.randint(-45, 15); r, g2, b = px[x, y]; px[x, y] = tuple(max(0, min(255, c + v)) for c in (r, g2, b))
    return im.resize((int(im.width * .85), int(im.height * .85)), Image.BILINEAR), random.choice([40, 50, 60])

def med_line(n, pr, name, dose, form, ft, fd, days):
    tab = random.choice(['tablet', 'tab']); style = random.choice(['upper', 'words', 'brand', 'slash', 'syrup', 'paren'])
    if form == 'Syp': style = 'syrup'
    pre = {'Tab': 'Tab', 'Cap': 'Cap', 'Syp': 'Syp', None: ''}[form]; d = f'{days} days'
    if style == 'upper': return f'{pre.upper()}. {name.upper()} {dose.replace(" ", "")} {ft.upper()} {fd.upper()} FOR {d.upper()}'.replace('  ', ' ')
    if style == 'words': return f'{n}. {pre} {name} {dose}  1 {tab} {ft} {fd} for {d}'.replace('  ', ' ')
    if style == 'brand': return f'{n}) {name} {dose} - {ft} - {fd} - {d}'.replace(' -  -', ' -')
    if style == 'slash' and days <= 7: return f'{pre}. {name} {dose} {ft} {fd} x {days}/7'
    if style == 'syrup': return f'{n}. Syp. {name} {dose} {ft} {fd} for {d}'.replace('  ', ' ')
    return f'{n}. {pre} {name} {dose} {ft} ({fd}) ({d})'.replace(' ()', '').replace('  ', ' ')

def make_rx(fi):
    pg = Page(fi, random.choice([21, 23, 25])); pg.line(random.choice(['Dr. Meena Iyer MD', 'Dr. Sharma, General Physician'])); pg.line('Name: ' + random.choice(NAMES) + '   Age: ' + str(random.randint(20, 75)) + '  Sex: M'); pg.gap(8)
    dxs = random.sample(list(DX), random.randint(1, 2)); pg.line('Diagnosis - ' + ' & '.join(dxs)); pg.gap(8); meds = []
    for n, (pr, name, doses, form) in enumerate(random.sample(DRUGS, random.randint(3, 5)), 1):
        dose = random.choice(doses); ft, times = random.choice(FREQ); fd, fk = random.choice(FOOD); days = random.choice([3, 5, 7, 10, 14, 30])
        pg.line(med_line(n, pr, name, dose, form, ft, fd, days)); meds.append({'name': name, 'dose': dose, 'times': times, 'food': fk, 'days': days})
    fu = random.choice([7, 14]); pg.gap(8); pg.line(f'Follow-up after {fu} days')
    return pg, {'type': 'Prescription', 'medicines': meds, 'conditions': sorted({c for x in dxs for c in DX[x]}), 'followUpDays': fu}

def make_dis(fi):
    pg = Page(fi, random.choice([21, 23])); pg.line('DISCHARGE SUMMARY'); pg.line('Name: ' + random.choice(NAMES) + '  Age: ' + str(random.randint(20, 75))); pg.line('DOA: 12/11/2026   DOD: 17/11/2026'); pg.gap(8)
    dxs = random.sample(list(DX), random.randint(1, 2)); pg.line('Diagnosis: ' + ', '.join(dxs)); pg.line('Hospital course: stable, improved with treatment.'); pg.gap(8); pg.line('Discharge medications:'); meds = []
    for n, (pr, name, doses, form) in enumerate(random.sample(DRUGS, random.randint(2, 4)), 1):
        dose = random.choice(doses); ft, times = random.choice([f for f in FREQ if f[0] not in ('if needed', '0-1-0')]); days = random.choice([3, 5, 7])
        pg.line(f'{n}. {"Tab " if form != "Syp" else "Syp "}{name} {dose} {ft} for {days} days', ind=20); meds.append({'name': name, 'dose': dose, 'times': times, 'food': None, 'days': days})
    adv = random.sample(ADV, random.randint(3, 4)); pg.gap(6); pg.line('Advice:')
    for a in adv: pg.line('* ' + a, ind=20)
    fu = random.choice([5, 7, 14]); pg.line(f'Review after {fu} days with reports.')
    return pg, {'type': 'Discharge summary', 'medicines': meds, 'conditions': sorted({c for x in dxs for c in DX[x]}), 'followUpDays': fu, 'advice': adv}

def make_lab(fi):
    pg = Page(fi, random.choice([21, 23])); pg.line('PATHOLOGY LABORATORY REPORT'); pg.line('Name: ' + random.choice(NAMES) + '  Age: ' + str(random.randint(20, 75))); pg.gap(8); lay = random.choice(['dots', 'ref', 'flag', 'unit_after']); labs = []
    if lay in ('flag', 'unit_after'): pg.line('TEST   RESULT   REFERENCE')
    for key, label, unit, lo, hi, d in random.sample(LABS, random.randint(5, 8)):
        r = random.random(); span = (hi - lo) if lo is not None and hi is not None else (hi or lo) * .5
        v = random.uniform(lo if lo is not None else hi * .5, hi if hi is not None else lo * 1.5) if r < .55 else (lo if lo is not None else hi * .6) - random.uniform(.1, .4) * span if r < .78 else (hi if hi is not None else lo * 1.3) + random.uniform(.1, .5) * span
        v = round(max(v, .1), d); st = 'low' if lo is not None and v < lo else 'high' if hi is not None and v > hi else 'normal'; big = unit == 'cells/cumm'
        if lay == 'dots': pg.line(f'{label} ........ {fmt(v, d, big)} {unit} ({rng(lo, hi, d)})')
        elif lay == 'ref': pg.line(f'{label}: {fmt(v, d, big)} {unit}    Ref: {rng(lo, hi, d)}')
        elif lay == 'flag': pg.line(f'{label}   {fmt(v, d, big)}   {rng(lo, hi, d)}   {unit}   {"H" if st == "high" else "L" if st == "low" else ""}')
        else: pg.line(f'{label}  {fmt(v, d, big)}  {rng(lo, hi, d)} {unit}')
        labs.append({'key': key, 'value': v, 'status': st})
    return pg, {'type': 'Medical report', 'labs': labs}

for typ, fn in (('rx', make_rx), ('dis', make_dis), ('lab', make_lab)):
    for i in range(N):
        pg, truth = fn(random.randrange(4)); im, jq = degrade(pg.im); name = f'{typ}_{i:02d}'; im.save(f'{OUT}/{name}.jpg', quality=jq)
        truth.update({'quality': 'phone', 'text': '\n'.join(pg.lines)}); json.dump(truth, open(f'{OUT}/{name}.json', 'w'), indent=1)
print('generated stress set')
