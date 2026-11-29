# MedBrige verification � November 15, 2026

## Passed automated checks

- 64 Vitest service tests. This includes cancellation of an engine that ignores AbortSignal, native model cancellation and retry isolation, probe provenance, rejection of missing dose units/forms, retention of route/duration/status, exact decimal evidence checks, consent revocation between sections, strict private routing, encrypted round trips, wrong passphrases, tampering, schedule limits and handoff filtering. Added regressions cover progressing downloads, separate reply deadlines, the first verified streamed token, competing jobs, cloud-first consent scope, tour placement, below-fold scroll destinations, off-screen highlight rejection and blocked tour-preference storage.
- Actual local OCR integration: synthetic image read with 95% reported confidence; expected name, MRN, 0.5 mg decimal and second medicine matched.
- TypeScript, production PWA build and MV3 extension build.

## Observed in the browser

- Photo preview and actual local OCR succeeded. Four identifiers were masked in the resulting text.
- A one-page scanned PDF was rendered and OCR-read locally, also at 95% reported confidence. Source-page labeling and decimal wording were preserved.
- Camera dialog opened; capture became enabled after live media initialization; closing returned to intake. No physical personal document was photographed during the test. Physical phone capture remains a separate test.
- Private mode in the in-app browser stopped with a local-model-unavailable message rather than sending document text to cloud AI.
- A real Hybrid request through Firebase AI Logic succeeded using an explicitly approved synthetic source and temporary App Check debug attestation. The SDK reported cloud inference. The UI accepted two entries: Examplemed 0.5 mg and Samplemed 10 mg, each with exact source evidence. This was not the hand-authored sample review.
- The App Check debug credential was revoked through the Firebase App Check API after verification, per the user's instruction. No token was committed. Development debug mode was then disabled.
- A reviewed 08:00 time entered Today only after user confirmation. Logging changed the count from 0/1 to 1/1, with undo available.
- Encrypted device saving worked. A wrong password returned an error without importing data. The correct password showed a restore preview; restoring cleared check-ins and required medicine review again.
- Manual source entry rejected 5 mg when the quote contained 0.5 mg; the corrected exact-source entry was accepted.
- Responsive source/preview switching and desktop/mobile navigation were checked. The narrow-phone layout was adjusted for time controls.

## Still unverified / not claimed

- A completed Gemini Nano 4 run through Firebase AI Logic. A separate Chrome private-mode attempt did not produce an accepted result, and browser policy prevented opening model-internals pages. Do not claim the exact local model revision from feature detection.
- Production-domain reCAPTCHA attestation after deployment. Publishing was not authorized in this run; existing Firebase-hosted apps were not changed.
- Physical Android/iPhone document capture, background notifications, signed native apps, clinical validity, drug-interaction coverage, anonymous-data guarantees or HIPAA compliance.

All test documents are synthetic. Service-engine mocks are not represented as real model executions.

## Additional final checks

- Real Chrome UI: Cancel extraction returned the interface to its idle state with no partial result saved.
- An encrypted handoff was actually downloaded by Chrome. The downloaded file was decrypted outside the browser using the test passphrase; it contained one reviewed synthetic Examplemed entry, the correct 0.5 mg strength and the manually entered 08:00 time. Its saved ciphertext did not contain the medicine name in plaintext.

## Local timeout investigation

- A fixed short prompt completed through Firebase AI Logic with `ON_DEVICE` provenance in desktop Chrome. It used no document text and allowed no cloud fallback.
- A previous nested response grammar allowed a null medicine name. A local reply contained an all-null entry (133 characters), correctly rejected by validation. The local schema now uses standard JSON Schema null branches, requires a non-null name and bounds output lengths/counts.
- Native Chrome session and prompt options now receive the request AbortSignal. Retry models are scoped to each signal so a cancelled session is not reused. Completed requests are also aborted for cleanup.
- An early synthetic extraction omitted units/forms. Independent validation now rejects bare numeric strength/dose and dosage forms misclassified as routes. Prompt/schema guidance was tightened without weakening exact source checks.
- The revised real local extraction accepted a synthetic Amoxicillin entry preserving **250 mg**, **1 capsule**, **by mouth**, **every 8 hours** and **5 days**. This is a fictional test instruction, not medication advice. Screenshot: `local-ai-verified.png`.
- The complete original fictional discharge sample then also passed real local inference: Examplemed **0.5 mg**, **1 tablet**, **by mouth**, **once daily**, **Continue**; Samplemed **10 mg**, **1 tablet**, **by mouth**, **every 12 hours**, **5 days**. The medicine review displayed **Firebase AI Logic · on-device** and required human review. Cloud permission remained off.
- This verifies local execution, not Nano 4 specifically. The user's Chrome report listed `nano_v3_gpu_component` as ready; no Nano 4 claim is made.

## Home/privacy update — November 16, 2026

- Added the linked historical discharge-study finding to Today, explicitly scoped to one study rather than presented as a universal risk estimate.
- Shared the local AI check across Today, Documents and the sidebar. Navigating while downloading preserved the check and its Cancel control.
- Added Strict local / Balanced / Best quality controls. Cloud-first approval has its own identity-bound permit scope; fallback-only permission is rejected before any cloud-first model operation.
- Setup download progress was observed after the user enabled Chrome's Gemma 4 preview flag and restarted. A later plain short reply attempt still reached its 90-second deadline. This is documented as a failed preview attempt, not a successful Nano 4 run.
- Readiness now checks the first SDK-provenanced streamed text and cancels the remainder, so it does not require an unlimited end-of-turn wait. This behavior is regression-tested; real preview success must be verified separately.
- Responsive DOM measurements passed at 320px, 375px and 812px landscape: content width equaled viewport content width. Native phone testing remains separate.

## Simplified menu and guided tour — November 16, 2026

- Reduced the side menu to the four workspace destinations, Add document, a collapsed Privacy row and Take a tour. All privacy modes and diagnostics remain accessible by expanding Privacy. The phone header has a labeled tour button.
- First-visit onboarding opened on a new empty home screen. All 12 tour steps were exercised on desktop and at 375 × 812. The guide navigated through Documents, private preview, Medicines, Today and Care circle using the real UI without running AI or granting permission.
- Back and arrow-key step navigation passed. Tab from the final action cycled back to Skip, keeping focus in the dialog. The application behind the tour is inert while the tour is open, and that restriction was removed after closing.
- Finish returned to the original route. A separate replay began from `#privacy`; pressing Escape returned there and preserved the exact synthetic document text. Only the tour preference was stored. Replaying remained available after completion.
- Actual card bounds passed at 320 × 740 (296 × 427 card inside the viewport) and 812 × 375 landscape (356 × 343 card inside the viewport). Temporary viewport overrides were reset. Reduced-motion CSS disables the tour entrance and progress animations.
- Screenshots: `guided-tour-desktop.png`, `guided-tour-mobile.png`. No real patient content appears in these artifacts.

## Tour scrolling correction — November 16, 2026

- Reproduced the reported failure: step 6's target remained at 1569–1621px in a 943px-high viewport. The previous text/navigation checks had not verified target visibility. `scrollIntoView` on the inert target did not bring it into view.
- Replaced target-based scrolling with direct document scrolling, waited for route/pane/layout changes, and reserved temporary bottom space. Off-screen targets no longer produce a misleading tiny highlight. Temporary scroll space is removed on exit.
- Measured actual targets for steps **6, 7, 9 and 11** fully inside the desktop viewport after navigation. Step 6 moved to 417–469px in an 887px-high viewport.
- Retested the reported steps at **375 × 812** and **768 × 1024**, including backward navigation. All target rectangles were visible and did not overlap their tour cards. The phone/tablet cards were 320px wide and approximately 204–290px high, with shorter explanations.
- Verified **1024 × 768** landscape: the questions target remained visible and its compact card fit within the viewport. Skip restored the original route and removed temporary scroll space; the viewport override was reset.
- Screenshots: `tour-scroll-desktop.png`, `tour-scroll-phone.png`. The screenshots use an empty test workspace.

## Earlier web verification log (moved from README)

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
