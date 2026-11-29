import { useEffect, useRef, useState } from 'react';
import { androidBridge, hasLocalModel } from '../services/nativeBridge';
import {
  ArrowRight,
  Check,
  Cloud,
  Cpu,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
  TriangleAlert,
  X,
} from 'lucide-react';
import { DischargeUploader } from './DischargeUploader';
import { scrubPii } from '../services/piiScrubber';
import type { AnalysisPolicy } from '../services/hybridAi';
import type { MedicationAnalysis } from '../types/medication';

interface Props {
  open: boolean;
  showResult: boolean;
  raw: string;
  analysis: MedicationAnalysis | null;
  isSample: boolean;
  aiReady: boolean;
  busy: boolean;
  progressText: string;
  error: string;
  onClose: () => void;
  onChange: (text: string) => void;
  onExample: () => void;
  onExtract: (mode: AnalysisPolicy, cloudConsent: boolean) => void;
  onCancelExtract: () => void;
  onSampleResult: () => void;
  onManual: () => void;
  onPlan: () => void;
  onPendingChange: (pending: boolean) => void;
}

const modes: {
  id: AnalysisPolicy;
  icon: typeof Cpu;
  title: string;
  text: string;
  tag?: string;
}[] = [
  {
    id: 'local-first-with-consent',
    icon: Sparkles,
    title: 'On-device first, cloud if needed',
    text: 'Gemini Nano reads it on this device when available. Otherwise Gemini in the cloud reads the masked text.',
    tag: 'Recommended',
  },
  {
    id: 'local-only',
    icon: Cpu,
    title: 'On this device only',
    text: androidBridge()
      ? 'Nothing leaves this phone. Uses Gemini Nano on supported Android phones.'
      : 'Nothing leaves this device. Needs desktop Chrome with on-device AI.',
  },
  {
    id: 'cloud-first-with-consent',
    icon: Cloud,
    title: 'Cloud first',
    text: 'Fastest on any device. Only the masked text is sent, never photos.',
  },
];

/**
 * One simple flow: add a document → check what will be read → extract → review.
 * Every privacy rule from the full workspace still applies: cloud use needs an explicit,
 * per-document approval and only masked text is ever sent.
 */
export function DocumentDialog({
  open,
  showResult,
  raw,
  analysis,
  isSample,
  aiReady,
  busy,
  progressText,
  error,
  onClose,
  onChange,
  onExample,
  onExtract,
  onCancelExtract,
  onSampleResult,
  onManual,
  onPlan,
  onPendingChange,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [stage, setStage] = useState<'choose' | 'source' | 'ready' | 'result'>('choose');
  const [mode, setMode] = useState<AnalysisPolicy>(() =>
    hasLocalModel() ? 'local-first-with-consent' : 'cloud-first-with-consent',
  );
  const [consent, setConsent] = useState(false);
  const scrubbed = scrubPii(raw);
  const previousRaw = useRef(raw);
  /** What the current document looked like when the dialog opened. */
  const openedWith = useRef('');
  const needsConsent = mode !== 'local-only';
  const words = raw.trim() ? raw.trim().split(/\s+/).length : 0;

  useEffect(() => {
    if (open)
      dialog.current
        ?.querySelector<HTMLElement>('#document-dialog-title')
        ?.focus({ preventScroll: true });
  }, [stage, open]);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      /* "Add document" always lands on the add step, never on the medicines step. */
      setStage(showResult && analysis ? 'result' : 'choose');
      setConsent(false);
      openedWith.current = raw;
      node.showModal();
    } else if (!open && node.open) node.close();
  }, [open]);
  /* A document chosen in the add step moves straight on to extract; the add step stays
     put when nothing has been picked, so another document can be added at any time. */
  useEffect(() => {
    if (open && stage === 'choose' && raw.trim() && raw !== openedWith.current) setStage('ready');
    if (raw !== previousRaw.current) setConsent(false);
    previousRaw.current = raw;
  }, [raw, open, stage]);
  // A finished extraction shows its result here.
  useEffect(() => {
    if (open && analysis && stage === 'ready') setStage('result');
  }, [analysis]);

  const step = stage === 'choose' || stage === 'source' ? 1 : stage === 'ready' ? 2 : 3;
  return (
    <dialog
      ref={dialog}
      className={`r-dialog r-document-dialog stage-${stage}`}
      aria-labelledby="document-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      {open && (
        <>
          <button
            className="r-dialog-close"
            aria-label="Close document dialog"
            onClick={onClose}
            disabled={busy}
          >
            <X size={17} />
          </button>
          <ol className="s-steps" aria-label="Progress">
            {['Add', 'Extract', 'Review'].map((label, i) => (
              <li
                key={label}
                className={i + 1 < step ? 'done' : i + 1 === step ? 'current' : ''}
                aria-current={i + 1 === step ? 'step' : undefined}
              >
                <i>{i + 1 < step ? <Check size={12} /> : i + 1}</i>
                {label}
              </li>
            ))}
          </ol>
          {(stage === 'choose' || stage === 'source') && (
            <>
              <h2 id="document-dialog-title" tabIndex={-1}>
                Add your discharge papers
              </h2>
              <p>
                Upload a photo, PDF or Word file, or paste the text. It is read on this device
                first, and personal details are masked before anything else happens.
              </p>
              <div className={`r-modal-intake ${stage === 'choose' ? 'is-chooser' : ''}`}>
                <DischargeUploader
                  value={raw}
                  onChange={onChange}
                  onSample={onExample}
                  onPendingChange={onPendingChange}
                />
              </div>
              <div className="r-dialog-actions">
                {stage === 'source' && raw.trim() ? (
                  <button className="button dark" onClick={() => setStage('ready')}>
                    Continue <ArrowRight size={14} />
                  </button>
                ) : null}
                {stage === 'choose' && (
                  <button className="button secondary" onClick={() => setStage('source')}>
                    <FileText size={14} />
                    Paste text instead
                  </button>
                )}
                <button className="button secondary" onClick={onExample}>
                  Try the fictional example
                </button>
              </div>
            </>
          )}
          {stage === 'ready' && (
            <>
              <h2 id="document-dialog-title" tabIndex={-1}>
                Find the medicines
              </h2>
              <div className="r-modal-file">
                <span className="r-icon">
                  <FileText size={17} />
                </span>
                <div>
                  <strong>Your document is ready</strong>
                  <small>
                    {words} words · {scrubbed.redactions.length} personal details masked on this
                    device
                  </small>
                </div>
                <Check size={16} />
              </div>
              <details className="r-modal-text">
                <summary>See exactly what the AI will read</summary>
                <pre>{scrubbed.text}</pre>
              </details>
              <fieldset className="s-modes" disabled={busy}>
                <legend>How should Firebase AI read it?</legend>
                {modes.map(({ id, icon: Icon, title, text, tag }) => (
                  <label key={id} className={mode === id ? 'selected' : ''}>
                    <input
                      type="radio"
                      name="ai-mode"
                      checked={mode === id}
                      onChange={() => setMode(id)}
                    />
                    <span className="s-mode-icon">
                      <Icon size={17} />
                    </span>
                    <span>
                      <strong>
                        {title}
                        {tag && <em>{tag}</em>}
                      </strong>
                      <small>
                        {text}
                        {id === 'local-only' && !hasLocalModel() && (
                          <b> Not available in this browser.</b>
                        )}
                      </small>
                    </span>
                  </label>
                ))}
              </fieldset>
              {needsConsent && (
                <label className="s-consent">
                  <input
                    type="checkbox"
                    checked={consent}
                    disabled={busy || scrubbed.cloudBlockReasons.length > 0}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>
                    I allow this masked text (not photos) to be sent to Gemini through Firebase AI
                    Logic if needed.
                  </span>
                </label>
              )}
              {needsConsent && scrubbed.cloudBlockReasons.length > 0 && (
                <p className="error" role="alert">
                  {scrubbed.cloudBlockReasons.join(' ')} Use “On this device only”, or edit the
                  text.
                </p>
              )}
              {!aiReady && (
                <div className="r-blue-note">
                  <TriangleAlert size={16} />
                  <div>
                    AI isn’t connected in this build. You can still enter medicines yourself
                    {isSample ? ' or open the hand-authored example result' : ''}.
                  </div>
                </div>
              )}
              {error && !busy && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              {busy && (
                <p className="s-progress" role="status">
                  <LoaderCircle size={16} className="spin" />
                  {progressText}…
                </p>
              )}
              <div className="r-dialog-actions">
                {busy ? (
                  <button className="button secondary" onClick={onCancelExtract}>
                    Cancel
                  </button>
                ) : (
                  <button
                    className="button dark"
                    disabled={!aiReady || !raw.trim() || (needsConsent && !consent)}
                    onClick={() => onExtract(mode, consent)}
                  >
                    <Sparkles size={14} />
                    Extract medicines
                  </button>
                )}
                {!busy && isSample && (
                  <button className="button secondary" onClick={onSampleResult}>
                    Show example result
                  </button>
                )}
                {!busy && (
                  <button className="button secondary" onClick={onManual}>
                    Enter medicines myself
                  </button>
                )}
              </div>
              {!busy && (
                <button className="text-button s-back" onClick={() => setStage('source')}>
                  Use a different document
                </button>
              )}
            </>
          )}
          {stage === 'result' && (
            <>
              <h2 id="document-dialog-title" tabIndex={-1}>
                {analysis?.medications.length
                  ? `${analysis.medications.length} medicine${analysis.medications.length === 1 ? '' : 's'} found`
                  : 'No medicines found'}
              </h2>
              <div className="r-modal-file">
                <span className="r-icon">
                  {analysis?.inferenceSource === 'cloud' ? <Cloud size={17} /> : <Cpu size={17} />}
                </span>
                <div>
                  <strong>
                    {analysis?.inferenceSource === 'sample'
                      ? 'Hand-authored example · not AI output'
                      : analysis?.inferenceSource === 'cloud'
                        ? 'Read by Gemini in the cloud'
                        : 'Read by Gemini Nano on this device'}
                  </strong>
                  <small>
                    {analysis?.inferenceSource === 'sample'
                      ? 'Shows what a real result looks like'
                      : 'Firebase AI Logic hybrid inference'}
                    {analysis && analysis.elapsedMs > 0
                      ? ` · ${(analysis.elapsedMs / 1000).toFixed(1)} s`
                      : ''}
                  </small>
                </div>
              </div>
              {!!analysis?.medications.length && (
                <div className="r-result-medicines">
                  {analysis.medications.map((m) => (
                    <div key={m.id}>
                      <span>
                        {m.name.value} <small>{m.strength?.value}</small>
                      </span>
                      <small>{m.frequency?.value || 'Check the original'}</small>
                    </div>
                  ))}
                </div>
              )}
              <ul className="r-checklist">
                <li>
                  <Check size={13} />
                  {analysis?.unverifiedDetails
                    ? 'Every detail shown was matched to the words in your document'
                    : 'Every detail was matched to the words in your document'}
                </li>
                {!!analysis?.unverifiedDetails && (
                  <li>
                    <TriangleAlert size={13} />
                    {analysis.unverifiedDetails} detail
                    {analysis.unverifiedDetails === 1 ? '' : 's'} couldn’t be matched and were left
                    blank. Check the original.
                  </li>
                )}
                <li>
                  <Check size={13} />
                  Times are suggested from “how often”. You can change them before you check.
                </li>
              </ul>
              <div className="r-dialog-actions">
                <button className="button dark" onClick={onPlan}>
                  Review my medicines <ArrowRight size={14} />
                </button>
                <button className="button secondary" onClick={onClose}>
                  Close
                </button>
              </div>
            </>
          )}
          <small className="r-dialog-privacy">
            <LockKeyhole size={12} />
            Photos and the original document never leave this device.
          </small>
        </>
      )}
    </dialog>
  );
}
