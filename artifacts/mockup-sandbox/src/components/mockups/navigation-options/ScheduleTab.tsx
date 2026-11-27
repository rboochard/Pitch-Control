import React from 'react';

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const paths: Record<string, React.ReactNode> = {
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.8.1 1.7 1.7 0 0 0-.9 1.5v.2h-3.4v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8-.1l-.2.1-1.7-2.9.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-.9h-.2v-3.4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.1-1.8l-.1-.2 2.9-1.7.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 .9-1.5v-.2h3.4v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.1l.2-.1 1.7 2.9-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5.9h.2v3.4h-.2a1.7 1.7 0 0 0-1.5 1z"/></>,
    match: <><path d="M4 5h16v14H4z"/><path d="M8 3v4m8-4v4M4 9h16"/><path d="m10 12 5 3m0-3-5 3"/></>,
    lineup: <><circle cx="8" cy="7" r="2.2"/><circle cx="16" cy="7" r="2.2"/><path d="M3.5 19v-2.2a4.5 4.5 0 0 1 9 0V19m-1 0v-2.2a4.5 4.5 0 0 1 9 0V19"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></>,
    team: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-1.5a6 6 0 0 1 12 0V20m1-9a3 3 0 1 0-1.6-5.5M18 14a4 4 0 0 1 3 4v2"/></>,
    chevron: <path d="m7 10 5 5 5-5"/>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    field: <><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="2.5"/></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

const days = [
  { n: 1 }, { n: 2 }, { n: 3 }, { n: 4 }, { n: 5 }, { n: 6 }, { n: 7 },
  { n: 8 }, { n: 9 }, { n: 10 }, { n: 11 }, { n: 12, event: 'practice' }, { n: 13 }, { n: 14 },
  { n: 15, event: 'match' }, { n: 16 }, { n: 17 }, { n: 18 }, { n: 19 }, { n: 20 }, { n: 21 },
  { n: 22 }, { n: 23 }, { n: 24 }, { n: 25 }, { n: 26 }, { n: 27 }, { n: 28 },
  { n: 29 }, { n: 30 }, { n: 1, faded: true }, { n: 2, faded: true }, { n: 3, faded: true }, { n: 4, faded: true }, { n: 5, faded: true },
] as const;

export function ScheduleTab() {
  return (
    <main className="min-h-screen w-full bg-[#dce5dc] px-4 py-6 flex items-center justify-center font-sans text-[#eaf2e9]">
      <div className="relative w-[390px] h-[844px] max-h-[calc(100dvh-32px)] min-h-[700px] overflow-hidden rounded-[34px] border-[7px] border-[#20352c] bg-[#0e1d17] shadow-[0_28px_90px_rgba(16,35,26,.28)] flex flex-col">
        <div className="h-8 shrink-0 px-5 flex items-center justify-between text-[11px] font-semibold tracking-wide text-[#e2eee4]">
          <span>9:41</span><div className="flex items-center gap-1.5"><span className="text-[10px]">●●●</span><span className="w-5 h-2.5 border border-[#dbe8dc] rounded-[3px] relative"><span className="absolute inset-y-[2px] left-[2px] right-[5px] bg-[#dbe8dc] rounded-[1px]"/></span></div>
        </div>
        <header className="px-5 pt-2 pb-4 border-b border-[#263b30]">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[9px] font-extrabold tracking-[.2em] text-[#8bc99c]">PITCH CONTROL</div>
              <h1 className="mt-0.5 text-[27px] leading-none tracking-[-.04em] font-bold">Schedule</h1>
            </div>
            <button aria-label="Settings" className="h-10 w-10 rounded-xl text-[#afc2b3] flex items-center justify-center hover:bg-[#21362a]"><Icon name="settings" size={20}/></button>
          </div>
          <button className="mt-4 flex items-center gap-2 rounded-xl border border-[#395344] bg-[#1b3024] px-3 py-2 text-[12px] font-semibold text-[#dfe9df] shadow-inner">
            <span className="h-2 w-2 rounded-full bg-[#8dcba0]"/> NSC <span className="text-[#668072]">·</span> N12B <span className="text-[#668072]">·</span> Fall 2026 <Icon name="chevron" size={14}/>
          </button>
        </header>

        <section className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-3">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[10px] uppercase tracking-[.16em] font-bold text-[#789384]">Your coaching workspace</div>
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#9db2a2]"><span className="w-1.5 h-1.5 rounded-full bg-[#88c99c]"/>Shared team context</div>
          </div>
          <div className="grid grid-cols-3 rounded-[13px] border border-[#31483a] bg-[#15271d] p-1 gap-1">
            {['Calendar', 'Sessions', 'Progress'].map((item, i) => <button key={item} className={`rounded-[9px] py-2.5 text-[12px] font-bold ${i === 0 ? 'bg-[#8acb9d] text-[#10251a] shadow-sm' : 'text-[#a7b9aa]'}`}>{item}</button>)}
          </div>

          <div className="mt-4 rounded-[18px] border border-[#304739] bg-[#14261c] p-4 shadow-[0_8px_24px_rgba(4,14,8,.15)]">
            <div className="flex items-center justify-between">
              <div><div className="text-[10px] uppercase tracking-[.15em] font-bold text-[#789384]">Combined calendar</div><h2 className="mt-1 text-[19px] leading-tight font-bold tracking-[-.025em]">November <span className="text-[#8acb9d]">2026</span></h2></div>
              <div className="flex gap-1"><button className="h-8 w-8 rounded-lg border border-[#344a3b] text-[#b1c2b4] text-lg leading-none">‹</button><button className="h-8 w-8 rounded-lg border border-[#344a3b] text-[#b1c2b4] text-lg leading-none">›</button></div>
            </div>
            <div className="grid grid-cols-7 mt-4 mb-1 text-center text-[9px] font-bold uppercase tracking-wider text-[#769082]">{['S','M','T','W','T','F','S'].map((d,i)=><span key={i}>{d}</span>)}</div>
            <div className="grid grid-cols-7 gap-y-1 text-center">
              {days.map((day,i)=><div key={i} className="h-[32px] flex flex-col items-center justify-center relative">
                <span className={`h-[25px] w-[25px] rounded-full flex items-center justify-center text-[11px] font-semibold ${day.n === 12 ? 'bg-[#8acb9d] text-[#11251a]' : day.n === 15 ? 'ring-1 ring-[#dfaa64] text-[#f1f3e9]' : 'faded' in day && day.faded ? 'text-[#4b6355]' : 'text-[#d9e5da]'}`}>{day.n}</span>
                {'event' in day && day.event && <span className={`absolute bottom-0.5 h-1 w-1 rounded-full ${day.event === 'match' ? 'bg-[#e8b66d]' : 'bg-[#8acb9d]'}`}/>}
              </div>)}
            </div>
            <div className="mt-3 pt-3 border-t border-[#2a4032] flex items-center gap-4 text-[10px] font-medium text-[#96aa9a]"><span className="flex items-center gap-1.5"><i className="w-1.5 h-1.5 rounded-full bg-[#8acb9d]"/>Practice</span><span className="flex items-center gap-1.5"><i className="w-1.5 h-1.5 rounded-full bg-[#e8b66d]"/>Match</span><span className="ml-auto text-[#698272]">All events</span></div>
          </div>

          <div className="mt-5 flex items-end justify-between px-0.5">
            <div><div className="text-[10px] uppercase tracking-[.15em] font-bold text-[#789384]">Up next</div><h3 className="mt-1 text-[17px] font-bold">This week</h3></div>
            <button className="text-[11px] font-bold text-[#8acb9d] flex items-center gap-1">Full agenda <Icon name="arrow" size={13}/></button>
          </div>
          <div className="mt-3 space-y-2">
            <article className="flex items-center gap-3 rounded-[15px] border border-[#304739] bg-[#172a20] p-3.5">
              <div className="w-11 shrink-0 text-center border-r border-[#344a3a] pr-2"><div className="text-[9px] font-extrabold tracking-widest text-[#83bd91]">THU</div><div className="text-[20px] leading-6 font-bold">12</div></div>
              <div className="flex-1 min-w-0"><div className="text-[9px] uppercase tracking-widest font-bold text-[#8acb9d]">Practice · 5:30 PM</div><div className="mt-1 text-[13px] font-bold truncate">Passing &amp; first touch</div><div className="mt-0.5 text-[10px] text-[#91a696]">Northside Turf · 14 players</div></div>
              <div className="h-9 w-9 rounded-xl bg-[#233b2b] text-[#96d0a5] flex items-center justify-center"><Icon name="field" size={17}/></div>
            </article>
            <article className="flex items-center gap-3 rounded-[15px] border border-[#54462f] bg-[#29271d] p-3.5">
              <div className="w-11 shrink-0 text-center border-r border-[#594a32] pr-2"><div className="text-[9px] font-extrabold tracking-widest text-[#e7b66d]">SUN</div><div className="text-[20px] leading-6 font-bold">15</div></div>
              <div className="flex-1 min-w-0"><div className="text-[9px] uppercase tracking-widest font-bold text-[#e7b66d]">Match · 10:00 AM</div><div className="mt-1 text-[13px] font-bold truncate">vs. River City FC</div><div className="mt-0.5 text-[10px] text-[#b8ac92]">Away · Cedar Park #2</div></div>
              <div className="h-9 w-9 rounded-xl bg-[#443a26] text-[#edbd76] flex items-center justify-center"><Icon name="match" size={17}/></div>
            </article>
          </div>
          <div className="mt-4 rounded-xl border border-dashed border-[#344b3b] bg-[#122219] px-3 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2"><span className="h-6 w-6 rounded-lg bg-[#20382a] text-[#89c99a] flex items-center justify-center"><Icon name="calendar" size={13}/></span><span className="text-[10px] text-[#9db1a0]">Sessions and Progress live here too</span></div><Icon name="chevron" size={14}/>
          </div>
        </section>

        <nav className="shrink-0 border-t border-[#2b4033] bg-[#13241a] px-2 pt-2 pb-3 grid grid-cols-4">
          {[['Matches','match'],['Lineup','lineup'],['Schedule','calendar'],['Team','team']].map(([label,icon],i)=><button key={label} className={`flex flex-col items-center justify-center gap-1 py-1.5 min-h-[52px] ${i===2?'text-[#91d1a3]':'text-[#82988a]'}`}>
            <span className={`${i===2?'bg-[#233b2b]':''} rounded-xl w-11 h-7 flex items-center justify-center`}><Icon name={icon} size={19}/></span><span className={`text-[10px] ${i===2?'font-extrabold':'font-semibold'}`}>{label}</span>
          </button>)}
        </nav>
      </div>
    </main>
  );
}
