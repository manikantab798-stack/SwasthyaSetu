"""Builds Swasthya_Setu_Clinical_Review.xlsx from content.json (run export_content.mjs first)."""
import json, re, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter

C = json.load(open(os.path.join(os.path.dirname(__file__), 'content.json'), encoding='utf-8'))
F = 'Arial'; HDR = PatternFill('solid', fgColor='1A3D63'); EDIT = PatternFill('solid', fgColor='FFF9D6'); SOFT = PatternFill('solid', fgColor='EAF2F9')
thin = Side(style='thin', color='B3CFE5'); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
wrap = Alignment(wrap_text=True, vertical='top')
def font(**k): return Font(name=F, size=k.pop('size', 10), **k)

wb = Workbook(); ws0 = wb.active; ws0.title = 'Instructions'
CLIN = 'Approved,Needs change,Unsafe - remove'; LANG = 'Approved,Needs change'

def pretty(key):  # make regex patterns readable
    k = re.sub(r'\\b|\\s\*|\\s|\(\?:|\(\?!|[()^$]|\\', ' ', key); k = re.sub(r'\s+', ' ', k.replace('|', ' | ')).strip(); return k[:140]

def medical_sheet(name, prefix, rows, covers):
    ws = wb.create_sheet(name)
    heads = ['ID', covers, 'English', 'Hindi', 'Telugu', 'Tamil', 'Clinical check', 'Hindi language check', 'Telugu language check', 'Tamil language check', 'Reviewer name', 'Comments or corrected text']
    ws.append(heads)
    for i, r in enumerate(rows, 1): ws.append([f'{prefix}-{i:02d}', pretty(r[0])] + r[1:5] + [None] * 6)
    widths = [9, 26, 42, 42, 42, 42, 16, 14, 14, 14, 16, 36]
    for j, w in enumerate(widths, 1): ws.column_dimensions[get_column_letter(j)].width = w
    n = len(rows) + 1; style(ws, n, edit_from=7, lang_cols=(8, 9, 10), clin_col=7); return ws, n

def style(ws, n, edit_from, lang_cols, clin_col=None):
    for c in ws[1]: c.font = font(bold=True, color='FFFFFF'); c.fill = HDR; c.alignment = Alignment(wrap_text=True, vertical='center'); c.border = BOX
    ws.row_dimensions[1].height = 32
    for row in ws.iter_rows(min_row=2, max_row=n):
        for c in row:
            c.font = font(); c.alignment = wrap; c.border = BOX
            if c.column >= edit_from: c.fill = EDIT
            elif c.column <= 2: c.fill = SOFT
    if clin_col: dv = DataValidation(type='list', formula1=f'"{CLIN}"', allow_blank=True); ws.add_data_validation(dv); dv.add(f'{get_column_letter(clin_col)}2:{get_column_letter(clin_col)}{n}')
    dv2 = DataValidation(type='list', formula1=f'"{LANG}"', allow_blank=True); ws.add_data_validation(dv2)
    for c in lang_cols: dv2.add(f'{get_column_letter(c)}2:{get_column_letter(c)}{n}')
    ws.freeze_panes = 'C2'; ws.sheet_view.zoomScale = 100

specs = [('Medicines', 'MED', 'drugs', 'Medicine names it matches'), ('Conditions', 'CON', 'conditions', 'Condition'), ('Advice', 'ADV', 'advice', 'Doctor advice it recognises'),
         ('LabTests', 'LAB', 'labs', 'Lab test or status text'), ('Labels', 'LBL', 'labels', 'Label (how often, food, form)'), ('FirstAid', 'AID', 'firstAid', 'First aid item'),
         ('Education', 'EDU', 'education', 'Health tip'), ('FAQ', 'FAQ', 'faq', 'Question topic'), ('Safety', 'SAF', 'safety', 'Message')]
sizes = {}
for name, prefix, key, covers in specs:
    ws, n = medical_sheet(name, prefix, C[key], covers); sizes[name] = n

ws = wb.create_sheet('UIStrings')
ws.append(['Key', 'English', 'Hindi', 'Telugu', 'Tamil', 'Hindi language check', 'Telugu language check', 'Tamil language check', 'Reviewer name', 'Comments or corrected text'])
for r in C['ui']: ws.append(r[:5] + [None] * 5)
for j, w in enumerate([22, 44, 44, 44, 44, 14, 14, 14, 16, 36], 1): ws.column_dimensions[get_column_letter(j)].width = w
n = len(C['ui']) + 1; style(ws, n, edit_from=6, lang_cols=(6, 7, 8)); sizes['UIStrings'] = n

# Summary with live formulas
sm = wb.create_sheet('Summary', 1)
sm.append(['Sheet', 'Items', 'Clinical: approved', 'Clinical: needs change', 'Clinical: unsafe', 'Clinical: still to review', 'Hindi approved', 'Telugu approved', 'Tamil approved', 'Language: needs change (all three)'])
rows = [(s[0], 'G', ('H', 'I', 'J')) for s in specs] + [('UIStrings', None, ('F', 'G', 'H'))]
for i, (name, clin, langs) in enumerate(rows, 2):
    n = sizes[name]; q = f"{name}"
    sm.cell(i, 1, name)
    sm.cell(i, 2, f'=COUNTA({q}!A2:A{n})')
    if clin:
        sm.cell(i, 3, f'=COUNTIF({q}!{clin}2:{clin}{n},"Approved")'); sm.cell(i, 4, f'=COUNTIF({q}!{clin}2:{clin}{n},"Needs change")'); sm.cell(i, 5, f'=COUNTIF({q}!{clin}2:{clin}{n},"Unsafe - remove")')
        sm.cell(i, 6, f'=B{i}-C{i}-D{i}-E{i}')
    else:
        for j in (3, 4, 5, 6): sm.cell(i, j, 'n/a')
    for j, col in enumerate(langs): sm.cell(i, 7 + j, f'=COUNTIF({q}!{col}2:{col}{n},"Approved")')
    sm.cell(i, 10, '=' + '+'.join(f'COUNTIF({q}!{col}2:{col}{n},"Needs change")' for col in langs))
last = len(rows) + 1; t = last + 1
sm.cell(t, 1, 'Total')
for j in (2, 3, 4, 5, 6, 7, 8, 9, 10): sm.cell(t, j, f'=SUM({get_column_letter(j)}2:{get_column_letter(j)}{last})')
sm.cell(t + 2, 1, 'Clinical content approved'); sm.cell(t + 2, 2, f'=IFERROR(C{t}/SUM(B2:B{last - 1}),0)'); sm.cell(t + 2, 2).number_format = '0%'
sm.cell(t + 3, 1, 'Note: the Summary updates by itself as reviewers fill in the yellow cells. Clinical totals exclude UIStrings (language review only).')
for c in sm[1]: c.font = font(bold=True, color='FFFFFF'); c.fill = HDR; c.alignment = Alignment(wrap_text=True, vertical='center'); c.border = BOX
for row in sm.iter_rows(min_row=2, max_row=t + 3):
    for c in row: c.font = font(bold=(c.row == t)); c.border = BOX if c.row <= t else Border()
sm.column_dimensions['A'].width = 30
for j in range(2, 11): sm.column_dimensions[get_column_letter(j)].width = 17
sm.row_dimensions[1].height = 34

# Instructions
I = ws0; I.column_dimensions['A'].width = 26; I.column_dimensions['B'].width = 100
def put(r, a, b=None, bold=False, fill=None):
    I.cell(r, 1, a).font = font(bold=True if (bold or b) else False, size=12 if bold and not b else 10)
    if b is not None: I.cell(r, 2, b).font = font()
    for c in (I.cell(r, 1), I.cell(r, 2)): c.alignment = wrap
    if fill: I.cell(r, 1).fill = fill; I.cell(r, 2).fill = fill
put(1, 'Swasthya Setu: clinical and language review pack', bold=True)
put(2, 'Purpose', 'This workbook contains every medical sentence the app says to patients, in English, Hindi, Telugu and Tamil. The text was written by the development team and has NOT yet been reviewed. It must be approved by a doctor and by native speakers before it is used with real patients.')
put(3, 'Who reviews what', 'Doctor or pharmacist: the "Clinical check" column (is it medically correct, safe and complete enough?). Native speakers (one per language): the "language check" column (correct meaning, natural everyday wording, correct script).')
put(4, 'Clinical check meanings', 'Approved = correct and safe. Needs change = write the corrected text in "Comments or corrected text". Unsafe - remove = could mislead or harm a patient; the app will not use it until fixed.')
put(5, 'Language check meanings', 'Approved = clear and correct for rural readers. Needs change = write the better wording in the comments.')
put(6, 'What to look for (clinical)', 'No diagnosis. No medicine doses. Warning signs and "see a doctor" advice present where needed. Emergency numbers correct (108, 112, 102, 104, 181). Wording a person with low health literacy can follow. Nothing that could delay urgent care.')
put(7, 'What to look for (language)', 'Same meaning as the English. Simple words people actually use, not textbook words. Medicine and test names may stay in English. Numbers and units unchanged. Correct spelling and script.')
put(8, 'Legend', 'Yellow cells are for reviewers. Blue-grey cells (ID and topic) must not be edited. Grey/blue header row is fixed.', fill=EDIT)
put(10, 'Example of a filled row', bold=True)
ex = [('ID', 'MED-03'), ('Medicine names it matches', 'metformin glycomet glimepiride insulin'), ('English', 'Controls blood sugar in diabetes.'), ('Clinical check', 'Needs change'),
      ('Telugu language check', 'Approved'), ('Reviewer name', 'Dr. A. Rao'), ('Comments or corrected text', 'Add: "Do not stop it without asking your doctor."')]
for k, (a, b) in enumerate(ex, 11): put(k, a, b)
put(19, 'After review', 'Send the file back. Corrections are put into the app and the Summary sheet shows how much has been approved. Sheets: Medicines, Conditions, Advice, LabTests, Labels, FirstAid, Education, FAQ, Safety (clinical + language review); UIStrings (language review only).')
put(20, 'Source of text', 'Generated from the app code on this date; not copied from any published guideline. Reviewers should add the guideline or source they used in the comments where relevant (for example WHO or the Ministry of Health and Family Welfare).')
wb.save(os.path.join(os.path.dirname(__file__), 'Swasthya_Setu_Clinical_Review.xlsx')); print('saved')
