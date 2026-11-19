import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { ALTERNATIVE_POSITIONS, RankedPreviewFrame } from "./_RankedPreviewFrame";
import "./RankedRows.css";

export function RankedRows() {
  const [expandedRank, setExpandedRank] = useState<number | null>(null);

  return (
    <RankedPreviewFrame>
      <div className="ranked-rows-list" role="list" aria-label="Other position fits for Aaron">
        {ALTERNATIVE_POSITIONS.map((position) => {
          const expanded = expandedRank === position.rank;
          return (
            <div className={`ranked-row-wrap${expanded ? " is-expanded" : ""}`} key={position.rank} role="listitem">
              <button
                className="ranked-row-button"
                type="button"
                aria-expanded={expanded}
                aria-label={`Rank ${position.rank}, ${position.name} (${position.code}), ${position.score} out of 100. ${expanded ? "Hide" : "Show"} score details.`}
                onClick={() => setExpandedRank(expanded ? null : position.rank)}
              >
                <span className="ranked-row-number" aria-label={`Rank ${position.rank}`}>
                  <span className="ranked-row-hash">#</span>{position.rank}
                </span>
                <span className="ranked-row-role">
                  <span className="ranked-row-code">{position.code}</span>
                  <span className="ranked-row-name">{position.name}</span>
                </span>
                <span className="ranked-row-score" aria-label={`${position.score} out of 100`}>
                  <strong>{position.score}</strong><small>/100</small>
                </span>
                <ChevronRight className="ranked-row-chevron" size={15} aria-hidden="true" />
              </button>
              {expanded && (
                <div className="ranked-row-detail" role="status">
                  <span className="ranked-detail-mark" aria-hidden="true" />
                  <span><strong>{position.score}/100 fit score</strong> · Score details for Aaron at {position.name}.</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </RankedPreviewFrame>
  );
}
