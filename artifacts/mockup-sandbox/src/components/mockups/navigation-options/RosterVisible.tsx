import { useState } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Dumbbell,
  Flag,
  MoreHorizontal,
  Plus,
  Settings,
  Shield,
  Shirt,
  UsersRound,
} from "lucide-react";

type Destination = "Matches" | "Lineup" | "Roster" | "Schedule" | "More";
type ScheduleView = "Sessions" | "Calendar" | "Progress";

const navItems: { label: Destination; icon: typeof Flag }[] = [
  { label: "Matches", icon: Flag },
  { label: "Lineup", icon: Shirt },
  { label: "Roster", icon: UsersRound },
  { label: "Schedule", icon: CalendarDays },
  { label: "More", icon: MoreHorizontal },
];

const agenda = [
  {
    day: "TUE",
    date: "17",
    kind: "PRACTICE",
    title: "Finishing & first touch",
    time: "5:30 PM",
    location: "Northstar Field · Pitch 2",
    color: "mint",
    icon: Dumbbell,
  },
  {
    day: "SAT",
    date: "21",
    kind: "MATCH",
    title: "vs. Lakeview United",
    time: "10:00 AM",
    location: "Away · Lakeview Park",
    color: "gold",
    icon: Flag,
  },
  {
    day: "TUE",
    date: "24",
    kind: "PRACTICE",
    title: "Small-sided games",
    time: "5:30 PM",
    location: "Northstar Field · Pitch 2",
    color: "mint",
    icon: Dumbbell,
  },
];

function PhoneStatus() {
  return (
    <div className="flex h-[28px] items-center justify-between px-[19px] text-[11px] font-semibold text-[#d4e1d8]">
      <span>5:15</span>
      <div className="flex items-center gap-[5px]" aria-label="Signal, Wi-Fi, and battery">
        <span className="h-[7px] w-[7px] rounded-full bg-[#b8d8c2]" />
        <span className="text-[10px] tracking-[-2px]">▮▮▮</span>
        <span className="text-[10px]">Wi-Fi</span>
        <span className="rounded-[4px] border border-[#a3b9ab] px-[4px] py-[1px] text-[9px]">64</span>
      </div>
    </div>
  );
}

export function RosterVisible() {
  const [active, setActive] = useState<Destination>("Schedule");
  const [scheduleView, setScheduleView] = useState<ScheduleView>("Calendar");
  const [month, setMonth] = useState("November 2026");
  const [showContext, setShowContext] = useState(false);

  return (
    <main className="h-[100dvh] w-full overflow-hidden bg-[#d9e2db] px-3 py-2 text-[#edf4ee] sm:flex sm:items-center sm:justify-center sm:px-6">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[402px] flex-col overflow-hidden rounded-[34px] border-[5px] border-[#23382f] bg-[#0d1b15] shadow-[0_24px_70px_rgba(20,42,30,0.28)] sm:h-full sm:max-h-[844px] sm:min-h-0">
        <PhoneStatus />
        <section className="flex min-h-0 flex-1 flex-col px-[18px] pb-3">
          <header className="pt-[10px]">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.19em] text-[#9bc5a7]">Pitch Control</p>
                <h1 className="mt-[3px] font-[ui-sans-serif,system-ui] text-[28px] font-bold leading-[1.05] tracking-[-0.05em] text-[#f0f5ef]">
                  {active === "Schedule" ? "Schedule" : active}
                </h1>
              </div>
              <button
                type="button"
                aria-label="Settings"
                className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[#344a3d] bg-[#17281f] text-[#c1d2c6]"
              >
                <Settings size={19} strokeWidth={1.8} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowContext((value) => !value)}
              className="mt-[15px] flex min-h-[39px] items-center gap-2 rounded-[12px] border border-[#3a5143] bg-[#1a2b22] px-3 text-left text-[12px] font-semibold text-[#e2ebe4]"
            >
              <Shield size={15} className="text-[#a8cdb2]" />
              <span>NSC · Northstar U12 Blue · Fall 2026</span>
              <ChevronDown size={14} className={`ml-auto text-[#a9baad] transition-transform ${showContext ? "rotate-180" : ""}`} />
            </button>
            {showContext && (
              <div className="mt-2 rounded-xl border border-[#3b5344] bg-[#1a2b22] p-3 text-[11px] text-[#b9c9bd]">
                Shared club, team, and season context
                <div className="mt-2 flex gap-2">
                  <span className="rounded-md bg-[#2d4335] px-2 py-1 text-[#e6efe7]">Club</span>
                  <span className="rounded-md bg-[#2d4335] px-2 py-1 text-[#e6efe7]">Team</span>
                  <span className="rounded-md bg-[#2d4335] px-2 py-1 text-[#e6efe7]">Season</span>
                </div>
              </div>
            )}
          </header>

          <div className="mt-[15px] flex min-h-0 flex-1 flex-col">
            {active === "Schedule" ? (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#8ba393]">Your team, at a glance</p>
                    <h2 className="mt-1 text-[19px] font-bold tracking-[-0.035em] text-[#edf4ee]">November</h2>
                  </div>
                  <button className="flex h-9 w-9 items-center justify-center rounded-full border border-[#3a5042] bg-[#17271e] text-[#c7d7cb]" aria-label="Add to schedule">
                    <Plus size={18} />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-[13px] border border-[#344b3d] bg-[#17271e] p-[5px]">
                  {(["Sessions", "Calendar", "Progress"] as ScheduleView[]).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setScheduleView(item)}
                      className={`min-h-[34px] flex-1 rounded-[9px] px-1 text-[11px] font-semibold transition-colors ${
                        scheduleView === item
                          ? "bg-[#9bcbaa] text-[#102018]"
                          : "text-[#a9baad] hover:bg-[#23372b]"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>

                <div className="mt-[15px] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setMonth(month === "November 2026" ? "October 2026" : "November 2026")}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#afc2b4]"
                    aria-label="Previous month"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#e1eae2]">
                    <CalendarDays size={15} className="text-[#9bcbaa]" /> {month}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMonth(month === "November 2026" ? "December 2026" : "November 2026")}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#afc2b4]"
                    aria-label="Next month"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>

                <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
                  {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                    <span key={`${day}-${index}`} className="py-1 text-[9px] font-bold text-[#768d7d]">{day}</span>
                  ))}
                  {Array.from({ length: 35 }, (_, index) => {
                    const day = index + 1;
                    const current = day > 0 && day <= 30;
                    const selected = day === 17;
                    const hasEvent = [17, 21, 24].includes(day);
                    return (
                      <div key={index} className="flex h-[24px] items-center justify-center">
                        {current ? (
                          <button
                            type="button"
                            className={`relative flex h-[23px] w-[23px] items-center justify-center rounded-full text-[10px] ${
                              selected ? "bg-[#9bcbaa] font-bold text-[#102018]" : "text-[#d5e0d7] hover:bg-[#263a2e]"
                            }`}
                          >
                            {day}
                            {hasEvent && !selected && <span className="absolute bottom-[2px] h-[3px] w-[3px] rounded-full bg-[#9bcbaa]" />}
                          </button>
                        ) : <span className="text-[10px] text-[#43564a]">{day - 30}</span>}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-[11px] flex items-center justify-between border-t border-[#293d30] pt-[10px]">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#8ba393]">Tuesday · November 17</p>
                    <p className="mt-[3px] text-[15px] font-bold tracking-[-0.02em]">Coming up</p>
                  </div>
                  <span className="rounded-full bg-[#20362a] px-[9px] py-[5px] text-[10px] font-semibold text-[#a9d5b5]">3 events</span>
                </div>

                <div className="mt-1.5 flex flex-col gap-[6px]">
                  {agenda.map((event) => {
                    const Icon = event.icon;
                    const isMint = event.color === "mint";
                    return (
                      <article key={event.title} className="flex gap-[9px] rounded-[14px] border border-[#314638] bg-[#17271e] p-[8px]">
                        <div className="flex w-[35px] shrink-0 flex-col items-center justify-center rounded-[10px] bg-[#22372a] py-[4px]">
                          <span className="text-[8px] font-bold tracking-[0.1em] text-[#9db4a3]">{event.day}</span>
                          <span className="mt-[1px] text-[17px] font-bold leading-none text-[#e6eee7]">{event.date}</span>
                        </div>
                        <div className="min-w-0 flex-1 py-[1px]">
                          <div className="flex items-center gap-[6px]">
                            <Icon size={12} className={isMint ? "text-[#9bcbaa]" : "text-[#e5c887]"} />
                            <span className={`text-[8px] font-bold tracking-[0.13em] ${isMint ? "text-[#a5d6b2]" : "text-[#e3c77f]"}`}>{event.kind}</span>
                            <span className="ml-auto flex items-center gap-1 text-[9px] font-medium text-[#9eafa2]"><Clock3 size={10} />{event.time}</span>
                          </div>
                          <p className="mt-[3px] truncate text-[12px] font-bold text-[#e5ede6]">{event.title}</p>
                          <p className="mt-[2px] truncate text-[9px] text-[#91a396]">{event.location}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="mt-auto flex items-center gap-2 pt-3 text-[10px] text-[#809385]">
                  <span className="h-[6px] w-[6px] rounded-full bg-[#9bcbaa]" /> Practices
                  <span className="ml-2 h-[6px] w-[6px] rounded-full bg-[#e3c77f]" /> Matches
                  <span className="ml-auto font-medium">One shared calendar</span>
                </div>
              </>
            ) : active === "More" ? (
              <div className="flex flex-1 flex-col">
                <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#8ba393]">Team tools</p>
                <h2 className="mt-1 text-[19px] font-bold tracking-[-0.035em]">More for your team</h2>
                <p className="mt-1 text-[11px] leading-5 text-[#9eafa2]">Lower-frequency destinations, together in one place.</p>
                <div className="mt-5 overflow-hidden rounded-[16px] border border-[#344b3d] bg-[#17271e]">
                  {[
                    { title: "Teams", detail: "Clubs, teams & seasons", icon: Shield },
                    { title: "Stats", detail: "Reports & player summaries", icon: BarChart3 },
                  ].map(({ title, detail, icon: Icon }, index) => (
                    <button key={title} onClick={() => setActive("More")} className={`flex min-h-[70px] w-full items-center gap-3 px-4 text-left ${index ? "border-t border-[#304437]" : ""}`}>
                      <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#263b2e] text-[#a9d5b5]"><Icon size={18} /></span>
                      <span className="flex-1"><span className="block text-[13px] font-bold">{title}</span><span className="mt-1 block text-[10px] text-[#91a396]">{detail}</span></span>
                      <ArrowRight size={16} className="text-[#78907e]" />
                    </button>
                  ))}
                </div>
                <div className="mt-4 rounded-[14px] border border-dashed border-[#405849] bg-[#14241b] p-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#d7e4da]"><Settings size={14} className="text-[#a9d5b5]" /> Settings stays in the gear</div>
                  <p className="mt-1.5 pl-[22px] text-[10px] leading-4 text-[#8fa194]">Always available from the app header, never buried in More.</p>
                </div>
                <div className="mt-auto rounded-xl bg-[#1b2d22] px-3 py-3 text-[10px] leading-4 text-[#9bad9f]">
                  <span className="font-bold text-[#b6d7bf]">Why this split</span><br />Roster remains one tap away. Teams and Stats are grouped without crowding live coaching tasks.
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col">
                <div className="rounded-[17px] border border-[#344b3d] bg-[#17271e] p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-[#263b2e] text-[#a9d5b5]">
                      {active === "Matches" ? <Flag size={19} /> : active === "Lineup" ? <Shirt size={19} /> : <UsersRound size={19} />}
                    </div>
                    <div><p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8ba393]">Frequent task</p><p className="mt-1 text-[15px] font-bold">{active === "Matches" ? "Match day" : active === "Lineup" ? "Set your lineup" : "Team roster"}</p></div>
                  </div>
                  <p className="mt-4 text-[11px] leading-5 text-[#a2b3a6]">
                    {active === "Matches" ? "Clock and event capture stay within easy reach when the game is moving." : active === "Lineup" ? "Shape the starting formation and make changes before kickoff." : "Find players, manage attendance, and keep the squad ready."}
                  </p>
                  {active === "Matches" ? <div className="mt-4 flex items-center justify-between rounded-[12px] bg-[#20352a] p-3"><span className="text-[11px] font-semibold">Northstar Blue vs Lakeview</span><span className="rounded-full bg-[#9bcbaa] px-2 py-1 text-[9px] font-bold text-[#102018]">UP NEXT</span></div> : null}
                  {active === "Lineup" ? <div className="mt-4 grid grid-cols-3 gap-2">{["4–3–3", "Starting XI", "Bench"].map((x) => <span key={x} className="rounded-lg bg-[#20352a] px-2 py-2 text-center text-[9px] font-semibold text-[#bdd0c2]">{x}</span>)}</div> : null}
                  {active === "Roster" ? <div className="mt-4 space-y-2">{[["JL", "Jordy Lee", "Forward"], ["FM", "Fin Miller", "Midfield"], ["KP", "Kai Park", "Goalkeeper"]].map(([initials, name, role]) => <div key={name} className="flex items-center gap-2 rounded-[10px] bg-[#20352a] px-2.5 py-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3a5745] text-[9px] font-bold text-[#c5dfcb]">{initials}</span><span className="flex-1 text-[10px] font-semibold">{name}</span><span className="text-[9px] text-[#8fa194]">{role}</span></div>)}</div> : null}
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-[13px] border border-[#344b3d] bg-[#14241b] p-3 text-[10px] text-[#9cad9f]">
                  <Activity size={15} className="shrink-0 text-[#9bcbaa]" />
                  <span>Schedule is one tap away for the next match or practice.</span>
                </div>
                <button onClick={() => setActive("Schedule")} className="mt-3 flex min-h-[42px] items-center justify-center gap-2 rounded-[12px] bg-[#9bcbaa] text-[11px] font-bold text-[#102018]">
                  Open Schedule <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        </section>

        <nav aria-label="Primary navigation" className="grid grid-cols-5 border-t border-[#304337] bg-[#112018] px-[7px] pb-[8px] pt-[7px]">
          {navItems.map(({ label, icon: Icon }) => {
            const selected = active === label;
            return (
              <button
                type="button"
                key={label}
                onClick={() => setActive(label)}
                aria-current={selected ? "page" : undefined}
                className={`flex min-h-[53px] flex-col items-center justify-center gap-[4px] rounded-[11px] text-[9px] font-semibold transition-colors ${
                  selected ? "bg-[#20372a] text-[#a8d8b5]" : "text-[#899b8e] hover:bg-[#192a20]"
                }`}
              >
                <Icon size={18} strokeWidth={selected ? 2.3 : 1.8} />
                {label}
              </button>
            );
          })}
        </nav>
        <div className="flex h-[12px] items-center justify-center bg-[#112018]">
          <span className="h-[3px] w-[92px] rounded-full bg-[#607467]" />
        </div>
      </div>
    </main>
  );
}

export default RosterVisible;
