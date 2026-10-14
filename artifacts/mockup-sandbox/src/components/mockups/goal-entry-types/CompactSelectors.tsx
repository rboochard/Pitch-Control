import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import './_group.css';

const goalTypes = ['Corner', 'Free kick', 'Header', 'Open play', 'Other', 'Penalty'];
const assistTypes = ['Corner', 'Free kick', 'Open play', 'Other', 'Penalty', 'Throw-in'];

type TypeSelectorProps = {
  label: string;
  value: string;
  options: string[];
  optional?: boolean;
  open: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
  onClear?: () => void;
};

function TypeSelector({ label, value, options, optional, open, onToggle, onSelect, onClear }: TypeSelectorProps) {
  const choices = optional
    ? [{ id: '', label: 'No type' }, ...options.map((option) => ({ id: option, label: option }))]
    : options.map((option) => ({ id: option, label: option }));

  return (
    <section className="type-section compact-type-section">
      <button
        type="button"
        className={`compact-selector-row ${open ? 'is-open' : ''}`}
        onClick={onToggle}
        aria-expanded={open}
      >
        <span className="compact-label">{label}{optional && <small> · optional</small>}</span>
        <span className="compact-row-end">
          <span className="compact-value">{value || 'Choose a type'}</span>
          {open ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
        </span>
      </button>
      {open && (
        <div className="compact-options" role="group" aria-label={`${label} options`}>
          {choices.map((option) => {
            const selected = option.id === '' ? !value : value === option.id;
            return (
            <button
              type="button"
              key={option.id || 'none'}
              className={`compact-option ${selected ? 'chosen' : ''}`}
              aria-pressed={selected}
              onClick={() => option.id === '' ? onClear?.() : onSelect(option.id)}
            >
              <span>{option.label}</span>
              {selected && <Check size={15} />}
            </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function CompactSelectors() {
  const [goalType, setGoalType] = useState('Open play');
  const [assistType, setAssistType] = useState('');
  const [openSelector, setOpenSelector] = useState<'goal' | 'assist' | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [scorer, setScorer] = useState('#76 Gus');
  const [assister, setAssister] = useState('#50 Bowen');
  const [saved, setSaved] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return (
      <div className="goal-entry-types">
        <div className="current-screen">
          <div className="compact-dismissed">
            <span>Goal entry closed</span>
            <button type="button" onClick={() => setDismissed(false)}>Return to details</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="goal-entry-types compact-selectors">
      <style>{`
        .compact-selectors .compact-sheet { min-height: 0; }
        .compact-selectors .compact-type-section { margin: 0 0 6px; }
        .compact-selectors .compact-selector-row {
          width: 100%; min-height: 42px; display: flex; align-items: center;
          justify-content: space-between; gap: 8px; padding: 4px 11px;
          border: 1px solid var(--pitch-primary-soft); border-radius: 10px;
          background: var(--pitch-secondary); text-align: left;
        }
        .compact-selectors .compact-label {
          min-width: 0; color: var(--pitch-fg); font-size: 12px; font-weight: 600;
        }
        .compact-selectors .compact-label small {
          color: var(--pitch-muted); font-size: 11px; font-weight: 500;
        }
        .compact-selectors .compact-row-end {
          display: flex; align-items: center; gap: 8px; color: var(--pitch-muted);
        }
        .compact-selectors .compact-value {
          max-width: 145px; overflow: hidden; color: var(--pitch-muted);
          font-size: 12px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap;
        }
        .compact-selectors .compact-options {
          display: flex; flex-wrap: wrap; align-items: center;
          gap: 6px; padding: 2px 0;
        }
        .compact-selectors .compact-option {
          min-height: 38px; display: flex; align-items: center; justify-content: center;
          gap: 6px; padding: 5px 11px; border: 1px solid var(--pitch-primary-soft);
          border-radius: 9px; background: var(--pitch-bg); color: var(--pitch-fg);
          text-align: center; font-size: 12px; font-weight: 600;
        }
        .compact-selectors .compact-option.chosen {
          border-color: var(--pitch-primary); background: var(--pitch-primary); color: var(--pitch-primary-fg);
        }
        .compact-selectors .compact-notes {
          width: 100%; min-height: 70px; margin: 7px 0 2px; padding: 10px;
          resize: vertical; border: 1px solid var(--pitch-border); border-radius: 10px;
          outline: none; background: var(--pitch-card); color: var(--pitch-fg);
          font: inherit; font-size: 12px;
        }
        .compact-selectors .compact-notes:focus { border-color: var(--pitch-primary); }
        .compact-selectors .compact-notes::placeholder { color: var(--pitch-muted); }
        .compact-selectors .compact-dismissed {
          display: flex; flex-direction: column; align-items: center; gap: 12px;
          padding: 24px; border: 1px solid var(--pitch-border); border-radius: 18px;
          background: var(--pitch-bg); color: var(--pitch-fg); font-size: 14px;
        }
        .compact-selectors .compact-dismissed button {
          padding: 9px 13px; border: 0; border-radius: 9px;
          background: var(--pitch-primary); color: var(--pitch-primary-fg); font-weight: 700;
        }
      `}</style>
      <div className="current-screen">
        <section className="current-sheet compact-sheet">
          <header className="current-header">
            <div>
              <div className="eyebrow">MATCH STATS</div>
              <h1>Log a goal</h1>
            </div>
            <div className="header-actions">
              <button type="button" className="add-button" onClick={() => setSaved(true)}>
                {saved ? 'Goal added' : 'Add Goal'}
              </button>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setDismissed(true)}>
                <X size={21} />
              </button>
            </div>
          </header>

          <div className="stepper">
            <span className="step done"><b><Check size={12} /></b>Scorer</span>
            <i />
            <span className="step done"><b><Check size={12} /></b>Assist</span>
            <i />
            <span className="step active"><b>3</b>Details</span>
          </div>

          <div className="selected-card">
            <div className="selected-row">
              <b className="selected-index"><Check size={12} /></b>
              <div className="selected-copy"><small>SCORER</small><strong>{scorer}</strong></div>
              <button type="button" className="text-action" onClick={() => setScorer(scorer === '#76 Gus' ? '#12 Riley' : '#76 Gus')}>Change</button>
            </div>
            <div className="row-divider" />
            <div className="selected-row">
              <b className="selected-index"><Check size={12} /></b>
              <div className="selected-copy"><small>ASSIST · OPTIONAL</small><strong>{assister}</strong></div>
              <button type="button" className="text-action" onClick={() => setAssister(assister === '#50 Bowen' ? '#18 Leo' : '#50 Bowen')}>Change</button>
            </div>
          </div>

          <TypeSelector
            label="Goal type"
            value={goalType}
            options={goalTypes}
            open={openSelector === 'goal'}
            onToggle={() => setOpenSelector(openSelector === 'goal' ? null : 'goal')}
            onSelect={(value) => { setGoalType(value); setOpenSelector(null); }}
          />
          <TypeSelector
            label="Assist type"
            value={assistType}
            options={assistTypes}
            optional
            open={openSelector === 'assist'}
            onToggle={() => setOpenSelector(openSelector === 'assist' ? null : 'assist')}
            onSelect={(value) => { setAssistType(value); setOpenSelector(null); }}
            onClear={() => { setAssistType(''); setOpenSelector(null); }}
          />

          <button type="button" className="notes-row" onClick={() => setNotesOpen(!notesOpen)} aria-expanded={notesOpen}>
            Notes (optional) {notesOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
          </button>
          {notesOpen && (
            <textarea
              className="compact-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Add a match note…"
              aria-label="Optional match notes"
            />
          )}
          <p className="helper">Tap a summary to change its type. Assist type is optional.</p>
        </section>
      </div>
    </div>
  );
}
