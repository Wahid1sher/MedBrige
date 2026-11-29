import { useState } from 'react';
import { ShieldCheck, Scale, Stethoscope, Lock, Siren, Code2 } from 'lucide-react';

const ACCEPTED_KEY = 'medbrige-legal-v1';

export function legalAccepted(): boolean {
  try {
    return localStorage.getItem(ACCEPTED_KEY) === 'accepted';
  } catch {
    return false;
  }
}

/** Shown once, before first use: the few things every person must know. */
export function LegalNotice({ onAccept }: { onAccept: () => void }) {
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="r-dialog-overlay" role="presentation">
      <section
        className="r-dialog s-legal-notice"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-notice-title"
      >
        <h2 id="legal-notice-title">Before you start</h2>
        <ul>
          <li>
            <Stethoscope size={16} aria-hidden />
            <span>
              <strong>Not medical advice.</strong> MedBrige helps you read your papers. It does not
              diagnose, prescribe or check drug interactions. Always follow your care team and
              pharmacist.
            </span>
          </li>
          <li>
            <Siren size={16} aria-hidden />
            <span>
              <strong>In an emergency</strong>, call your local emergency number (911 in the US) or
              go to the nearest emergency department.
            </span>
          </li>
          <li>
            <Lock size={16} aria-hidden />
            <span>
              <strong>Your papers stay on this device.</strong> Personal details are masked first.
              Text goes to the cloud only if you allow it for that document. Photos never do.
            </span>
          </li>
          <li>
            <ShieldCheck size={16} aria-hidden />
            <span>
              <strong>Check every line.</strong> Reading and AI can make mistakes. Suggested times
              are everyday defaults, not instructions.
            </span>
          </li>
        </ul>
        <label className="s-legal-agree">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>
            I am 18 or older and I agree to the{' '}
            <a href="#legal" target="_self">
              Terms, Privacy and Medical disclaimer
            </a>
            .
          </span>
        </label>
        <button
          className="button dark r-full"
          disabled={!agreed}
          onClick={() => {
            try {
              localStorage.setItem(ACCEPTED_KEY, 'accepted');
            } catch {
              // Private browsing: ask again next visit.
            }
            onAccept();
          }}
        >
          I understand, continue
        </button>
      </section>
    </div>
  );
}

const sections = [
  {
    icon: Stethoscope,
    title: 'Medical disclaimer',
    body: [
      'MedBrige is a research prototype and is not a medical device. It is not cleared or approved by the FDA or any other regulator.',
      'It helps you read and organise your discharge instructions. It does not diagnose, prescribe, choose treatment, check drug interactions or identify pills, and it does not replace advice from a doctor, nurse or pharmacist.',
      'Text recognition, masking and AI can make mistakes or miss information. Compare every entry with your original papers. Suggested times are everyday defaults based on “how often”; use the times your care team gave you.',
      'If you miss a dose or are unsure about anything, follow your original instructions and ask your pharmacist or care team.',
    ],
  },
  {
    icon: Siren,
    title: 'Emergencies',
    body: [
      'MedBrige is not for emergencies. If you think you are having a medical emergency, call your local emergency number (911 in the US) or go to the nearest emergency department. For a possible poisoning or overdose in the US, call Poison Control at 1-800-222-1222.',
    ],
  },
  {
    icon: Lock,
    title: 'Privacy',
    body: [
      'No account is needed. Your documents, photos and medicine list stay in this browser or app session and are not stored on our servers.',
      'Photos, PDFs and Word files are read on your device. Names, dates of birth, record numbers, phone numbers and similar details are masked before any AI reads the text. Masking can miss things, so you can review exactly what the AI will read.',
      'With “On this device only”, the masked text is read by Gemini Nano on your device and does not leave it. With a cloud option, and only after you approve it for that document, the masked text (never photos) is sent to Google’s Gemini through Firebase AI Logic. Google processes it under the Google Cloud and Firebase terms and privacy notices.',
      'To protect the service from abuse, Firebase App Check (reCAPTCHA Enterprise on the web) checks that requests come from this app. Google may process device and usage signals for that check.',
      'A care file you choose to save is encrypted with your passphrase. We cannot recover a lost passphrase. Closing the session clears your data unless you saved a file.',
      'MedBrige does not claim HIPAA compliance. Use fictional documents for demonstrations.',
    ],
  },
  {
    icon: Scale,
    title: 'Terms of use',
    body: [
      'You must be 18 or older, or use MedBrige with a parent or guardian. You are responsible for checking the information you rely on.',
      'MedBrige is provided free of charge, “as is”, without warranties of any kind. To the extent allowed by law, the authors are not liable for any harm arising from its use.',
      'Do not use MedBrige to process other people’s health information without their permission.',
      'These terms may change as the prototype develops. Continued use means you accept the current version.',
    ],
  },
  {
    icon: Code2,
    title: 'Open source',
    body: [
      'MedBrige is open source under the MIT License: github.com/Wahid1sher/MedBrige.',
      'It uses Firebase AI Logic, React, Tesseract.js (Apache-2.0), PDF.js (Apache-2.0), Lucide icons (ISC), and the DM Sans, Manrope and Atkinson Hyperlegible fonts (SIL Open Font License).',
    ],
  },
];

export function LegalPage() {
  return (
    <section className="r-page s-legal-page">
      <header className="r-intro">
        <div>
          <h1>Terms, privacy and safety</h1>
          <p>Last updated November 29, 2026.</p>
        </div>
      </header>
      <div className="s-legal-grid">
        {sections.map(({ icon: Icon, title, body }) => (
          <article key={title} className="r-panel" id={title.toLowerCase().replace(/\s+/g, '-')}>
            <h2>
              <Icon size={18} aria-hidden /> {title}
            </h2>
            {body.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}
