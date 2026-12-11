# Changes in this version

## Fixed: the same medicines were shown for every prescription
- `server/src/services/handwritingOcr.js` contained a fake "sample" detector. Any uploaded image of about
  160–190 KB returned a hard-coded dental prescription (Augmentin, Enzoflam, Pan-D, Hexigel) with an invented
  patient name. Without a Gemini key every other image got the same hard-coded text. Both removed.
- The reader now uses a vision AI (OpenAI, Gemini or Claude) and returns structured data read from the image.
  Medicines and tests whose names are not found in the transcript are marked `verified: false`, are shown
  as "not found on the page", and are not added to the schedule until checked.
- With no AI key configured the endpoint returns 503 and the app reads the photo on the device instead.

## Fixed: the reader invented medicines from noise
- `client/src/services/nlp.js` and `server/src/services/nlp.js`: a bare medicine name (e.g. "calcium", "iron")
  no longer counts. A medicine needs a dose with a unit, or a known name with a schedule. A line only adds a
  schedule to the medicine above if it looks like a continuation.

## Fixed: voice assistant repeated its answers
- Cause: the microphone heard the assistant's own spoken reply and sent it back as a new question, and each
  tap started a new recogniser without stopping the previous one.
- `client/src/services/speech.js`: the microphone stops while anything is spoken, every new listen stops
  older ones, listening is one sentence per tap, and transcripts that repeat the last reply are ignored.
- `client/src/services/assistant.js`: the same question arriving twice within 6 seconds is answered once.

## Fixed: symptom triage invented a condition
- `server/src/routes/symptoms.js`: text that matches nothing now returns "could not match, see a health
  worker" instead of the first item in the list. Red-flag words in free text return an emergency message.

## Privacy
- `POST /api/ocr/handwriting` and `/api/ocr/ai` now require the patient's AI consent (they returned images to
  an AI service without it before). The client asks for consent and retries.

## Providers
- OpenAI is supported alongside Gemini and Claude (`server/src/services/medicalBot.js`). Set one key in `server/.env`.
- A Gemini key that a user supplies is used for that request only and is not stored.

## Tests
- `server/test_routes.js` no longer expects the fake sample result. It checks that the server refuses without a
  key, and that no hard-coded record appears in a result.
- Checked in the sandbox (no MongoDB available): all server modules load; the client parses; symptom triage,
  AI consent, the no-key path and the stubbed-AI path pass; role guards refuse the expected roles; the voice loop
  simulation no longer loops. Run `npm run seed` and `npm test` locally against your MongoDB to check the database flows.
