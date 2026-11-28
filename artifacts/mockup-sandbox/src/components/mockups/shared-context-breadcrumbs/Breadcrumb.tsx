import { useState } from 'react';
import { BarChart3, ChevronRight } from 'lucide-react';
import './_group.css';
import './Breadcrumb.css';

const crumbs = [
  { id: 'club', value: 'NSC', choices: ['Northstar Soccer Club', 'Harbor City SC'] },
  { id: 'team', value: 'N12B', choices: ['Northstar U12 Blue', 'Northstar U12 Green'] },
  { id: 'season', value: 'Fall 2026', choices: ['Fall 2026', 'Spring 2027'] },
  { id: 'match', value: 'Match 4 · East Ridge FC', choices: ['Match 4 · East Ridge FC', 'Match 3 · Pine Hill FC'] },
];

export function Breadcrumb() {
  const [openCrumb, setOpenCrumb] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const activeCrumb = crumbs.find((crumb) => crumb.id === openCrumb);

  return (
    <main className="breadcrumb-root">
      <div className="breadcrumb-row">
        <div className="breadcrumb-trail" aria-label="Current selection">
          {crumbs.map((crumb, index) => (
            <div className="breadcrumb-piece" key={crumb.id}>
              {index > 0 ? <ChevronRight className="breadcrumb-separator" size={14} aria-hidden="true" /> : null}
              <button
                className={`breadcrumb-segment${index === crumbs.length - 1 ? ' breadcrumb-current' : ''}`}
                aria-label={`Choose ${crumb.id}; current selection ${selected[crumb.id] ?? crumb.value}`}
                aria-expanded={openCrumb === crumb.id}
                onClick={() => setOpenCrumb(openCrumb === crumb.id ? null : crumb.id)}
              >
                {selected[crumb.id] ?? crumb.value}
              </button>
            </div>
          ))}
        </div>
        <button className="breadcrumb-stats" aria-label="Open Stats">
          <BarChart3 size={16} />
        </button>
      </div>
      {activeCrumb ? (
        <div className="breadcrumb-picker" role="dialog" aria-label={`Choose ${activeCrumb.id}`}>
          <strong>Choose {activeCrumb.id}</strong>
          {activeCrumb.choices.map((choice) => (
            <button
              key={choice}
              className="breadcrumb-option"
              onClick={() => {
                setSelected((current) => ({ ...current, [activeCrumb.id]: choice }));
                setOpenCrumb(null);
              }}
            >
              {choice}
            </button>
          ))}
        </div>
      ) : null}
    </main>
  );
}
