# MedBrige

**A clearer way home.** MedBrige turns a photo, PDF or Word copy of hospital discharge papers into a simple, checked medicine plan, using **Firebase AI Logic hybrid inference**: Gemini Nano reads it on-device when the browser has it, and Gemini in the cloud takes over only when it doesn't and the person allows it.

**Live app:** [medbrige-portal.web.app](https://medbrige-portal.web.app/) · **Track:** Web (Chrome) · **License:** MIT

![Find the medicines: choose how Firebase AI reads the masked text](docs/flow-extract.jpg)

## The problem

Leaving hospital, people get a stack of instructions at the moment they are least able to read them. In one widely cited study ([Forster et al., 2003](https://pubmed.ncbi.nlm.nih.gov/12558354/)), about 1 in 5 patients had an adverse event after discharge, and about 2 in 3 of those involved medicines. Discharge papers are also some of the most private documents a person owns, so "upload it to a chatbot" is the wrong default.

## How it works (3 steps, one dialog)

1. **Add.** Photo, camera, PDF, Word (.docx) or pasted text. Everything is read **on this device**: Tesseract WebAssembly for photos and scanned pages, pdf.js for PDFs, a built-in reader for .docx. Names, dates of birth, MRNs, phone numbers and similar identifiers are masked locally.
2. **Extract.** The person picks how Firebase AI Logic reads the _masked text_:
   - **On-device first, cloud if needed** (recommended): `InferenceMode.PREFER_ON_DEVICE`
   - **On this device only**: `InferenceMode.ONLY_ON_DEVICE`, never falls back
   - **Cloud first**: `InferenceMode.PREFER_IN_CLOUD`

   Any cloud use needs a one-tap, per-document approval. Photos never reach a prompt. The result shows which engine actually answered, from the SDK's `inferenceSource`.

3. **Review.** Every medicine is checked against the source: each value must appear in the document. The person compares it with the original wording, taps the times their care team gave them (Morning, Midday, Evening, Bedtime or a custom time), and ticks **Checked**. Only then does it appear on **Today**, where doses can be logged.

![Medicines: compare, pick times, tick Checked](docs/flow-medicines.jpg)

## How Firebase is used

| Product                              | Where                                                                     | What it does                                                                                                                                                                                                                                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Firebase AI Logic** (hybrid)       | [`src/services/hybridAi.ts`](src/services/hybridAi.ts)                    | `getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { mode, inCloudParams, onDeviceParams })` with a JSON schema for the cloud and a JSON Schema `responseConstraint` for Chrome's on-device model. `initializeDeviceModel()` shows download progress. `response.inferenceSource` is shown to the user. |
| **App Check** (reCAPTCHA Enterprise) | [`src/services/firebase.ts`](src/services/firebase.ts)                    | Installed before any AI instance is created. Cloud-first verifies attestation _before_ any text is sent.                                                                                                                                                                                                                |
| **Remote Config**                    | [`src/services/firebase.ts`](src/services/firebase.ts) `remoteSettings()` | Parameter `cloud_model` selects the cloud Gemini model without a redeploy. Falls back to the built-in default when offline or not set.                                                                                                                                                                                  |
| **Hosting**                          | [`firebase.json`](firebase.json)                                          | PWA with an offline app shell (OCR models included). Patient data is never cached.                                                                                                                                                                                                                                      |

### What makes the hybrid part robust

- **Source evidence, not trust.** The model must return `{ value, quote }` for every field. Each quote is located in the document. Line breaks, case and curly quotes/dashes are ignored, because OCR and PDF text wraps sentences. The stored quote is always the _original_ source text. Values must sit on word and decimal boundaries, so `5 mg` cannot be taken from `0.5 mg`.
- **Partial results instead of all-or-nothing.** If one detail can't be matched, it is left blank and flagged ("1 detail couldn't be matched; check the original"). Only an entry whose _name_ can't be verified is dropped. Invalid JSON gets one corrected retry in the same privacy mode.
- **Long documents** are split into overlapping sections that fit the on-device context window. Nothing is silently truncated.
- **No invented clock times.** AI never schedules anything. Times always come from the person.

## Run it

Use Node 22.12+.

```sh
npm ci
cp .env.example .env.local   # add your Firebase web config + reCAPTCHA Enterprise site key
npm run dev                  # http://127.0.0.1:5190/
npm test                     # 81 unit tests
npm run build                # dist/ (PWA) and dist-extension/ (Chrome extension)
```

Without Firebase config the app still works for scanning, masking and entering medicines by hand. For on-device AI use desktop Chrome with the Prompt API model available. Firebase setup: enable Firebase AI Logic (Gemini Developer API), register the web app with App Check (reCAPTCHA Enterprise), and optionally add a Remote Config string parameter `cloud_model`.

## Also included

- Schedule, Care circle (encrypted AES-GCM handoff files for family), printable GP summary, and care-team questions.
- A guided 12-step tour, reading and contrast options, and a fictional example workspace for demos.
- Responsive layout from phones (bottom tabs) to 32" monitors. The interface scales up on large screens.
- A local-only Chrome extension for reviewing selected text.

## Safety

MedBrige is a **research prototype, not a medical device**. It does not diagnose, choose treatment, check drug interactions or identify pills. OCR and masking can miss things. Every entry must be checked against the original and with a pharmacist or the care team. Use fictional documents for demos.

## Project layout

- `src/services/`: Firebase AI Logic hybrid inference, App Check, Remote Config, local OCR/PDF/Word reading, PII masking, evidence checks, encrypted care files.
- `src/components/`: document dialog, medicines, schedule, care circle, tour.
- `tests/`: unit tests and an OCR integration test with a synthetic scanned PDF.
- `docs/`: screenshots, hackathon notes ([HACKATHON.md](docs/HACKATHON.md)) and verification evidence.

## Verification and limitations

### November 28 repair verification

A new Firebase web app named **MedBrige** is registered with reCAPTCHA Enterprise App Check. The old FieldBrief/Homeward app registrations remain pending deletion. Use the MedBrige web configuration in your ignored `.env.local`; the Firebase project ID remains `fieldbrief-558d9`.

The extraction validator now rejects document headings/disclaimers used as medicine names, punctuation-only fields and a truncated `once` when the source says `once daily`. One bounded AI correction attempt stays within the same approved privacy mode; a second invalid response rejects the entire extraction. These structural checks do not replace medicine review or guarantee clinical accuracy.

Live Chrome tests of the same fictional document passed through Firebase AI Logic in both Strict local (`on-device`) and Best quality (`cloud`). Both preserved **Examplemed, 0.5 mg, 1 tablet, by mouth, once daily**, with absent timing left unconfirmed. Cloud verification used a temporary App Check debug token, which was deleted immediately afterward; local debug mode is off again. Normal localhost reCAPTCHA failure is expected: use a registered hosted domain for production or explicitly authorize a temporary development token. Cloud-first now verifies attestation before sending document text and reports setup failure instead of silently hiding it behind SDK local fallback. The later hosted production test is recorded below.

The hosted production build was subsequently verified in desktop Chrome at **https://medbrige-portal.web.app/** with normal reCAPTCHA Enterprise App Check, no debug token, and Firebase AI Logic enforcement on. The real cloud result preserved the same fictional medicine details and reported `cloud` provenance. A separate Strict local run on that hosted site reported `on-device` and preserved the same details. Domain verification remains enabled and only the two MedBrige hosting domains were added to the existing allowlist. Evidence images: [production cloud](docs/production-cloud-proof.jpg) and [production local](docs/production-local-proof.jpg). The first attempt after changing the allowed domains failed safely; a subsequent fresh production build passed without weakening App Check.

The exact installed Nano revision remains unverified. Firebase's `on-device` provenance does not expose a model version, and browser automation cannot open Chrome's internal model page. This remaining check must use the user's current model report.

77 automated tests cover redaction, consent expiry/revocation, private routing, connectivity changes, source-evidence rejection, long-document sections, file limits, cancellation, encryption, wrong passphrases, tampering, schedule validation and handoff filtering. They also cover native model cancellation, fresh retry sessions, the local-only readiness probe, rejection of missing dose units/forms, progressing downloads, separate reply deadlines, duplicate-job prevention, mode-specific cloud consent, tour positioning, off-screen target rejection, scroll destinations and tour-preference storage failures. A real local OCR integration test reads the fictional fixture and checks name, MRN and decimal dose. Browser testing verified photo OCR at 95% reported confidence, redaction, reviewed schedule creation, taken logging, encrypted saving and wrong/correct-passphrase restore, scanned-PDF OCR, camera initialization/close, valid/invalid manual source entry and an actual encrypted Chrome download/decryption.

Local inference was also verified in desktop Chrome through Firebase AI Logic: a short readiness probe and a synthetic one-medicine extraction completed with `on-device` provenance. The accepted draft preserved 250 mg, 1 capsule, by mouth, every 8 hours and 5 days from the supplied fictional test text. This proves the local route, not a specific Nano 4 revision. A **Check local AI** button tests a fixed short prompt without sending any document text. Timeout messages distinguish setup, extraction and user cancellation. Standard JSON Schema constraints require a non-null medicine name, bound output size and permit null optional fields; all generated evidence still undergoes independent source validation.

The home screen includes a linked, qualified finding from Forster et al. (2003), plus the shared local AI check. Sidebar privacy controls offer **Strict local** (no cloud), **Balanced** (local first with explicitly approved fallback) and **Best quality** (cloud first with separate explicit approval). Mobile home includes the same controls. Changing source text or choosing Strict local revokes cloud permission. No timeout automatically changes the privacy mode. Actual SDK provenance is shown only after a result returns; the interface does not invent a cloud-fallback status.

Model setup has a progress-aware deadline: a moving download can continue, but 120 seconds without new progress ends the check; total setup is capped at 30 minutes. The first streamed reply has its own 90-second deadline. A shared workspace guard prevents overlapping extraction/probe jobs. These controls cannot repair a stalled browser model backend. A successful first-token check verifies local responsiveness, not a completed medication extraction or model version. Chrome's **Gemma 4 preview** is not represented as a verified **Gemini Nano 4** installation; model-version confirmation remains necessary.

A real consented Firebase AI Logic cloud extraction was verified with temporary App Check debug attestation: two medicines were accepted after exact evidence validation. The temporary token was revoked at the user�s request and is not in this repository. Normal reCAPTCHA App Check still protects production; localhost testing requires registering your own debug token. Specific Nano 4 execution, physical phone document capture and background notifications remain separate verification items. Simulated engine tests are not live model runs.

This app is a **research prototype, not a clinically validated product**. It does not diagnose, choose treatment, check drug interactions, identify real pills or claim HIPAA compliance. OCR and PII scrubbing can miss information. Review every line and consult the care team. Illustration sizes are visual examples, not physical measurements. Dose logging is a personal record, not dose advice or a background alarm.

Care data lives in session memory unless you explicitly save an encrypted copy. Saved files exclude source photos and original documents. Anyone with the passphrase can decrypt a care copy; lost passphrases cannot be recovered. Imported entries need review again before entering the daily plan.

## Project layout

- `src/services/`: Firebase AI, local OCR, PII scrubber, evidence checks and encrypted care data.
- `src/components/`: intake/camera, privacy review, medicine review, personal log and caregiver handoff.
- `src/state/`: in-memory care workspace.
- `extension/`: selected-text MV3 surface.
- `tests/`: unit and OCR integration checks, synthetic scanned-PDF fixture.
- `docs/`: screenshots, licenses and hackathon evidence.

The MedBrige logo combines a discharge page and a care heart: clearer instructions, with a person behind them.
