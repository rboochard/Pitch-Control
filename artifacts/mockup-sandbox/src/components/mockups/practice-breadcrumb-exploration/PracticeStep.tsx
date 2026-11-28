import { useState } from 'react';
import { BarChart3, CalendarDays, Check, ChevronRight, ClipboardList, Plus, Search, X } from 'lucide-react';
import './_group.css';
import './PracticeStep.css';

type Step = 'club' | 'team' | 'season' | 'practice';

const practices = [
  { id: 'all', title: 'All practices', detail: 'Show every practice in Sessions and Progress' },
  { id: 'nov30', title: '11/30/2026 · Season Wrap-Up Skills Circuit', detail: '5:30 PM · 14 players · attendance not marked · 1 drill' },
  { id: 'nov28', title: '11/28/2026 · Weekend Team Scrimmage', detail: '10:00 AM · 14 players · attendance not marked · 1 drill' },
  { id: 'nov26', title: '11/26/2026 · Small-Sided Play & Review', detail: '5:30 PM · 12 present · 1 absent · 1 excused · 2 drills' },
  { id: 'nov25', title: '11/25/2026 · Finishing & Goalkeeper Reactions', detail: '5:30 PM · 12 present · 1 absent · 1 excused · 2 drills' },
  { id: 'nov23', title: '11/23/2026 · Recovery & Ball Mastery', detail: '5:30 PM · 12 present · 1 absent · 1 excused · 2 drills' },
  { id: 'nov18', title: '11/18/2026 · Pressing Triggers & Counterattack', detail: '5:30 PM · 13 present · 0 absent · 1 excused · 2 drills' },
];

const stepOptions: Record<Exclude<Step, 'practice'>, string[]> = {
  club: ['Northstar Soccer Club', 'Harbor City Soccer Club'],
  team: ['Northstar U12 Blue', 'Northstar U12 Green'],
  season: ['Fall 2026', 'Fall 2025', 'Spring 2025', 'Fall 2024'],
};

export function PracticeStep() {
  const [activeStep, setActiveStep] = useState<Step>('practice');
  const [pickerOpen, setPickerOpen] = useState(true);
  const [selectedPractice, setSelectedPractice] = useState('all');
  const [club, setClub] = useState('NSC');
  const [team, setTeam] = useState('N12B');
  const [season, setSeason] = useState('Fall 2026');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');

  const selectedPracticeName = practices.find((practice) => practice.id === selectedPractice)?.title ?? 'All practices';
  const currentOptions = activeStep === 'practice'
    ? practices.filter((practice) => practice.title.toLowerCase().includes(query.toLowerCase()))
    : stepOptions[activeStep].map((title) => ({ id: title, title, detail: `Available for ${activeStep === 'team' ? club : team}` }));

  function choose(optionId: string, optionTitle: string) {
    if (activeStep === 'practice') {
      setSelectedPractice(optionId);
      setNotice(optionId === 'all' ? 'Showing every practice in Sessions and Progress.' : `Showing ${optionTitle}.`);
      return;
    }
    if (activeStep === 'club') setClub(optionTitle === 'Northstar Soccer Club' ? 'NSC' : 'HCSC');
    if (activeStep === 'team') setTeam(optionTitle === 'Northstar U12 Blue' ? 'N12B' : 'N12G');
    if (activeStep === 'season') setSeason(optionTitle);
    setActiveStep(activeStep === 'club' ? 'team' : activeStep === 'team' ? 'season' : 'practice');
  }

  const crumbs: { id: Step; value: string; caption: string }[] = [
    { id: 'club', value: club, caption: 'CLUB' },
    { id: 'team', value: team, caption: 'TEAM' },
    { id: 'season', value: season, caption: 'SEASON' },
    { id: 'practice', value: selectedPractice === 'all' ? 'All practices' : selectedPracticeName, caption: 'PRACTICE' },
  ];

  return (
    <main className="pc-step-page">
      <header className="pc-step-header">
        <div className="pc-step-brandmark">PC</div>
        <div className="pc-step-heading">
          <span className="pc-step-brand">PITCH CONTROL <i>·</i> TEAM SPACE</span>
          <h1>Practices</h1>
        </div>
        <button className="pc-step-add" onClick={() => setNotice('New practice setup is ready to begin.')}><Plus size={16} /> Add practice</button>
        <button className="pc-step-calendar" aria-label="Open practice calendar" onClick={() => setNotice('Calendar view is ready.')}><CalendarDays size={17} /></button>
      </header>

      <section className={`pc-step-trail-card ${activeStep === 'practice' ? 'is-open' : ''}`} aria-label="Club, team, season and practice selection">
        <div className="pc-step-trail-top">
          <div className="pc-step-trail" role="navigation" aria-label="Selection path">
            {crumbs.map((crumb, index) => (
              <div className={`pc-step-crumb-wrap ${activeStep === crumb.id ? 'active' : ''}`} key={crumb.id}>
                {index > 0 && <ChevronRight className="pc-step-chevron" size={16} />}
                <button className="pc-step-crumb" aria-current={activeStep === crumb.id ? 'step' : undefined} aria-expanded={activeStep === crumb.id && pickerOpen} onClick={() => {
                  if (activeStep === crumb.id && pickerOpen) setPickerOpen(false);
                  else { setActiveStep(crumb.id); setPickerOpen(true); }
                }}>
                  {index === 3 && <CalendarDays size={14} />}
                  <span className="pc-step-crumb-copy">
                    {index === 3 && <small>{crumb.caption}</small>}
                    <strong>{crumb.value}</strong>
                  </span>
                  {activeStep === crumb.id && <span className="pc-step-current-dot" />}
                </button>
              </div>
            ))}
          </div>
          <button className="pc-step-stats" aria-label="Open Stats" onClick={() => setNotice('Stats for Northstar U12 Blue · Fall 2026')}><BarChart3 size={17} /><span>Stats</span></button>
        </div>

        {pickerOpen && <div className="pc-step-picker">
          <div className="pc-step-picker-heading">
            <div className="pc-step-stepcount"><span>SELECTION PATH</span><b>04 <i>/</i> 04</b></div>
            <div className="pc-step-title-row">
              <div>
                <h2>{activeStep === 'practice' ? 'Choose a practice' : `Choose a ${activeStep}`}</h2>
                <p>{activeStep === 'practice' ? 'Your club, team and season stay in view while you choose a session.' : 'Choose here to continue along the same path.'}</p>
              </div>
              <button className="pc-step-close" aria-label="Close selection path" onClick={() => setPickerOpen(false)}><X size={17} /></button>
            </div>
          </div>

          <div className="pc-step-line" aria-hidden="true"><span /></div>
          {activeStep === 'practice' && (
            <div className="pc-step-current-context">
              <span className="pc-step-context-check"><Check size={12} /></span>
              <span><b>{club}</b><ChevronRight size={12} /><b>{team}</b><ChevronRight size={12} /><b>{season}</b></span>
              <small>CONFIRMED</small>
            </div>
          )}

          {activeStep === 'practice' && (
            <label className="pc-step-search">
              <Search size={15} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a practice" />
              <kbd>⌘ K</kbd>
            </label>
          )}
          <div className="pc-step-options" role="listbox" aria-label={`Choose ${activeStep}`}>
            {currentOptions.map((option, index) => {
              const selected = activeStep === 'practice' ? option.id === selectedPractice : option.title === (activeStep === 'club' ? 'Northstar Soccer Club' : activeStep === 'team' ? 'Northstar U12 Blue' : season);
              return (
                <button className={`pc-step-option ${selected ? 'selected' : ''}`} key={option.id} role="option" aria-selected={selected} onClick={() => choose(option.id, option.title)}>
                  <span className={`pc-step-option-index ${selected ? 'checked' : ''}`}>{selected ? <Check size={13} /> : String(index + 1).padStart(2, '0')}</span>
                  <span className="pc-step-option-copy">
                    <strong>{option.title}</strong>
                    <small>{option.detail}</small>
                  </span>
                  {selected ? <span className="pc-step-selected-label">SELECTED</span> : <ChevronRight size={15} className="pc-step-option-arrow" />}
                </button>
              );
            })}
            {currentOptions.length === 0 && <div className="pc-step-empty">No practices match “{query}”. Try another search.</div>}
          </div>
          <footer className="pc-step-picker-footer">
            <span><ClipboardList size={14} /> {activeStep === 'practice' ? 'Practice selection filters Sessions and Progress.' : 'Club → Team → Season → Practice'}</span>
            <button onClick={() => { setActiveStep('practice'); setQuery(''); setPickerOpen(false); }}>Done <span>↵</span></button>
          </footer>
        </div>}
      </section>

      {notice && <div className="pc-step-notice" role="status">{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}><X size={13} /></button></div>}

      <nav className="pc-step-tabs" aria-label="Practice sections">
        <button className="active"><ClipboardList size={15} /> Sessions <span>12</span></button>
        <button onClick={() => setNotice('Progress view selected.')}><BarChart3 size={15} /> Progress</button>
        <button className="pc-step-tab-note" onClick={() => setNotice('Showing practices for ' + selectedPracticeName)}><span>VIEWING</span>{selectedPracticeName}</button>
      </nav>
      <section className="pc-step-session-area">
        <div className="pc-step-session-title"><div><span>UP NEXT</span><h2>Practice sessions</h2></div><button onClick={() => setNotice('Session list sorted by date.')}><span>Newest first</span><ChevronRight size={14} /></button></div>
        <div className="pc-step-session-grid">
          {practices.slice(1, 5).map((practice, index) => (
            <article className="pc-step-session" key={practice.id}>
              <div className="pc-step-session-date"><span>{['MON','SAT','THU','WED'][index]}</span><b>{['30','28','26','25'][index]}</b><small>NOV</small></div>
              <div className="pc-step-session-info"><span>{practice.detail.split(' · ')[0]} · 2026</span><h3>{practice.title.split(' · ')[1]}</h3><small>{practice.detail.split(' · ').slice(1).join(' · ')}</small></div>
              <button aria-label={`Select ${practice.title}`} onClick={() => { setSelectedPractice(practice.id); setNotice(`Showing ${practice.title}.`); }}><ChevronRight size={17} /></button>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
