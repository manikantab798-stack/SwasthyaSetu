# Swasthya Setu: User Manual & Role Guide

Welcome to the **Swasthya Setu** User Manual. This guide provides comprehensive, step-by-step instructions for all platform roles: **Patients**, **Community Healthcare Workers (ASHA/ANM)**, **Doctors**, and **Administrators**.

---

## 1. Quick Start & Demo Logins

| Role | Username | Phone | Default Password | Recommended Test Focus |
|---|---|---|---|---|
| **Patient** | `lakshmi` | `9000000001` | `demo123` | Handwriting OCR, Dose Tracker, Voice Assistant, PHC Finder |
| **Health Worker** | `ramesh` | `9000000002` | `demo123` | Patient Roster, Vitals Log (BP/Sugar), Child UIP Vaccine Calc |
| **Doctor** | `dranjali` | `9000000004` | `demo123` | Digital Rx Writer with Auto-Translation, Patient History |
| **Admin** | `admin` | `9000000003` | `demo123` | Staff Approval, Platform Analytics, Audit Logs |

---

## 2. Patient Guide

### 2.1 Language & Voice Selection
- Tap the **Language Switch** in the top navigation bar to switch between **English**, **हिंदी (Hindi)**, **తెలుగు (Telugu)**, or **தமிழ் (Tamil)**.
- Tap the **Read Page Aloud** button (<Volume2 size={16} />) to hear the complete text on your screen spoken in your chosen language.

### 2.2 Scanning Doctor Prescriptions (Handwriting OCR Studio)
1. Go to **Scan & Records** from the bottom bar or sidebar.
2. Select **Handwriting Mode**:
   - Turn **ON** the "Doctor Handwriting Mode" toggle.
   - Click **Try Sample Doctor Prescription** to automatically load the bundled sample prescription (`Dr. The White Tusk / Sachin Sansare`), or click **Choose Photo** to snap a photo of your paper prescription.
3. Use the **Image Preprocessing Studio**:
   - **B&W High Contrast**: Tap to eliminate shadow gradients and paper discoloration.
   - **Contrast / Brightness Sliders**: Adjust for faint ballpoint pen ink.
   - **Zoom In / Out**: Inspect cursive doctor signatures and abbreviations.
4. Tap **Scan Prescription with AI**:
   - The platform transcribes cursive text, corrects drug names using the Indian Pharmacopoeia lexicon, and populates the **Side-by-Side Verification Screen**.
   - Review each extracted medication card (Name, Strength, Dosage Frequency `1-0-1`, Food Timing, and Duration).
   - Tap **Add All to My Medication Schedule** to activate automated reminders.

### 2.3 Managing Medications & Caregiver Alerts
1. Go to **Medicines**.
2. View **Today's Doses** categorized into `upcoming`, `taken`, and `missed`.
3. When you take a pill, tap **Mark Taken**.
4. If a dose is missed:
   - A warning banner appears: *"You missed N dose(s)"*.
   - Tap **Tell My Caregiver** (<BellRing size={16} />) to open the **Caregiver Alert Dispatch Modal**.
   - Choose to dispatch via **In-App Queue**, one-tap **WhatsApp**, or **Direct SMS**.

### 2.4 Symptom Checker & Clinical Triage
1. Go to **Symptoms**.
2. Tap individual symptom pills (e.g., *Mild Fever*, *Chest Pain*, *Cough & Cold*, *Toothache & Gum Swelling*), or use voice speech-to-text.
3. Tap **Check Symptoms & Triage**:
   - View the severity badge: `Mild`, `Moderate`, or `Emergency`.
   - Read actionable step-by-step home relief instructions.
   - Review critical **Red Flag Signs** requiring immediate clinic visits.

### 2.5 Emergency Help & 108 Ambulance Dispatch
1. Tap the red **Emergency** tab.
2. Tap **Call 108 Ambulance** for immediate emergency calling.
3. Use the **PHC & Hospital Locator** to filter healthcare centers by district. View available beds, 24x7 emergency coverage, and duty doctors.
4. Tap **Send 108 Ambulance Location Alert** to generate a preformatted emergency dispatch message containing your GPS coordinates, patient contact, and medical condition ready for one-tap WhatsApp/SMS transmission.

---

## 3. Community Health Worker Guide (ASHA / ANM)

### 3.1 Patient Management Roster
1. Log in with `ramesh` (or your worker credentials).
2. Go to **Patients**:
   - Review assigned village patients, their primary conditions, and their **7-Day Medication Adherence Percentage**.
   - Patients falling below 70% adherence are highlighted for priority home visits.

### 3.2 Recording Home Clinical Visits
1. In the patient row, tap **Record Visit**.
2. Record physical vitals:
   - Systolic & Diastolic Blood Pressure (mmHg).
   - Random/Fasting Blood Glucose (mg/dL).
   - Body Weight (kg).
   - Clinical notes & next follow-up date.
3. The platform computes trends and updates the patient's longitudinal health record.

### 3.3 Universal Immunization Programme (UIP) Child Vaccination Calculator
1. Go to **Health Guide** -> **Child Health**.
2. Select the infant's birth date.
3. The calculator generates the mandatory National Immunization Schedule:
   - At Birth: BCG, OPV-0, Hepatitis B.
   - 6 Weeks: Pentavalent-1, Rota-1, PCV-1.
   - 10 Weeks: Pentavalent-2, Rota-2.
   - 14 Weeks: Pentavalent-3, IPV-2, PCV-2.
   - 9-12 Months: MR-1, JE-1, Vitamin A.

---

## 4. Doctor Guide

### 4.1 Digital Prescription Writer
1. Log in as `dranjali`.
2. Go to **Prescribe**.
3. Select an existing registered patient from the village roster or enter a new patient's phone.
4. Enter medications using clinical abbreviations:
   - Drug Name (e.g., `Amoxicillin`, `Amlodipine`).
   - Dosage (`500 mg`, `5 mg`).
   - Timing Frequency (`1-0-1`, `1-0-0`, `0-0-1`).
   - Food Relation (`after food`, `before food`).
   - Duration in days.
5. Tap **Issue Prescription**:
   - The prescription is stored and explained in the patient's preferred mother tongue (Hindi, Telugu, Tamil).
   - Automated doses are populated onto the patient's daily schedule.

---

## 5. Administrator Guide

### 5.1 Staff Approval & Governance
1. Log in as `admin`.
2. Go to **Staff Management**:
   - Review pending registrations for Doctors and Health Workers.
   - Verify medical credentials and click **Approve Staff**.
   - Unapproved staff cannot write prescriptions or record official clinical visits.

### 5.2 System Analytics & Auditing
1. View overall platform analytics:
   - Total patient registrations.
   - Active prescriptions and average adherence scores.
   - Scanned document counts.
2. Review **Audit Logs** to verify that patient data access is compliant with DPDP statutory provisions.
