import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import VirtualTable from "../src/components/grid/VirtualTable";
import { matchingRowIndices } from "../src/components/grid/exportUtils";
import type { QueryResult } from "../src/lib/types";

const emptyResult: QueryResult = {
  columns: [{ name: "status", dataType: "TEXT" }],
  rows: [],
  rowsAffected: 0,
  elapsedMs: 0,
  truncated: false,
};

describe("VirtualTable empty states", () => {
  it.each(["", "   ", "cancelled"])(
    "reports an empty query result with filter %j",
    (filter) => {
      const html = renderToStaticMarkup(
        <VirtualTable
          result={emptyResult}
          matches={matchingRowIndices(emptyResult.rows, filter)}
        />,
      );
      expect(html).toContain("No rows returned");
      expect(html).toContain("Your statement ran successfully.");
    },
  );

  it("suggests a different filter only when rows were filtered out", () => {
    const result = { ...emptyResult, rows: [["completed"]] };
    const html = renderToStaticMarkup(
      <VirtualTable
        result={result}
        matches={matchingRowIndices(result.rows, "cancelled")}
      />,
    );
    expect(html).toContain("No matching rows");
    expect(html).toContain("Try a different filter.");
  });
});
