import { useState } from 'react';
import { Check, CheckCircle2, ChevronDown, X } from 'lucide-react';
import './_group.css';

const goalTypes = ['Corner', 'Free kick', 'Header', 'Open play', 'Other', 'Penalty'];
const assistTypes = ['Corner', 'Free kick', 'Open play', 'Other', 'Penalty', 'Throw-in'];

export function DirectCards() {
  const [goalType, setGoalType] = useState('Open play');
  const [assistType, setAssistType] = useState('');
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState('');

  return (
    <div className="goal-entry-types direct-cards">
      <div className="current-screen">
        <section className="current-sheet">
          <header className="current-header">
            <div>
              <div className="eyebrow">MATCH STATS</div>
              <h1>Log a goal</h1>
            </div>
            <div className="header-actions">
              <button className="add-button" type="button">Add Goal</button>
              <button className="icon-button" type="button" aria-label="Close"><X size={21} /></button>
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
              <div className="selected-copy"><small>SCORER</small><strong>#76 Gus</strong></div>
              <button className="text-action" type="button">Change</button>
            </div>
            <div className="row-divider" />
            <div className="selected-row">
              <b className="selected-index"><Check size={12} /></b>
              <div className="selected-copy"><small>ASSIST · OPTIONAL</small><strong>#50 Bowen</strong></div>
              <button className="text-action" type="button">Change</button>
            </div>
          </div>

          <section className="type-section direct-type-section">
            <div className="direct-section-heading">
              <div>
                <h2>Goal type</h2>
                <p>How the ball found the net</p>
              </div>
              <span className="choice-count selected-count">1 SELECTED</span>
            </div>
            <div className="direct-type-options" role="group" aria-label="Goal type">
              {goalTypes.map((item, index) => {
                const selected = goalType === item;
                return (
                  <button
                    key={item}
                    type="button"
                    className={`direct-type-card ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => setGoalType(item)}
                  >
                    <span className="direct-option-number">{String(index + 1).padStart(2, '0')}</span>
                    <span className="direct-option-label">{item}</span>
                    {selected && <CheckCircle2 className="direct-option-check" size={17} strokeWidth={2.4} />}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="type-section direct-type-section direct-assist-section">
            <div className="direct-section-heading">
              <div>
                <h2>Assist type <span>· optional</span></h2>
                <p>How the pass was delivered</p>
              </div>
              <span className={`choice-count ${assistType ? 'selected-count' : ''}`}>
                {assistType ? '1 SELECTED' : 'OPTIONAL'}
              </span>
            </div>
            <div className="direct-type-options" role="group" aria-label="Assist type">
              {assistTypes.map((item, index) => {
                const selected = assistType === item;
                return (
                  <button
                    key={item}
                    type="button"
                    className={`direct-type-card ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => setAssistType(selected ? '' : item)}
                  >
                    <span className="direct-option-number">{String(index + 1).padStart(2, '0')}</span>
                    <span className="direct-option-label">{item}</span>
                    {selected && <CheckCircle2 className="direct-option-check" size={17} strokeWidth={2.4} />}
                  </button>
                );
              })}
            </div>
          </section>

          <button className="notes-row direct-notes-row" type="button" onClick={() => setNotesOpen(!notesOpen)} aria-expanded={notesOpen}>
            <span>Notes (optional)</span><ChevronDown className={notesOpen ? 'notes-chevron-open' : ''} size={17} />
          </button>
          {notesOpen && (
            <textarea
              className="direct-notes-input"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Add a match note…"
              aria-label="Optional goal notes"
              rows={2}
            />
          )}
          <p className="helper">Tap a card to record the goal. Assist type can be left blank.</p>
        </section>
      </div>
      <style>{`
        .goal-entry-types.direct-cards .current-screen {
          align-items: flex-start;
          padding: 10px;
        }
        .goal-entry-types.direct-cards .current-sheet {
          min-height: 730px;
          padding: 14px 16px 12px;
        }
        .goal-entry-types.direct-cards .direct-type-section {
          margin: 0 0 13px;
        }
        .goal-entry-types.direct-cards .direct-section-heading {
          min-height: 37px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 7px;
        }
        .goal-entry-types.direct-cards .direct-section-heading h2 {
          margin: 0;
          font-size: 14px;
          line-height: 1.2;
          font-weight: 750;
        }
        .goal-entry-types.direct-cards .direct-section-heading h2 span {
          color: var(--pitch-muted);
          font-size: 12px;
          font-weight: 500;
        }
        .goal-entry-types.direct-cards .direct-section-heading p {
          margin: 3px 0 0;
          color: var(--pitch-muted);
          font-size: 10px;
          line-height: 1.2;
        }
        .goal-entry-types.direct-cards .choice-count {
          flex: 0 0 auto;
          color: var(--pitch-muted);
          font-size: 8px;
          font-weight: 800;
          letter-spacing: .75px;
        }
        .goal-entry-types.direct-cards .choice-count.selected-count,
        .goal-entry-types.direct-cards .direct-type-section:first-of-type .choice-count {
          color: var(--pitch-primary);
        }
        .goal-entry-types.direct-cards .direct-type-options {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 7px;
        }
        .goal-entry-types.direct-cards .direct-type-card {
          position: relative;
          min-width: 0;
          min-height: 42px;
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 0 10px;
          border: 1px solid var(--pitch-border);
          border-radius: 11px;
          background: var(--pitch-card);
          color: var(--pitch-fg);
          text-align: left;
          transition: border-color 150ms ease, background-color 150ms ease, transform 150ms ease;
        }
        .goal-entry-types.direct-cards .direct-type-card:active {
          transform: scale(.985);
        }
        .goal-entry-types.direct-cards .direct-type-card:focus-visible {
          outline: 2px solid var(--pitch-primary);
          outline-offset: 2px;
        }
        .goal-entry-types.direct-cards .direct-type-card.is-selected {
          border-color: var(--pitch-primary);
          background: var(--pitch-secondary);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pitch-primary) 28%, transparent);
        }
        .goal-entry-types.direct-cards .direct-option-number {
          color: var(--pitch-muted);
          font-size: 9px;
          font-variant-numeric: tabular-nums;
          font-weight: 700;
          letter-spacing: .3px;
        }
        .goal-entry-types.direct-cards .is-selected .direct-option-number {
          color: var(--pitch-primary);
        }
        .goal-entry-types.direct-cards .direct-option-label {
          min-width: 0;
          flex: 1;
          font-size: 12px;
          font-weight: 680;
          white-space: nowrap;
        }
        .goal-entry-types.direct-cards .direct-option-check {
          flex: 0 0 auto;
          color: var(--pitch-primary);
        }
        .goal-entry-types.direct-cards .direct-notes-row {
          margin-top: 2px;
        }
        .goal-entry-types.direct-cards .notes-chevron-open {
          transform: rotate(180deg);
        }
        .goal-entry-types.direct-cards .direct-notes-input {
          width: 100%;
          margin: 1px 0 6px;
          padding: 9px 10px;
          border: 1px solid var(--pitch-border);
          border-radius: 9px;
          background: var(--pitch-card);
          color: var(--pitch-fg);
          font: inherit;
          font-size: 12px;
          resize: vertical;
        }
        .goal-entry-types.direct-cards .direct-notes-input::placeholder {
          color: var(--pitch-muted);
        }
        @media (max-width: 360px) {
          .goal-entry-types.direct-cards .current-sheet {
            padding-right: 12px;
            padding-left: 12px;
          }
          .goal-entry-types.direct-cards .direct-type-options {
            gap: 6px;
          }
          .goal-entry-types.direct-cards .direct-type-card {
            gap: 7px;
            padding: 0 8px;
          }
          .goal-entry-types.direct-cards .direct-option-label {
            font-size: 11px;
          }
        }
      `}</style>
    </div>
  );
}
