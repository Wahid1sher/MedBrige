import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, LockKeyhole, LoaderCircle, Cloud, FileText, ChevronRight } from 'lucide-react';
import { WorkspaceLayout, type Page } from './components/WorkspaceLayout';
import {
  TodayPage,
  DocumentsLibrary,
  MedicinesBrowser,
  SchedulePage,
  HowItWorks,
  GpSummary,
} from './components/WorkspacePages';
import { useWorkspace } from './state/Workspace';
import { DocumentDialog } from './components/DocumentDialog';
import { ConfirmNewReview } from './components/ConfirmNewReview';
import { CaregiverSync } from './components/CaregiverSync';
import { LocalAiCheck } from './components/LocalAiCheck';
import { LegalNotice, LegalPage, legalAccepted } from './components/LegalPage';
import { NextStepsPage } from './components/NextSteps';
import { useLocalAiCheck } from './state/useLocalAiCheck';
import { useLanguage } from './i18n/Language';
import { AppTour } from './components/AppTour';
import { rememberTour, tourHasBeenSeen, type TourRoute } from './services/appTour';
import { scrollWorkspaceToTop, workspaceScroller } from './services/scroll';
import {
  scrubPii,
  approveCloudProcessing,
  revokeCloudProcessing,
  type CloudPermit,
} from './services/piiScrubber';
import {
  analyzeDischarge,
  getConnectivity,
  subscribeConnectivity,
  type AnalysisPolicy,
  type AiProgress,
} from './services/hybridAi';
import { firebaseConfigured, isExtension } from './services/firebase';
import { useCarePlan } from './state/CarePlan';
import { emptySnapshot, draftToPlan, mergePlanMedicines } from './services/carePlan';
import { parseMedicationResponse } from './services/hybridAi';
import type { MedicationAnalysis } from './types/medication';
import { exampleDocuments } from './services/workspace';
const sample = `SYNTHETIC DOCUMENT — FICTIONAL INFORMATION ONLY
Patient name: Alex Example
DOB: 01/01/1950
MRN: DEMO-123456
Phone: (916) 555-0142

Medication instructions at discharge
Examplemed 0.5 mg tablet. Take 1 tablet by mouth once daily. Status: Continue.
Samplemed 10 mg tablet. Take 1 tablet by mouth every 12 hours for 5 days.
No clock times are provided. Ask the care team to confirm the current list.
This is fictional teaching text, not a prescription.`;
const route = (): Page => {
  const hash = location.hash.slice(1);
  return hash === 'source-review'
    ? 'medicines'
    : hash === 'care-handoff'
      ? 'caregivers'
      : hash === 'document-intake'
        ? 'documents'
        : hash === 'privacy'
          ? 'documents'
          : (
                [
                  'documents',
                  'medicines',
                  'caregivers',
                  'schedule',
                  'how-it-works',
                  'gp-summary',
                  'legal',
                ] as string[]
              ).includes(hash)
            ? (hash as Page)
            : 'overview';
};
export default function App() {
  const { snapshot, setSnapshot } = useCarePlan();
  const {
    example,
    setExample,
    documents,
    display,
    intakeOpen,
    intakeView,
    openIntake,
    showIntakeResult,
    closeIntake,
  } = useWorkspace();
  const intakeAnalysis = useRef(false);
  /** The last text that was analysed, so the same papers read twice change nothing. */
  const lastAnalyzedText = useRef<string | undefined>(undefined);
  const [documentEpoch, setDocumentEpoch] = useState(0);
  const [raw, setRaw] = useState(''),
    [permit, setPermit] = useState<CloudPermit | null>(null),
    [policy, setPolicy] = useState<AnalysisPolicy>('local-only');
  const [analysis, setAnalysis] = useState<MedicationAnalysis | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [progress, setProgress] = useState<AiProgress | null>(null);
  const localCheck = useLocalAiCheck();
  const [tourOpen, setTourOpen] = useState(false);
  const [accepted, setAccepted] = useState(legalAccepted);
  const [intakePending, setIntakePending] = useState(false);
  const tourOrigin = useRef<{ hash: string; scroll: number; focus: HTMLElement | null } | null>(
    null,
  );
  const autoTourOffered = useRef(false);
  const [requestedPolicy, setRequestedPolicy] = useState<AnalysisPolicy | null>(null);
  const [page, setPage] = useState<Page>(route),
    [pane, setPane] = useState<'source' | 'privacy'>(() =>
      location.hash === '#privacy' ? 'privacy' : 'source',
    );
  const [connectivity, setConnectivity] = useState(getConnectivity),
    [dialogAction, setDialogAction] = useState<'new' | 'sample' | null>(null);
  const { t } = useLanguage();
  const scrubbed = useMemo(() => scrubPii(raw), [raw]);
  const pending = useRef<AbortController | null>(null),
    permitRef = useRef<CloudPermit | null>(null);
  useEffect(() => subscribeConnectivity(setConnectivity), []);
  useEffect(() => {
    const update = () => {
      setPage(route());
      if (location.hash === '#privacy') setPane('privacy');
      else if (location.hash === '#documents') setPane('source');
      if (location.hash === '#privacy') {
        requestAnimationFrame(() =>
          document.querySelector('[data-tour="redaction"]')?.scrollIntoView({ block: 'start' }),
        );
      } else if (['#source-review', '#care-handoff', '#document-intake'].includes(location.hash)) {
        requestAnimationFrame(() => {
          const target = document.getElementById(location.hash.slice(1));
          const drawer = target?.closest('details');
          if (drawer) drawer.open = true;
          target?.scrollIntoView({ block: 'start' });
        });
      } else if (location.hash === '#day-plan')
        setTimeout(
          () => document.getElementById('day-plan')?.scrollIntoView({ block: 'start' }),
          0,
        );
      else scrollWorkspaceToTop();
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  useEffect(
    () => () => {
      pending.current?.abort();
      if (permitRef.current) revokeCloudProcessing(permitRef.current);
    },
    [],
  );
  function navigate(to: Page | 'privacy') {
    setPage(to === 'privacy' ? 'documents' : to);
    if (to === 'privacy') setPane('privacy');
    else if (to === 'documents') setPane('source');
    location.hash = to;
    scrollWorkspaceToTop();
  }
  const navigateTour = useCallback((to: TourRoute) => {
    history.replaceState(null, '', `#${to}`);
    setPage(to === 'privacy' ? 'documents' : to);
    setPane(to === 'privacy' ? 'privacy' : 'source');
    scrollWorkspaceToTop();
  }, []);
  const tourDisabled = busy || localCheck.busy || intakePending || dialogAction !== null;
  function startTour() {
    if (tourDisabled || tourOpen || document.querySelector('[aria-modal="true"], dialog[open]'))
      return;
    tourOrigin.current = {
      hash: location.hash || '#overview',
      scroll: workspaceScroller()?.scrollTop ?? window.scrollY,
      focus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    };
    setTourOpen(true);
  }
  function closeTour(completed: boolean) {
    rememberTour(completed);
    setTourOpen(false);
    const origin = tourOrigin.current;
    tourOrigin.current = null;
    if (origin) {
      history.replaceState(null, '', origin.hash);
      setPage(route());
      setPane(origin.hash === '#privacy' ? 'privacy' : 'source');
      requestAnimationFrame(() => {
        const scroller = workspaceScroller();
        if (scroller) scroller.scrollTo({ top: origin.scroll, behavior: 'instant' });
        else window.scrollTo({ top: origin.scroll, behavior: 'instant' });
        if (origin.focus?.isConnected && origin.focus !== document.body)
          origin.focus.focus({ preventScroll: true });
        else document.querySelector<HTMLElement>('.header-tour')?.focus({ preventScroll: true });
      });
    }
  }
  useEffect(() => {
    if (
      autoTourOffered.current ||
      !accepted ||
      tourOpen ||
      tourDisabled ||
      page !== 'overview' ||
      raw.trim() ||
      snapshot.medicines.length ||
      snapshot.questions.length ||
      tourHasBeenSeen()
    )
      return;
    const timer = setTimeout(() => {
      autoTourOffered.current = true;
      startTour();
    }, 900);
    return () => clearTimeout(timer);
  }, [
    accepted,
    tourOpen,
    tourDisabled,
    page,
    raw,
    snapshot.medicines.length,
    snapshot.questions.length,
  ]);
  function changeText(text: string) {
    if (text.length > 200000) {
      setError(
        'This document exceeds 200,000 characters. Choose a smaller section. The original text was not replaced.',
      );
      return;
    }
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setProgress(null);
    if (permitRef.current) revokeCloudProcessing(permitRef.current);
    permitRef.current = null;
    setPermit(null);
    setPolicy('local-only');
    setRequestedPolicy(null);
    setAnalysis(null);
    setError('');
    setExample(false);
    setRaw(text);
    /*
     * Replacing or adding a document does not throw the plan away: the new papers are merged
     * into it, so medicines already checked stay checked. Only "New review" starts empty.
     */
    setSnapshot((s) => ({ ...s, questions: s.questions }));
  }
  function requestSample() {
    if (raw.trim() || snapshot.medicines.length || snapshot.questions.length) {
      setDialogAction('sample');
      return;
    }
    changeText(sample);
    navigate('documents');
  }
  function requestNew() {
    if (raw.trim() || snapshot.medicines.length || snapshot.questions.length) {
      setDialogAction('new');
      return;
    }
    setDocumentEpoch((e) => e + 1);
    changeText('');
    setSnapshot(emptySnapshot());
    openIntake();
  }
  function review(checked: boolean) {
    if (permitRef.current) revokeCloudProcessing(permitRef.current);
    try {
      const next = checked
        ? approveCloudProcessing(
            scrubbed,
            true,
            requestedPolicy === 'cloud-first-with-consent' || policy === 'cloud-first-with-consent'
              ? 'cloud-first'
              : 'fallback',
          )
        : null;
      permitRef.current = next;
      setPermit(next);
      if (!next) setPolicy('local-only');
      else if (requestedPolicy) {
        setPolicy(requestedPolicy);
        setRequestedPolicy(null);
      }
      setError('');
    } catch {
      permitRef.current = null;
      setPermit(null);
      setPolicy('local-only');
      setError('Review the text and resolve its privacy warning before allowing cloud processing.');
    }
  }
  function choosePrivacy(next: AnalysisPolicy) {
    if (busy || localCheck.busy) return;
    if (next === 'local-only') {
      review(false);
      setRequestedPolicy(null);
      return;
    }
    if (isExtension()) {
      setError('Cloud modes are available only in the web companion.');
      navigate('privacy');
      return;
    }
    if (!permit || (next === 'cloud-first-with-consent' && permit.scope !== 'cloud-first')) {
      if (permit) review(false);
      setRequestedPolicy(next);
      navigate('privacy');
      setError(
        'To use this mode, review the masked text and explicitly allow cloud processing. Strict local remains on until you approve.',
      );
      return;
    }
    setPolicy(next);
    setRequestedPolicy(null);
    setError('');
  }
  async function analyze(
    override: { policy: AnalysisPolicy; permit: CloudPermit | null } | null = null,
  ) {
    if (busy || localCheck.busy) return;
    const runPolicy = override ? override.policy : policy;
    const runPermit = override ? override.permit : permit;
    const controller = new AbortController();
    let timedOut = false;
    let lastStage: AiProgress['stage'] = 'preparing-local';
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 180000);
    pending.current?.abort();
    pending.current = controller;
    setBusy(true);
    setError('');
    setAnalysis(null);
    try {
      const result = await analyzeDischarge({
        document: scrubbed,
        policy: runPolicy,
        ...(runPermit ? { cloudPermit: runPermit } : {}),
        signal: controller.signal,
        onProgress: (event) => {
          lastStage = event.stage;
          setProgress(event);
        },
      });
      if (!controller.signal.aborted) {
        setAnalysis(result);
        /*
         * A second document updates the plan already on screen; nothing is added twice. Reading
         * the very same papers again changes nothing at all, so checked medicines stay checked.
         */
        const sameDocument = lastAnalyzedText.current === scrubbed.text;
        lastAnalyzedText.current = scrubbed.text;
        if (!sameDocument)
          setSnapshot((s) => ({
            ...s,
            medicines: mergePlanMedicines(s.medicines, result.medications.map(draftToPlan)),
          }));
        navigate('medicines');
        if (intakeAnalysis.current) {
          intakeAnalysis.current = false;
          showIntakeResult();
        }
      }
    } catch (e) {
      intakeAnalysis.current = false;
      if (pending.current === controller)
        setError(
          controller.signal.aborted
            ? timedOut
              ? `${lastStage === 'preparing-local' ? 'Local model setup' : lastStage === 'extracting' ? 'AI extraction' : 'Source checking'} timed out after 3 minutes. No partial result was saved. Use “Check local AI” below to test the model separately.`
              : 'Extraction cancelled. No partial result was saved.'
            : e instanceof Error
              ? e.message
              : 'Analysis did not finish.',
        );
    } finally {
      clearTimeout(timeout);
      controller.abort();
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
        setProgress(null);
      }
    }
  }
  /** The dialog's one-click path: approve cloud use for this exact masked text, then extract. */
  function extractFromDialog(mode: AnalysisPolicy, cloudConsent: boolean) {
    if (busy || localCheck.busy) return;
    if (permitRef.current) revokeCloudProcessing(permitRef.current);
    permitRef.current = null;
    setPermit(null);
    let nextPermit: CloudPermit | null = null;
    if (mode !== 'local-only') {
      if (!cloudConsent || isExtension()) {
        setError('Allow cloud use for this masked text, or choose “On this device only”.');
        return;
      }
      try {
        nextPermit = approveCloudProcessing(
          scrubbed,
          true,
          mode === 'cloud-first-with-consent' ? 'cloud-first' : 'fallback',
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Cloud use could not be approved.');
        return;
      }
      permitRef.current = nextPermit;
      setPermit(nextPermit);
    }
    setPolicy(mode);
    setRequestedPolicy(null);
    intakeAnalysis.current = true;
    void analyze({ policy: mode, permit: nextPermit });
  }
  function sampleReview() {
    const quote1 = 'Examplemed 0.5 mg tablet. Take 1 tablet by mouth once daily. Status: Continue.';
    const quote2 = 'Samplemed 10 mg tablet. Take 1 tablet by mouth every 12 hours for 5 days.';
    const f = (value: string, quote: string) => ({ value, quote });
    const meds = parseMedicationResponse(
      JSON.stringify({
        medications: [
          {
            name: f('Examplemed', quote1),
            strength: f('0.5 mg', quote1),
            dose: f('1 tablet', quote1),
            frequency: f('once daily', quote1),
            status: f('Continue', quote1),
          },
          {
            name: f('Samplemed', quote2),
            strength: f('10 mg', quote2),
            dose: f('1 tablet', quote2),
            frequency: f('every 12 hours', quote2),
            duration: f('5 days', quote2),
          },
        ],
      }),
      raw,
    );
    setAnalysis({
      documentId: scrubbed.id,
      medications: meds,
      inferenceSource: 'sample',
      connectivity,
      elapsedMs: 0,
      reviewRequired: true,
      interactionScreening: {
        status: 'not-performed',
        explanation: 'No interaction screening performed.',
      },
    });
    setSnapshot((s) => ({
      ...s,
      medicines: mergePlanMedicines(s.medicines, meds.map(draftToPlan)),
    }));
    navigate('medicines');
    if (intakeAnalysis.current) {
      intakeAnalysis.current = false;
      showIntakeResult();
    }
  }
  const progressText =
    progress?.stage === 'preparing-local'
      ? `Preparing local AI${progress.fraction !== undefined ? ' · ' + Math.round(progress.fraction * 100) + '%' : ''}`
      : progress?.stage === 'checking-evidence'
        ? 'Checking source evidence'
        : 'Extracting instructions';
  const runtimeStatus = busy
    ? progressText
    : localCheck.busy
      ? localCheck.message
      : localCheck.outcome === 'error'
        ? 'Local AI check did not finish'
        : analysis?.inferenceSource === 'cloud'
          ? 'Last AI result · cloud'
          : analysis?.inferenceSource === 'on-device'
            ? 'Last AI result · on-device'
            : localCheck.outcome === 'ready'
              ? 'Local AI replied successfully'
              : 'Local AI not checked yet';
  return (
    <WorkspaceLayout
      page={page}
      documentCount={example ? exampleDocuments.length : documents.length + (raw.trim() ? 1 : 0)}
      medicineCount={display.medicines.length}
      onNew={requestNew}
      onAdd={openIntake}
      onTour={startTour}
      tourDisabled={tourDisabled}
    >
      <main id="main" className={`page-content page-${page}`} key={page}>
        <div className="prototype-callout">
          <span>RESEARCH</span>Fictional documents only · Not for medical decisions
        </div>
        {page === 'overview' && (
          <>
            <TodayPage raw={raw} onAdd={openIntake} />
          </>
        )}
        {page === 'documents' && (
          <>
            <DocumentsLibrary
              raw={raw}
              redactions={scrubbed.redactions.length}
              onOpen={changeText}
              onAdd={openIntake}
            />
            <section className="doc-device-check" aria-label="On-device local AI check">
              {firebaseConfigured() && <LocalAiCheck disabled={busy} check={localCheck} />}
            </section>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </>
        )}

        {page === 'medicines' && <MedicinesBrowser raw={raw} />}
        {page === 'schedule' && <SchedulePage />}
        {page === 'how-it-works' && (
          <HowItWorks
            analysis={analysis}
            redactions={scrubbed.redactions.length}
            runtimeStatus={runtimeStatus}
          />
        )}
        {page === 'gp-summary' && <GpSummary />}
        {page === 'legal' && <LegalPage />}
        {page === 'caregivers' && (
          <>
            <NextStepsPage text={raw} />
            {!example && (
              <>
                <details
                  className="r-workflow-drawer"
                  open={location.hash === '#care-handoff' ? true : undefined}
                >
                  <summary>
                    <LockKeyhole size={15} />
                    Share an encrypted copy with family
                    <ChevronRight size={15} />
                  </summary>
                  <div className="r-workflow-body">
                    <div id="care-handoff" className="ws-review-heading">
                      <span className="section-kicker">YOUR PEOPLE. YOUR PERMISSION.</span>
                      <h2>Prepare a private handoff.</h2>
                      <p>Encrypted files for the people you trust. No automatic sharing.</p>
                    </div>
                    <CaregiverSync
                      onRestore={() => {
                        setAnalysis(null);
                        setExample(false);
                      }}
                    />
                  </div>
                </details>
              </>
            )}
          </>
        )}
        <footer>
          <span>
            <span className="footer-status" />
            {t('footer.research')}
          </span>
          <span>
            {t('footer.notFor')}
            <a href="#legal">
              {t('chrome.legal')} <ArrowUpRightIcon />
            </a>
          </span>
        </footer>
      </main>
      {!accepted && page !== 'legal' && <LegalNotice onAccept={() => setAccepted(true)} />}
      <DocumentDialog
        open={intakeOpen}
        showResult={intakeView === 'result'}
        raw={raw}
        analysis={analysis}
        isSample={raw === sample}
        aiReady={firebaseConfigured()}
        busy={busy}
        progressText={progressText}
        error={error}
        onClose={closeIntake}
        onChange={changeText}
        onPendingChange={setIntakePending}
        onExtract={extractFromDialog}
        onCancelExtract={() => pending.current?.abort()}
        onSampleResult={() => {
          intakeAnalysis.current = true;
          sampleReview();
        }}
        onManual={() => {
          closeIntake();
          navigate('medicines');
          requestAnimationFrame(() => window.dispatchEvent(new Event('medbrige:add-medicine')));
        }}
        onExample={() => {
          if (raw.trim() || snapshot.medicines.length || snapshot.questions.length) {
            closeIntake();
            requestSample();
          } else changeText(sample);
        }}
        onPlan={() => {
          closeIntake();
          navigate('medicines');
        }}
      />
      <ConfirmNewReview
        open={dialogAction !== null}
        intent={dialogAction === 'sample' ? 'sample' : 'new'}
        onCancel={() => setDialogAction(null)}
        onConfirm={() => {
          const action = dialogAction;
          setDialogAction(null);
          setDocumentEpoch((e) => e + 1);
          changeText(action === 'sample' ? sample : '');
          setSnapshot(emptySnapshot());
          navigate('overview');
          openIntake();
        }}
      />
      {tourOpen && <AppTour onNavigate={navigateTour} onClose={closeTour} />}
    </WorkspaceLayout>
  );
}
function ArrowUpRightIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <path d="M7 17L17 7M7 7h10v10" />
    </svg>
  );
}
