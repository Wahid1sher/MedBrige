# MedBrige

**A clearer way home.** MedBrige turns a photo, PDF or Word copy of hospital discharge papers into a checked medicine list. It uses **Firebase AI Logic hybrid inference**: Gemini Nano reads the papers **on the device** when it can, and Gemini in the cloud steps in only when it can't, and only if the person allows it.

**Web app:** [medbrige-portal.web.app](https://medbrige-portal.web.app/) · **Android app:** [`android/`](android/) (APK: [`MedBrige-android.apk` v1.2.0](https://github.com/Wahid1sher/MedBrige/releases/download/v1.2.0/MedBrige-android.apk) from [Releases](https://github.com/Wahid1sher/MedBrige/releases/tag/v1.2.0)) · **License:** MIT · **Submission:** [`docs/SUBMISSION.md`](docs/SUBMISSION.md)

![MedBrige Today: a fictional day of checked medicines and check-ins](docs/screenshots/today.png)

## The problem

Leaving hospital, people get a stack of instructions at the moment they are least able to read them. In one widely cited study ([Forster et al., 2003](https://pubmed.ncbi.nlm.nih.gov/12558354/)), about 1 in 5 patients had an adverse event after discharge, and about 2 in 3 of those involved medicines. Discharge papers are also among the most private documents a person owns, so "upload it to a chatbot" is the wrong default.

**Hybrid inference fits this problem exactly:** the private part runs on the device, and the cloud is an explicit, per-document choice, not a silent default.

## How it works

1. **Add.** Photo, camera, PDF, Word or pasted text. Text is read **on the device** (Tesseract WASM and pdf.js, inside the browser or the Android app). Names, dates of birth, record numbers and phone numbers are **masked locally** before any AI sees the text. Photos never reach a prompt.
2. **Extract.** The person picks where Firebase AI Logic runs:

   | Choice                                  | Web (`InferenceMode`) | Android (`InferenceMode`) |
   | --------------------------------------- | --------------------- | ------------------------- |
   | On this device only                     | `ONLY_ON_DEVICE`      | `ONLY_ON_DEVICE`          |
   | Device first, cloud if needed (default) | `PREFER_ON_DEVICE`    | `PREFER_ON_DEVICE`        |
   | Cloud first                             | `PREFER_IN_CLOUD`     | `PREFER_IN_CLOUD`         |

   Cloud modes need a one-tap approval for that document. The result shows **which engine actually answered**, from the SDK's `inferenceSource`.

3. **Review.** Every value must appear in the original as **whole words** (`5 mg` can't come from `0.5 mg`, `med` can't come from `Examplemed`). Anything that doesn't match is left blank and flagged, never guessed. The person compares each medicine with the original line, checks the suggested times (or picks the ones their care team gave), then presses **Mark as checked**. **AI never sets clock times.**

4. **Live with it.** Checked medicines become today's check-ins, a four-part schedule, a **Next steps** page (warning signs, follow-ups, pick-up, self-care and care-team questions in the papers' own words) and a printable GP summary. On web and iPad the whole workspace fits **one screen without scrolling**; phones keep their natural scrolling layout.

## Screenshots

All screenshots use fictional documents and the built-in fictional example.

| Add your papers: personal details masked before AI                                                                                      | Check each medicine, with suggested times                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The add-document dialog: name, MRN, date of birth and phone are redacted in what the AI will read](docs/screenshots/add-document.png) | ![Medicines: To check and Checked tabs, original wording, times and Mark as checked](docs/screenshots/medicines.png)                                                                  |
| **Next steps, in the papers' own words**                                                                                                | **Guided tour**                                                                                                                                                                       |
| ![Next steps: when to get help, follow-ups, pick up and self-care](docs/screenshots/next-steps.png)                                     | ![The guided tour on the Today page](docs/screenshots/tour.png)                                                                                                                       |
| **Español**                                                                                                                             | **Phone (web) and Android app**                                                                                                                                                       |
| ![The medicines page in Spanish](docs/screenshots/spanish.png)                                                                          | <img src="docs/screenshots/phone-medicine.png" alt="One medicine on a phone" width="48%"> <img src="docs/screenshots/android.png" alt="The Android app's medicines list" width="48%"> |

## Making a small on-device model reliable

Gemini Nano is fast and private, but it's small. With one big "extract everything" prompt it often **stopped after the first medicine**. (We measured this on the bundled example: 1 of 2 medicines, every run.) MedBrige fixes it the same way on both platforms:

1. **List names first.** A short prompt asks only for every medicine name and its source line. Small models do this reliably.
2. **Read each medicine on its own.** Each missed medicine's line gets its own focused prompt. This also keeps Android under the ~256-token on-device output limit.
3. **Verify against the source.** Every field is checked against the original text; nothing unverifiable is accepted.

Measured in desktop Chrome with Gemini Nano through Firebase AI Logic (`ONLY_ON_DEVICE`): the 2-medicine example went from **1/2 to 2/2**, and a 4-medicine document (including a STOP entry) returned **4/4**, across 3 runs each, in 9–17 s, with no fallback to the cloud.

## Firebase usage

| Product                                 | Where                                                                                                                               | What it does                                                                                                                                                                                                                                                                                                  |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Firebase AI Logic** (hybrid, web)     | [`src/services/hybridAi.ts`](src/services/hybridAi.ts)                                                                              | `getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { mode, inCloudParams, onDeviceParams })`. JSON schema for the cloud; JSON Schema `responseConstraint` for Chrome's on-device model; `initializeDeviceModel()` with download progress; `response.inferenceSource` shown to the user.      |
| **Firebase AI Logic** (hybrid, Android) | [`NativeAi.kt`](android/app/src/main/java/app/medbrige/NativeAi.kt), [`nativeBridge.ts`](src/services/nativeBridge.ts)              | The Android app runs the same web UI; its prompts go to `Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(..., onDeviceConfig = OnDeviceConfig(mode))` so Gemini Nano runs through AICore, with cloud Gemini as fallback. `FirebaseAIOnDevice.checkStatus()` / `download()` prepares Nano. |
| **App Check**                           | [`src/services/firebase.ts`](src/services/firebase.ts), [`MainActivity.kt`](android/app/src/main/java/app/medbrige/MainActivity.kt) | reCAPTCHA Enterprise on web, installed before any AI call; Cloud first verifies attestation _before_ sending text. Android uses the debug provider (allowed for this hackathon).                                                                                                                              |
| **Remote Config**                       | `remoteSettings()` in [`firebase.ts`](src/services/firebase.ts)                                                                     | Parameter `cloud_model` switches the cloud Gemini model without a redeploy.                                                                                                                                                                                                                                   |
| **Hosting**                             | [`firebase.json`](firebase.json)                                                                                                    | Installable PWA with an offline app shell (OCR models included). Patient data is never cached.                                                                                                                                                                                                                |

## Run it

### Web (Chrome)

Node 22.12+.

```sh
npm ci
cp .env.example .env.local   # Firebase web config + reCAPTCHA Enterprise site key
npm run dev                  # http://127.0.0.1:5190/
npm test                     # 104 unit tests
npm run build                # dist/ (PWA) and dist-extension/ (Chrome extension)
```

For on-device AI, use desktop Chrome with the built-in Prompt API model. Without Firebase config the app still scans, masks and lets you enter medicines by hand.

**On a phone:** open the web app and choose _Add to Home Screen_ (Android Chrome or iPhone Safari). Phones without an on-device model use the cloud modes.

### Android

The Android app is the **same web app** (identical design on phones and tablets), bundled in the APK so it works offline, with AI calls going to the **native Firebase AI Logic Android SDK**: Chrome's on-device API doesn't exist in Android WebView, so a small bridge ([`nativeBridge.ts`](src/services/nativeBridge.ts) ↔ [`MainActivity.kt`](android/app/src/main/java/app/medbrige/MainActivity.kt)) routes prompts to Gemini Nano via AICore, with cloud fallback. File saving and printing also go through native Android.

```sh
npm run build:android                       # builds the web app and copies it into the APK assets
cd android && ./gradlew assembleDebug       # APK: app/build/outputs/apk/debug/app-debug.apk
```

For cloud fallback, put your Firebase web API key in `android/local.properties` (git-ignored): `FIREBASE_API_KEY=...`. On-device Gemini Nano works without it.

- **Gemini Nano** runs on supported phones (recent Pixel and Galaxy models with AICore); the app downloads it on first use. On other phones, choose a cloud option.
- **Cloud fallback** needs an App Check debug token: the app prints it to logcat (`DebugAppCheckProvider`); add it in Firebase console → App Check → Apps → Manage debug tokens.

## Safety

MedBrige is a **research prototype, not a medical device**. It does not diagnose, choose treatment, check drug interactions or identify pills. OCR and masking can miss things. Check every entry against the original and with a pharmacist or the care team. Use fictional documents for demos.

## Project layout

- `src/services/`: hybrid inference, App Check, Remote Config, local OCR/PDF/Word reading, PII masking, evidence checks, encrypted care files.
- `src/components/`: document dialog, medicines, schedule, next steps, care circle, guided tour.
- `src/fit.css`: the one-screen workspace shell used on web and iPad, at one reading size for every tab.
- `android/`: Android app: the web UI in a native shell, with native Firebase AI Logic hybrid inference.
- `extension/`: local-only Chrome extension for selected text.
- `tests/`, `android/app/src/test/`: unit tests and an OCR integration test.
- `docs/`: screenshots, [hackathon notes](docs/HACKATHON.md) and the [verification log](docs/VERIFICATION.md).
