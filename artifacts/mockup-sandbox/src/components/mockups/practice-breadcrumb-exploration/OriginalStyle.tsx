import { useState } from 'react';
import { BarChart3, CalendarDays, Check, ChevronRight, Plus, X } from 'lucide-react';
import './_group.css';
import './OriginalStyle.css';

const practiceOptions = [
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
  {
    id: 'nov-25',
    title: '11/25/2026 · Finishing & Goalkeeper Reactions',
    detail: '5:30 PM · 12 present · 1 absent · 1 excused · 2 drills',
  },
];

const breadcrumbItems = [
  { id: 'club', label: 'NSC', value: 'Northstar Soccer Club' },
  { id: 'team', label: 'N12B', value: 'Northstar U12 Blue' },
  { id: 'season', label: 'Fall 2026', value: 'Fall 2026' },
];

function BreadcrumbTrail({
  practiceLabel,
  onPracticePress,
  onStatsPress,
}: {
  practiceLabel: string;
  onPracticePress: () => void;
  onStatsPress?: () => void;
}) {
  return (
    <div className="old-context-row">
      <div className="old-breadcrumb-bar" aria-label="Selected club, team, season, and practice">
        {breadcrumbItems.map((item, index) => (
          <div className="old-breadcrumb-piece" key={item.id}>
            {index > 0 ? <ChevronRight className="old-breadcrumb-separator" size={13} aria-hidden="true" /> : null}
            <button className="old-breadcrumb-segment" aria-label={`Choose ${item.value}`}>
              {item.label}
            </button>
          </div>
        ))}
        <ChevronRight className="old-breadcrumb-separator" size={13} aria-hidden="true" />
        <button className="old-breadcrumb-segment old-breadcrumb-current" onClick={onPracticePress}>
          {practiceLabel}
        </button>
      </div>
      {onStatsPress ? (
        <button className="old-stats-button" aria-label="Open Stats" onClick={onStatsPress}>
          <BarChart3 size={16} />
        </button>
      ) : null}
    </div>
  );
}

function PickerStepProgress({ practiceLabel }: { practiceLabel: string }) {
  const steps = [
    { label: 'Northstar SC', fullLabel: 'Northstar Soccer Club', complete: true },
    { label: 'U12 Blue', fullLabel: 'Northstar U12 Blue', complete: true },
    { label: 'Fall 2026', fullLabel: 'Fall 2026', complete: true },
    { label: practiceLabel, fullLabel: practiceLabel, active: true },
  ];

  return (
    <div
      className="old-step-progress"
      aria-label={`Selected club: Northstar Soccer Club; selected team: Northstar U12 Blue; selected season: Fall 2026; selected practice: ${steps[3].fullLabel}`}
    >
      {steps.map((step, index) => (
        <div className="old-step-group" key={`${step.fullLabel}-${index}`}>
          <div className={`old-step${step.complete ? ' complete' : ''}${step.active ? ' active' : ''}`}>
            <span className="old-step-marker">
              {step.complete ? <Check size={12} strokeWidth={3} /> : null}
            </span>
            <span className="old-step-label" title={step.fullLabel}>{step.label}</span>
          </div>
          {index < steps.length - 1 ? <span className="old-step-connector" /> : null}
        </div>
      ))}
    </div>
  );
}

export function OriginalStyle() {
  const [selectedPractice, setSelectedPractice] = useState('all');
  const [open, setOpen] = useState(true);
  const selected = practiceOptions.find(option => option.id === selectedPractice) ?? practiceOptions[0];

  return (
    <main className="old-style-screen">
      <header className="old-page-header">
        <div>
          <span className="old-brand">PITCH CONTROL</span>
          <h1>Practices <span>⌄</span></h1>
        </div>
        <div className="old-header-actions">
          <button className="old-add-button"><Plus size={16} /> Add practice</button>
          <button className="old-calendar-button" aria-label="Open calendar"><CalendarDays size={17} /></button>
        </div>
      </header>

      <BreadcrumbTrail practiceLabel={selected.title === 'All practices' ? 'All practices' : selected.title} onPracticePress={() => setOpen(true)} onStatsPress={() => {}} />

      <div className="old-page-tabs">
        <button className="old-page-tab active">☷ &nbsp; Sessions <span>⌃</span></button>
        <button className="old-page-tab">↗ &nbsp; Progress <span>⌄</span></button>
      </div>

      <section className="old-practice-cards" aria-hidden="true">
        {practiceOptions.slice(1).map(option => (
          <article className="old-practice-card" key={option.id}>
            <strong>{option.title}</strong>
            <small>{option.detail}</small>
            <span>›</span>
          </article>
        ))}
      </section>

      {open ? (
        <div className="old-dialog-overlay">
          <section className="old-practice-dialog" role="dialog" aria-label="Select a practice">
            <header className="old-dialog-header">
              <div>
                <span className="old-step-eyebrow">TEAM &amp; PRACTICE · STEP 4 OF 4</span>
                <h2>Choose a practice</h2>
                <p>Filter Sessions and Progress.</p>
              </div>
              <button aria-label="Close practice selector" onClick={() => setOpen(false)}>
                <X size={20} />
              </button>
            </header>

            <PickerStepProgress practiceLabel={selected.title} />
            <p className="old-step-hint">Choose a practice for Northstar U12 Blue · Fall 2026.</p>

            <div className="old-choice-list">
              {practiceOptions.map(option => (
                <button
                  key={option.id}
                  className={`old-practice-choice${selectedPractice === option.id ? ' selected' : ''}`}
                  aria-pressed={selectedPractice === option.id}
                  onClick={() => setSelectedPractice(option.id)}
                >
                  <span className="old-choice-copy">
                    <strong>{option.title}</strong>
                    <small>{option.detail}</small>
                  </span>
                  {selectedPractice === option.id ? <span className="old-choice-check">✓</span> : null}
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
