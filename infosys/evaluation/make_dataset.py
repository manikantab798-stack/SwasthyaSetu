"""Generates synthetic printed documents with known answers (ground truth) to measure OCR + understanding accuracy.
Usage: python3 make_dataset.py [count_per_type] [seed]
All names, drugs and values are invented. Real anonymised documents should be added to evaluation/real (see README)."""
import json, os, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

N = int(sys.argv[1]) if len(sys.argv) > 1 else 15
random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 7)
OUT = os.path.join(os.path.dirname(__file__), 'data'); os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/truetype/dejavu/'
FONTS = [('DejaVuSans.ttf', 'DejaVuSans-Bold.ttf'), ('DejaVuSerif.ttf', 'DejaVuSerif-Bold.ttf'), ('DejaVuSansMono.ttf', 'DejaVuSansMono-Bold.ttf')]

DRUGS = [('Metformin', ['500 mg', '850 mg', '1000 mg'], 'Tab'), ('Amlodipine', ['2.5 mg', '5 mg', '10 mg'], 'Tab'), ('Atorvastatin', ['10 mg', '20 mg', '40 mg'], 'Tab'),
 ('Telmisartan', ['40 mg', '80 mg'], 'Tab'), ('Pantoprazole', ['40 mg'], 'Tab'), ('Paracetamol', ['500 mg', '650 mg'], 'Tab'), ('Cetirizine', ['10 mg'], 'Tab'),
 ('Azithromycin', ['250 mg', '500 mg'], 'Tab'), ('Amoxicillin', ['250 mg', '500 mg'], 'Cap'), ('Cefixime', ['100 mg', '200 mg'], 'Tab'), ('Ibuprofen', ['200 mg', '400 mg'], 'Tab'),
 ('Montelukast', ['10 mg'], 'Tab'), ('Levothyroxine', ['25 mcg', '50 mcg', '100 mcg'], 'Tab'), ('Glimepiride', ['1 mg', '2 mg'], 'Tab'), ('Losartan', ['25 mg', '50 mg'], 'Tab'),
 ('Ambroxol', ['5 ml'], 'Syp'), ('Ondansetron', ['4 mg'], 'Tab'), ('Domperidone', ['10 mg'], 'Tab'), ('Doxycycline', ['100 mg'], 'Cap'), ('Rabeprazole', ['20 mg'], 'Tab'),
 ('Clopidogrel', ['75 mg'], 'Tab'), ('Aspirin', ['75 mg', '150 mg'], 'Tab'), ('Atenolol', ['25 mg', '50 mg'], 'Tab'), ('Ciprofloxacin', ['250 mg', '500 mg'], 'Tab')]
FREQS = [('OD', ['08:00']), ('BD', ['08:00', '20:00']), ('TDS', ['08:00', '14:00', '20:00']), ('1-0-1', ['08:00', '20:00']), ('0-0-1', ['20:00']), ('1-1-1', ['08:00', '14:00', '20:00']),
 ('1-0-0', ['08:00']), ('twice daily', ['08:00', '20:00']), ('once daily', ['08:00']), ('HS', ['21:30']), ('SOS', []), ('QID', ['08:00', '12:00', '16:00', '20:00'])]
FOODS = [('after food', 'after'), ('before food', 'before'), ('AC', 'before'), ('PC', 'after'), ('', None)]
DX = {'Hypertension': ['hypertension'], 'Type 2 Diabetes Mellitus': ['diabetes'], 'Fever': ['fever'], 'Asthma': ['asthma'], 'Anaemia': ['anaemia'],
 'Typhoid fever': ['typhoid', 'fever'], 'Urinary tract infection': ['uti', 'infection'], 'Pneumonia': ['pneumonia'], 'Gastritis': ['gastritis'], 'Hypothyroidism': ['thyroid']}
ADVICE = ['Drink plenty of fluids and take rest.', 'Avoid oily and spicy food.', 'Complete the full course of antibiotics.', 'Keep the wound clean and dry.', 'Eat less salt.', 'Avoid sweets and sugar.', 'Come to hospital immediately if high fever or vomiting.']
NAMES = ['Raghu Rao', 'Lakshmi Devi', 'Sunita Kumari', 'Murugan Selvam', 'Anil Reddy', 'Fatima Begum', 'Ravi Teja', 'Meena Kumari', 'Suresh Babu', 'Kavitha Nair']
DOCS = ['Dr. Anjali Rao', 'Dr. Ravi Teja', 'Dr. S. Murthy', 'Dr. Priya Sharma', 'Dr. K. Venkatesh']
CLINICS = ['Sai Care Clinic', 'Government Area Hospital', 'Sri Lakshmi Hospital', 'Rural Health Centre', 'City Care Polyclinic']
LABS = [('hemoglobin', 'Hemoglobin (Hb)', 'g/dL', 12.0, 15.5, 1), ('wbc', 'Total WBC Count', 'cells/cumm', 4000, 11000, 0), ('glucose', 'Fasting Blood Sugar', 'mg/dL', 70, 100, 0),
 ('hba1c', 'HbA1c', '%', 4.0, 5.6, 1), ('cholesterol', 'Total Cholesterol', 'mg/dL', None, 200, 0), ('triglycerides', 'Triglycerides', 'mg/dL', None, 150, 0), ('hdl', 'HDL Cholesterol', 'mg/dL', 40, None, 0),
 ('ldl', 'LDL Cholesterol', 'mg/dL', None, 100, 0), ('creatinine', 'Serum Creatinine', 'mg/dL', 0.6, 1.3, 1), ('urea', 'Blood Urea', 'mg/dL', 15, 40, 0), ('tsh', 'TSH', 'uIU/mL', 0.4, 4.0, 1), ('sgpt', 'SGPT (ALT)', 'U/L', 7, 56, 0)]

def font(kind, size): return ImageFont.truetype(FD + FONTS[kind][0], size), ImageFont.truetype(FD + FONTS[kind][1], size)
def fmt(v, dec): return f'{v:.{dec}f}' if dec else str(int(round(v)))
def rng_text(lo, hi, dec): return (f'{lo:.{dec}f} - {hi:.{dec}f}' if dec else f'{int(lo)} - {int(hi)}') if lo is not None and hi is not None else (f'< {fmt(hi, dec)}' if hi is not None else f'> {fmt(lo, dec)}')

class Page:
    def __init__(self, fk, size): self.im = Image.new('RGB', (1240, 1754), (250, 249, 245)); self.d = ImageDraw.Draw(self.im); self.y = 90; self.f, self.fb = font(fk, size); self.big = font(fk, size + 14)[1]; self.lines = []
    def title(self, t): self.d.text((70, self.y), t, font=self.big, fill=(10, 25, 70)); self.y += 76; self.lines.append(t)
    def line(self, t, bold=False, gap=1.7):
        self.d.text((70, self.y), t, font=self.fb if bold else self.f, fill=(15, 15, 15)); self.y += int(self.f.size * gap); self.lines.append(t)
    def rule(self): self.d.line((70, self.y, 1170, self.y), fill=(60, 60, 60), width=2); self.y += 22
    def gap(self, n): self.y += n
    def row(self, cols, xs, bold=False):
        for x, c in zip(xs, cols): self.d.text((x, self.y), c, font=self.fb if bold else self.f, fill=(15, 15, 15))
        self.y += int(self.f.size * 1.8); self.lines.append('   '.join(cols))

def degrade(im, q):
    if q == 'phone':
        W, H = im.size; g = Image.linear_gradient('L').resize((W, H)).rotate(90).point(lambda v: int(175 + v * 0.32))
        im = ImageChops.multiply(im, Image.merge('RGB', (g, g, g))).filter(ImageFilter.GaussianBlur(0.9))
    elif q == 'medium': im = im.filter(ImageFilter.GaussianBlur(0.6))
    rot = random.uniform(-0.5, 0.5) if q == 'clean' else random.uniform(-1.5, 1.5) if q == 'medium' else random.uniform(-2.2, 2.2)
    im = im.rotate(rot, expand=True, fillcolor=(235, 235, 230), resample=Image.BICUBIC)
    px = im.load(); n = {'clean': 8000, 'medium': 20000, 'phone': 26000}[q]
    for _ in range(n):
        x, y = random.randrange(im.width), random.randrange(im.height); v = random.randint(-35, 0); r, g, b = px[x, y]; px[x, y] = (max(0, r + v), max(0, g + v), max(0, b + v))
    return im, {'clean': 90, 'medium': 70, 'phone': 74}[q]

def header(pg, dr, clinic, patient, age, date):
    pg.title(clinic); pg.line(dr + ', MBBS'); pg.rule(); pg.line(f'Patient Name: {patient}    Age: {age} Yrs'); pg.line(f'Date: {date}')

def make_rx(i, q, fk):
    pg = Page(fk, random.choice([26, 28, 30])); dr, clinic, patient, age = random.choice(DOCS), random.choice(CLINICS), random.choice(NAMES), random.randint(18, 80)
    date = f'{random.randint(1, 28):02d}/{random.randint(1, 12):02d}/2026'; header(pg, dr, clinic, patient, age, date)
    dxs = random.sample(list(DX), random.randint(1, 2)); pg.line('Dx: ' + ', '.join(dxs)); pg.gap(6)
    if random.random() < .6: pg.line('Rx', bold=True)
    tmpl = random.choice(['f1', 'f2', 'f3', 'f4']); meds = []
    for n, (name, doses, form) in enumerate(random.sample(DRUGS, random.randint(3, 5)), 1):
        dose = random.choice(doses); ft, times = random.choice(FREQS); fd, fkey = random.choice(FOODS); days = random.choice([3, 5, 7, 10, 14, 15, 30])
        dtxt = random.choice([f'x {days} days', f'for {days} days', f'{days} days', f'x {days}d'] + ([f'{days // 7} week'] if days % 7 == 0 and days <= 28 else []))
        fm = {'Tab': 'Tab.', 'Cap': 'Cap.', 'Syp': 'Syp.'}[form]; parts = lambda *a: '  '.join(x for x in a if x)
        if tmpl == 'f1': pg.line(f'{n}) ' + parts(f'{fm} {name} {dose}', ft, fd, dtxt))
        elif tmpl == 'f2': pg.line(f'{fm} {name} {dose} - ' + ' - '.join(x for x in (ft, fd, 'for ' + str(days) + ' days') if x))
        elif tmpl == 'f3': pg.line(f'{n}. ' + parts(f'{name} {dose}', ft, fd, dtxt))
        else: pg.line(f'{n}) {fm} {name} {dose}'); pg.line('      ' + parts(ft, fd, dtxt), gap=1.5)
        d = days if 'week' not in dtxt else 7 * (days // 7)
        meds.append({'name': name, 'dose': dose, 'times': times, 'food': fkey, 'days': d})
    fu = random.choice([7, 15, 30]); pg.gap(10); pg.line(f'Review after {fu} days.')
    return pg, {'type': 'Prescription', 'medicines': meds, 'conditions': sorted({c for x in dxs for c in DX[x]}), 'followUpDays': fu, 'details': {'patient': patient, 'age': str(age), 'date': date}}

def make_discharge(i, q, fk):
    pg = Page(fk, random.choice([26, 28])); patient, age = random.choice(NAMES), random.randint(18, 80)
    pg.title(random.choice(CLINICS)); pg.line('DISCHARGE SUMMARY', bold=True); pg.rule(); pg.line(f'Patient Name: {patient}    Age: {age} Yrs')
    doa = f'{random.randint(1, 14):02d}/11/2026'; pg.line(f'Date of Admission: {doa}'); pg.line(f'Date of Discharge: {random.randint(15, 28):02d}/11/2026')
    dxs = random.sample(list(DX), random.randint(1, 2)); pg.line('Final Diagnosis:', bold=True); pg.line(', '.join(dxs))
    pg.line('Treatment given:', bold=True); pg.line('IV fluids, antibiotics and supportive care.'); pg.line('Medicines on discharge:', bold=True)
    meds = []
    for n, (name, doses, form) in enumerate(random.sample(DRUGS, random.randint(2, 4)), 1):
        dose = random.choice(doses); ft, times = random.choice([f for f in FREQS if f[0] not in ('1-0-0', 'once daily')]); days = random.choice([3, 5, 7, 10])
        fm = {'Tab': 'Tab.', 'Cap': 'Cap.', 'Syp': 'Syp.'}[form]; pg.line(f'{n}. {fm} {name} {dose} {ft} x {days} days'); meds.append({'name': name, 'dose': dose, 'times': times, 'food': None, 'days': days})
    adv = random.sample(ADVICE, random.randint(3, 4)); pg.line('Advice on discharge:', bold=True)
    for a in adv: pg.line('- ' + a)
    fu = random.choice([7, 10, 14]); pg.line('Follow up:', bold=True); pg.line(f'Review after {fu} days in OPD.')
    return pg, {'type': 'Discharge summary', 'medicines': meds, 'conditions': sorted({c for x in dxs for c in DX[x]}), 'followUpDays': fu, 'advice': adv, 'details': {'patient': patient, 'age': str(age)}}

def make_lab(i, q, fk):
    pg = Page(fk, random.choice([25, 27])); patient, age = random.choice(NAMES), random.randint(18, 80)
    pg.title(random.choice(['Sri Lakshmi Diagnostics', 'City Pathology Laboratory', 'Sai Diagnostic Centre'])); pg.line('Department of Biochemistry and Haematology'); pg.rule()
    pg.line(f'Patient Name: {patient}    Age: {age} Yrs'); pg.line(f'Sample collected: {random.randint(1, 28):02d}/11/2026'); pg.gap(8)
    xs = (70, 470, 650, 860); pg.row(('Test Name', 'Result', 'Unit', 'Reference Range'), xs, bold=True); pg.rule(); labs = []
    for key, label, unit, lo, hi, dec in random.sample(LABS, random.randint(6, 10)):
        r = random.random(); span = (hi - lo) if lo is not None and hi is not None else (hi or lo) * 0.5
        if r < .6: v = random.uniform(lo if lo is not None else hi * .5, hi if hi is not None else lo * 1.5)
        elif r < .8: v = (lo if lo is not None else hi * .6) - random.uniform(.1, .4) * span
        else: v = (hi if hi is not None else lo * 1.3) + random.uniform(.1, .5) * span
        v = round(max(v, 0.1), dec); status = 'low' if lo is not None and v < lo else 'high' if hi is not None and v > hi else 'normal'
        pg.row((label, fmt(v, dec), unit, rng_text(lo, hi, dec)), xs); labs.append({'key': key, 'value': v, 'status': status})
    return pg, {'type': 'Medical report', 'labs': labs, 'details': {'patient': patient, 'age': str(age)}}

k = 0
for typ, fn in (('rx', make_rx), ('dis', make_discharge), ('lab', make_lab)):
    for i in range(N):
        q = random.choices(['clean', 'medium', 'phone'], [.4, .4, .2])[0]; pg, truth = fn(i, q, random.choice([0, 0, 1, 2]) if typ != 'lab' else random.choice([0, 0, 1]))
        im, jq = degrade(pg.im, q); name = f'{typ}_{i:02d}'; im.save(f'{OUT}/{name}.jpg', quality=jq)
        truth.update({'quality': q, 'text': '\n'.join(pg.lines)}); json.dump(truth, open(f'{OUT}/{name}.json', 'w'), indent=1); k += 1
print('generated', k, 'documents in', OUT)
