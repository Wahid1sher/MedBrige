import { useState, type ComponentType } from 'react';
import {
  Siren,
  CalendarCheck,
  ShoppingBag,
  Footprints,
  MessageCircleQuestion,
  Printer,
  Plus,
  X,
} from 'lucide-react';
import { useWorkspace } from '../state/Workspace';
import { useLanguage } from '../i18n/Language';

type Group = 'warning' | 'followUp' | 'pharmacy' | 'selfCare';

/** Sentences, with OCR/PDF line wraps joined back together. */
export function sentences(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .flatMap((block) =>
      block
        .replace(/[ \t]*\n[ \t]*/g, ' ')
        .split(/(?<=[.!?])\s+(?=[A-Z])/u)
        .map((s) => s.trim()),
    )
    .filter((s) => s.length > 8 && s.length < 400 && !/\[REDACTED:/i.test(s));
}

// Follow-up wording wins: "Follow up with X if symptoms worsen" is an appointment, not an alarm.
const rules: [Group, RegExp][] = [
  [
    'followUp',
    /\b(follow[- ]?up|appointment|see your (doctor|gp|pcp|provider|surgeon)|within \d+\s*(days?|weeks?)|schedule a visit|specialty:)/i,
  ],
  [
    'warning',
    /\b(return to (the )?(ed|er|emergency|hospital)|go to (the )?(nearest )?(ed|er|emergency)|call 911|seek (immediate |urgent )?(medical|emergency)|warning signs?|chest pain|trouble breathing|if (your )?symptoms (get worse|worsen))/i,
  ],
  ['pharmacy', /\b(pick up|pharmacy|prescriptions? (are|were) sent)/i],
  [
    'selfCare',
    /\b(light activity|activity|walk(ing)?|rest|ice|heat|elevate|avoid|do not (lift|drive|bathe|swim)|diet|drink (plenty|water|fluids)|exercise|wound|dressing|shower)\b/i,
  ],
];

/**
 * Groups the discharge papers' own sentences into next steps. Nothing is rewritten or invented:
 * each line is the original wording, so the person can trust it and show it to their care team.
 */
export function nextSteps(text: string): Record<Group, string[]> {
  const groups: Record<Group, string[]> = { warning: [], followUp: [], pharmacy: [], selfCare: [] };
  for (const s of sentences(text)) {
    const match = rules.find(([, rx]) => rx.test(s));
    // Medicine instructions already live on the Medicines page.
    if (!match || (match[0] === 'selfCare' && /\d\s*(mg|mcg|ml|tablet|capsule)/i.test(s))) continue;
    if (!groups[match[0]].includes(s) && groups[match[0]].length < 6) groups[match[0]].push(s);
  }
  return groups;
}

const cards: {
  id: Group;
  title: string;
  empty: string;
  icon: ComponentType<{ size?: number }>;
}[] = [
  {
    id: 'warning',
    title: 'When to get help',
    empty: 'No warning signs found. Ask your care team when you should call or come back.',
    icon: Siren,
  },
  {
    id: 'followUp',
    title: 'Follow-ups',
    empty: 'No follow-up found. Ask who you should see next, and when.',
    icon: CalendarCheck,
  },
  {
    id: 'pharmacy',
    title: 'Pick up',
    empty: 'No pharmacy details found in your papers.',
    icon: ShoppingBag,
  },
  {
    id: 'selfCare',
    title: 'Looking after yourself',
    empty: 'No activity or self-care advice found.',
    icon: Footprints,
  },
];

export function NextStepsPage({ text }: { text: string }) {
  const { t } = useLanguage();
  const { display, setDisplay } = useWorkspace();
  const [question, setQuestion] = useState('');
  const steps = nextSteps(text);
  const found = Object.values(steps).filter((list) => list.length).length;
  function add() {
    const q = question.trim().slice(0, 300);
    if (q && !display.questions.includes(q) && display.questions.length < 100)
      setDisplay((s) => ({ ...s, questions: [...s.questions, q] }));
    setQuestion('');
  }
  return (
    <section className="r-page s-next">
      <header className="r-intro">
        <div>
          <span className="r-kicker">{t('care.label')}</span>
          <h1>{t('care.title')}</h1>
          <p>{t('care.sub')}</p>
        </div>
        <div className="r-intro-actions">
          <a className="button dark" href="#gp-summary">
            <Printer size={15} />
            {t('cta.summaryGp')}
          </a>
        </div>
      </header>

      {!text.trim() && (
        <p className="s-next-empty">
          Add your discharge papers and MedBrige will gather the warning signs, follow-ups and
          self-care advice here. Until then these cards stay empty on purpose: nothing is invented.
        </p>
      )}

      <div className="s-next-grid" data-tour="next-steps">
        {cards.map(({ id, title, empty, icon: Icon }) => (
          <article key={id} className={`r-panel s-next-card s-next-${id}`}>
            <h2>
              <span className="s-next-icon">
                <Icon size={16} />
              </span>
              {title}
              {steps[id].length > 0 && <span className="s-next-count">{steps[id].length}</span>}
            </h2>
            {steps[id].length ? (
              <ul>
                {steps[id].map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            ) : (
              <p className="s-next-none">{empty}</p>
            )}
          </article>
        ))}
      </div>

      <article className="r-panel s-next-card s-next-questions" data-tour="questions-heading">
        <div className="s-next-questions-head">
          <h2>
            <span className="s-next-icon">
              <MessageCircleQuestion size={16} />
            </span>
            Questions for your care team
            {display.questions.length > 0 && (
              <span className="s-next-count">{display.questions.length}</span>
            )}
          </h2>
          <span className="s-next-hint">
            {found ? `${found} of 4 sections found in your papers` : 'Saved for your next visit'}
          </span>
        </div>
        {display.questions.length > 0 && (
          <ul className="s-next-questions-list">
            {display.questions.map((q) => (
              <li key={q}>
                <span>{q}</span>
                <button
                  className="text-button"
                  aria-label={`Remove question: ${q}`}
                  onClick={() =>
                    setDisplay((s) => ({ ...s, questions: s.questions.filter((x) => x !== q) }))
                  }
                >
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="s-next-ask"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Can I drive while taking these?"
            aria-label="Add a question for your care team"
          />
          <button className="button secondary" disabled={!question.trim()}>
            <Plus size={14} />
            Add question
          </button>
        </form>
      </article>
    </section>
  );
}
