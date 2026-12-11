# Swasthya Setu: System Architecture & Design Specification

## 1. Executive Overview

**Swasthya Setu** is an AI-driven rural healthcare assistance platform designed to bridge language, literacy, and diagnostic accessibility barriers across rural and semi-urban communities in India. The platform implements an end-to-end clinical workflow supporting **Patients**, **Community Healthcare Workers (ASHA/ANM)**, **Doctors**, and **Health Administrators**.

```mermaid
graph TD
    subgraph Client Layer [Frontend Client: Vite + React PWA]
        UI[Mobile-First Responsive PWA]
        Voice[Speech Synthesis & Voice Assistant Dock]
        ImageStudio[Image Preprocessing & OCR Studio]
        OfflineEngine[Client Offline Fallback & Service Worker]
    end

    subgraph Gateway Layer [Security & Routing]
        RateLimit[Rate Limiting & Helmet Guard]
        JWT[JWT Authentication & RBAC Filter]
        Consent[Privacy & DPDP Act Consent Engine]
    end

    subgraph Service Layer [Express.js Backend Modules]
        AuthService[Auth & Role Verification]
        OCRService[Multi-Engine Handwriting OCR]
        NLPService[Clinical NLP & Pharmacopoeia Parser]
        SymptomService[Symptom Triage & Red Flag Engine]
        RecService[Personalized AI Recommendation Engine]
        FacService[PHC/CHC Facilities & 108 Dispatch]
        MedService[Medication Schedule & Missed Dose Job]
    end

    subgraph AI & Vision Providers [Multimodal Intelligence]
        Gemini[Google Gemini 2.5 Flash Multimodal Vision]
        Claude[Anthropic Claude Haiku 5.5 / Sonnet]
        Tesseract[Tesseract.js Client OCR Engine]
        Lexicon[Indian Pharmacopoeia Lexicon & Levenshtein Corrector]
    end

    subgraph Data Layer [Persistence & Caching]
        MongoDB[(MongoDB Cluster: Patients, Meds, Visits, Audit)]
        LocalCache[(IndexedDB & PWA Cache)]
    end

    UI --> Gateway Layer
    Voice --> Gateway Layer
    ImageStudio --> Gateway Layer
    Gateway Layer --> Service Layer
    OCRService --> Gemini
    OCRService --> Claude
    OCRService --> Lexicon
    NLPService --> Lexicon
    Service Layer --> MongoDB
    UI --> LocalCache
```

---

## 2. Layered Architecture

### 2.1 Presentation Layer (Client)
- **Framework**: React 18 with Vite SPA architecture, bundled as a Progressive Web App (PWA).
- **Styling**: Responsive CSS variables design system with mobile-first bottom tab bar and adaptive layout for tablets and desktops.
- **Accessibility & Multilingual Support**:
  - Full localization in **English**, **Hindi (`hi`)**, **Telugu (`te`)**, and **Tamil (`ta`)**.
  - Web Speech API integration for continuous voice command docking and full-page text-to-speech (TTS) narration.
- **Client OCR Studio**:
  - HTML5 Canvas image preprocessing (grayscale, dynamic thresholding binarization, brightness & contrast normalization, 2x upscaling).
  - High-resolution pan and zoom controls for verifying difficult cursive handwriting.

### 2.2 API & Middleware Layer (Backend)
- **Framework**: Node.js v18+ with Express.js (ES Modules).
- **Security & Hardening**:
  - `helmet`: Cross-Origin Resource Policy (CORP), Content Security Policy (CSP), and HSTS.
  - `express-rate-limit`: Brute-force protection for authentication and resource-intensive OCR endpoints.
  - `jsonwebtoken (JWT)`: Stateless tokens carrying user role and identity.
  - **Role-Based Access Control (RBAC)**: Fine-grained access verification for `patient`, `worker`, `doctor`, and `admin`.
  - **Audit Logging**: Mandatory immutable access log recorded on every patient record access, visit creation, or prescription generation.

### 2.3 AI & Intelligence Services
- **Hybrid OCR Pipeline**:
  - Primary: Multimodal Vision LLMs (Google Gemini 2.5 Flash / Claude) with medical prompt engineering specialized in Indian doctor prescription patterns (`1-0-1`, `x 5d`, `after meals { ... }`).
  - Secondary/Fallback: High-speed fuzzy Levenshtein distance corrector referencing a curated 500+ Indian Pharmacopoeia drug dictionary.
  - Tertiary: Client-side Tesseract.js engine for offline scanned documents.
- **Clinical NLP & Scope Parser**:
  - Resolves grouped prescription curly braces (`after meals { Tab A, Tab B }`) and flattens instructions across all grouped medicines.
  - Recognizes dosage frequencies (`1-0-1`, `0-1-0`, `1-0-0`, `0-0-1`, `SOS`, `BID`, `TID`, `QID`).
  - Categorizes lab results against clinical reference ranges (Normal, Elevated, Critical).
- **Clinical Triage & Symptom Explanation**:
  - Multi-category symptom triage (Fever, Cardiovascular, Respiratory, Gastrointestinal, Toxicological, Dental, Maternal).
  - Stratifies patient cases into `Mild`, `Moderate`, and `Emergency`.
  - Generates actionable home care guidance and red flag warning alerts.
- **Personalized Recommendations Engine**:
  - Analyzes active chronic conditions (Hypertension, Diabetes, Asthma, Dental infections, Pregnancy).
  - Dynamically calculates medication adherence scores and triggers preventive guidance.

### 2.4 Data Persistence Layer
- **Database**: MongoDB with Mongoose ODM.
- **Key Entities**:
  - `User`: Identity, authentication credentials, contact details, caregiver phone, preferred language, and clinical profile.
  - `Document`: Uploaded medical documents, OCR transcripts, structured entities, and clinical summaries.
  - `Medication`: Active prescriptions, dosage timings, food relations, and duration.
  - `DoseLog`: Daily dose execution logs (`taken`, `missed`, `upcoming`).
  - `Visit`: Field health worker clinical observations (BP, glucose, pulse, weight, next follow-up).
  - `Notification`: In-app alerts, caregiver messages, and missed dose dispatches.
  - `AuditLog`: Immutable compliance records tracking patient data access.

---

## 3. High-Availability & Offline Operation

| Feature | Online Mode | Low-Bandwidth / Rural Offline Mode |
|---|---|---|
| **Handwriting OCR** | Multimodal Vision AI with LLM reasoning | Hybrid deterministic medical dictionary + client Tesseract.js |
| **Health Guidance** | Real-time generative AI responses with clinical safety guardrails | Curated 4-language clinical symptom database & first-aid guides |
| **Medication Reminders** | Server cron missed-dose tracking & SMS queue | Client `setInterval` browser notifications & local alarms |
| **Translations** | Dynamic multi-lingual API translation | Embedded 4-language i18n lexicon (English, Hindi, Telugu, Tamil) |
| **Navigation & UI** | Full online data synchronization | PWA Service Worker caching app shell and static assets |
