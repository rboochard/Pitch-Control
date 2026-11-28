import { useState } from 'react';
import { BarChart3, ChevronDown, ClipboardList, Folder, X } from 'lucide-react';
import './_group.css';
import './Current.css';

const teamOptions = ['Northstar Soccer Club', 'Northstar U12 Blue', 'Fall 2026'];
const matchOptions = ['Match 4 · vs East Ridge FC', 'Match 3 · vs Pine Hill FC', 'Match 2 · vs River Town SC'];

export function Current() {
  const [openPicker, setOpenPicker] = useState<'team' | 'match' | null>(null);
  const [selectedMatch, setSelectedMatch] = useState(matchOptions[0]);
  const [game, opponent] = selectedMatch.split(' · ');

  return (
    <main className="current-root">
      <div className="current-row">
        <div className="current-team-group">
          <button className="current-team" onClick={() => setOpenPicker(openPicker === 'team' ? null : 'team')}>
            <Folder size={16} />
            <span>NSC · N12B · Fall 2026</span>
            <ChevronDown size={15} />
          </button>
          <button className="current-stats" aria-label="Open Stats">
            <BarChart3 size={16} />
          </button>
        </div>
        <button className="current-context" onClick={() => setOpenPicker(openPicker === 'match' ? null : 'match')}>
          <ClipboardList size={16} />
          <span className="current-context-copy">
            <strong>{opponent} · 10/24/2026</strong>
            <small>{game} · scheduled</small>
          </span>
          <ChevronDown size={15} />
        </button>
      </div>
      {openPicker ? (
        <div className="current-picker" role="dialog" aria-label={`Choose ${openPicker}`}>
          <div className="picker-heading">
            <strong>{openPicker === 'team' ? 'Current team path' : 'Choose a match'}</strong>
            <button aria-label="Close selector" onClick={() => setOpenPicker(null)}><X size={16} /></button>
          </div>
          {(openPicker === 'team' ? teamOptions : matchOptions).map((option) => (
            <button
              className="picker-option"
              key={option}
              onClick={() => {
                if (openPicker === 'match') setSelectedMatch(option);
                setOpenPicker(null);
              }}
            >
              {option}
              {openPicker === 'match' && selectedMatch === option ? <span>Selected</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </main>
  );
}
