# Swasthya Setu: AI & Handwriting OCR Technical Specification

## 1. Handwriting OCR Pipeline Overview

Reading handwritten doctor prescriptions in rural India presents unique challenges:
1. **Unconventional cursive handwriting** with abbreviated drug names.
2. **Specialized notation matrix** (`1-0-1`, `0-1-0`, `1-0-0`, `SOS`, `OD`, `BD`, `TID`).
3. **Bracketed food instructions** where multiple drugs are grouped inside curly braces with a single timing note (e.g., `after meals { Tab Augmentin, Tab Enzoflam }`).
4. **Poor capture conditions** (low lighting, phone shadows, blurry paper).

To solve this, Swasthya Setu implements a **3-tier multimodal intelligence pipeline**:

```mermaid
flowchart TD
    RawImage[Raw Doctor Prescription Photo / Scan] --> Preprocess[Client Image Studio: Grayscale + Binarize + Upscale]
    Preprocess --> RouteSelect{Vision AI Available?}
    
    RouteSelect -- Yes (API Key Set / In-App Key) --> VisionEngine[Gemini 2.5 Flash / Claude Multimodal Vision]
    RouteSelect -- No (Offline / Low Connectivity) --> HybridFallback[Smart Handwriting Matcher + Tesseract.js]
    
    VisionEngine --> RawText[Raw Transcribed Clinical Text]
    HybridFallback --> RawText
    
    RawText --> ScopeParser[Scope / Bracket Resolver: Flattens curly brackets and food timings]
    ScopeParser --> FuzzyMatch[Levenshtein Distance Corrector vs Indian Pharmacopoeia Lexicon]
    FuzzyMatch --> NLPExtractor[Clinical Entity Extractor: Meds, Dose, Frequency, Food, Days]
    NLPExtractor --> MultiLangEngine[4-Language Simplification & Audio TTS Engine]
```

---

## 2. Image Preprocessing Studio (`client/src/services/ocr.js`)

Before feeding photos to OCR engines, the application provides an interactive image tuning studio:
- **Grayscale Conversion**: Luminance-weighted formula:
  $$Y = 0.299R + 0.587G + 0.114B$$
- **Contrast & Brightness Adjustment**: Linear contrast stretching with clamping:
  $$P_{out} = \text{clamp}(F \cdot (P_{in} - 128) + 128 + B, 0, 255)$$
  where $F = \frac{259(C + 255)}{255(259 - C)}$.
- **Dynamic Binarization**: Converts gray pixels above a computed midpoint threshold to pure white ($255$) and below to pure black ($0$), eliminating paper discoloration, ink bleed-through, and shadow gradients.
- **High-DPI Upscaling**: Re-samples low-resolution mobile camera snaps onto an upscaled $2\times$ canvas.

---

## 3. Multimodal Vision Prompting (`server/src/services/handwritingOcr.js`)

When an external vision model is enabled, the backend constructs a structured medical system prompt:

```text
You are an expert Indian medical pharmacist and clinical OCR specialist.
Transcribe this handwritten prescription accurately.
Doctors in India write in cursive with distinctive patterns:
1. Dosage format: '1-0-1' (morning-afternoon-night), '1-0-0' (morning only), '0-0-1' (night).
2. Food directions: 'after meals', 'before food', 'p/c', 'a/c', often bracketed across several medicines with curly braces:
   after meals {
     Tab. Augmentin 625mg 1-0-1 x 5d
     Tab. Enzoflam 1-0-1 x 5d
   }
3. Brand names: Augmentin, Enzoflam, Pan-D, Hexigel, Paracetamol, Metformin, Amlodipine, etc.
Extract all medicines, dosages, durations, food advice, doctor advice, and clinical conditions.
Output structured JSON and verbatim clean text.
```

---

## 4. Scope & Bracket Resolver (`resolveScopes`)

Doctors frequently group medicines using curly braces under a single food heading:

```text
after meals {
  Tab Augmentin 625mg 1-0-1 x 5d
  Tab Enzoflam 1-0-1 x 5d
}
before meals {
  Tab Pan-D 40mg 1-0-0 x 5d
}
```

The `resolveScopes` parser parses these brackets:
1. Detects boundary patterns `(after|before|with)\s*(meals|food)\s*[\{:]([\s\S]*?)[\}]`.
2. Extracts each grouped line item.
3. Explicitly appends `after food` or `before food` to each medication line so that downstream regex entity matchers reliably extract the food timing for each medicine.

---

## 5. Indian Pharmacopoeia Lexicon & Fuzzy Matching

Common OCR misreadings of doctor handwriting (e.g., `Augmentn` for `Augmentin`, `Enzflam` for `Enzoflam`, `Pann-D` for `Pan-D`) are resolved using normalized Levenshtein edit distance:

$$\text{similarity}(s_1, s_2) = 1 - \frac{\text{Levenshtein}(s_1, s_2)}{\max(|s_1|, |s_2|)}$$

If the similarity score exceeds $0.78$, the token is automatically corrected to the canonical brand or generic name in the Indian Pharmacopoeia dictionary.

### Supported Therapeutic Classes in Lexicon:
- **Antibiotics**: Augmentin, Amoxicillin, Azithromycin, Ciprofloxacin, Cefixime, Doxycycline, Metronidazole.
- **Analgesics & Anti-inflammatory**: Enzoflam, Combiflam, Paracetamol, Ibuprofen, Diclofenac, Tramadol.
- **Gastrointestinal**: Pan-D, Pantoprazole, Omeprazole, Rabeprazole, Ranitidine, Digene, ORS.
- **Cardiovascular & Metabolic**: Amlodipine, Telmisartan, Atenolol, Enalapril, Metformin, Glimepiride.
- **Topical & Dental**: Hexigel gum paint, Betadine gargle, Clotrimazole, Silver Sulfadiazine.

---

## 6. Clinical NLP Extraction Pipeline (`nlp.js`)

The clinical NLP engine operates in 5 stages:
1. **Header Identification**: Extracts patient demographics (e.g., `Mr. Sachin Sansare, 28/M`), date of consultation, and clinic name.
2. **Medication Parsing**:
   - Dosage pattern: `(\d+(?:\.\d+)?\s*(?:mg|g|mcg|ml|iu|drops?))`
   - Frequency pattern: `(\b[012]-[012]-[012]\b|\b(?:od|bd|bid|tds|tid|qid|sos)\b)`
   - Duration pattern: `(\b\d+\s*(?:days?|d|weeks?|w|months?|m)\b)`
   - Form factor: `(tab|cap|syp|inj|ointment|gel|paint|drops)`
3. **Lab Result Evaluation**: Compares reported values against clinical benchmarks:
   - Hemoglobin ($< 12\text{ g/dL}$ flagged as low/anemic).
   - Fasting Blood Sugar ($> 126\text{ mg/dL}$ flagged as elevated diabetic risk).
   - Blood Pressure ($> 140/90\text{ mmHg}$ flagged as hypertension).
4. **Diagnosis & Condition Classifier**: Maps keywords to conditions (Hypertension, Diabetes, Dental Abscess, Respiratory Infection, Anemia, Gastritis).
5. **Multilingual Explanation Generator**: Translates extracted structured objects into plain-language summaries in English, Hindi, Telugu, and Tamil.

---

## 7. Symptom Explanation & Triage Engine (`symptoms.js`)

The symptom triage module stratifies symptoms into three severity levels:
- **`mild`**: Self-limiting conditions managed with safe home care (hydration, rest, steam inhalation).
- **`moderate`**: Persistent conditions requiring examination by an ASHA worker or PHC medical officer within 24-48 hours.
- **`emergency`**: Immediate life-threatening conditions (chest pain, snake bite, severe breathless, postpartum hemorrhage). Immediately surfaces a pulsing **Call 108** action and generates GPS ambulance dispatch messages.

### Safety Rules & Guardrails:
1. **No Automated Diagnostic Decisions**: Explicitly labelled as clinical triage and informational guidance.
2. **Zero Dose Alteration**: The system never suggests altering doctor-prescribed antibiotic or chronic medication dosages.
3. **Red Flag Escalation**: Any combination of high fever + neck stiffness, chest pain + sweating, or bleeding immediately overrides mild symptoms and sets overall severity to `emergency`.
