# Devpost submission draft

**Platforms:** Web (Chrome) + Android

## Tagline

Hospital discharge papers, made clear and kept private: Gemini Nano reads them on your device, and the cloud only helps when you say so.

## Inspiration

Leaving hospital, people get a stack of medicine instructions at the moment they are least able to read them. In one widely cited study, about 1 in 5 patients had a problem after discharge, and about 2 in 3 of those involved medicines. These papers are also among the most private documents a person owns. That makes them a perfect match for hybrid AI: private by default on the device, with the cloud as an explicit choice.

## What it does

1. **Add** a photo, PDF, Word file or pasted text. It is read **on the device** (Tesseract/pdf.js on web, ML Kit on Android), and names, dates of birth, record numbers and phone numbers are **masked locally** before any AI sees it.
2. **Choose where AI runs:** _On this device only_, _Device first, cloud if needed_ or _Cloud first_. These map to Firebase AI Logic `ONLY_ON_DEVICE`, `PREFER_ON_DEVICE` and `PREFER_IN_CLOUD`. Cloud use needs a per-document tap, and the app shows which engine actually answered (`inferenceSource`).
3. **Review:** every value must appear word-for-word in the original. Anything unverifiable is left blank and flagged, never guessed. The person ticks **Checked** for each medicine and picks the times their care team gave them. AI never sets clock times.

On the web there is also a schedule, an encrypted care-circle handoff for family, a printable GP summary and a guided tour.

## How we built it

- **Firebase AI Logic hybrid inference** on two platforms with one design:
  - Web: `getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { mode, inCloudParams, onDeviceParams })` with a JSON Schema `responseConstraint` for Chrome's on-device model.
  - Android: `Firebase.ai(...).generativeModel(modelName, generationConfig, onDeviceConfig = OnDeviceConfig(mode, maxOutputTokens = 256))`, plus `FirebaseAIOnDevice.checkStatus()` / `download()` so people can download Gemini Nano in the app.
- **App Check** (reCAPTCHA Enterprise on web, checked _before_ any cloud text is sent; debug provider on Android), **Remote Config** (`cloud_model` switches the cloud model without a redeploy), **Hosting** (installable PWA, offline shell).
- React + TypeScript on web; Kotlin + Jetpack Compose on Android. 83 web unit tests, 5 Android unit tests, and an OCR integration test.

## Challenges

**Small models stop early.** With one big "extract everything" prompt, Gemini Nano returned only the **first** medicine of our 2-medicine example, every run. We redesigned extraction for small models:

1. List the names first.
2. Read each missed medicine's line on its own.
3. Verify every field against the source.

In Chrome with Gemini Nano this went from **1/2 to 2/2**, and a 4-medicine document with a STOP entry returned **4/4** across repeated runs, all on-device in 9–17 seconds. The same design keeps Android under the ~256-token on-device output limit. We also found and fixed a subtle evidence bug: the model sometimes copied "Examplemed" as "med", and a quote starting mid-word used to pass the check.

## What we learned

Hybrid inference is most powerful when privacy is the product: on-device isn't just cheaper, it's the reason people can trust the app with their papers. Small on-device models need short, focused prompts and independent checks.

## What's next

- iOS with Apple Foundation Models through Firebase AI Logic.
- Play Integrity App Check and a Play Store release.
- A user study with caregivers using fictional documents.

## Safety

Research prototype, not a medical device. It does not give dosing advice, check interactions or identify pills. Use fictional documents.

---

# 3-minute video script

| Time      | Show                                                                                  | Say                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Web home screen                                                                       | "Leaving hospital, you get pages of medicine instructions when you're least able to read them. And they're some of the most private papers you own."      |
| 0:20–0:50 | Web: Add document → example → masked preview                                          | "MedBrige reads the papers on your device and masks names, birth dates and record numbers before any AI sees them. Here's exactly what the AI will read." |
| 0:50–1:30 | Web: _On this device_ → Extract → "on-device AI" result with both medicines           | "With Firebase AI Logic hybrid inference, Gemini Nano runs right here in Chrome. Nothing leaves the laptop, and the app shows which engine answered."     |
| 1:30–1:50 | Web: _Cloud first_ → approval tick → "cloud" result                                   | "If a device can't run the model, the same SDK falls back to Gemini in the cloud, but only after you approve it for this document."                       |
| 1:50–2:30 | Android phone: Take photo → masked count → Find my medicines → results → tick Checked | "The same design runs natively on Android with Gemini Nano: photo text read by ML Kit on the phone, masked, then extracted on-device."                    |
| 2:30–2:50 | Medicine detail with original line; a blank flagged detail                            | "Every value must match the original words. If it doesn't, we leave it blank rather than guess. AI never sets your dose times."                           |
| 2:50–3:00 | Logo / URL                                                                            | "MedBrige: a clearer, more private way home."                                                                                                             |
