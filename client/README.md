# Swasthya Setu – Milestone 1: React frontend

## Run
    cd client
    npm install
    npm run dev        # http://localhost:5173

Demo: Log in page → "Quick demo" (Patient / Health worker / Admin). Use Chrome for voice input.

## Palette (src/index.css)
- #0A1931 ink: sidebar, headings, emergency
- #1A3D63 deep: primary buttons, hero panels
- #4A7FA7 mid: accents, focus rings, icons
- #B3CFE5 mist: soft fills, tabs, highlights
- #F6FAFD paper: page background

## Document requirements covered in Milestone 1
- User management: patient and health-worker registration, login, profile, language preference (Auth.jsx, Profile.jsx)
- Records: prescription / discharge summary / report upload and history (Documents.jsx)
- Translation + simplification: extraction of medicines, conditions, dose, frequency; 4 languages (nlp.js, Translate.jsx)
- Voice: speech-to-text and text-to-speech in en/hi/te/ta (speech.js, Voice.jsx)
- Medication reminders: schedule, notifications, missed-dose alert, caregiver alert (Medications.jsx, Layout.jsx)
- Emergency: first aid, 108/112/102/104, nearby hospitals (Emergency.jsx)
- Health education: maternal, child, elderly, prevention (Education.jsx)
- Health worker app: patient list, follow-up, send content (WorkerPatients.jsx)
- Admin portal: analytics, system monitoring (Admin.jsx)

## Milestone 2 (backend)
All data currently lives in localStorage via AppContext.jsx. Endpoints the UI expects are listed in src/services/api.js.
