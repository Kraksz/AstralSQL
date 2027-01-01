import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExportMenu } from "../src/components/grid/ExportMenu";
import { orderedRowIndices } from "../src/components/grid/VirtualTable";
import {
  exportRowSummary,
  matchingRowIndices,
  rowsForExport,
  toCsv,
  toJson,
} from "../src/components/grid/exportUtils";
import type { QueryResult } from "../src/lib/types";

const result: QueryResult = {
  columns: [
    { name: "status", dataType: "TEXT" },
    { name: "count", dataType: "INTEGER" },
  ],
  rows: [
    ["completed", 50],
    ["shipped", 25],
    ["processing", 25],
  ],
  rowsAffected: 0,
  elapsedMs: 1,
  truncated: false,
};

describe("Filtered exports", () => {
  it("uses the same matches in the grid, summary, CSV and JSON", () => {
    const matches = matchingRowIndices(result.rows, "  ShIPpeD ");
    expect(matches).toEqual([1]);
    expect(rowsForExport(result, matches, false)).toBe(result);
    const subset = rowsForExport(result, matches, true);
    expect(exportRowSummary(result, matches, true)).toMatchObject({
      label: "Exports 1 matching row",
      detail: "Excludes 2 hidden rows.",
    });
    expect(toCsv(subset)).toBe("status,count\r\nshipped,25");
    expect(JSON.parse(toJson(subset))).toEqual([
      { status: "shipped", count: 25 },
    ]);
  });

  it("never falls back to all rows for an empty match list", () => {
    const matches = matchingRowIndices(result.rows, "absent");
    expect(matches).toEqual([]);
    expect(exportRowSummary(result, matches, true).visibleRows).toBe(0);
    expect(rowsForExport(result, matches, true).rows).toEqual([]);
    expect(matchingRowIndices(result.rows, "  ")).toBeNull();
    expect(rowsForExport(result, null, false)).toBe(result);
  });

  it("keeps all matches beyond the visible viewport and preserves metadata", () => {
    const large = {
      ...result,
      truncated: true,
      rows: Array.from({ length: 10000 }, (_, i) => [
        i % 2 ? "odd" : "even",
        i,
      ]),
    };
    const matches = matchingRowIndices(large.rows, "odd");
    const subset = rowsForExport(large, matches, true);
    expect(subset.truncated).toBe(true);
    expect(subset.columns).toBe(large.columns);
    expect(subset.rows).toHaveLength(5000);
    expect(subset.rows.at(-1)).toEqual(["odd", 9999]);
    expect(large.rows).toHaveLength(10000);
  });

  it("preserves CSV formula escaping, binary data and exact integers", () => {
    const typed = {
      ...result,
      rows: [
        ["=SUM(1,2)", 9007199254740993n],
        [null, new Uint8Array([0x01, 0xab])],
      ],
    };
    const select = (filter: string) =>
      rowsForExport(typed, matchingRowIndices(typed.rows, filter), true);
    expect(toCsv(select("SUM"))).toContain(`"'=SUM(1,2)",9007199254740993`);
    expect(JSON.parse(toJson(select("993")))[0].count).toBe("9007199254740993");
    expect(select("NULL").rows).toEqual(select("0x01AB").rows);
    expect(select("0x01ab").rows).toHaveLength(1);
  });

  it("preserves query order and original deletion indices when sorting a subset", () => {
    const matches = matchingRowIndices(result.rows, "25");
    const grid = orderedRowIndices(result.rows, matches, {
      index: 0,
      descending: false,
    });
    expect(grid).toEqual([2, 1]);
    expect(matches).toEqual([1, 2]);
    expect(rowsForExport(result, matches, true).rows).toEqual([
      ["shipped", 25],
      ["processing", 25],
    ]);
  });

  it("orders text naturally, keeps ties stable and handles nulls", () => {
    const rows = [["row 10"], ["row 2"], [null], ["row 2"], [undefined]];
    expect(
      orderedRowIndices(rows, null, { index: 0, descending: false }),
    ).toEqual([2, 4, 1, 3, 0]);
    expect(
      orderedRowIndices(rows, null, { index: 0, descending: true }),
    ).toEqual([0, 1, 3, 2, 4]);
    expect(
      orderedRowIndices([[10], [2], [3]], null, {
        index: 0,
        descending: false,
      }),
    ).toEqual([1, 2, 0]);
  });

  it("offers an unchecked choice only when the filter hides rows", () => {
    const menu = (search: string) =>
      renderToStaticMarkup(
        <ExportMenu
          result={{ ...result, truncated: true }}
          matches={matchingRowIndices(result.rows, search)}
          onExport={() => {}}
          onBackup={() => {}}
        />,
      );
    expect(menu("shipped")).toContain("Matching rows only (1)");
    expect(menu("shipped")).not.toContain("checked=");
    expect(menu("shipped")).toContain("Exports all 3 rows");
    expect(menu("shipped")).toContain("Only loaded rows");
    expect(menu("shipped")).toContain("Backup SQLite file");
    expect(menu("")).not.toContain("Matching rows only");
    expect(menu("5")).not.toContain("Matching rows only");
  });
});
