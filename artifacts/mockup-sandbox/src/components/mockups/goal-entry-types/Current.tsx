import { useState } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';
import './_group.css';

const goalTypes = ['Corner', 'Free kick', 'Header', 'Open play', 'Other', 'Penalty'];
const assistTypes = ['Corner', 'Free kick', 'Open play', 'Other', 'Penalty', 'Throw-in'];

export function Current() {
  const [goalType, setGoalType] = useState('Open play');
  const [assistType, setAssistType] = useState('');
  return (
    <div className="goal-entry-types">
      <div className="current-screen">
        <section className="current-sheet">
          <header className="current-header">
            <div>
              <div className="eyebrow">MATCH STATS</div>
              <h1>Log a goal</h1>
            </div>
            <div className="header-actions">
              <button className="add-button">Add Goal</button>
              <button className="icon-button" aria-label="Close"><X size={21} /></button>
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
              <button className="text-action">Change</button>
            </div>
            <div className="row-divider" />
            <div className="selected-row">
              <b className="selected-index"><Check size={12} /></b>
              <div className="selected-copy"><small>ASSIST · OPTIONAL</small><strong>#50 Bowen</strong></div>
              <button className="text-action">Change</button>
            </div>
          </div>
          <section className="type-section">
            <h2>Goal type</h2>
            <div className="type-options">
              {goalTypes.map((item) => (
                <button
                  key={item}
                  className={`type-chip ${goalType === item ? 'chosen' : ''}`}
                  onClick={() => setGoalType(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>
          <section className="type-section">
            <h2>Assist type <span>· optional</span></h2>
            <div className="type-options">
              {assistTypes.map((item) => (
                <button
                  key={item}
                  className={`type-chip ${assistType === item ? 'chosen' : ''}`}
                  onClick={() => setAssistType(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>
          <button className="notes-row">Notes (optional)<ChevronDown size={17} /></button>
          <p className="helper">Tap a type to add it to the goal record. Assist type is optional.</p>
        </section>
      </div>
    </div>
  );
}
