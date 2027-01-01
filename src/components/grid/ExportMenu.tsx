import { useState } from "react";
import type { QueryResult } from "../../lib/types";
import { exportRowSummary, rowsForExport } from "./exportUtils";

interface ExportMenuProps {
  result: QueryResult | null;
  matches: readonly number[] | null;
  onExport: (format: "csv" | "json", data: QueryResult) => void;
  onBackup?: () => void;
}

export function ExportMenu({
  result,
  matches,
  onExport,
  onBackup,
}: ExportMenuProps) {
  // Closing this menu resets the choice for the next export.
  const [matchingOnly, setMatchingOnly] = useState(false);
  const summary = result && exportRowSummary(result, matches, matchingOnly);
  const disabled = !result || (matchingOnly && matches?.length === 0);

  return (
    <div
      className="export-menu"
      id="export-options"
      role="group"
      aria-label="Export options"
    >
      {summary && (
        <div id="export-row-summary" className="export-menu-note" role="status">
          <strong>{summary.label}</strong>
          {summary.detail && <span>{summary.detail}</span>}
          {result.truncated && (
            <span>Query limit reached. Only loaded rows are available.</span>
          )}
        </div>
      )}
      {summary && summary.hiddenRows > 0 && (
        <label className="export-scope">
          <input
            type="checkbox"
            checked={matchingOnly}
            onChange={(event) => setMatchingOnly(event.target.checked)}
            aria-describedby="export-row-summary"
          />
          Matching rows only ({summary.visibleRows.toLocaleString("en-US")})
        </label>
      )}
      {(["csv", "json"] as const).map((format) => (
        <button
          key={format}
          aria-describedby={summary ? "export-row-summary" : undefined}
          disabled={disabled}
          onClick={() => {
            if (result && !disabled) {
              onExport(format, rowsForExport(result, matches, matchingOnly));
            }
          }}
        >
          Export as {format.toUpperCase()}
        </button>
      ))}
      {onBackup && <button onClick={onBackup}>Backup SQLite file</button>}
    </div>
  );
}
