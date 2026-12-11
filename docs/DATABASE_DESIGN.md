# Swasthya Setu: Database Design & Schemas

## 1. Overview & Entity Relationships

The data model for Swasthya Setu is implemented in **MongoDB** using **Mongoose ODM**. It enforces role-based access control, relational integrity between clinical records, and full compliance with patient privacy requirements under India's **Digital Personal Data Protection (DPDP) Act**.

```mermaid
erDiagram
    USER ||--o{ DOCUMENT : uploads
    USER ||--o{ MEDICATION : prescribed
    USER ||--o{ DOSE_LOG : records
    USER ||--o{ VISIT : receives
    USER ||--o{ NOTIFICATION : triggers
    USER ||--o{ AUDIT_LOG : tracked_in
    
    USER {
        ObjectId _id PK
        string role "patient | worker | doctor | admin"
        string username UK
        string phone UK
        string name
        string password "bcrypt hash"
        string language "en | hi | te | ta"
        string village
        string district
        string caregiverPhone
        boolean approved "staff approval"
        boolean active
        object consent "terms, ai consent dates"
    }

    DOCUMENT {
        ObjectId _id PK
        ObjectId user FK
        string type "prescription | discharge | report"
        string title
        string rawText
        object structured
        object explanation
        string fileUrl
        string fileMime
        number confidence
        date createdAt
    }

    MEDICATION {
        ObjectId _id PK
        ObjectId user FK
        ObjectId documentId FK "optional"
        string name
        string dose
        string[] times "e.g. 08:00, 20:00"
        number days
        string food "before | after | with"
        string startedOn "YYYY-MM-DD"
        date createdAt
    }

    DOSE_LOG {
        ObjectId _id PK
        ObjectId user FK
        ObjectId medicationId FK
        string date "YYYY-MM-DD"
        string time "HH:mm"
        string status "taken | missed"
        date takenAt
    }

    VISIT {
        ObjectId _id PK
        ObjectId patient FK
        ObjectId worker FK
        number systolic
        number diastolic
        number bloodSugar
        number weight
        string notes
        date nextVisit
        date createdAt
    }

    NOTIFICATION {
        ObjectId _id PK
        ObjectId user FK
        string type "reminder | missed | caregiver | system"
        string message
        string toPhone
        boolean read
        date createdAt
    }

    AUDIT_LOG {
        ObjectId _id PK
        ObjectId actor FK
        ObjectId patient FK
        string action
        string details
        string ipAddress
        date timestamp
    }
```

---

## 2. Detailed Collection Schemas

### 2.1 User Collection (`server/src/models/User.js`)
Stores authentication, demographic, and consent profile for all system roles.

| Field | Type | Required | Constraints / Default | Description |
|---|---|---|---|---|
| `role` | String | Yes | Enum: `patient`, `worker`, `doctor`, `admin` | Access control role |
| `name` | String | Yes | Trimmed, 1-100 chars | Full legal or display name |
| `username` | String | Yes | Unique, lowercase, 3-30 chars | Login username handle |
| `phone` | String | Yes | Unique, 10-digit regex | Mobile phone number |
| `password` | String | Yes | Select: false (hidden by default) | Bcrypt hashed password |
| `language` | String | No | Enum: `en`, `hi`, `te`, `ta`, default: `en` | Preferred dialect for TTS/UI |
| `village` | String | No | Max 100 chars | Patient village or clinic location |
| `district` | String | No | Max 100 chars | District administration area |
| `caregiverPhone`| String | No | 10-digit mobile number | Kin/caregiver alert contact |
| `facility` | String | No | String | Affiliated PHC/CHC clinic |
| `approved` | Boolean | No | Default: false (true for patients) | Staff credential verification |
| `active` | Boolean | No | Default: true | Soft-disable switch for admin |
| `consent` | Object | No | `{ terms: Date, ai: Date }` | Explicit DPDP statutory consent |

### 2.2 Document Collection (`server/src/models/Document.js`)
Persists scanned prescriptions, lab results, discharge summaries, and OCR outputs.

| Field | Type | Description |
|---|---|---|
| `user` | ObjectId (Ref: User) | Patient owning the medical document |
| `type` | String | `prescription`, `discharge`, `report`, `other` |
| `title` | String | User-provided or auto-extracted document title |
| `rawText` | String | Extracted OCR text verbatim from image/PDF |
| `structured` | Object | Parsed entities (medicines, conditions, lab tests, advice) |
| `explanation` | Object | Multilingual patient-friendly summaries in 4 languages |
| `fileUrl` | String | Relative or cloud storage path to original uploaded asset |
| `fileMime` | String | MIME type (`image/jpeg`, `image/png`, `application/pdf`) |
| `confidence` | Number | Confidence score (0.0 to 1.0) of OCR parsing |

### 2.3 Medication Collection (`server/src/models/Medication.js`)
Tracks prescribed active treatment regimens.

| Field | Type | Description |
|---|---|---|
| `user` | ObjectId (Ref: User) | Patient prescribed the medication |
| `documentId` | ObjectId (Ref: Document) | Originating scanned prescription (if any) |
| `name` | String | Drug trade or generic name (e.g., Augmentin, Metformin) |
| `dose` | String | Strength and unit (e.g., 625 mg, 500 mg, 1 tablet) |
| `times` | [String] | Scheduled daily dose times (e.g., `["08:00", "20:00"]`) |
| `days` | Number | Treatment duration in days (`null` for lifetime chronic) |
| `food` | String | Enum: `before`, `after`, `with`, or `null` |
| `startedOn` | String | Treatment start date in server TZ (`YYYY-MM-DD`) |

### 2.4 DoseLog Collection (`server/src/models/DoseLog.js`)
High-resolution compliance log recording every scheduled dose event.

| Field | Type | Description |
|---|---|---|
| `user` | ObjectId (Ref: User) | Patient executing or missing the dose |
| `medication` | ObjectId (Ref: Medication)| Reference to scheduled medication |
| `date` | String | Date string (`YYYY-MM-DD`) |
| `time` | String | Dose scheduled time (`HH:mm`) |
| `status` | String | Enum: `taken`, `missed` |
| `takenAt` | Date | Exact timestamp when patient marked medicine taken |

### 2.5 Visit Collection (`server/src/models/Visit.js`)
Community field visits recorded by ASHA or ANM health workers.

| Field | Type | Description |
|---|---|---|
| `patient` | ObjectId (Ref: User) | Patient evaluated during field visit |
| `worker` | ObjectId (Ref: User) | Healthcare worker conducting visit |
| `systolic` | Number | Blood pressure systolic reading (mmHg) |
| `diastolic` | Number | Blood pressure diastolic reading (mmHg) |
| `bloodSugar`| Number | Random/fasting blood glucose level (mg/dL) |
| `weight` | Number | Patient body weight (kg) |
| `notes` | String | Field observations, clinical symptoms, referrals |
| `nextVisit` | Date | Recommended follow-up date |

### 2.6 AuditLog Collection (`server/src/models/AuditLog.js`)
Immutable audit trail ensuring patient confidentiality.

| Field | Type | Description |
|---|---|---|
| `actor` | ObjectId (Ref: User) | Staff member or patient performing action |
| `patient` | ObjectId (Ref: User) | Subject patient whose data was accessed |
| `action` | String | Action type (`VIEW_RECORD`, `WRITE_PRESCRIPTION`, `LOG_VISIT`) |
| `details` | String | Specific record ID or summary of action |
| `ipAddress` | String | Network address of client request |
| `timestamp` | Date | Immutable time of event |

---

## 3. Indexing & Optimization Strategy

1. **User Lookups**:
   - `User.createIndex({ username: 1 }, { unique: true })`
   - `User.createIndex({ phone: 1 }, { unique: true })`
2. **Dose Compliance Aggregations**:
   - `DoseLog.createIndex({ user: 1, date: 1, status: 1 })`
   - Accelerates 7-day adherence calculations from $O(N)$ table scans to indexed sub-millisecond queries.
3. **Document History**:
   - `Document.createIndex({ user: 1, createdAt: -1 })`
4. **Audit Trail**:
   - `AuditLog.createIndex({ patient: 1, timestamp: -1 })`
