import { useState } from "react";
import { ALTERNATIVE_POSITIONS, RankedPreviewFrame } from "./_RankedPreviewFrame";

export function RankedSummary() {
  const [expandedRank, setExpandedRank] = useState<number | null>(null);

  return (
    <RankedPreviewFrame>
      <div className="ranked-summary">
        <div className="ranked-summary-sequence" role="group" aria-label="Alternative position fits, ranked">
          {ALTERNATIVE_POSITIONS.map((position, index) => (
            <div className="ranked-summary-item-wrap" key={position.code}>
              <button
                className={`ranked-summary-item${expandedRank === position.rank ? " is-open" : ""}`}
                type="button"
                aria-label={`Rank ${position.rank}, ${position.code}, ${position.name}, score ${position.score} out of 100. Tap for score details.`}
                aria-expanded={expandedRank === position.rank}
                onClick={() => setExpandedRank((current) => current === position.rank ? null : position.rank)}
              >
                <span className="ranked-summary-rank">{position.rank}</span>
                <span className="ranked-summary-code">{position.code}</span>
                <span className="ranked-summary-score" aria-label={`${position.score} out of 100`}>
                  {position.score}<small>/100</small>
                </span>
              </button>
              {index < ALTERNATIVE_POSITIONS.length - 1 && (
                <span className="ranked-summary-separator" aria-hidden="true">·</span>
              )}
            </div>
          ))}
        </div>

        <div className="ranked-summary-key" aria-label="Position abbreviation key">
          {ALTERNATIVE_POSITIONS.map((position) => (
            <span key={position.code}>
              <strong>{position.code}</strong>
              <span>{position.name}</span>
            </span>
          ))}
        </div>

        {expandedRank !== null && (
          <div className="ranked-summary-detail" role="status">
            <strong>{ALTERNATIVE_POSITIONS[expandedRank - 1].name}</strong>
            <span>
              Score detail · {ALTERNATIVE_POSITIONS[expandedRank - 1].score}/100 fit for Aaron.
              An alternative fit, not an assignment or probability.
            </span>
          </div>
        )}
      </div>

      <style>{`
        .ranked-summary {
          padding: 8px 7px 1px;
        }
        .ranked-summary-sequence {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 2px;
        }
        .ranked-summary-item-wrap {
          min-width: 0;
          display: flex;
          align-items: center;
          gap: 5px;
        }
        .ranked-summary-item {
          min-height: 37px;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 0 7px;
          border: 1px solid transparent;
          border-radius: 9px;
          color: var(--pc-foreground);
          background: var(--pc-secondary);
          font: inherit;
          cursor: pointer;
          transition: transform 140ms ease, opacity 140ms ease;
        }
        .ranked-summary-item:hover {
          opacity: .86;
        }
        .ranked-summary-item:active {
          transform: scale(.97);
        }
        .ranked-summary-item:focus-visible {
          outline: 2px solid var(--pc-primary);
          outline-offset: 2px;
        }
        .ranked-summary-item.is-open {
          border-color: var(--pc-primary);
          background: color-mix(in srgb, var(--pc-secondary) 72%, var(--pc-primary));
        }
        .ranked-summary-rank {
          width: 15px;
          height: 15px;
          display: grid;
          place-items: center;
          flex: 0 0 auto;
          border-radius: 50%;
          color: var(--pc-muted-foreground);
          background: var(--pc-background);
          font-size: 9px;
          font-weight: 750;
          line-height: 1;
        }
        .ranked-summary-code {
          color: var(--pc-primary);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .01em;
        }
        .ranked-summary-score {
          color: var(--pc-foreground);
          font-size: 12px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
        }
        .ranked-summary-score small {
          color: var(--pc-muted-foreground);
          font-size: 8px;
          font-weight: 550;
        }
        .ranked-summary-separator {
          color: var(--pc-muted-foreground);
          font-size: 14px;
          line-height: 1;
        }
        .ranked-summary-key {
          display: flex;
          flex-wrap: wrap;
          gap: 4px 12px;
          margin: 7px 2px 0;
          color: var(--pc-muted-foreground);
          font-size: 9px;
          line-height: 13px;
        }
        .ranked-summary-key > span {
          display: inline-flex;
          align-items: baseline;
          gap: 4px;
        }
        .ranked-summary-key strong {
          color: var(--pc-primary);
          font-size: 9px;
          font-weight: 800;
        }
        .ranked-summary-detail {
          display: flex;
          flex-direction: column;
          gap: 2px;
          margin: 8px 1px 0;
          padding: 7px 9px;
          border-left: 2px solid var(--pc-primary);
          border-radius: 0 7px 7px 0;
          color: var(--pc-muted-foreground);
          background: var(--pc-background);
          font-size: 9px;
          line-height: 13px;
        }
        .ranked-summary-detail strong {
          color: var(--pc-foreground);
          font-size: 10px;
        }
        @media (max-width: 365px) {
          .ranked-summary { padding-right: 2px; padding-left: 2px; }
          .ranked-summary-item-wrap { gap: 3px; }
          .ranked-summary-item { gap: 4px; padding: 0 5px; }
        }
      `}</style>
    </RankedPreviewFrame>
  );
}
