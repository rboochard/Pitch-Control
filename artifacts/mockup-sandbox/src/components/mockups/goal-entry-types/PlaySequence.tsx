import { useState } from 'react';
import { Check, ChevronDown, Circle, CornerDownRight, X } from 'lucide-react';
import './_group.css';
import './PlaySequence.css';

const goalTypes = ['Corner', 'Free kick', 'Header', 'Open play', 'Other', 'Penalty'];
const assistTypes = ['Corner', 'Free kick', 'Open play', 'Other', 'Penalty', 'Throw-in'];

export function PlaySequence() {
  const [goalType, setGoalType] = useState('Open play');
  const [assistType, setAssistType] = useState('');
  const [activeRow, setActiveRow] = useState<'goal' | 'assist'>('goal');
  const [notesOpen, setNotesOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState(false);

  const chooseGoalType = (type: string) => {
    setGoalType(type);
    setSaved(false);
    setActiveRow('assist');
  };

  const chooseAssistType = (type: string) => {
    setAssistType(type);
    setSaved(false);
  };

  return (
    <div className="goal-entry-types play-sequence-root">
      <div className="current-screen">
        <section className="current-sheet">
          <header className="current-header">
            <div>
              <div className="eyebrow">MATCH STATS</div>
              <h1>Log a goal</h1>
            </div>
            <div className="header-actions">
              <button className="add-button" onClick={() => setSaved(true)}>
                {saved ? 'Goal added' : 'Add Goal'}
              </button>
              <button className="icon-button" aria-label="Close" onClick={() => setNotice('Goal draft kept')}>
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
              <div className="selected-copy"><small>SCORER</small><strong>#76 Gus</strong></div>
              <button className="text-action" onClick={() => setNotice('Scorer is set in the previous step')}>Change</button>
            </div>
            <div className="row-divider" />
            <div className="selected-row">
              <b className="selected-index"><Check size={12} /></b>
              <div className="selected-copy"><small>ASSIST · OPTIONAL</small><strong>#50 Bowen</strong></div>
              <button className="text-action" onClick={() => setNotice('Assister is set in the previous step')}>Change</button>
            </div>
          </div>

          <section className="sequence-block" aria-label="Goal play sequence">
            <div className="sequence-kicker">THE PLAY</div>
            <div className="sequence-track">
              <button
                className={`sequence-stop ${activeRow === 'goal' ? 'is-active' : ''}`}
                onClick={() => setActiveRow('goal')}
                aria-pressed={activeRow === 'goal'}
              >
                <span className="sequence-number">01</span>
                <span className="sequence-copy">
                  <small>FINISH</small>
                  <strong>{goalType}</strong>
                </span>
                {activeRow === 'goal' ? <span className="active-mark">EDITING</span> : <Check className="sequence-check" size={15} />}
              </button>
              <div className="sequence-connector"><CornerDownRight size={15} /><span /></div>
              <button
                className={`sequence-stop ${activeRow === 'assist' ? 'is-active' : ''}`}
                onClick={() => setActiveRow('assist')}
                aria-pressed={activeRow === 'assist'}
              >
                <span className="sequence-number">02</span>
                <span className="sequence-copy">
                  <small>DELIVERY · OPTIONAL</small>
                  <strong>{assistType || 'Not specified'}</strong>
                </span>
                {activeRow === 'assist' ? <span className="active-mark">EDITING</span> : assistType ? <Check className="sequence-check" size={15} /> : <Circle className="sequence-empty" size={15} />}
              </button>
            </div>
          </section>

          <section className="sequence-options" aria-live="polite">
            <div className="options-heading">
              <div>
                <span className="options-step">{activeRow === 'goal' ? '01 / FINISH' : '02 / DELIVERY'}</span>
                <h2>{activeRow === 'goal' ? 'How was it finished?' : 'How was it delivered?'}</h2>
              </div>
              <span className="options-optional">{activeRow === 'assist' ? 'OPTIONAL' : 'REQUIRED'}</span>
            </div>
            <div className="sequence-options-list">
              {(activeRow === 'goal' ? goalTypes : assistTypes).map((item) => {
                const selected = activeRow === 'goal' ? goalType === item : assistType === item;
                return (
                  <button
                    key={item}
                    className={`sequence-option ${selected ? 'chosen' : ''}`}
                    onClick={() => activeRow === 'goal' ? chooseGoalType(item) : chooseAssistType(item)}
                    aria-pressed={selected}
                  >
                    <span>{item}</span>
                    {selected ? <Check size={16} /> : <span className="option-dot" />}
                  </button>
                );
              })}
            </div>
            {activeRow === 'assist' && (
              <button className="skip-assist" onClick={() => { setAssistType(''); setSaved(false); }}>
                Leave delivery unspecified
              </button>
            )}
          </section>

          <button className="notes-row" onClick={() => setNotesOpen(!notesOpen)} aria-expanded={notesOpen}>
            Notes (optional)<ChevronDown size={17} className={notesOpen ? 'notes-chevron open' : 'notes-chevron'} />
          </button>
          {notesOpen && <textarea className="sequence-notes" aria-label="Optional goal notes" placeholder="Add a detail about the play…" />}
          <p className="helper">Finish first, then capture the delivery. Assist type can be left blank.</p>
          {notice && <div className="sequence-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message"><X size={13} /></button></div>}
          {saved && <div className="sequence-success" role="status"><Check size={14} /> Goal details ready to add</div>}
        </section>
      </div>
    </div>
  );
}
