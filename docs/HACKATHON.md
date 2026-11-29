# Hackathon evidence and demo

## Problem and audience

Adults and caregivers leaving hospital need to compare long discharge packets with medication instructions, preserve the original wording and prepare questions for their care team. MedBrige focuses on this review and handoff, rather than claiming autonomous medical decision-making.

## Judging criteria

| Criterion                    | Demonstrated behavior                                                                                                         | Evidence                                                              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Technological implementation | On-device OCR, local privacy boundary, Firebase AI Logic routing, App Check, exact evidence checks                            | `src/services/readDocument.ts`, `hybridAi.ts`, `firebase.ts`, tests   |
| Coherent design              | Intake → privacy review → medication review → personal log → encrypted handoff                                                | Working responsive screens; screenshots in docs                       |
| Credible impact              | Photos and source documents stay local; uncertain instructions stay visible; family can carry an encrypted copy               | Real local OCR fixture run; source quotes; password-protected handoff |
| Quality of idea              | Treats privacy and source evidence as part of the product flow; uses hybrid inference only after an inspectable text boundary | Consent revocation and decimal-boundary tests                         |

## Three-minute demo video (the rules evaluate only the first 3 minutes)

1. **0:00–0:20 Problem.** Discharge papers are long, confusing and private. Show the Today screen.
2. **0:20–0:50 Add.** Click **Add your document** and drop a fictional photo, PDF or Word file. Point out "read on this device" and the masked-details count. Open "See exactly what the AI will read" to show `[REDACTED:…]`.
3. **0:50–1:40 Hybrid inference.** In desktop Chrome with Gemini Nano, keep **On-device first, cloud if needed**, tick the approval and press **Extract medicines**. The result card says _Read by Gemini Nano on this device_. Then repeat in a browser without the local model (or choose **Cloud first**): the same flow answers _Read by Gemini in the cloud_. One SDK, two engines, and the user sees which one answered.
4. **1:40–2:20 Review.** Open **Review my medicines**. Show the original wording, tap **Morning**, tick **Checked**, then go to **Today** and log the dose.
5. **2:20–2:45 Trust.** Show a medicine detail that couldn't be matched being left blank rather than guessed. Mention App Check and Remote Config (`cloud_model`).
6. **2:45–3:00 Close.** Show the phone layout and the encrypted care-circle handoff.

## Evidence still needed before submission

- Verified Gemini Nano 4 execution through Firebase AI Logic on a supported Chrome device.
- Completed: real Firebase AI Logic cloud inference at **https://medbrige-portal.web.app/** with production reCAPTCHA Enterprise App Check, no debug token, and AI Logic enforcement enabled. A separate hosted Strict local extraction also passed with on-device provenance. See `production-cloud-proof.jpg` and `production-local-proof.jpg`.
- Physical camera testing on the actual phone(s) shown in the video.
- A short user test with a caregiver using synthetic material; report observations without inventing outcomes.

No prize, medical benefit, hospital-readmission reduction, anonymity guarantee or compliance certification is asserted.

## Actual test record

- 104 web unit tests passed; web/PWA and MV3 extension builds passed, and the Android 1.2 APK built from the same web bundle.
- Real local OCR in Node and browser passed at 95% reported confidence on the synthetic fixture; the scanned-PDF browser path also passed.
- Browser: source preview, local redaction, consent, reviewed times, taken logging, encrypted saving, failed password, successful restore, mandatory re-review and manual source validation passed.
- A real Firebase cloud result was accepted with SDK-reported cloud provenance; no original photo was supplied to the model.
- The in-app browser rejected on-device initialization. Connected desktop Chrome subsequently completed actual Firebase AI Logic local extraction, including on the public hosted build. Generic on-device execution is verified; the exact Nano 4 revision still requires the current Chrome model report.
- Original photos and raw source text were not saved in the encrypted care snapshot.
- Layout: the workspace shell measures one viewport tall on web and iPad; Today, Documents,
  Medicines, Schedule and Next steps fit without scrolling at 1440×900, 1280×930, 1024×930 and
  768×930 in the browser while the pages were checked page by page. Long-form reference pages
  (How it works, Legal) keep their reading size and scroll inside the shell.
