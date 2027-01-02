import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import QueryLibrary, {
  filterLibrary,
  type HistoryItem,
} from "../src/components/editor/QueryLibrary";
import type { ConnectionInfo } from "../src/lib/types";

const connections: ConnectionInfo[] = [
  {
    id: "local",
    name: "Sample shop",
    driver: "sqlite",
    database: "shop.db",
    connected: true,
  },
  {
    id: "remote",
    name: "Reporting",
    driver: "postgres",
    database: "reports",
    connected: false,
  },
];
const item: HistoryItem = {
  id: "q",
  sql: "SELECT * FROM orders",
  rows: 2,
  elapsed: 5,
  time: "2027-01-02T10:00:00Z",
};
const success = { ...item, id: "q1", connectionId: "local" };
const failure = {
  ...item,
  id: "q2",
  connectionId: "local",
  sql: "SELECT * FROM items",
  error: "No such table",
};
const other = { ...failure, id: "q3", connectionId: "remote" };
const entries = [item, success, failure, other];

describe("query library", () => {
  it("finds SQL, connection names and database errors without changing history order", () => {
    expect(filterLibrary(entries, connections, "  OrDeRs ")).toEqual([
      item,
      success,
    ]);
    expect(filterLibrary(entries, connections, "reporting")).toEqual([other]);
    expect(filterLibrary(entries, connections, "NO SUCH")).toEqual([
      failure,
      other,
    ]);
    expect(filterLibrary(entries, connections, "missing")).toEqual([]);
  });
  it("combines failure and connection filters without assigning old entries to a profile", () => {
    expect(filterLibrary(entries, connections, "", "local", true)).toEqual([
      failure,
    ]);
    expect(filterLibrary(entries, connections, "", "remote")).toEqual([other]);
    expect(
      filterLibrary(entries, connections, "items", "local", false),
    ).toEqual([failure]);
    expect(filterLibrary(entries, connections, "")).toEqual(entries);
  });
  it("searches saved queries by name and SQL", () => {
    const saved = [{ id: "saved", name: "Weekly report", sql: "SELECT 42" }];
    expect(filterLibrary(saved, connections, "Weekly")).toEqual(saved);
    expect(filterLibrary(saved, connections, "42")).toEqual(saved);
    expect(filterLibrary(saved, connections, "reporting")).toEqual([]);
  });
  it("shows sources and accessible filters without running any history item", () => {
    const onOpen = vi.fn();
    const html = renderToStaticMarkup(
      <QueryLibrary
        view="history"
        entries={entries}
        connections={connections}
        connectionId="local"
        onOpen={onOpen}
        onBack={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    for (const label of [
      "Search query history",
      "This connection",
      "Failed only",
      "Earlier session",
      "Sample shop",
      "Reporting",
      "Remove history entry",
      "4 of 4",
    ]) {
      expect(html).toContain(label);
    }
    expect(onOpen).not.toHaveBeenCalled();
  });
});
