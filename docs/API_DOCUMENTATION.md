# Swasthya Setu: REST API Documentation

All API endpoints are hosted under `/api`. Standard authorization requires a Bearer JWT token in the `Authorization` header:

```http
Authorization: Bearer <jwt_token>
```

---

## 1. Authentication & Privacy (`/api/auth`)

### 1.1 Register User
- **Method**: `POST /api/auth/register`
- **Access**: Public
- **Request Body**:
  ```json
  {
    "role": "patient",
    "name": "Lakshmi Devi",
    "username": "lakshmi",
    "phone": "9000000001",
    "password": "password123",
    "language": "te",
    "village": "Shamirpet",
    "district": "Medchal",
    "caregiverPhone": "9111111111"
  }
  ```
- **Response `201 Created`**:
  ```json
  {
    "token": "eyJhbGciOiJIUzI1Ni...",
    "user": {
      "id": "673f8...",
      "name": "Lakshmi Devi",
      "role": "patient",
      "language": "te"
    }
  }
  ```

### 1.2 Login
- **Method**: `POST /api/auth/login`
- **Access**: Public
- **Request Body**:
  ```json
  {
    "identifier": "lakshmi",
    "password": "demo123"
  }
  ```
- **Response `200 OK`**:
  ```json
  {
    "token": "eyJhbGciOiJIUzI1Ni...",
    "user": { ... }
  }
  ```

### 1.3 Update Statutory Consent
- **Method**: `PUT /api/auth/consent`
- **Access**: Protected
- **Request Body**:
  ```json
  {
    "terms": true,
    "ai": true
  }
  ```

---

## 2. Handwriting OCR & Document Intelligence (`/api/ocr`)

### 2.1 Check OCR & Vision AI Capabilities
- **Method**: `GET /api/ocr/config`
- **Access**: Protected
- **Response `200 OK`**:
  ```json
  {
    "provider": "gemini",
    "hasVisionAi": true,
    "models": {
      "gemini": "gemini-2.5-flash",
      "claude": "claude-haiku-5-5"
    },
    "handwritingEngine": "multimodal-vision-and-hybrid-medical-lexicon",
    "supportedLanguages": ["en", "hi", "te", "ta"]
  }
  ```

### 2.2 Transcribe Handwritten Prescription
- **Method**: `POST /api/ocr/handwriting` (or `POST /api/ocr/ai`)
- **Access**: Protected
- **Headers**:
  - `Content-Type: multipart/form-data`
  - `x-gemini-key: <optional_custom_key>`
- **Form Data**:
  - `image`: Binary file (JPG/PNG/PDF)
- **Response `200 OK`**:
  ```json
  {
    "text": "Dr. The White Tusk\n12/10/22\nMr. Sachin Sansare 28/M\nRx:\nTab. Augmentin 625mg 1-0-1 x 5d after meals\nTab. Enzoflam 1-0-1 x 5d after meals\nTab. Pan-D 40mg 1-0-0 x 5d before meals\nAdv: Hexigel gum paint massage 1-0-1 x 1w",
    "method": "multimodal-vision-ai",
    "confidence": 0.98,
    "analysis": {
      "doctor": "Dr. The White Tusk",
      "patient": "Mr. Sachin Sansare",
      "age": "28",
      "gender": "male",
      "date": "2022-10-12",
      "condition": "Dental infection / gum pain",
      "medicines": [
        { "name": "Augmentin", "dose": "625mg", "times": ["08:00", "20:00"], "frequency": "1-0-1", "food": "after", "days": 5 },
        { "name": "Enzoflam", "dose": "standard", "times": ["08:00", "20:00"], "frequency": "1-0-1", "food": "after", "days": 5 },
        { "name": "Pan-D", "dose": "40mg", "times": ["08:00"], "frequency": "1-0-0", "food": "before", "days": 5 },
        { "name": "Hexigel", "dose": "gum paint", "times": ["08:00", "20:00"], "frequency": "1-0-1", "food": "after", "days": 7 }
      ]
    },
    "explanation": {
      "summary": "This is a dental prescription for tooth infection and gum care containing 4 medicines.",
      "directions": "Take Augmentin and Enzoflam after food. Take Pan-D before breakfast. Gently massage Hexigel on gums."
    }
  }
  ```

---

## 3. Symptom Explanation & Clinical Triage (`/api/symptoms`)

### 3.1 List Symptoms Catalog
- **Method**: `GET /api/symptoms?lang=hi`
- **Access**: Protected
- **Response `200 OK`**:
  ```json
  {
    "symptoms": [
      {
        "id": "chest_pain",
        "category": "cardiac",
        "title": "सीने में दर्द या भारीपन",
        "severity": "emergency",
        "description": "सीने में दबाव, भारीपन या दर्द जो बाएँ हाथ, जबड़े या पीठ तक फैल सकता है।",
        "causes": "हार्ट अटैक, एनजाइना, एसिडिटी या फेफड़ों का संक्रमण।",
        "homeCare": ["मरीज़ को आराम से बैठाएँ", "तुरंत 108 पर कॉल करें"],
        "redFlags": ["पसीना आना", "साँस फूलना", "चक्कर आना"]
      }
    ]
  }
  ```

### 3.2 Triage Severity & Home Guidance
- **Method**: `POST /api/symptoms/triage`
- **Access**: Protected
- **Request Body**:
  ```json
  {
    "symptomIds": ["chest_pain", "fever_mild"],
    "lang": "hi"
  }
  ```
- **Response `200 OK`**:
  ```json
  {
    "severity": "emergency",
    "count": 2,
    "matched": [ ... ],
    "emergencyPhone": "108",
    "disclaimer": "यह स्वास्थ्य मार्गदर्शन और ट्राइएज है, पक्का निदान नहीं। कृपया हमेशा डॉक्टर या स्वास्थ्य कार्यकर्ता से परामर्श लें।"
  }
  ```

---

## 4. Healthcare Facilities & Emergency Dispatch (`/api/facilities`)

### 4.1 Search PHCs, CHCs & District Hospitals
- **Method**: `GET /api/facilities?district=Warangal&type=PHC`
- **Access**: Protected
- **Response `200 OK`**:
  ```json
  {
    "facilities": [
      {
        "id": "phc_shamirpet",
        "name": "Primary Health Centre (PHC) Shamirpet",
        "type": "PHC",
        "district": "Medchal",
        "phone": "+91 94401 23456",
        "distance": "1.8 km",
        "doctorOnDuty": "Dr. V. Srinivas, MBBS",
        "bedsAvailable": 6,
        "services": ["24x7 Emergency", "Normal Delivery", "Free Generic Pharmacy", "Lab Testing"]
      }
    ],
    "districts": ["All Districts", "Warangal", "Chittoor", "Nashik"]
  }
  ```

### 4.2 Generate 108 Emergency Ambulance Alert
- **Method**: `POST /api/facilities/dispatch`
- **Access**: Protected
- **Request Body**:
  ```json
  {
    "lat": 17.385,
    "lng": 78.486,
    "condition": "Acute chest pain with breathing difficulty",
    "landmark": "Near Gram Panchayat Office"
  }
  ```
- **Response `200 OK`**:
  ```json
  {
    "ok": true,
    "message": "🚨 EMERGENCY 108 ALERT\nPatient: Lakshmi Devi (9000000001)\nVillage/Area: Shamirpet, Medchal\nLandmark: Near Gram Panchayat Office\nReported Condition: Acute chest pain with breathing difficulty\nGPS: https://maps.google.com/?q=17.385,78.486\nPlease dispatch nearest 108 Ambulance immediately!",
    "ambulanceNumber": "108",
    "whatsappUrl": "https://wa.me/?text=...",
    "smsUrl": "sms:108?body=..."
  }
  ```

---

## 5. AI Recommendations (`/api/recommendations`)

### 5.1 Get Personalized Patient Recommendations
- **Method**: `GET /api/recommendations?lang=te`
- **Access**: Protected
- **Response `200 OK`**:
  ```json
  {
    "adherence": 100,
    "hasPrescriptions": true,
    "activeMedsCount": 2,
    "recommendations": [
      {
        "id": "rec_hypertension_salt",
        "priority": "high",
        "category": "lifestyle",
        "title": "రక్తపోటు నియంత్రణ: ఉప్పు తగ్గించండి",
        "body": "వంటలలో ఉప్పు తక్కువగా వాడండి. ఊరగాయలు, అప్పడాలు నివారించండి. రోజూ 30 నిమిషాలు నడవండి.",
        "action": "/app/education"
      }
    ]
  }
  ```

---

## 6. Medication Reminders & Caregiver Alerts (`/api/medications`, `/api/notifications`)

### 6.1 Get Active Schedule
- **Method**: `GET /api/medications`
- **Access**: Protected

### 6.2 Mark Dose Taken
- **Method**: `POST /api/medications/:id/doses`
- **Request Body**: `{ "time": "08:00", "date": "2026-11-22" }`

### 6.3 Dispatch Caregiver Alert
- **Method**: `POST /api/notifications/caregiver`
- **Request Body**:
  ```json
  {
    "phone": "9111111111",
    "message": "⚠️ Swasthya Setu: Lakshmi Devi missed Amlodipine 5mg at 08:00."
  }
  ```
