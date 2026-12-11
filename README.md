# Swasthya Setu: AI-Driven Healthcare Assistance Platform for Rural Communities

> **An AI-powered rural healthcare assistance platform with multilingual communication, doctor handwriting OCR, clinical symptom triage, emergency PHC locator, and medication management.**

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)](https://vitejs.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-7-47A248?logo=mongodb)](https://mongodb.com)
[![PWA](https://img.shields.io/badge/PWA-Ready-5A0FC8?logo=pwa)](https://web.dev/progressive-web-apps/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## 1. Project Overview & 8-Week Curriculum Alignment

Swasthya Setu bridges critical language, diagnostic, and geographical accessibility divides in rural Indian healthcare by delivering an end-to-end platform spanning **4 core modules**:

```mermaid
graph LR
    M1[Module 1: Info Management] --> M2[Module 2: Translation & Handwriting OCR]
    M2 --> M3[Module 3: Voice, Meds & Triage]
    M3 --> M4[Module 4: Mobile PWA & Portals]
```

### Module 1: Patient & Healthcare Information Management (Weeks 1–2)
- **Role-Based Access Control (RBAC)**: Distinct clinical portals for `Patient`, `Community Healthcare Worker (ASHA/ANM)`, `Doctor`, and `Administrator`.
- **Identity & Demographics**: Phone/username authentication, language preferences, village/district tagging, and caregiver emergency contact.
- **Staff Approval Workflow**: Doctor and ASHA worker registrations require administrative verification before clinical actions can be executed.
- **DPDP Act Compliance**: Explicit statutory consent prompts for data processing and AI features, immutable audit logging, data export, and account deletion.

### Module 2: AI Translation, Handwriting OCR & Simplification Engine (Weeks 3–4)
- **Specialized Doctor Handwriting OCR**:
  - Multimodal Vision AI (Google Gemini 2.5 Flash / Claude) trained on Indian prescription shorthand (`1-0-1`, `0-1-0`, `x 5d`).
  - **Scope/Bracket Resolver**: Flattens grouped food instructions (`after meals { Tab Augmentin, Tab Enzoflam }`).
  - **Indian Pharmacopoeia Lexicon**: 500+ drug dictionary with Levenshtein fuzzy distance matching to correct typical cursive handwriting misreads.
  - **Image Preprocessing Studio**: In-browser Canvas filters (dynamic threshold binarization, contrast stretching, grayscale, brightness, zoom).
  - Bundled real-world doctor handwriting sample (`samples/hand_pres.jpg`).
- **Symptom Explanation & Clinical Triage Module**:
  - Interactive search and voice-enabled symptom catalog (Cardiovascular, Respiratory, Gastrointestinal, Toxicological, Dental, Maternal).
  - Automated severity triage (`Mild`, `Moderate`, `Emergency`).
  - Step-by-step home relief instructions, red flag warnings, and medical advice in 4 languages.
- **Multilingual Medical Knowledge Base**: Plain-language explanations in **English**, **Hindi (हिंदी)**, **Telugu (తెలుగు)**, and **Tamil (தமிழ்)**.

### Module 3: Voice Guidance, Medication Management & Emergency Services (Weeks 5–6)
- **Voice Assistant Dock**: Continuous voice command interface using Web Speech API; hands-free navigation and two-way voice Q&A.
- **Full-Page TTS Narration**: Text-to-speech reading for low-literacy rural patients in their native dialect.
- **Medication Reminders & Adherence Tracking**:
  - Daily schedule with `taken`, `upcoming`, and `missed` status tracking.
  - Background cron job monitoring missed doses.
  - **Caregiver Alert Dispatch**: One-tap SMS and WhatsApp alert generator with prefilled dosage details.
- **AI Recommendation Engine**: Dynamic health tips generated from patient medical history, chronic conditions, and compliance scores.
- **Interactive PHC & Hospital Locator**:
  - Directory of Primary Health Centres (PHCs), Community Health Centres (CHCs), and District Civil Hospitals.
  - Real-time information on bed counts, 24x7 emergency coverage, and duty doctors.
  - **108 Ambulance Dispatch Generator**: One-click emergency dispatch message with live GPS coordinates.
- **Health Education & Universal Immunization Programme (UIP)**:
  - Interactive infant vaccination calculator computing schedules from birth to 12 months.
  - Maternal health antenatal care (ANC) guidelines and elderly wellness routines.

### Module 4: Mobile Application Development & Portals (Weeks 7–8)
- **Mobile-First Responsive PWA**: Sleek bottom navigation bar, touch-friendly UI, and installable web manifest.
- **ASHA/ANM Health Worker Portal**: Village patient roster, adherence percentages, home vitals logging (BP, sugar, weight), and health tips.
- **Doctor Prescribing Portal**: Digital prescription generator with automated native-language patient translation.
- **Administrative Portal**: Metric dashboards, staff verification, system status, and regulatory audit trail.
- **Automated Test Suite**: Integrated end-to-end backend test runner verifying all routes.

---

## 2. System Architecture

```
swasthya-setu/
├── client/                     # React + Vite PWA frontend
│   ├── public/                 # Static assets, PWA manifest, prescription samples
│   ├── src/
│   │   ├── components/         # Layout, VoiceDock, LangSwitch, Policy
│   │   ├── context/            # AppContext (global auth, meds, dose logs)
│   │   ├── pages/              # Documents (OCR Studio), Symptoms, Medications,
│   │   │                       # Emergency, Education, Patients, Visits, Admin
│   │   ├── services/           # OCR (Tesseract + Preprocessing), Speech, API client
│   │   ├── i18n.js             # 4-Language localization dictionary
│   │   └── index.css           # Mobile-first CSS design system
├── server/                     # Node.js + Express backend
│   ├── src/
│   │   ├── config/             # MongoDB connection
│   │   ├── data/               # Symptoms library, PHC facilities directory
│   │   ├── middleware/         # Auth JWT, RBAC, Rate limiter, Error handler
│   │   ├── models/             # User, Document, Medication, DoseLog, Visit, Audit
│   │   ├── routes/             # OCR, Symptoms, Facilities, Recommendations, Auth
│   │   ├── services/           # Handwriting OCR, NLP parser, Pharmacopoeia lexicon
│   │   └── jobs/               # Background missed dose scheduler
│   └── test_routes.js          # Automated end-to-end test runner
├── samples/                    # Doctor prescription samples (handwritten & printed)
└── docs/                       # Technical & user documentation
    ├── SYSTEM_ARCHITECTURE.md  # Architecture design specification
    ├── AI_AND_OCR_DOCUMENTATION.md # Handwriting OCR & NLP specification
    ├── DATABASE_DESIGN.md      # Schemas, ER diagrams & DPDP compliance
    ├── API_DOCUMENTATION.md    # REST API catalog and response schemas
    └── USER_MANUAL.md          # Step-by-step role guides for patients and staff
```

---

## 3. Quick Start (Local Setup)

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **MongoDB**: Local MongoDB instance, Docker container, or MongoDB Atlas URI

### Step 1: Start MongoDB
```powershell
# Using Docker (optional if local MongoDB is installed)
docker run -d --name mongo -p 27017:27017 mongo:7
```

### Step 2: Configure & Start Backend
```powershell
cd server
copy .env.example .env    # Configure MONGO_URI, JWT_SECRET, optional GEMINI_API_KEY
npm install
npm run seed              # Seeds demo users and sample patient records
npm run dev               # Starts server on http://localhost:5000
```

### Step 3: Start Frontend
```powershell
cd ../client
npm install
npm run dev               # Starts Vite dev server on http://localhost:5173
```

### Step 4: Run Automated Tests
```powershell
cd server
npm test                  # Executes end-to-end verification across all 8 modules
```

---

## 4. Demo Login Credentials

All demo accounts share the password: **`demo123`**

| Role | Username / Identifier | Phone | What to Test |
|---|---|---|---|
| **Patient** | `lakshmi` | `9000000001` | Doctor Handwriting OCR Studio, Daily Meds & Caregiver Alert, Symptoms Triage, PHC Finder |
| **Health Worker** | `ramesh` | `9000000002` | Patient Adherence Roster, Vitals Recording (BP/Sugar), Child UIP Vaccine Calculator |
| **Doctor** | `dranjali` | `9000000004` | Issue Digital Prescription with instant native-language patient translation |
| **Admin** | `admin` | `9000000003` | Staff Approval, Platform Adherence Analytics, Regulatory Audit Logs |

---

## 5. Handwriting OCR: Quick Testing Guide

1. Log in as patient `lakshmi` and open **Scan & Records**.
2. Switch **Doctor Handwriting Mode** to **ON**.
3. Tap **Try Sample Doctor Prescription** (loads `Dr. The White Tusk / Sachin Sansare`).
4. Test the **Image Studio** controls:
   - Click **B&W High Contrast** to sharpen ink against paper shadows.
   - Adjust **Contrast** or **Brightness**.
   - Zoom in/out to inspect cursive handwriting.
5. Tap **Scan Prescription with AI**:
   - The multi-engine pipeline reads the cursive prescription, flattens curly bracket food groupings (`after meals { ... }`), and corrects drug names using the Indian Pharmacopoeia dictionary.
   - View extracted cards: `Augmentin 625mg`, `Enzoflam`, `Pan-D 40mg`, `Hexigel gum paint`.
   - Tap **Add All to My Medication Schedule** to populate daily dose reminders!

---

## 6. Detailed Documentation Index

For in-depth technical specifications, please consult the documentation directory:
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [AI & Handwriting OCR Pipeline](docs/AI_AND_OCR_DOCUMENTATION.md)
- [Database Design & Schemas](docs/DATABASE_DESIGN.md)
- [API Catalog & Specifications](docs/API_DOCUMENTATION.md)
- [User Manual & Role Guides](docs/USER_MANUAL.md)

---

## 7. License
This project is open-source under the [MIT License](LICENSE).
