import React from "react";

type IconName = "calendar" | "settings" | "chevron" | "team" | "shirt" | "users" | "chart" | "match" | "practice" | "field" | "arrow" | "clock" | "pin" | "more";

function Icon({ name, size = 18, className = "" }: { name: IconName; size?: number; className?: string }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };
  const paths: Record<IconName, React.ReactNode> = {
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="m9 15 2 2 4-4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z" /></>,
    chevron: <path d="m7 10 5 5 5-5" />,
    team: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
    shirt: <><path d="m8 4 4 2 4-2 5 3-2 4-3-1v10H8V10l-3 1-2-4 5-3Z" /><path d="M9 4.5c.2 2 1.2 3 3 3s2.8-1 3-3" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2" /></>,
    chart: <><path d="M4 19V5M4 19h16" /><path d="m7 15 3-4 3 2 5-7" /><path d="M18 6h1v1" /></>,
    match: <><path d="M4 5h16v14H4z" /><path d="M12 5v14M4 12h16" /><circle cx="12" cy="12" r="2.5" /></>,
    practice: <><path d="m8 3 2 2-5 5-2-2zM14 9l7 7-3 3-7-7M9 10l5 5M4 20l5-5" /><path d="m16 4 4 4" /></>,
    field: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M12 4v16M3 12h4a4 4 0 0 1 0 8m10-16a4 4 0 0 0 0 8h4" /><circle cx="12" cy="12" r="2" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

function Tab({ icon, label, active }: { icon: IconName; label: string; active?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 ${active ? "text-[#b5e3bd]" : "text-[#8b9c91]"}`}>
      <Icon name={icon} size={19} />
      <span className="text-[10px] font-semibold tracking-[0.01em]">{label}</span>
    </div>
  );
}

export function GlobalCalendarShortcut() {
  return (
    <main className="min-h-[100dvh] w-full bg-[#07130e] p-0 text-[#eff4ed]">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap" rel="stylesheet" />
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden border-x border-[#1d3025] bg-[#0b1912] shadow-[0_24px_90px_rgba(0,0,0,.45)]" style={{ fontFamily: "'DM Sans', sans-serif" }}>
        <div className="flex h-8 items-center justify-between px-5 text-[11px] font-semibold tracking-wide text-[#b2beb5]">
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-sm border border-[#b2beb5]"><span className="block h-full w-2/3 bg-[#b2beb5]" /></span>
            <span className="text-[10px]">LTE</span>
            <span className="h-[9px] w-[17px] rounded-[3px] border border-[#b2beb5] p-[1px]"><span className="block h-full w-[72%] rounded-[1px] bg-[#b2beb5]" /></span>
          </div>
        </div>

        <header className="px-5 pb-4 pt-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.23em] text-[#8acb9c]">Pitch Control</p>
              <h1 className="mt-0.5 text-[27px] font-extrabold leading-none tracking-[-.045em] text-[#f2f6ef]" style={{ fontFamily: "'Manrope', sans-serif" }}>Team</h1>
            </div>
            <button className="grid h-10 w-10 place-items-center rounded-full text-[#adc0b2]" aria-label="Settings">
              <Icon name="settings" size={21} />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-2.5">
            <div className="flex h-[44px] min-w-0 flex-1 items-center gap-2 rounded-[14px] border border-[#32483a] bg-[#14271c] px-3.5">
              <Icon name="field" size={16} className="shrink-0 text-[#9fd1aa]" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-bold leading-tight text-[#f0f5ef]">NSC · Northstar U12 Blue</p>
                <p className="mt-0.5 text-[10px] font-medium text-[#9aada0]">Fall 2026</p>
              </div>
              <Icon name="chevron" size={15} className="shrink-0 text-[#93a79a]" />
            </div>
            <button className="flex h-[44px] shrink-0 items-center gap-2 rounded-[14px] bg-[#a6d8af] px-3.5 text-[#102218] shadow-[0_5px_16px_rgba(133,197,148,.14)]" aria-label="Open combined calendar">
              <Icon name="calendar" size={17} />
              <span className="text-[12px] font-extrabold">Calendar</span>
              <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#254c32] px-1 text-[9px] font-bold text-[#d8f0dc]">2</span>
            </button>
          </div>
        </header>

        <section className="flex-1 px-5 pb-3">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-[#82978a]">Team workspace</p>
              <p className="mt-1 text-[14px] font-bold text-[#e6eee7]">Northstar U12 Blue</p>
            </div>
            <span className="rounded-full border border-[#294533] bg-[#12271a] px-2.5 py-1 text-[10px] font-bold text-[#9fd0aa]">14 players</span>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-[14px] border border-[#253a2c] bg-[#101f16] p-1">
            <div className="rounded-[10px] bg-[#a6d8af] px-2 py-2.5 text-center text-[12px] font-extrabold text-[#102319]">Overview</div>
            <div className="rounded-[10px] px-2 py-2.5 text-center text-[12px] font-semibold text-[#9eafa3]">Roster</div>
            <div className="rounded-[10px] px-2 py-2.5 text-center text-[12px] font-semibold text-[#9eafa3]">Stats</div>
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.13em] text-[#708578]">
            <span className="h-px w-5 bg-[#31483a]" />Team tools stay together<span className="h-px w-5 bg-[#31483a]" />
          </div>

          <div className="mt-5 overflow-hidden rounded-[20px] border border-[#2b4634] bg-[#14271b]">
            <div className="flex items-center justify-between border-b border-[#263c2d] px-4 py-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#8eaa96]">Coming up</p>
                <h2 className="mt-0.5 text-[17px] font-extrabold tracking-[-.025em]">Your next two</h2>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-bold text-[#a8d9b2]">
                <span>All dates</span><Icon name="arrow" size={14} />
              </div>
            </div>
            <div className="px-4">
              <div className="flex items-center gap-3 border-b border-[#263c2d] py-3.5">
                <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[12px] bg-[#243d2c] text-[#c9e9ce]">
                  <span className="text-[9px] font-extrabold uppercase tracking-wide">Sat</span>
                  <span className="text-[17px] font-extrabold leading-4">14</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#e5b96f]" />
                    <span className="text-[9px] font-extrabold uppercase tracking-[.13em] text-[#e5b96f]">Match</span>
                  </div>
                  <p className="mt-1 truncate text-[13px] font-bold text-[#edf2ec]">vs East Ridge FC</p>
                  <div className="mt-1 flex items-center gap-2.5 text-[10px] font-medium text-[#92a599]">
                    <span className="inline-flex items-center gap-1"><Icon name="clock" size={11} />10:30 AM</span>
                    <span className="inline-flex items-center gap-1"><Icon name="pin" size={11} />Field 2</span>
                  </div>
                </div>
                <div className="rounded-full border border-[#3c573f] px-2 py-1 text-[9px] font-bold text-[#b5d4ba]">HOME</div>
              </div>
              <div className="flex items-center gap-3 py-3.5">
                <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[12px] bg-[#243d2c] text-[#c9e9ce]">
                  <span className="text-[9px] font-extrabold uppercase tracking-wide">Tue</span>
                  <span className="text-[17px] font-extrabold leading-4">17</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#86c8a1]" />
                    <span className="text-[9px] font-extrabold uppercase tracking-[.13em] text-[#86c8a1]">Practice</span>
                  </div>
                  <p className="mt-1 truncate text-[13px] font-bold text-[#edf2ec]">Passing &amp; transition</p>
                  <div className="mt-1 flex items-center gap-2.5 text-[10px] font-medium text-[#92a599]">
                    <span className="inline-flex items-center gap-1"><Icon name="clock" size={11} />5:15 PM</span>
                    <span className="inline-flex items-center gap-1"><Icon name="pin" size={11} />North field</span>
                  </div>
                </div>
                <span className="rounded-full border border-[#355340] px-2 py-1 text-[9px] font-bold text-[#a8d4b1]">TEAM</span>
              </div>
            </div>
            <div className="flex items-center gap-2 border-t border-[#263c2d] bg-[#102117] px-4 py-2.5">
              <Icon name="calendar" size={14} className="text-[#a8d9b2]" />
              <p className="text-[10px] font-medium text-[#9db0a2]">One Calendar · games and practices together</p>
              <span className="ml-auto text-[9px] font-bold uppercase tracking-[.12em] text-[#7b9582]">Quick action</span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#82978a]">On the team</p>
              <p className="mt-1 text-[14px] font-bold">Roster at a glance</p>
            </div>
            <div className="flex -space-x-2">
              {["JM", "FK", "KP", "AL"].map((initials, index) => (
                <div key={initials} className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#0b1912] text-[9px] font-extrabold text-[#ecf5eb]" style={{ backgroundColor: ["#547e5d", "#7b7650", "#496b72", "#78644d"][index] }}>{initials}</div>
              ))}
              <div className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#0b1912] bg-[#20372a] text-[9px] font-bold text-[#b5d4bb]">+10</div>
            </div>
          </div>

          <div className="mt-4 rounded-[16px] border border-[#263b2d] bg-[#101f16] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#1c3525] text-[#9fd0aa]"><Icon name="practice" size={16} /></span>
                <div>
                  <p className="text-[12px] font-bold">Practice tools</p>
                  <p className="text-[10px] text-[#8fa396]">Sessions and skill progress</p>
                </div>
              </div>
              <div className="flex gap-1.5">
                <span className="rounded-full border border-[#36503d] px-2 py-1 text-[9px] font-bold text-[#bbd5bf]">Sessions</span>
                <span className="rounded-full border border-[#36503d] px-2 py-1 text-[9px] font-bold text-[#bbd5bf]">Progress</span>
              </div>
            </div>
          </div>
        </section>

        <nav className="sticky bottom-0 mt-auto border-t border-[#293b30] bg-[#0e1d14]/95 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur">
          <div className="flex items-center gap-1">
            <Tab icon="match" label="Matches" />
            <Tab icon="shirt" label="Lineup" />
            <Tab icon="team" label="Team" active />
            <Tab icon="practice" label="Practices" />
          </div>
          <div className="mx-auto mt-1 h-1 w-28 rounded-full bg-[#6f8074]" />
        </nav>
      </div>
    </main>
  );
}
