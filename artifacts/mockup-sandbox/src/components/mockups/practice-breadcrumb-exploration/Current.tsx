import { BarChart3, CalendarDays, ChevronRight, ClipboardList, X } from 'lucide-react';
import './_group.css';
import './Current.css';

const practices = [
  ['11/30/2026 · Season Wrap-Up Skills Circuit', '5:30 PM · 14 players · attendance not marked · 1 drill'],
  ['11/28/2026 · Weekend Team Scrimmage', '10:00 AM · 14 players · attendance not marked · 1 drill'],
  ['11/26/2026 · Small-Sided Play & Review', '5:30 PM · 12 present · 1 absent · 1 excused · 2 drills'],
];

export function Current() {
  return (
    <main className="practice-current-screen">
      <header className="practice-current-header">
        <div>
          <span className="practice-brand">PITCH CONTROL</span>
          <h1>Practices <span>⌄</span></h1>
        </div>
        <button className="practice-add"><span>＋</span> Add practice</button>
        <button className="practice-calendar" aria-label="Open calendar"><CalendarDays size={18} /></button>
      </header>

      <div className="practice-context-path">
        <span>NSC</span><ChevronRight size={14} /><span>N12B</span><ChevronRight size={14} />
        <span>Fall 2026</span><ChevronRight size={14} /><strong>All practices</strong>
        <button className="practice-stats" aria-label="Open Stats"><BarChart3 size={16} /></button>
      </div>

      <div className="practice-subnav"><span>☷ &nbsp; Sessions</span><span>↗ &nbsp; Progress</span></div>
      <section className="practice-list">
        {practices.map(([title, detail]) => (
          <article key={title}><strong>{title}</strong><small>{detail}</small></article>
        ))}
      </section>

      <div className="practice-current-scrim" />
      <section className="practice-current-modal" role="dialog" aria-label="Current separate practice picker">
        <header className="practice-modal-heading">
          <div><h2>Select a practice</h2><p>Filter Sessions and Progress.</p></div>
          <button aria-label="Close"><X size={18} /></button>
        </header>
        <div className="practice-current-choices">
          <article className="practice-choice selected">
            <div><strong>All practices</strong><small>Show every practice in Sessions and Progress</small></div>
            <span className="practice-check">✓</span>
          </article>
          {practices.map(([title, detail]) => (
            <article className="practice-choice" key={title}>
              <div><strong>{title}</strong><small>{detail}</small></div>
            </article>
          ))}
        </div>
        <div className="practice-current-note"><ClipboardList size={14} /> This picker is separate from Club → Team → Season.</div>
      </section>
    </main>
  );
}
