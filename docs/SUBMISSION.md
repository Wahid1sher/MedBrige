# Devpost submission — #BuildHybridAI 2026

Everything below is ready to paste into the Devpost form. The only fields still needing your
own material are the video URL and the team details (see **Before you submit** at the end).

- **Project name:** MedBrige
- **Tagline:** Hospital discharge papers, made clear and kept private.
- **Platforms:** Web (Chrome) **and** Android — one design, one Firebase AI Logic hybrid path
- **Hosted app:** https://medbrige-portal.web.app/
- **Repository:** https://github.com/Wahid1sher/MedBrige (MIT)
- **Android:** [`MedBrige-android.apk` v1.2.0](https://github.com/Wahid1sher/MedBrige/releases/download/v1.2.0/MedBrige-android.apk) — release [v1.2.0](https://github.com/Wahid1sher/MedBrige/releases/tag/v1.2.0), package `app.medbrige`
- **Video:** _paste the public YouTube link here_

---

## Inspiration

Leaving hospital, people get a stack of medicine instructions at the moment they are least able to
read them. In one widely cited study ([Forster et al., 2003](https://pubmed.ncbi.nlm.nih.gov/12558354/)),
about 1 in 5 patients had an adverse event after discharge, and about 2 in 3 of those involved
medicines. Discharge papers are also among the most private documents a person owns, so "upload it
to a chatbot" is the wrong default.

That makes them a perfect match for hybrid inference: the private part runs on the device, and the
cloud is an explicit, per-document choice rather than a silent default.

## What it does

1. **Add.** Photo, camera, PDF, Word or pasted text. Text is read **on the device** (Tesseract WASM
   and pdf.js in the browser, ML Kit on Android). Names, dates of birth, record numbers and phone
   numbers are **masked locally** before any AI sees the text. Photos never reach a prompt.
2. **Extract.** The person chooses where Firebase AI Logic runs: _On this device only_
   (`ONLY_ON_DEVICE`), _Device first, cloud if needed_ (`PREFER_ON_DEVICE`, the default) or
   _Cloud first_ (`PREFER_IN_CLOUD`). Cloud modes need a one-tap approval for that exact masked
   text, and the result shows **which engine actually answered**, straight from the SDK's
   `inferenceSource`.
3. **Review.** Every value must appear in the original as **whole words** (`5 mg` can't come from
   `0.5 mg`, `med` can't come from `Examplemed`). Anything unverifiable is left blank and flagged,
   never guessed. The person ticks **Checked** for each medicine and picks the times their care
   team gave them — **AI never sets clock times**.
4. **Live with it.** The checked plan becomes a day of check-ins, a four-part schedule, a
   **Next steps** page (warning signs, follow-ups, pick-up and self-care in the papers' own words,
   plus questions for the care team), a printable GP summary, and an encrypted care-circle
   handoff. The whole workspace fits **one screen without scrolling** on web and iPad.

## How we built it

**One hybrid SDK, two platforms.**

- **Web:** `getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { mode, inCloudParams, onDeviceParams })`
  with a JSON Schema for the cloud and a JSON Schema `responseConstraint` for Chrome's on-device
  model; `initializeDeviceModel()` reports download progress, and `response.inferenceSource` is
  shown to the person.
- **Android:** the app is the **same web UI** in a native shell, with prompts routed through
  `Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(..., onDeviceConfig = OnDeviceConfig(mode, maxOutputTokens = 256))`,
  plus `FirebaseAIOnDevice.checkStatus()` / `download()` so Gemini Nano can be prepared in-app.
  Chrome's Prompt API does not exist in an Android WebView, so a small bridge
  (`nativeBridge.ts` ↔ `MainActivity.kt`) carries the calls.

**Supporting Firebase products.**

- **App Check** — reCAPTCHA Enterprise on web, verified _before_ any cloud text is sent; debug
  provider on Android (allowed for this hackathon).
- **Remote Config** — the `cloud_model` parameter swaps the cloud model without a redeploy.
- **Hosting** — installable PWA with an offline app shell (OCR models included). Patient data is
  never cached.

**Making a small on-device model reliable.** With one big "extract everything" prompt, Gemini Nano
often stopped after the first medicine (measured: 1 of 2 medicines, every run). We redesigned
extraction for small models:

1. List the medicine names first — short and reliable.
2. Read each missed medicine's line on its own.
3. Verify every field against the source text.

Measured in desktop Chrome with Gemini Nano through Firebase AI Logic (`ONLY_ON_DEVICE`): the
2-medicine example went from **1/2 to 2/2**, and a 4-medicine document (including a STOP entry)
returned **4/4**, across 3 runs each, in 9–17 s, with no fallback to the cloud. The same design
keeps Android under the ~256-token on-device output limit.

**Stack:** React 19 + TypeScript + Vite on web; Kotlin, Jetpack Compose/WebView and the Firebase AI
Logic Android SDK on device; 106 unit tests and an OCR integration test.

## Challenges

- **Small on-device models stop early.** Solved with name-first, per-medicine prompts and
  independent verification (above).
- **Evidence, not vibes.** The model sometimes copied `Examplemed` as `med`; a quote starting
  mid-word used to pass the check. Every value is now matched as whole words against the original.
- **A privacy boundary you can see.** OCR, PDF and Word parsing, and PII masking all run locally,
  and the person reviews the exact masked text before any cloud approval.
- **One design, many screens.** Desktop, iPad and phone each needed their own information density;
  the workspace now locks to one viewport on web and iPad, with a measured fit pass that scales a
  page only as much as it must.

## Accomplishments we're proud of

- A real hybrid decision the person can see and revoke, not a hidden fallback.
- The 1/2 → 2/2 on-device extraction improvement, reproduced across runs.
- A complete product loop — intake, privacy review, medicine review, daily check-ins, next steps,
  printable GP summary, encrypted handoff — in one codebase that also ships as an Android APK.
- Production proof: real Firebase AI Logic cloud inference at https://medbrige-portal.web.app/
  with production reCAPTCHA Enterprise App Check (no debug token), plus a hosted on-device run;
  see `production-cloud-proof.jpg` and `production-local-proof.jpg`.

## What we learned

Hybrid inference is most powerful when privacy is the product: on-device is not just cheaper, it is
the reason someone can trust the app with their papers. Small on-device models need short, focused
prompts and independent checks — and the interface has to make "where did this run?" visible.

## What's next

- iOS with Apple Foundation Models through Firebase AI Logic.
- Play Integrity App Check and a Play Store release.
- A user study with caregivers using fictional documents.

## Built with

`firebase` · `firebase-ai` · `firebase-ai-ondevice` · `firebase-appcheck-debug` · Firebase Hosting ·
Firebase Remote Config · Gemini Nano (Chrome built-in model) · Gemini (cloud) · React · TypeScript ·
Vite · Tailwind CSS · Tesseract.js · pdf.js · Kotlin · Jetpack Compose · Android WebView

---

## What we built during the submission period (required for existing apps)

MedBrige existed before the competition; these are the changes made during it:

- **Hybrid inference on both platforms.** Web routing through Firebase AI Logic with all three
  inference modes, SDK-reported provenance, App Check before cloud calls, Remote Config model
  switch; then the Android app with native Gemini Nano via AICore and cloud fallback.
- **Reliability work for small models:** name-first extraction, per-medicine retries, whole-word
  evidence checks, duplicate-medicine merging, editable suggested times, and a **Mark as checked**
  flow that moves to the next medicine.
- **New pages and flows:** **Next steps** (warning signs, follow-ups, pick-up, self-care and
  care-team questions, all in the papers' own words), a legal/safety page with a first-run notice,
  and a rebuilt document intake, privacy preview and medicines workspace.
- **One-screen workspace for web and iPad:** the shell is exactly one viewport tall, pages are
  compacted for laptop/tablet heights, and a measurement pass scales a page only as far as needed
  so a whole page stays visible without scrolling.
- **Android 1.2 APK** rebuilt from the same web build (photo scanning fixes, unlabeled-name
  masking, shared App Check debug token, version bump).

---

## 3-minute demo video script

| Time      | Show                                                                                        | Say                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Web, Today                                                                                  | "Leaving hospital, you get pages of medicine instructions when you're least able to read them — and they're some of the most private papers you own."                  |
| 0:20–0:45 | Add document → example → masked preview                                                     | "MedBrige reads the papers on your device and masks names, birth dates and record numbers before any AI sees them. Here's exactly what the AI will read."              |
| 0:45–1:20 | _On this device_ → Extract → result shows "on-device"                                       | "With Firebase AI Logic hybrid inference, Gemini Nano runs right here in Chrome. Nothing leaves the laptop, and the app shows which engine answered."                  |
| 1:20–1:40 | _Cloud first_ → approval tick → result shows "cloud"                                        | "If a device can't run the model, the same SDK falls back to Gemini in the cloud — but only after you approve it for this document."                                   |
| 1:40–2:10 | Medicines: compare with the original line, pick times, Mark as checked, next medicine opens | "Every value must match the original words. If it doesn't, we leave it blank rather than guess. AI never sets your dose times."                                        |
| 2:10–2:35 | Today + Next steps                                                                          | "Checked medicines become today's check-ins, and Next steps gathers the warning signs, follow-ups and questions in your papers' own words — one screen, no scrolling." |
| 2:35–2:50 | Android phone: take a photo → masked count → Find my medicines → tick Checked               | "The same app ships on Android, with Gemini Nano on the phone through the native Firebase AI Logic SDK."                                                               |
| 2:50–3:00 | Logo / URL                                                                                  | "MedBrige: a clearer, more private way home."                                                                                                                          |

---

## Before you submit (checklist)

Required by the #BuildHybridAI rules:

- [x] Firebase AI Logic hybrid inference used at runtime — web (`src/services/hybridAi.ts`) and
      Android (`NativeAi.kt`), imported and called, not just named.
- [x] App Check: reCAPTCHA Enterprise in production, debug provider on Android.
- [x] Remote Config and Hosting in use.
- [x] Public repository with source, assets and run instructions (README).
- [x] Open-source license file at the repository root (`LICENSE`, MIT — Apache would also work).
- [x] Hosted URL that judges can open: https://medbrige-portal.web.app/
- [x] Android APK available ([`MedBrige-android.apk` v1.2.0](https://github.com/Wahid1sher/MedBrige/releases/download/v1.2.0/MedBrige-android.apk), latest release).
- [x] Written description with Firebase AI Logic usage, features and value proposition (above).
- [ ] **Upload the demo video to YouTube (public, ≤3 minutes, English)** and paste the link.
- [ ] **Select the platforms on the Devpost form** (Web/Chrome and Android).
- [ ] Confirm the GitHub repository is public and the license appears in the About section.
- [ ] Replace `docs/` screenshots if you re-record the interface.

Safety note for judges: MedBrige is a research prototype, not a medical device. It does not
diagnose, choose treatment, check interactions or identify pills. Use fictional documents.
