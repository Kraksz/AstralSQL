import { useMemo, useState } from "react";
import { ArrowRight, FileCode2, History, Search, Star, X } from "lucide-react";
import type { ConnectionInfo } from "../../lib/types";

export interface SavedQuery {
  id: string;
  name: string;
  sql: string;
}
export interface HistoryItem {
  id: string;
  // Entries saved before history tracked the connection have no source ID.
  connectionId?: string;
  sql: string;
  time: string;
  rows: number;
  elapsed: number;
  error?: string;
}
type Entry = HistoryItem | SavedQuery;

function source(entry: HistoryItem, connections: ConnectionInfo[]) {
  if (!entry.connectionId) return "Earlier session";
  return (
    connections.find((c) => c.id === entry.connectionId)?.name ??
    "Unavailable connection"
  );
}

export function filterLibrary(
  entries: Entry[],
  connections: ConnectionInfo[],
  search: string,
  currentOnly?: string,
  failuresOnly = false,
) {
  const needle = search.trim().toLowerCase();
  return entries.filter((entry) => {
    if ("name" in entry) {
      return (
        !currentOnly &&
        !failuresOnly &&
        (!needle ||
          entry.name.toLowerCase().includes(needle) ||
          entry.sql.toLowerCase().includes(needle))
      );
    }
    if (currentOnly && entry.connectionId !== currentOnly) return false;
    if (failuresOnly && !entry.error) return false;
    return (
      !needle ||
      entry.sql.toLowerCase().includes(needle) ||
      source(entry, connections).toLowerCase().includes(needle) ||
      entry.error?.toLowerCase().includes(needle)
    );
  });
}

export default function QueryLibrary({
  view,
  entries,
  connections,
  connectionId,
  onOpen,
  onRemove,
  onBack,
}: {
  view: "saved" | "history";
  entries: Entry[];
  connections: ConnectionInfo[];
  connectionId: string;
  onOpen: (sql: string, name: string) => void;
  onRemove: (id: string) => void;
  onBack: () => void;
}) {
  const saved = view === "saved";
  const [search, setSearch] = useState("");
  const [current, setCurrent] = useState(false);
  const [failed, setFailed] = useState(false);
  const matches = useMemo(
    () =>
      filterLibrary(
        entries,
        connections,
        search,
        current ? connectionId : undefined,
        failed,
      ),
    [entries, connections, search, current, connectionId, failed],
  );
  const active = connections.find((c) => c.id === connectionId)?.name;
  return (
    <section className="library-view">
      <div className="library-title">
        <div>
          <h2>{saved ? "Saved queries" : "Query history"}</h2>
          <p>
            {saved
              ? "Open a saved query in a new tab."
              : "Your last 100 queries, stored on this device."}
          </p>
        </div>
        <button className="secondary-button" onClick={onBack}>
          Back to editor <ArrowRight size={14} />
        </button>
      </div>
      {entries.length > 0 && (
        <div className="library-controls">
          <label className="library-search">
            <Search size={15} />
            <input
              type="search"
              aria-label={
                saved ? "Search saved queries" : "Search query history"
              }
              placeholder={
                saved
                  ? "Search names or SQL"
                  : "Search SQL, connections or errors"
              }
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {!saved && (
            <>
              <button
                type="button"
                aria-pressed={current}
                disabled={!active}
                onClick={() => setCurrent(!current)}
              >
                This connection
              </button>
              <button
                type="button"
                aria-pressed={failed}
                onClick={() => setFailed(!failed)}
              >
                Failed only
              </button>
            </>
          )}
          <span role="status">
            {matches.length} of {entries.length}
          </span>
        </div>
      )}
      {!matches.length ? (
        <div className="empty-state">
          {entries.length ? <Search size={28} /> : <Star size={28} />}
          <h3>
            {entries.length
              ? "No matching queries"
              : saved
                ? "Your collection starts here."
                : "A fresh start."}
          </h3>
          {entries.length ? (
            <button
              className="secondary-button"
              onClick={() => {
                setSearch("");
                setFailed(false);
                setCurrent(false);
              }}
            >
              Clear filters
            </button>
          ) : (
            <p>
              {saved
                ? "Save your current query with Ctrl + S."
                : "Run a query to see it here."}
            </p>
          )}
        </div>
      ) : (
        matches.map((entry) => {
          const isSaved = "name" in entry;
          const title = isSaved
            ? entry.name
            : new Date(entry.time).toLocaleString();
          return (
            <article className="query-card" key={entry.id}>
              {isSaved ? <FileCode2 size={18} /> : <History size={18} />}
              <button
                onClick={() =>
                  onOpen(entry.sql, isSaved ? entry.name : "From history")
                }
              >
                <strong>
                  {title}
                  {!isSaved && (
                    <span>
                      {source(entry, connections)} ·{" "}
                      {entry.error
                        ? "Failed"
                        : `${entry.rows} rows · ${entry.elapsed.toFixed(1)} ms`}
                    </span>
                  )}
                </strong>
                <code>{entry.sql}</code>
                {!isSaved && entry.error && (
                  <small className="error-text">{entry.error}</small>
                )}
              </button>
              <button
                className="icon-button"
                aria-label={`Remove ${isSaved ? "saved query" : "history entry"} ${title}`}
                onClick={() => onRemove(entry.id)}
              >
                <X size={16} />
              </button>
            </article>
          );
        })
      )}
    </section>
  );
}
