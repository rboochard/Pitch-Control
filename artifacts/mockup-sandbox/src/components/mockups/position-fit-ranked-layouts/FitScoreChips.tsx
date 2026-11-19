import { useState } from "react";
import { ALTERNATIVE_POSITIONS, RankedPreviewFrame } from "./_RankedPreviewFrame";
import "./FitScoreChips.css";

export function FitScoreChips() {
  const [openRank, setOpenRank] = useState<number | null>(null);

  return (
    <RankedPreviewFrame>
      <div className="fit-score-chip-area">
        <div className="fit-score-chip-grid" aria-label="Alternative position fits, ranked">
          {ALTERNATIVE_POSITIONS.map((position) => {
            const expanded = openRank === position.rank;
            return (
              <button
                className={`fit-score-chip${expanded ? " is-open" : ""}`}
                key={position.rank}
                type="button"
                aria-label={`Rank ${position.rank}, ${position.name}, ${position.score} out of 100 fit score`}
                aria-expanded={expanded}
                onClick={() => setOpenRank(expanded ? null : position.rank)}
              >
                <span className="fit-score-chip-top">
                  <span className="fit-score-chip-rank">#{position.rank}</span>
                  <span className="fit-score-chip-score">
                    {position.score}<small>/100</small>
                  </span>
                </span>
                <span className="fit-score-chip-name">{position.name}</span>
                <span className="fit-score-chip-code">{position.code}</span>
              </button>
            );
          })}
        </div>
        {openRank !== null ? (
          <div className="fit-score-chip-detail" role="status" aria-live="polite">
            <strong>{ALTERNATIVE_POSITIONS[openRank - 1].name}</strong>
            <span>{ALTERNATIVE_POSITIONS[openRank - 1].score} out of 100 fit score</span>
          </div>
        ) : null}
      </div>
    </RankedPreviewFrame>
  );
}
