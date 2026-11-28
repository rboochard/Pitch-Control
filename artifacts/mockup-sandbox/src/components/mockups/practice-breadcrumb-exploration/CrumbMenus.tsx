import { useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock3,
  MapPin,
  Plus,
  X,
} from 'lucide-react';
import './_group.css';
import './CrumbMenus.css';

type CrumbId = 'club' | 'team' | 'season' | 'practice';

const practices = [
  { id: 'all', title: 'All practices', detail: 'Show every practice in Sessions and Progress', date: 'All dates', time: '', attendance: '', drills: '' },
  { id: 'nov30', title: 'Season Wrap-Up Skills Circuit', detail: '14 players · attendance not marked · 1 drill', date: '11/30/2026', time: '5:30 PM', attendance: '14 players · attendance not marked', drills: '1 drill' },
  { id: 'nov28', title: 'Weekend Team Scrimmage', detail: '14 players · attendance not marked · 1 drill', date: '11/28/2026', time: '10:00 AM', attendance: '14 players · attendance not marked', drills: '1 drill' },
  { id: 'nov26', title: 'Small-Sided Play & Review', detail: '12 present · 1 absent · 1 excused · 2 drills', date: '11/26/2026', time: '5:30 PM', attendance: '12 present · 1 absent · 1 excused', drills: '2 drills' },
  { id: 'nov25', title: 'Finishing & Goalkeeper Reactions', detail: '12 present · 1 absent · 1 excused · 2 drills', date: '11/25/2026', time: '5:30 PM', attendance: '12 present · 1 absent · 1 excused', drills: '2 drills' },
  { id: 'nov23', title: 'Recovery & Ball Mastery', detail: '12 present · 1 absent · 1 excused · 2 drills', date: '11/23/2026', time: '5:30 PM', attendance: '12 present · 1 absent · 1 excused', drills: '2 drills' },
  { id: 'nov18', title: 'Pressing Triggers & Counterattack', detail: '13 present · 0 absent · 1 excused · 2 drills', date: '11/18/2026', time: '5:30 PM', attendance: '13 present · 0 absent · 1 excused', drills: '2 drills' },
];

const options: Record<CrumbId, string[]> = {
  club: ['Northstar Soccer Club', 'Harbor City SC'],
  team: ['Northstar U12 Blue', 'Northstar U12 Green'],
  season: ['Fall 2026', 'Fall 2025', 'Spring 2025', 'Fall 2024'],
  practice: practices.map(({ title, date }) => date === 'All dates' ? title : `${date} · ${title}`),
};

const defaults: Record<CrumbId, string> = {
  club: 'NSC',
  team: 'N12B',
  season: 'Fall 2026',
  practice: 'All practices',
};

function shortValue(id: CrumbId, value: string) {
  if (id === 'club' && value === 'Northstar Soccer Club') return 'NSC';
  if (id === 'club' && value === 'Harbor City SC') return 'HCSC';
  if (id === 'team' && value === 'Northstar U12 Blue') return 'N12B';
  if (id === 'team' && value === 'Northstar U12 Green') return 'N12G';
  return value;
}

export function CrumbMenus() {
  const [selection, setSelection] = useState<Record<CrumbId, string>>(defaults);
  const [open, setOpen] = useState<CrumbId | null>('practice');
  const [activeTab, setActiveTab] = useState<'Sessions' | 'Progress'>('Sessions');
  const activePractice = practices.find(({ title, date }) =>
    selection.practice === (date === 'All dates' ? title : `${date} · ${title}`),
  ) ?? practices[0];

  const choose = (id: CrumbId, value: string) => {
    setSelection((current) => {
      const next = { ...current, [id]: shortValue(id, value) };
      if (id === 'club') next.team = value === 'Harbor City SC' ? 'N12G' : 'N12B';
      return next;
    });
    setOpen(null);
  };

  const crumbs: { id: CrumbId; text: string }[] = [
    { id: 'club', text: selection.club },
    { id: 'team', text: selection.team },
    { id: 'season', text: selection.season },
    { id: 'practice', text: selection.practice },
  ];

  return (
    <main className="crumb-menus">
      <header className="cm-header">
        <div className="cm-title-wrap">
          <span className="cm-brand">PITCH CONTROL</span>
          <h1>Practices</h1>
          <p>Plan the work. Keep the season moving.</p>
        </div>
        <div className="cm-header-actions">
          <button className="cm-add"><Plus size={16} /> Add practice</button>
          <button className="cm-icon-button" aria-label="Open calendar"><CalendarDays size={17} /></button>
        </div>
      </header>

      <div className="cm-path-row">
        <nav className="cm-trail" aria-label="Club, team, season, and practice selection">
          {crumbs.map((crumb, index) => (
            <div className={`cm-crumb cm-crumb-${crumb.id}`} key={crumb.id}>
              {index > 0 && <ChevronRight className="cm-separator" size={15} aria-hidden="true" />}
              <button
                className={`cm-crumb-button${crumb.id === 'practice' ? ' is-current' : ''}${open === crumb.id ? ' is-open' : ''}`}
                aria-expanded={open === crumb.id}
                aria-label={`Choose ${crumb.id}. Current: ${crumb.text}`}
                onClick={() => setOpen((current) => current === crumb.id ? null : crumb.id)}
              >
                <span>{crumb.text}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
            </div>
          ))}
        </nav>
        <button className="cm-stats" aria-label="Open Stats"><BarChart3 size={17} /><span>Stats</span></button>
      </div>

      <div className="cm-page-caption">
        <span className="cm-caption-dot" />
        <span>Practice is part of the same selection path</span>
        <span className="cm-caption-rule" />
        <span className="cm-season-label">{selection.season} season</span>
      </div>

      {open && (
        <div className={`cm-menu cm-menu-${open}`} role="dialog" aria-label={`Choose ${open}`}>
          <div className="cm-menu-top">
            <div>
              <span className="cm-menu-eyebrow">SELECTION PATH</span>
              <h2>{open === 'practice' ? 'Choose a practice' : `Choose ${open}`}</h2>
            </div>
            <button className="cm-menu-close" onClick={() => setOpen(null)} aria-label="Close choices"><X size={17} /></button>
          </div>
          <div className="cm-menu-path" aria-label="Current selections">
            {crumbs.map((crumb, index) => (
              <span className={crumb.id === open ? 'cm-mini-current' : ''} key={crumb.id}>
                {index > 0 && <ChevronRight size={12} />}
                {crumb.text}
              </span>
            ))}
          </div>
          <div className="cm-menu-hint">
            {open === 'practice' ? 'Choose a session or keep the full season in view.' : 'Change this part of your path without leaving Practices.'}
          </div>
          <div className={`cm-options${open === 'practice' ? ' cm-options-practice' : ''}`}>
            {options[open].map((choice) => {
              const selected = shortValue(open, choice) === selection[open] ||
                (open === 'practice' && choice === selection.practice);
              const practice = open === 'practice'
                ? practices.find(({ title, date }) => choice === (date === 'All dates' ? title : `${date} · ${title}`))
                : undefined;
              return (
                <button
                  key={choice}
                  className={`cm-option${selected ? ' selected' : ''}`}
                  onClick={() => choose(open, choice)}
                  aria-pressed={selected}
                >
                  <span className="cm-option-copy">
                    <strong>{practice?.title ?? choice}</strong>
                    {practice?.date !== 'All dates' && practice && (
                      <small><Clock3 size={12} /> {practice.date} · {practice.time} <span className="cm-option-meta">{practice.attendance}</span></small>
                    )}
                    {practice?.date === 'All dates' && <small>{practice.detail}</small>}
                    {open !== 'practice' && <small>{open === 'club' ? 'Club context' : open === 'team' ? 'U12 · 2014 age group' : '14 players · 4-3-3 · Flat'}</small>}
                  </span>
                  {selected ? <Check size={17} className="cm-option-check" /> : null}
                </button>
              );
            })}
          </div>
          <div className="cm-menu-footer"><ClipboardList size={14} /> Selections stay in one shared journey</div>
        </div>
      )}

      <section className="cm-workspace">
        <div className="cm-tabs">
          {(['Sessions', 'Progress'] as const).map((tab) => (
            <button key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => setActiveTab(tab)}>
              {tab === 'Sessions' ? <ClipboardList size={15} /> : <BarChart3 size={15} />}
              {tab}
            </button>
          ))}
          <div className="cm-session-count">{activeTab === 'Sessions' ? '6 sessions' : '3 progress checks'}</div>
        </div>
        <div className="cm-filter-summary">
          <div className="cm-summary-icon"><CalendarDays size={17} /></div>
          <div><strong>{activePractice.title}</strong><span>{activePractice.date === 'All dates' ? 'Showing the full season · Fall 2026' : `${activePractice.date} · ${activePractice.time} · ${activePractice.drills}`}</span></div>
          <span className="cm-filter-tag">{activePractice.date === 'All dates' ? 'SEASON VIEW' : 'FILTERED SESSION'}</span>
        </div>
        <div className="cm-session-grid">
          {practices.slice(1, 4).map((item) => (
            <article className="cm-session-card" key={item.id}>
              <div className="cm-card-top"><span>{item.date}</span><button aria-label={`Open ${item.title}`}><ChevronRight size={16} /></button></div>
              <h3>{item.title}</h3>
              <p><Clock3 size={13} /> {item.time}<span className="cm-card-divider" />{item.drills}</p>
              <div className="cm-card-bottom"><span><MapPin size={12} /> Northstar Field 2</span><span>{item.attendance.split(' · ').slice(0, 2).join(' · ')}</span></div>
            </article>
          ))}
        </div>
      </section>
      <div className="cm-mobile-callout"><span>Current filter</span><strong>{selection.practice}</strong></div>
    </main>
  );
}
