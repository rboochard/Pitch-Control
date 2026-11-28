import { useState } from 'react';
import { BarChart3, CalendarDays, Check, ChevronRight, ClipboardList, Plus, X } from 'lucide-react';
import './_group.css';
import './ClassicPath.css';

const practices = [
  {
    id: 'all',
    title: 'All practices',
    detail: 'Show every practice in Sessions and Progress',
  },
  {
    id: 'nov-30',
    title: '11/30/2026 · Season Wrap-Up Skills Circuit',
    detail: '5:30 PM · 14 players · attendance not marked · 1 drill',
  },
  {
    id: 'nov-28',
    title: '11/28/2026 · Weekend Team Scrimmage',
    detail: '10:00 AM · 14 players · attendance not marked · 1 drill',
  },
  {
    id: 'nov-26',
    title: '11/26/2026 · Small-Sided Play & Review',
    detail: '5:30 PM · 12 present · 1 absent · 1 excused · 2 drills',
  },
];

const crumbChoices: Record<string, string[]> = {
  NSC: ['NSC', 'Harbor City SC'],
  N12B: ['N12B', 'N12G'],
  'Fall 2026': ['Fall 2026', 'Fall 2025', 'Spring 2025'],
};

export function ClassicPath() {
  const [selectedPractice, setSelectedPractice] = useState('all');
  const [open, setOpen] = useState(true);
  const [openCrumb, setOpenCrumb] = useState<string | null>(null);
  const [selections, setSelections] = useState({ NSC: 'NSC', N12B: 'N12B', 'Fall 2026': 'Fall 2026' });
  const activePractice = practices.find((practice) => practice.id === selectedPractice) ?? practices[0];
  const crumbs = [
    { id: 'club', value: selections.NSC, options: crumbChoices.NSC },
    { id: 'team', value: selections.N12B, options: crumbChoices.N12B },
    { id: 'season', value: selections['Fall 2026'], options: crumbChoices['Fall 2026'] },
    { id: 'practice', value: activePractice.title === 'All practices' ? 'All practices' : activePractice.title, options: practices.map((practice) => practice.title) },
  ];

  const chooseCrumb = (id: string, choice: string) => {
    if (id === 'practice') {
      const next = practices.find((practice) => practice.title === choice);
      if (next) setSelectedPractice(next.id);
    } else if (id === 'club') {
      setSelections((current) => ({ ...current, NSC: choice }));
    } else if (id === 'team') {
      setSelections((current) => ({ ...current, N12B: choice }));
    } else {
      setSelections((current) => ({ ...current, 'Fall 2026': choice }));
    }
    setOpenCrumb(null);
  };
  const optionsForCrumb = (id: string) => crumbs.find((crumb) => crumb.id === id)?.options ?? [];

  const trail = (inPicker = false) => (
    <div className={`classic-trail${inPicker ? ' classic-trail-picker' : ''}`} aria-label="Club, team, season and practice selection">
      {crumbs.map((crumb, index) => {
        const isPractice = crumb.id === 'practice';
        return (
          <div className="classic-crumb" key={crumb.id}>
            {index > 0 && <ChevronRight size={14} aria-hidden="true" />}
            <button
              className={isPractice ? 'classic-crumb-current' : ''}
              aria-label={`Choose ${crumb.id}: ${crumb.value}`}
              aria-expanded={openCrumb === crumb.id}
              onClick={() => setOpenCrumb(openCrumb === crumb.id ? null : crumb.id)}
            >
              {crumb.value}
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <main className="classic-screen">
      <header className="classic-header">
        <div className="classic-heading">
          <div className="classic-brand">PITCH CONTROL</div>
          <h1>Practices <span className="classic-heading-chevron">⌄</span></h1>
        </div>
        <button className="classic-add" onClick={() => setOpen(true)}><Plus size={17} /> Add practice</button>
        <button className="classic-icon-button" aria-label="Open calendar" onClick={() => setOpen(true)}><CalendarDays size={18} /></button>
      </header>

      <div className="classic-context-row">
        {trail()}
        <button className="classic-stats" aria-label="Open Stats" onClick={() => setOpenCrumb(null)}><BarChart3 size={17} /></button>
      </div>

      <nav className="classic-subnav" aria-label="Practice sections">
        <button className="classic-tab active"><ClipboardList size={15} /> Sessions</button>
        <button className="classic-tab"><BarChart3 size={15} /> Progress</button>
      </nav>
      <section className="classic-practice-content">
        <div className="classic-section-heading">
          <div><span className="classic-kicker">FALL 2026 SEASON</span><h2>{activePractice.title === 'All practices' ? 'Recent sessions' : activePractice.title}</h2></div>
          <span className="classic-session-count">6 sessions</span>
        </div>
        <div className="classic-session-grid">
          {practices.slice(1).map((practice, index) => (
            <article className="classic-session-card" key={practice.id}>
              <div className="classic-session-date">{['MON · NOV 30', 'SAT · NOV 28', 'THU · NOV 26'][index]}</div>
              <h3>{practice.title.split(' · ')[1]}</h3>
              <p>{practice.detail}</p>
              <span className="classic-card-arrow"><ChevronRight size={17} /></span>
            </article>
          ))}
        </div>
      </section>

      {openCrumb && !open && (
        <div className="classic-crumb-menu" role="dialog" aria-label={`Choose ${openCrumb}`}>
          <div className="classic-menu-title">Choose {openCrumb}</div>
          {optionsForCrumb(openCrumb).map((option) => (
            <button key={option} onClick={() => chooseCrumb(openCrumb, option)}>{option}</button>
          ))}
        </div>
      )}

      {open && (
        <div className="classic-overlay">
          <button className="classic-scrim" aria-label="Close practice selection" onClick={() => setOpen(false)} />
          <section className="classic-picker" role="dialog" aria-modal="true" aria-label="Select a practice">
            <header className="classic-picker-head">
              <div>
                <div className="classic-picker-eyebrow">SHARED SELECTION PATH</div>
                <h2>Select a practice</h2>
                <p>Keep the same club, team and season path as you choose a session.</p>
              </div>
              <button className="classic-close" aria-label="Close" onClick={() => setOpen(false)}><X size={19} /></button>
            </header>

            {trail(true)}
            {openCrumb && (
              <div className="classic-picker-crumb-options" role="group" aria-label={`Choose ${openCrumb}`}>
                <span>Choose {openCrumb}</span>
                {optionsForCrumb(openCrumb).map((option) => (
                  <button key={option} onClick={() => chooseCrumb(openCrumb, option)}>{option}</button>
                ))}
              </div>
            )}
            <div className="classic-picker-caption"><span>STEP 4 OF 4</span><b>Practice</b><span>Choose the session to view</span></div>
            <div className="classic-choice-list">
              {practices.map((practice) => {
                const selected = selectedPractice === practice.id;
                return (
                  <button
                    className={`classic-choice${selected ? ' selected' : ''}`}
                    key={practice.id}
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedPractice(practice.id);
                      setOpen(false);
                    }}
                  >
                    <span className="classic-choice-copy"><strong>{practice.title}</strong><small>{practice.detail}</small></span>
                    {selected && <span className="classic-selected-mark"><Check size={15} /></span>}
                  </button>
                );
              })}
            </div>
            <footer className="classic-picker-foot">
              <span>Selection applies to Sessions and Progress.</span>
              <button onClick={() => setOpen(false)}>Done</button>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}
