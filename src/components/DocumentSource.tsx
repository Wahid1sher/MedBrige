import { FilePlus2, LockKeyhole, Sparkles } from 'lucide-react';

/**
 * The Documents page shows only the words under review. Scanning, photos and language options
 * already live in the Add document dialog, so this panel stays short and repeats none of it.
 */
export function DocumentSource({
  value,
  onChange,
  onAdd,
  onSample,
}: {
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  onSample: () => void;
}) {
  return (
    <section className="s-source">
      <div className="s-source-head">
        <div>
          <span className="r-kicker">ORIGINAL TEXT</span>
          <h3>{value.trim() ? 'Your words, unchanged.' : 'No document yet.'}</h3>
        </div>
        <span className="s-source-count">{value.length.toLocaleString()} / 200,000</span>
      </div>
      <textarea
        className="s-source-text"
        value={value}
        maxLength={200000}
        rows={7}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste your discharge instructions, or add a photo or PDF."
        aria-label="Original discharge text"
      />
      <div className="s-source-actions">
        <button className="button secondary" onClick={onAdd}>
          <FilePlus2 size={15} />
          Add or replace
        </button>
        <button className="button secondary" onClick={onSample}>
          <Sparkles size={15} />
          Fictional example
        </button>
        <span className="s-source-note">
          <LockKeyhole size={12} aria-hidden="true" />
          Stays in this session
        </span>
      </div>
    </section>
  );
}
