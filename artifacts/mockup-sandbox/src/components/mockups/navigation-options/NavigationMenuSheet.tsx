import React, { useState } from "react";

type IconName = "calendar" | "settings" | "chevron" | "team" | "shirt" | "users" | "match" | "practice" | "clock" | "pin" | "close" | "overview";
type EventKind = "Match" | "Practice";
type CalendarMode = "month" | "week";
type EventFilter = "all" | "match" | "practice";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  const paths: Record<IconName, React.ReactNode> = {
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="m9 15 2 2 4-4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z" /></>,
    chevron: <path d="m7 10 5 5 5-5" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    team: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
    shirt: <><path d="m8 4 4 2 4-2 5 3-2 4-3-1v10H8V10l-3 1-2-4 5-3Z" /><path d="M9 4.5c.2 2 1.2 3 3 3s2.8-1 3-3" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2" /></>,
    match: <><path d="M4 5h16v14H4z" /><path d="M12 5v14M4 12h16" /><circle cx="12" cy="12" r="2.5" /></>,
    practice: <><path d="m8 3 2 2-5 5-2-2zM14 9l7 7-3 3-7-7M9 10l5 5M4 20l5-5" /><path d="m16 4 4 4" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    overview: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="5" rx="2" /><rect x="13" y="10" width="8" height="11" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

const events: { day: number; weekday: string; kind: EventKind; time: string; title: string; detail: string }[] = [
  { day: 26, weekday: "Thu", kind: "Practice", time: "5:30 PM", title: "Small-Sided Play & Review", detail: "Northside Turf · 14 players" },
  { day: 28, weekday: "Sat", kind: "Match", time: "10:00 AM", title: "vs. East Ridge FC", detail: "Home · Cedar Park #2" },
  { day: 30, weekday: "Mon", kind: "Practice", time: "5:30 PM", title: "Season Wrap-Up Skills Circuit", detail: "Northside Turf · 14 players" },
];

function EventRow({ event }: { event: (typeof events)[number] }) {
  const isMatch = event.kind === "Match";
  return (
    <article className={`flex items-center gap-3 rounded-[15px] border p-3.5 ${isMatch ? "border-[#584a32] bg-[#28251c]" : "border-[#304739] bg-[#172a20]"}`}>
      <div className={`w-11 shrink-0 border-r pr-2 text-center ${isMatch ? "border-[#594a32]" : "border-[#344a3a]"}`}>
        <div className={`text-[9px] font-extrabold tracking-widest ${isMatch ? "text-[#e7b66d]" : "text-[#83bd91]"}`}>{event.weekday}</div>
        <div className="text-[20px] leading-6 font-bold">{event.day}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className={`text-[9px] uppercase tracking-widest font-bold ${isMatch ? "text-[#e7b66d]" : "text-[#8acb9d]"}`}>{event.kind} · {event.time}</div>
        <div className="mt-1 truncate text-[13px] font-bold">{event.title}</div>
        <div className="mt-0.5 truncate text-[10px] text-[#91a696]">{event.detail}</div>
      </div>
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${isMatch ? "bg-[#443a26] text-[#edbd76]" : "bg-[#233b2b] text-[#96d0a5]"}`}>
        <Icon name={isMatch ? "match" : "practice"} size={17} />
      </div>
    </article>
  );
}

const destinations: { label: string; icon: IconName }[] = [
  { label: "Matches", icon: "match" },
  { label: "Lineup", icon: "shirt" },
  { label: "Practices", icon: "practice" },
];
const teamPages: { label: string; icon: IconName }[] = [
  { label: "Overview", icon: "overview" },
  { label: "Roster", icon: "users" },
  { label: "Stats", icon: "match" },
];

export function NavigationMenuSheet() {
  const [mode, setMode] = useState<CalendarMode>("month");
  const [filter, setFilter] = useState<EventFilter>("all");
  const [selectedDay, setSelectedDay] = useState(28);
  const [menuOpen, setMenuOpen] = useState(() => new URLSearchParams(window.location.search).get("menu") === "open");
  const [previewSelection, setPreviewSelection] = useState("Calendar");
  const visibleEvents = events.filter((event) => filter === "all" || event.kind.toLowerCase() === filter);
  const selectedEvents = visibleEvents.filter((event) => event.day === selectedDay);
  const weekEvents = visibleEvents.filter((event) => event.day >= 23 && event.day <= 29);
  const monthDays = Array.from({ length: 35 }, (_, index) => ({ day: index < 30 ? index + 1 : index - 29, outsideMonth: index >= 30 }));

  const chooseDestination = (label: string) => {
    setPreviewSelection(label);
    setMenuOpen(false);
  };

  return (
    <main className="min-h-[100dvh] w-full bg-[#dce5dc] p-0 text-[#eff4ed]">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap" rel="stylesheet" />
      <div className="relative mx-auto flex h-[100dvh] min-h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden border-x border-[#1d3025] bg-[#0b1912] shadow-[0_24px_90px_rgba(0,0,0,.45)]" style={{ fontFamily: "'DM Sans', sans-serif" }}>
        <div className="flex h-8 shrink-0 items-center justify-between px-5 text-[11px] font-semibold tracking-wide text-[#b2beb5]">
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-sm border border-[#b2beb5]"><span className="block h-full w-2/3 bg-[#b2beb5]" /></span>
            <span className="text-[10px]">LTE</span>
            <span className="h-[9px] w-[17px] rounded-[3px] border border-[#b2beb5] p-[1px]"><span className="block h-full w-[72%] rounded-[1px] bg-[#b2beb5]" /></span>
          </div>
        </div>

        <header className="shrink-0 px-5 pb-4 pt-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.23em] text-[#8acb9c]">Pitch Control</p>
              <button onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-expanded={menuOpen} aria-label="Open navigation menu" className="mt-0.5 flex items-center gap-1.5 text-left text-[#f2f6ef]">
                <span className="text-[27px] font-extrabold leading-none tracking-[-.045em]" style={{ fontFamily: "'Manrope', sans-serif" }}>{previewSelection}</span>
                <Icon name="chevron" size={17} />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button className="grid h-10 w-10 place-items-center rounded-xl bg-[#a6d8af] text-[#102218]" aria-label="Calendar, current page"><Icon name="calendar" size={19} /></button>
              <button className="grid h-10 w-10 place-items-center rounded-xl text-[#adc0b2]" aria-label="Settings"><Icon name="settings" size={21} /></button>
            </div>
          </div>
          <button className="mt-4 flex h-[44px] w-full items-center gap-2 rounded-[14px] border border-[#32483a] bg-[#14271c] px-3.5 text-left text-[12px] font-bold text-[#f0f5ef] shadow-inner" aria-label="Select team and season">
            <Icon name="team" size={16} />
            <span className="min-w-0 flex-1 truncate">NSC · Northstar U12 Blue · Fall 2026</span>
            <Icon name="chevron" size={15} />
          </button>
        </header>

        <section className="flex-1 overflow-y-auto px-4 pb-5 pt-1">
          <div className="mb-3 flex items-end justify-between px-1">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#82978a]">Games + practices</p>
              <p className="mt-1 text-[13px] font-semibold text-[#c7d4c9]">One team schedule</p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#9db2a2]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8acb9d]" />Practice
              <span className="ml-1 h-1.5 w-1.5 rounded-full bg-[#e7b66d]" />Match
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-[13px] border border-[#31483a] bg-[#15271d] p-1">
            {(["month", "week"] as const).map((view) => (
              <button key={view} onClick={() => setMode(view)} aria-pressed={mode === view} className={`rounded-[9px] py-2.5 text-[12px] font-bold capitalize transition-colors ${mode === view ? "bg-[#8acb9d] text-[#10251a] shadow-sm" : "text-[#a7b9aa]"}`}>{view}</button>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            {([["all", "All"], ["match", "Games"], ["practice", "Practices"]] as const).map(([value, label]) => (
              <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value} className={`rounded-full border px-3 py-1.5 text-[10px] font-bold transition-colors ${filter === value ? "border-[#47704f] bg-[#203a29] text-[#b9e1c0]" : "border-[#2b4033] text-[#97a99c]"}`}>{label}</button>
            ))}
          </div>

          {mode === "month" ? (
            <>
              <div className="mt-3 rounded-[18px] border border-[#304739] bg-[#14261c] p-3.5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#789384]">Month view</p>
                    <h2 className="mt-0.5 text-[18px] font-extrabold tracking-[-.025em]">November <span className="text-[#8acb9d]">2026</span></h2>
                  </div>
                  <div className="flex gap-1">
                    <button className="grid h-8 w-8 place-items-center rounded-lg border border-[#344a3b] text-[#b1c2b4]" aria-label="Previous month">‹</button>
                    <button className="grid h-8 w-8 place-items-center rounded-lg border border-[#344a3b] text-[#b1c2b4]" aria-label="Next month">›</button>
                  </div>
                </div>
                <div className="mb-1 grid grid-cols-7 text-center text-[9px] font-bold uppercase tracking-wider text-[#769082]">{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {monthDays.map(({ day, outsideMonth }, index) => {
                    const dayEvents = events.filter((event) => !outsideMonth && event.day === day && (filter === "all" || event.kind.toLowerCase() === filter));
                    return <button key={`${day}-${outsideMonth ? "next" : "current"}`} onClick={() => !outsideMonth && setSelectedDay(day)} aria-label={outsideMonth ? `December ${day}` : `November ${day}${dayEvents.length ? `, ${dayEvents.map((event) => event.kind).join(" and ")}` : ""}`} className="flex h-[34px] flex-col items-center justify-center">
                      <span className={`flex h-[25px] w-[25px] items-center justify-center rounded-full text-[11px] font-semibold ${selectedDay === day && !outsideMonth ? "bg-[#8acb9d] text-[#11251a]" : outsideMonth ? "text-[#4b6355]" : "text-[#d9e5da]"}`}>{day}</span>
                      <span className="flex h-1 items-center gap-0.5">{dayEvents.slice(0, 2).map((event) => <i key={event.kind} className={`h-1 w-1 rounded-full ${event.kind === "Match" ? "bg-[#e7b66d]" : "bg-[#8acb9d]"}`} />)}</span>
                    </button>;
                  })}
                </div>
              </div>
              <div className="mt-4">
                <div className="mb-2 flex items-end justify-between px-1">
                  <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#82978a]">Selected day</p><h3 className="mt-0.5 text-[15px] font-bold">November {selectedDay}</h3></div>
                  <span className="text-[10px] font-semibold text-[#8fa396]">{selectedEvents.length} {selectedEvents.length === 1 ? "event" : "events"}</span>
                </div>
                <div className="space-y-2">{selectedEvents.length ? selectedEvents.map((event) => <EventRow key={`${event.kind}-${event.day}`} event={event} />) : <div className="rounded-[14px] border border-dashed border-[#344b3b] px-3 py-4 text-center text-[11px] text-[#9db1a0]">No {filter === "all" ? "" : `${filter === "match" ? "game" : "practice"} `}events on this day.</div>}</div>
              </div>
              <div className="mt-4 border-t border-[#23392b] pt-3">
                <div className="mb-2 flex items-end justify-between px-1">
                  <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#82978a]">Coming up</p><h3 className="mt-0.5 text-[15px] font-bold">Next team events</h3></div>
                  <span className="text-[10px] font-semibold text-[#8fa396]">November</span>
                </div>
                <div className="space-y-2">{events.filter((event) => event.day !== selectedDay && (filter === "all" || event.kind.toLowerCase() === filter)).map((event) => <EventRow key={`upcoming-${event.kind}-${event.day}`} event={event} />)}</div>
              </div>
            </>
          ) : (
            <div className="mt-3">
              <div className="mb-3 flex items-end justify-between px-1">
                <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#82978a]">Week view</p><h2 className="mt-0.5 text-[18px] font-extrabold tracking-[-.025em]">November 23–29</h2></div>
                <div className="flex gap-1"><button className="grid h-8 w-8 place-items-center rounded-lg border border-[#344a3b] text-[#b1c2b4]" aria-label="Previous week">‹</button><button className="grid h-8 w-8 place-items-center rounded-lg border border-[#344a3b] text-[#b1c2b4]" aria-label="Next week">›</button></div>
              </div>
              <div className="grid grid-cols-7 gap-1 rounded-[15px] border border-[#304739] bg-[#14261c] p-2">
                {[{ day: 23, name: "M" }, { day: 24, name: "T" }, { day: 25, name: "W" }, { day: 26, name: "T" }, { day: 27, name: "F" }, { day: 28, name: "S" }, { day: 29, name: "S" }].map(({ day, name }) => {
                  const hasEvent = visibleEvents.some((event) => event.day === day);
                  return <button key={day} onClick={() => setSelectedDay(day)} aria-label={`November ${day}${hasEvent ? ", has events" : ""}`} className={`flex flex-col items-center gap-1 rounded-[10px] py-2 ${selectedDay === day ? "bg-[#8acb9d] text-[#11251a]" : "text-[#9eafa3]"}`}><span className="text-[9px] font-bold">{name}</span><span className="text-[12px] font-extrabold">{day}</span><span className={`h-1 w-1 rounded-full ${hasEvent ? (visibleEvents.some((event) => event.day === day && event.kind === "Match") ? "bg-[#e7b66d]" : "bg-[#8acb9d]") : "bg-transparent"}`} /></button>;
                })}
              </div>
              <div className="mb-2 mt-4 flex items-end justify-between px-1"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#82978a]">This week</p><h3 className="mt-0.5 text-[15px] font-bold">Upcoming events</h3></div><span className="text-[10px] font-semibold text-[#8fa396]">{weekEvents.length} {weekEvents.length === 1 ? "event" : "events"}</span></div>
              <div className="space-y-2">{weekEvents.length ? weekEvents.map((event) => <EventRow key={`${event.kind}-${event.day}`} event={event} />) : <div className="rounded-[14px] border border-dashed border-[#344b3b] px-3 py-4 text-center text-[11px] text-[#9db1a0]">No events this week for this filter.</div>}</div>
            </div>
          )}
        </section>

        {menuOpen && <div className="absolute inset-0 z-20 flex items-end bg-[#06100bd9]" onClick={() => setMenuOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Navigation" className="max-h-[52dvh] w-full overflow-y-auto rounded-t-[26px] border border-[#34503d] bg-[#112219] px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-18px_50px_rgba(0,0,0,.38)]" onClick={(event) => event.stopPropagation()}>
            <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#587060]" />
            <div className="mb-2 flex items-center justify-between">
              <div><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#8acb9c]">Navigate to</p><h2 className="mt-0.5 text-[18px] font-extrabold tracking-tight text-[#f1f5ef]">Your team workspace</h2></div>
              <button onClick={() => setMenuOpen(false)} className="grid h-9 w-9 place-items-center rounded-xl border border-[#344a3a] text-[#b9c9bc]" aria-label="Close navigation"><Icon name="close" size={18} /></button>
            </div>
            <div className="space-y-1.5">
              {destinations.slice(0, 2).map(({ label, icon }) => <button key={label} onClick={() => chooseDestination(label)} className="flex w-full items-center gap-2.5 rounded-[14px] border border-[#293f31] bg-[#172b1f] px-3 py-2 text-left text-[13px] font-bold text-[#dce8de]"><span className="grid h-8 w-8 place-items-center rounded-xl bg-[#213a2a] text-[#9bd5a7]"><Icon name={icon} size={17} /></span>{label}<span className="ml-auto text-[10px] font-semibold text-[#7f9685]">Open</span></button>)}
              <div className="rounded-[15px] border border-[#47684d] bg-[#1b3223] p-2">
                <button onClick={() => chooseDestination("Team · Overview")} className="flex w-full items-center gap-2.5 rounded-xl px-1 py-0.5 text-left text-[13px] font-extrabold text-[#dff0df]">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#294a32] text-[#a6dfaf]"><Icon name="team" size={17} /></span>
                  Team
                  <span className="ml-auto rounded-full bg-[#2d4b35] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#a9d9af]">3 pages</span>
                </button>
                <div className="ml-[42px] mt-1 grid grid-cols-3 gap-1 border-l border-[#55745a] pl-2.5">
                  {teamPages.map(({ label, icon }) => <button key={label} onClick={() => chooseDestination(`Team · ${label}`)} className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-[10px] border text-[9px] font-bold ${previewSelection === `Team · ${label}` ? "border-[#659a6e] bg-[#35573c] text-[#e3f2e5]" : "border-[#34503a] bg-[#172b1f] text-[#acc1ae]"}`}><Icon name={icon} size={14} />{label}</button>)}
                </div>
              </div>
              {destinations.slice(2).map(({ label, icon }) => <button key={label} onClick={() => chooseDestination(label)} className="flex w-full items-center gap-2.5 rounded-[14px] border border-[#293f31] bg-[#172b1f] px-3 py-2 text-left text-[13px] font-bold text-[#dce8de]"><span className="grid h-8 w-8 place-items-center rounded-xl bg-[#213a2a] text-[#9bd5a7]"><Icon name={icon} size={17} /></span>{label}<span className="ml-auto text-[10px] font-semibold text-[#7f9685]">Open</span></button>)}
            </div>
            <p className="mt-2 text-center text-[10px] text-[#829889]">Calendar and Settings stay available in the header.</p>
          </section>
        </div>}
      </div>
    </main>
  );
}
