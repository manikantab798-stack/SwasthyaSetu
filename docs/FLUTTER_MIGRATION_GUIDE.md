# Swasthya Setu — Flutter Mobile Migration Guide

The web UI has been structured around **Material 3 mobile patterns** and explicit design tokens so converting Swasthya Setu to a cross-platform Flutter app (`Android` / `iOS`) maps 1:1 with the React PWA.

---

## 1. Design Tokens → Flutter `ThemeData`

All CSS variables in `client/src/index.css` map directly to a Material 3 `ColorScheme`:

```dart
final swasthyaTheme = ThemeData(
  useMaterial3: true,
  colorScheme: const ColorScheme.light(
    primary: Color(0xFF043565),           // --royal (Primary interactive blue)
    onPrimary: Colors.white,
    primaryContainer: Color(0xFFE5EEF7),  // --primary-soft
    secondary: Color(0xFF002A22),         // --forest (Sidebar / Trust Pine)
    onSecondary: Colors.white,
    secondaryContainer: Color(0xFFE3F0EC),// --forest-soft
    tertiary: Color(0xFF44001A),          // --maroon (Urgent / 108 Accent)
    tertiaryContainer: Color(0xFFF7E5EC), // --maroon-soft
    surface: Color(0xFFFFFFFF),           // --surface
    onSurface: Color(0xFF1B1B3A),         // --indigo (High-contrast ink)
    error: Color(0xFF44001A),
  ),
  scaffoldBackgroundColor: const Color(0xFFF4F7FA), // --paper
  fontFamily: 'AtkinsonHyperlegible',
  cardTheme: CardThemeData(
    elevation: 0,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(16), // --r-md
      side: const BorderSide(color: Color(0xFFD4DEE7)), // --line
    ),
  ),
);
```

### Typography & Indian Script Support
- Bundle `AtkinsonHyperlegible` + `Fraunces` + `NotoSansDevanagari` / `NotoSansTelugu` / `NotoSansTamil` via `google_fonts` or `pubspec.yaml` assets.
- Keep minimum tap targets at `48x48 dp` (`minimumSize: Size(48, 48)`), matching the `.btn` and form controls in `index.css`.

---

## 2. Navigation Shell → Flutter `NavigationBar` & `GoRouter`

On mobile (`<= 860px`), `Layout.jsx` uses a **5-tab bottom navigation bar** (`mobile: true`), matching Material 3 `NavigationBar` limits:

| Role | Bottom Tabs (max 5) | Top AppBar / Drawer Actions |
|---|---|---|
| **Patient** | Home, Scan, Symptoms, Medicines, Emergency | Profile Avatar, Listen (TTS), Language Switch (`EN / हिं / తె / த`), Floating Voice Mic (`FloatingActionButton`) |
| **ASHA / Worker** | Home, Patients, Visits, Scan, Emergency | Symptoms, Health Guide, Profile, Language Switch |
| **Doctor** | Home, Prescribe, Patients, Scan, Profile | Symptoms, Language Switch |
| **Admin** | Home, Users, Profile | Language Switch |

---

## 3. Screen-to-Widget & Package Mapping

| Web Page (`client/src/pages/`) | Flutter Screen Widget | Recommended Flutter Packages |
|---|---|---|
| `Landing.jsx` & `Auth.jsx` | `LandingScreen`, `AuthScreen` | `go_router`, `flutter_secure_storage` (JWT `rh_token`) |
| `Dashboard.jsx` | `PatientHomeScreen` | `SliverAppBar`, `LinearProgressIndicator`, 2×2 `GridView` tiles |
| `Documents.jsx` | `ScanStudioScreen` | `image_picker` (camera/gallery), `google_mlkit_text_recognition`, `pdfx`, `dio` multipart upload |
| `Symptoms.jsx` | `SymptomTriageScreen` | `FilterChip`, `speech_to_text`, `flutter_tts` |
| `Medications.jsx` | `MedicationScheduleScreen` | `flutter_local_notifications` (dose reminders), `url_launcher` (`tel:`, `sms:`, `https://wa.me/`) |
| `Emergency.jsx` | `EmergencyPhcScreen` | `geolocator` (GPS for 108 dispatch), `url_launcher` (`tel:108`, Google Maps directions) |
| `Education.jsx` | `HealthGuideScreen` | `TabBar`, `DataTable` / timeline cards for UIP Vaccine Calculator |
| `Voice.jsx` & `VoiceDock.jsx` | `VoiceAssistantSheet` (`showModalBottomSheet`) | `speech_to_text`, `flutter_tts` (`en-IN`, `hi-IN`, `te-IN`, `ta-IN`) |
| `WorkerPatients.jsx`, `VisitLog.jsx`, `WritePrescription.jsx` | `WorkerPatientsScreen`, `VisitLogScreen`, `PrescribeScreen` | `ExpansionTile`, `Autocomplete` (for `PatientPicker`) |

---

## 4. Backend API Reuse

The Node.js/Express backend (`server/src/routes/*`) is completely REST/JSON and stateless via JWT (`Authorization: Bearer <token>`), so your Flutter `Dio` client can connect directly to the exact same endpoints without backend changes:
- Auth: `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `PUT /api/auth/consent`
- OCR & Docs: `GET /api/ocr/config`, `POST /api/ocr/handwriting`, `GET /api/documents`, `POST /api/documents`
- Meds & Doses: `GET /api/medications`, `POST /api/medications`, `POST /api/medications/:id/doses`, `POST /api/notifications/caregiver`
- Triage & Facilities: `GET /api/symptoms`, `POST /api/symptoms/triage`, `GET /api/facilities`, `POST /api/facilities/dispatch`
- Recommendations & AI: `GET /api/recommendations`, `POST /api/assistant/ask`, `POST /api/assistant/translate`
