import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clock3,
  GripVertical,
  RotateCcw,
  Smartphone,
  Square,
  Undo2,
  Watch,
  X,
} from "lucide-react";

type LayoutItem = {
  id: string;
  label: string;
  kind: "label" | "button" | "data" | "status" | "section";
  width?: "half" | "full";
};

type LayoutState = {
  order: string[];
  hidden: string[];
  shapes: Record<string, "rounded" | "pill" | "square">;
};

const INITIAL_ITEMS: LayoutItem[] = [
  { id: "match-title", label: "MATCH", kind: "section" },
  { id: "match-picker", label: "Choose a match", kind: "button" },
  { id: "team", label: "Pitch Control", kind: "data" },
  { id: "score", label: "2 : 1", kind: "data" },
  { id: "opponent", label: "Northside FC", kind: "data" },
  { id: "clock", label: "00:00", kind: "data" },
  { id: "period", label: "1st Half · 12 min", kind: "data" },
  { id: "clock-state", label: "CLOCK RUNNING", kind: "status" },
  { id: "clock-button", label: "Pause Clock", kind: "button" },
  { id: "quick-events", label: "QUICK EVENTS", kind: "section" },
  { id: "us-heading", label: "US", kind: "section" },
  { id: "us-goal", label: "Goal", kind: "button", width: "half" },
  { id: "us-shot", label: "Shot", kind: "button", width: "half" },
  { id: "us-save", label: "Save", kind: "button", width: "half" },
  { id: "us-tackle", label: "Tackle", kind: "button", width: "half" },
  { id: "us-card", label: "Card", kind: "button" },
  { id: "them-heading", label: "THEM", kind: "section" },
  { id: "them-goal", label: "Goal", kind: "button", width: "half" },
  { id: "them-shot", label: "Shot", kind: "button", width: "half" },
  { id: "them-save", label: "Save", kind: "button", width: "half" },
  { id: "them-tackle", label: "Tackle", kind: "button", width: "half" },
  { id: "them-card", label: "Card", kind: "button" },
  { id: "pending-sync", label: "No events waiting to sync", kind: "status" },
  { id: "button-mapping", label: "Map watch buttons", kind: "button" },
];

const initialLayout: LayoutState = {
  order: INITIAL_ITEMS.map((item) => item.id),
  hidden: [],
  shapes: {},
};

const buttonNames: Record<string, string> = {
  "match-picker": "Choose a match",
  "clock-button": "Pause / resume",
  "us-goal": "Us · Goal",
  "us-shot": "Us · Shot",
  "us-save": "Us · Save",
  "us-tackle": "Us · Tackle",
  "us-card": "Us · Card",
  "them-goal": "Them · Goal",
  "them-shot": "Them · Shot",
  "them-save": "Them · Save",
  "them-tackle": "Them · Tackle",
  "them-card": "Them · Card",
  "button-mapping": "Map watch buttons",
};

const ShapeGlyph = ({ shape }: { shape: "rounded" | "pill" | "square" }) => {
  if (shape === "pill") return <span className="wle-pill-glyph" />;
  if (shape === "square") return <Square size={14} strokeWidth={1.7} />;
  return <span className="wle-rounded-glyph" />;
};

export function WearLayoutEditor() {
  const [layout, setLayout] = useState<LayoutState>(initialLayout);
  const [selectedId, setSelectedId] = useState("match-picker");
  const [history, setHistory] = useState<LayoutState[]>([]);
  const [isRunning, setIsRunning] = useState(true);
  const [pending, setPending] = useState(0);
  const [matchIndex, setMatchIndex] = useState(0);
  const [mappingOpen, setMappingOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null);
  const dropRef = useRef<string | null>(null);

  const itemById = useMemo(
    () => new Map(INITIAL_ITEMS.map((item) => [item.id, item])),
    [],
  );
  const orderedItems = layout.order
    .map((id) => itemById.get(id))
    .filter((item): item is LayoutItem => Boolean(item));
  const visibleItems = orderedItems.filter((item) => !layout.hidden.includes(item.id));
  const selectedItem = itemById.get(selectedId);
  const selectedShape = layout.shapes[selectedId] ?? "rounded";

  const commitLayout = useCallback((next: LayoutState) => {
    setHistory((current) => [...current.slice(-19), layout]);
    setLayout(next);
  }, [layout]);

  const updateShape = (shape: "rounded" | "pill" | "square") => {
    if (!selectedItem || selectedItem.kind !== "button") return;
    commitLayout({ ...layout, shapes: { ...layout.shapes, [selectedId]: shape } });
  };

  const toggleVisible = (id: string) => {
    const hidden = layout.hidden.includes(id)
      ? layout.hidden.filter((itemId) => itemId !== id)
      : [...layout.hidden, id];
    commitLayout({ ...layout, hidden });
  };

  const moveItem = (from: string, to: string, after: boolean) => {
    if (from === to) return;
    const order = [...layout.order];
    const fromIndex = order.indexOf(from);
    const toIndex = order.indexOf(to);
    if (fromIndex < 0 || toIndex < 0) return;
    order.splice(fromIndex, 1);
    const adjustedTo = order.indexOf(to);
    order.splice(adjustedTo + (after ? 1 : 0), 0, from);
    commitLayout({ ...layout, order });
  };

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      if (!dragRef.current) return;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const row = target?.closest<HTMLElement>("[data-layout-id]");
      const id = row?.dataset.layoutId ?? null;
      dropRef.current = id;
      setDropId(id);
    };
    const onPointerUp = (event: PointerEvent) => {
      const from = dragRef.current;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const row = target?.closest<HTMLElement>("[data-layout-id]");
      const to = row?.dataset.layoutId ?? dropRef.current;
      if (from && to) {
        const rect = row?.getBoundingClientRect();
        moveItem(from, to, Boolean(rect && event.clientY > rect.top + rect.height / 2));
      }
      dragRef.current = null;
      dropRef.current = null;
      setDraggingId(null);
      setDropId(null);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [layout, moveItem]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1900);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const undo = () => {
    const previous = history[history.length - 1];
    if (!previous) return;
    setLayout(previous);
    setHistory((current) => current.slice(0, -1));
    setToast("Last layout change undone");
  };

  const reset = () => {
    setHistory((current) => [...current.slice(-19), layout]);
    setLayout(initialLayout);
    setSelectedId("match-picker");
    setToast("Default watch layout restored");
  };

  const chooseElement = (id: string) => setSelectedId(id);
  const onWatchAction = (id: string) => {
    if (id === "match-picker") {
      setMatchIndex((index) => (index + 1) % 3);
      setToast(["Match selected · Northside FC", "Match selected · Riverside", "Match selected · West Park"][matchIndex]);
    } else if (id === "clock-button") {
      setIsRunning((running) => !running);
      setToast(isRunning ? "Clock stopped" : "Clock resumed");
    } else if (id === "button-mapping") {
      setMappingOpen(true);
    } else {
      setPending((count) => count + 1);
      setToast(`${buttonNames[id]} recorded · waiting to sync`);
    }
  };

  const renderWatchItem = (item: LayoutItem) => {
    const isSelected = item.id === selectedId;
    const isHidden = layout.hidden.includes(item.id);
    const shape = layout.shapes[item.id] ?? "rounded";
    const common = {
      "data-layout-id": item.id,
      className: [
        "wle-watch-item",
        `wle-watch-${item.kind}`,
        item.width === "half" ? "wle-watch-half" : "",
        isSelected ? "wle-watch-selected" : "",
        draggingId === item.id ? "wle-watch-dragging" : "",
        dropId === item.id && draggingId !== item.id ? "wle-watch-drop-target" : "",
        isHidden ? "wle-watch-hidden" : "",
      ].filter(Boolean).join(" "),
      onClick: (event: React.MouseEvent) => {
        event.stopPropagation();
        chooseElement(item.id);
        if (item.kind === "button") onWatchAction(item.id);
      },
      onPointerDown: (event: React.PointerEvent) => {
        if ((event.target as HTMLElement).closest("button")) return;
        event.preventDefault();
        dragRef.current = item.id;
        setDraggingId(item.id);
        setSelectedId(item.id);
      },
    };

    if (item.kind === "section") {
      return (
        <div key={item.id} {...common}>
          <span>{item.label}</span>
          {isSelected && <GripVertical className="wle-grip" size={11} />}
        </div>
      );
    }
    if (item.kind === "data") {
      const content = item.id === "team" ? "Pitch Control" :
        item.id === "score" ? "2  :  1" :
        item.id === "opponent" ? ["Northside FC", "Riverside", "West Park"][matchIndex] :
        item.id === "clock" ? "12:48" :
        item.id === "period" ? "1st Half · 12 min" : item.label;
      return (
        <div key={item.id} {...common}>
          <span>{content}</span>
          {isSelected && <GripVertical className="wle-grip" size={11} />}
        </div>
      );
    }
    if (item.kind === "status") {
      const content = item.id === "clock-state"
        ? `CLOCK ${isRunning ? "RUNNING" : "STOPPED"}`
        : pending === 0 ? "No events waiting to sync" : `${pending} event${pending === 1 ? "" : "s"} waiting for phone sync`;
      return (
        <div key={item.id} {...common}>
          {item.id === "clock-state" && <span className={`wle-live-dot ${isRunning ? "" : "is-paused"}`} />}
          <span>{content}</span>
          {isSelected && <GripVertical className="wle-grip" size={11} />}
        </div>
      );
    }
    return (
      <button key={item.id} {...common} type="button" style={{ borderRadius: shape === "pill" ? 999 : shape === "square" ? 7 : 14 }}>
        <span>{item.id === "clock-button" ? (isRunning ? "Pause Clock" : "Resume Clock") : item.label}</span>
        {isSelected && <GripVertical className="wle-grip" size={11} />}
      </button>
    );
  };

  return (
    <div className="wle-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&display=swap');
        .wle-root{--bg:#111b15;--panel:#17231b;--panel2:#1b2a20;--button:#26372b;--green:#81c997;--text:#f0f4ed;--muted:#a2b1a5;--line:rgba(188,214,192,.12);min-height:100dvh;background:radial-gradient(ellipse at 72% -20%,#263c2d 0%,#17251b 34%,#111b15 72%);color:var(--text);font-family:'Manrope',sans-serif;padding:23px;box-sizing:border-box;position:relative;overflow:hidden}
        .wle-root *{box-sizing:border-box}.wle-root button{font:inherit}.wle-grain{position:fixed;inset:0;pointer-events:none;opacity:.035;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.45'/%3E%3C/svg%3E")}
        .wle-shell{width:min(1100px,100%);margin:0 auto;position:relative;z-index:1}.wle-header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line);padding:2px 1px 19px;margin-bottom:22px;gap:14px}.wle-brand{display:flex;align-items:center;gap:11px}.wle-brand-mark{height:34px;width:34px;border-radius:11px;background:#253a2b;color:var(--green);display:grid;place-items:center;border:1px solid #45624b}.wle-brand strong{font-size:13px;letter-spacing:.1em;font-weight:800}.wle-brand small{display:block;font:10px 'DM Mono',monospace;color:var(--muted);letter-spacing:.04em;margin-top:2px}.wle-head-actions{display:flex;gap:7px}.wle-tool{border:1px solid var(--line);background:#19271e;color:var(--muted);border-radius:9px;padding:8px 10px;display:inline-flex;align-items:center;gap:7px;font-size:11px;font-weight:700;cursor:pointer;transition:background .18s,color .18s,transform .18s}.wle-tool:hover{background:#26382b;color:var(--text);transform:translateY(-1px)}.wle-tool:disabled{opacity:.38;cursor:not-allowed;transform:none}.wle-tool.primary{color:var(--green);border-color:#44634a;background:#1e3023}.wle-layout{display:grid;grid-template-columns:minmax(330px,1.08fr) minmax(300px,.92fr);gap:22px;align-items:start}.wle-stage,.wle-inspector{border:1px solid var(--line);background:rgba(20,32,24,.78);border-radius:17px;box-shadow:0 18px 50px rgba(0,0,0,.18)}.wle-stage{min-height:635px;padding:19px 18px 20px;display:flex;flex-direction:column;align-items:center;position:relative;overflow:hidden}.wle-stage:before{content:"";position:absolute;width:350px;height:350px;border:1px solid rgba(129,201,151,.08);border-radius:50%;left:50%;top:102px;transform:translateX(-50%);pointer-events:none}.wle-stage-top{width:100%;display:flex;justify-content:space-between;align-items:center;position:relative;z-index:1}.wle-eyebrow{font:10px 'DM Mono',monospace;letter-spacing:.12em;color:var(--muted)}.wle-preview-tag{border:1px solid rgba(129,201,151,.24);border-radius:999px;padding:5px 8px;font:9px 'DM Mono',monospace;color:var(--green);letter-spacing:.06em;display:flex;align-items:center;gap:6px}.wle-preview-tag:before{content:"";width:5px;height:5px;background:var(--green);border-radius:50%;box-shadow:0 0 0 3px rgba(129,201,151,.12)}.wle-watch-wrap{position:relative;margin:29px auto 0;z-index:1}.wle-strap{position:absolute;left:50%;transform:translateX(-50%);width:96px;height:66px;background:linear-gradient(90deg,#1c2b20,#324436 48%,#1c2b20);border:1px solid #4a594d;z-index:0}.wle-strap.top{bottom:calc(100% - 3px);border-radius:17px 17px 0 0}.wle-strap.bottom{top:calc(100% - 3px);border-radius:0 0 17px 17px}.wle-case{width:294px;height:294px;padding:10px;border-radius:50%;background:linear-gradient(143deg,#46524a 0%,#171d19 28%,#303a33 65%,#131a15 100%);box-shadow:0 16px 42px rgba(0,0,0,.46),inset 0 1px 1px rgba(255,255,255,.35);position:relative;z-index:2}.wle-crown{position:absolute;right:-5px;top:77px;width:9px;height:40px;border-radius:0 5px 5px 0;background:linear-gradient(90deg,#3c483f,#788279,#28312b);border:1px solid #6a766c;z-index:1}.wle-bezel{width:100%;height:100%;border-radius:50%;padding:5px;background:#080d09;box-shadow:inset 0 0 0 1px #59645a}.wle-screen{width:100%;height:100%;border-radius:50%;background:#111b15;overflow:hidden;position:relative;scrollbar-width:none;padding:12px 30px 23px;touch-action:pan-y;box-shadow:inset 0 0 20px rgba(0,0,0,.35)}.wle-screen::-webkit-scrollbar{display:none}.wle-screen:after{content:"";position:sticky;display:block;pointer-events:none;bottom:0;height:13px;margin-top:-13px;background:linear-gradient(transparent,#111b15)}.wle-watch-brand{text-align:center;font:500 7px 'DM Mono',monospace;letter-spacing:.18em;color:var(--green);margin:0 0 6px}.wle-watch-grid{display:grid;grid-template-columns:1fr 1fr;gap:3px 4px;align-items:center}.wle-watch-item{position:relative;min-width:0;color:var(--text);text-align:center;cursor:pointer;touch-action:pan-y;transition:background .16s,opacity .16s,transform .16s,outline-color .16s;outline:1px solid transparent;outline-offset:1px}.wle-watch-item.wle-watch-half{grid-column:span 1}.wle-watch-item:not(.wle-watch-half){grid-column:1 / -1}.wle-watch-item.wle-watch-selected{outline:1px dashed var(--green);outline-offset:2px;z-index:2}.wle-watch-item.wle-watch-dragging{opacity:.46;transform:scale(.98)}.wle-watch-drop-target{background-color:rgba(129,201,151,.12)!important}.wle-watch-hidden{display:none!important}.wle-watch-section{font:700 8px 'DM Mono',monospace;letter-spacing:.14em;color:var(--green);text-align:left;padding:5px 0 2px;display:flex;align-items:center;justify-content:space-between}.wle-watch-section:first-child{font-size:10px;text-align:center;justify-content:center;color:var(--text);letter-spacing:.1em;padding-top:1px}.wle-watch-data{font-size:9px;line-height:1.24;color:var(--muted);padding:1px 0;min-height:13px}.wle-watch-data[data-layout-id="score"]{font-size:21px;line-height:1.04;font-weight:800;letter-spacing:.08em;color:var(--text);padding:0}.wle-watch-data[data-layout-id="clock"]{font:700 18px 'DM Mono',monospace;color:var(--green);padding:2px 0 0}.wle-watch-data[data-layout-id="period"]{font-size:8px}.wle-watch-button{min-height:24px;background:var(--button);border:1px solid rgba(208,230,211,.04);padding:4px 7px;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:700;line-height:1.15;color:var(--text);position:relative}.wle-watch-button[data-layout-id="clock-button"]{min-height:27px;background:#2a4431;color:#b9e3c4;margin:1px 0 3px}.wle-watch-button[data-layout-id="match-picker"]{min-height:22px;font-size:7.5px}.wle-watch-button[data-layout-id$="-card"]{min-height:22px}.wle-watch-status{font:7px 'DM Mono',monospace;letter-spacing:.025em;color:var(--muted);padding:3px 2px;display:flex;justify-content:center;align-items:center;gap:4px;min-height:14px}.wle-watch-status[data-layout-id="clock-state"]{background:#1b2a20;border-radius:5px;color:#b1c2b4;margin-top:1px}.wle-live-dot{width:4px;height:4px;border-radius:50%;background:#81c997;box-shadow:0 0 0 2px rgba(129,201,151,.13)}.wle-live-dot.is-paused{background:#e9ba70;box-shadow:0 0 0 2px rgba(233,186,112,.12)}.wle-grip{position:absolute;right:3px;top:50%;transform:translateY(-50%);color:var(--green);opacity:.8}.wle-watch-status .wle-grip{right:0}.wle-scroll-note{font:9px 'DM Mono',monospace;color:#798a7d;margin:22px 0 0;display:flex;gap:6px;align-items:center;position:relative;z-index:1}.wle-scroll-note span{width:18px;height:1px;background:#405348}.wle-stage-foot{margin-top:auto;padding-top:14px;display:flex;align-items:center;justify-content:center;gap:8px;color:#809083;font:9px 'DM Mono',monospace;text-align:center}.wle-stage-foot svg{color:var(--green)}.wle-inspector{padding:19px 19px 16px}.wle-inspector-head{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:17px}.wle-inspector-head h2{margin:4px 0 0;font-size:17px;letter-spacing:-.04em}.wle-step{font:9px 'DM Mono',monospace;letter-spacing:.1em;color:var(--green)}.wle-count{font:10px 'DM Mono',monospace;color:var(--muted);padding-top:4px}.wle-selected-box{background:#1a2a20;border:1px solid rgba(129,201,151,.18);border-radius:12px;padding:12px 13px;margin-bottom:15px;display:flex;align-items:center;justify-content:space-between;gap:12px}.wle-selected-box small{font:9px 'DM Mono',monospace;color:var(--muted);letter-spacing:.08em;display:block;margin-bottom:5px}.wle-selected-box strong{font-size:13px;font-weight:700}.wle-selected-meta{font:9px 'DM Mono',monospace;color:var(--green);white-space:nowrap}.wle-control-label{font:9px 'DM Mono',monospace;color:var(--muted);letter-spacing:.1em;margin:17px 0 8px}.wle-shapes{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.wle-shape{height:58px;border-radius:10px;border:1px solid var(--line);background:#152219;color:#94a397;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:6px;cursor:pointer;transition:all .16s}.wle-shape span:last-child{font:9px 'DM Mono',monospace}.wle-shape.active{border-color:#81c997;background:#1d3324;color:#c4e6cc;box-shadow:inset 0 0 0 1px rgba(129,201,151,.15)}.wle-pill-glyph,.wle-rounded-glyph{display:block;width:24px;height:15px;border:1.5px solid currentColor}.wle-pill-glyph{border-radius:99px}.wle-rounded-glyph{border-radius:5px}.wle-no-shape{border:1px dashed var(--line);border-radius:10px;padding:12px;color:#859488;font-size:10px;line-height:1.5}.wle-toggle-row{border-top:1px solid var(--line);margin-top:16px;padding-top:14px;display:flex;align-items:center;justify-content:space-between;gap:12px}.wle-toggle-copy strong{font-size:11px;display:block}.wle-toggle-copy small{font-size:9px;color:var(--muted);display:block;margin-top:3px}.wle-switch{width:38px;height:22px;border:1px solid #536255;border-radius:99px;background:#26342a;padding:2px;cursor:pointer;transition:background .16s,border-color .16s;flex:none}.wle-switch span{height:16px;width:16px;display:block;border-radius:50%;background:#9ca99d;transition:transform .16s,background .16s}.wle-switch.on{background:#3c744b;border-color:#70ad7e}.wle-switch.on span{transform:translateX(16px);background:#e5f4e8}.wle-list-head{margin-top:20px;display:flex;align-items:center;justify-content:space-between}.wle-list-head .wle-control-label{margin:0}.wle-hint{font:9px 'DM Mono',monospace;color:#718276}.wle-elements{margin-top:9px;max-height:227px;overflow:auto;padding-right:3px;scrollbar-width:thin;scrollbar-color:#425348 transparent}.wle-element{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:8px;color:#c1cdc3;min-height:31px;border:1px solid transparent;cursor:pointer;transition:background .14s,border-color .14s,opacity .14s}.wle-element:hover{background:#1c2a20}.wle-element.active{background:#203427;border-color:rgba(129,201,151,.42);color:#e2f2e5}.wle-element.dragging{opacity:.42}.wle-element .wle-row-grip{color:#718176;flex:none;cursor:grab}.wle-element-name{font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}.wle-element-type{font:8px 'DM Mono',monospace;color:#75877a}.wle-eye{border:0;background:none;color:#738276;padding:2px;display:grid;place-items:center;cursor:pointer}.wle-eye:hover{color:var(--green)}.wle-eye.off{color:#d0a06c}.wle-hidden-row{opacity:.46}.wle-info-note{border-top:1px solid var(--line);margin-top:13px;padding-top:12px;display:flex;gap:8px;color:#89998c;font-size:9px;line-height:1.5}.wle-info-note svg{color:var(--green);flex:none;margin-top:1px}.wle-toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);padding:10px 14px;border-radius:999px;background:#d5efda;color:#193020;font-size:11px;font-weight:700;box-shadow:0 8px 28px #0005;z-index:20;white-space:nowrap;animation:wle-toast-in .2s ease-out}.wle-modal-backdrop{position:fixed;inset:0;z-index:10;background:rgba(4,9,5,.68);display:grid;place-items:center;padding:18px}.wle-modal{width:min(340px,100%);border-radius:16px;background:#1b2a20;border:1px solid #425749;padding:18px;box-shadow:0 20px 70px #0008}.wle-modal-head{display:flex;justify-content:space-between;align-items:center}.wle-modal-head h3{font-size:15px;margin:0}.wle-modal-close{background:none;color:var(--muted);border:0;cursor:pointer;padding:4px}.wle-modal p{font-size:10px;line-height:1.6;color:var(--muted);margin:8px 0 13px}.wle-mapping-item{padding:10px 11px;border:1px solid var(--line);border-radius:9px;margin-top:7px;display:flex;align-items:center;justify-content:space-between;font-size:10px}.wle-mapping-item b{font:9px 'DM Mono',monospace;color:var(--green);font-weight:500}.wle-mapping-item button{border:0;background:none;color:var(--muted);font-size:9px;cursor:pointer}.wle-mapping-item button:hover{color:var(--green)}@keyframes wle-toast-in{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}
        @media(max-width:740px){.wle-root{padding:14px 12px 24px}.wle-header{padding-bottom:14px;margin-bottom:13px}.wle-layout{grid-template-columns:1fr;gap:12px}.wle-stage{min-height:505px;padding:14px 12px 16px}.wle-stage:before{top:83px}.wle-watch-wrap{margin-top:24px;transform:scale(.91);transform-origin:top center;margin-bottom:-26px}.wle-case{width:282px;height:282px}.wle-screen{padding-left:29px;padding-right:29px}.wle-stage-foot{padding-top:9px}.wle-inspector{padding:16px}.wle-elements{max-height:215px}.wle-header .wle-tool span{display:none}.wle-header .wle-tool{padding:8px}.wle-brand strong{font-size:12px}}
        @media(max-width:360px){.wle-root{padding:11px 8px 18px}.wle-stage{min-height:468px}.wle-watch-wrap{transform:scale(.83);margin-bottom:-48px}.wle-head-actions{gap:5px}.wle-inspector{padding:13px}}
      `}</style>
      <div className="wle-grain" />
      <main className="wle-shell">
        <header className="wle-header">
          <div className="wle-brand">
            <div className="wle-brand-mark"><Watch size={18} /></div>
            <div><strong>PITCH CONTROL</strong><small>Wear OS · Layout studio</small></div>
          </div>
          <div className="wle-head-actions">
            <button className="wle-tool" type="button" onClick={undo} disabled={history.length === 0} aria-label="Undo last layout change"><Undo2 size={14} /><span>Undo</span></button>
            <button className="wle-tool" type="button" onClick={reset} aria-label="Reset to default layout"><RotateCcw size={13} /><span>Reset</span></button>
          </div>
        </header>

        <div className="wle-layout">
          <section className="wle-stage" aria-label="Interactive watch preview">
            <div className="wle-stage-top">
              <span className="wle-eyebrow">LIVE PREVIEW</span>
              <span className="wle-preview-tag">MATCH DAY</span>
            </div>
            <div className="wle-watch-wrap">
              <div className="wle-strap top" />
              <div className="wle-strap bottom" />
              <div className="wle-crown" />
              <div className="wle-case">
                <div className="wle-bezel">
                  <div className="wle-screen" onClick={() => setSelectedId("")}>
                    <div className="wle-watch-brand">PITCH CONTROL</div>
                    <div className="wle-watch-grid">{visibleItems.map(renderWatchItem)}</div>
                  </div>
                </div>
              </div>
            </div>
            <p className="wle-scroll-note"><span /> DRAG TO REORDER <span /></p>
            <div className="wle-stage-foot"><Smartphone size={13} /> Your match-day screen, shaped for one hand</div>
          </section>

          <section className="wle-inspector" aria-label="Layout controls">
            <div className="wle-inspector-head">
              <div><span className="wle-step">01 / CUSTOMIZE</span><h2>Layout controls</h2></div>
              <span className="wle-count">{visibleItems.length} visible</span>
            </div>
            <div className="wle-selected-box">
              <div><small>SELECTED ELEMENT</small><strong>{selectedItem ? (buttonNames[selectedId] ?? selectedItem.label) : "Choose an element"}</strong></div>
              <span className="wle-selected-meta">{selectedItem?.kind.toUpperCase() ?? "—"}</span>
            </div>

            <div className="wle-control-label">BUTTON SHAPE</div>
            {selectedItem?.kind === "button" ? (
              <div className="wle-shapes">
                {(["rounded", "pill", "square"] as const).map((shape) => (
                  <button key={shape} type="button" className={`wle-shape ${selectedShape === shape ? "active" : ""}`} onClick={() => updateShape(shape)}>
                    <ShapeGlyph shape={shape} /><span>{shape[0].toUpperCase() + shape.slice(1)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="wle-no-shape">Select a button in the watch preview or element list to change its shape.</div>
            )}

            <div className="wle-toggle-row">
              <div className="wle-toggle-copy"><strong>Show on watch</strong><small>Hide this element from the layout</small></div>
              <button
                type="button"
                className={`wle-switch ${selectedItem && !layout.hidden.includes(selectedId) ? "on" : ""}`}
                onClick={() => selectedItem && toggleVisible(selectedId)}
                disabled={!selectedItem}
                aria-label="Toggle selected element visibility"
                aria-pressed={Boolean(selectedItem && !layout.hidden.includes(selectedId))}
              ><span /></button>
            </div>

            <div className="wle-list-head">
              <div className="wle-control-label">WATCH ELEMENTS</div>
              <span className="wle-hint"><GripVertical size={10} style={{ verticalAlign: "-2px" }} /> drag to move</span>
            </div>
            <div className="wle-elements">
              {orderedItems.map((item) => (
                <div
                  key={item.id}
                  className={`wle-element ${selectedId === item.id ? "active" : ""} ${layout.hidden.includes(item.id) ? "wle-hidden-row" : ""} ${draggingId === item.id ? "dragging" : ""}`}
                  onClick={() => chooseElement(item.id)}
                  onPointerDown={(event) => {
                    if ((event.target as HTMLElement).closest(".wle-eye")) return;
                    event.preventDefault();
                    dragRef.current = item.id;
                    setDraggingId(item.id);
                    setSelectedId(item.id);
                  }}
                  data-layout-id={item.id}
                >
                  <GripVertical className="wle-row-grip" size={13} />
                  <span className="wle-element-name">{buttonNames[item.id] ?? item.label}</span>
                  <span className="wle-element-type">{item.kind === "button" ? "BTN" : item.kind.toUpperCase()}</span>
                  <button
                    type="button"
                    className={`wle-eye ${layout.hidden.includes(item.id) ? "off" : ""}`}
                    aria-label={`${layout.hidden.includes(item.id) ? "Show" : "Hide"} ${item.label}`}
                    onClick={(event) => { event.stopPropagation(); toggleVisible(item.id); }}
                  >
                    {layout.hidden.includes(item.id) ? <X size={12} /> : <Check size={12} />}
                  </button>
                </div>
              ))}
            </div>
            <div className="wle-info-note"><Clock3 size={13} /><span>Tap a watch button to try it. Events queue locally; your phone syncs them after the match.</span></div>
          </section>
        </div>
      </main>

      {toast && <div className="wle-toast" role="status">{toast}</div>}
      {mappingOpen && (
        <div className="wle-modal-backdrop" onClick={() => setMappingOpen(false)}>
          <div className="wle-modal" role="dialog" aria-modal="true" aria-labelledby="wle-map-title" onClick={(event) => event.stopPropagation()}>
            <div className="wle-modal-head"><h3 id="wle-map-title">Physical-button mapping</h3><button className="wle-modal-close" onClick={() => setMappingOpen(false)} aria-label="Close mappings"><X size={17} /></button></div>
            <p>Use the watch’s physical buttons to trigger a match-day action without touching the screen.</p>
            {[["Upper button", "Pause / resume clock"], ["Lower button", "Start goal"]].map(([button, action]) => (
              <div className="wle-mapping-item" key={button}><span>{button}</span><b>{action}</b><button onClick={() => { setToast(`${button} action changed`); setMappingOpen(false); }}>Change</button></div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default WearLayoutEditor;
