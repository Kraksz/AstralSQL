import { describe, expect, it, vi } from "vitest";
import {
  matchesPaletteAction,
  type PaletteAction,
} from "../src/components/command/CommandPalette";
import { playgroundExamples } from "../src/lib/playgroundExamples";

const run = vi.fn();
const examples: PaletteAction[] = playgroundExamples.map(
  ({ name, detail, sql }) => ({
    id: `example-${name}`,
    label: name,
    detail: `Example · ${detail}`,
    searchText: sql,
    run,
  }),
);
const savedAction: PaletteAction = {
  id: "saved-1",
  label: "Monthly report",
  detail: "Saved query",
  run,
};
const matches = (query: string) =>
  [...examples, savedAction]
    .filter((action) => matchesPaletteAction(action, query))
    .map((action) => action.label);

describe("command palette matching", () => {
  it("matches SQL keywords in the bundled examples", () => {
    expect(matches("group by")).toContain("Orders by status");
    expect(matches("  NOT   EXISTS  ")).toEqual(["Unsold products"]);
    expect(run).not.toHaveBeenCalled();
  });

  it("matches SQL across line breaks", () => {
    expect(
      matches("SELECT status, count(*) as order_count\nfrom orders"),
    ).toContain("Orders by status");
  });

  it("still matches titles and descriptions case-insensitively", () => {
    expect(matches("LOW STOCK")).toEqual(["Low stock"]);
    expect(matches("Fewer Than 50")).toEqual(["Low stock"]);
    expect(matches("monthly report")).toEqual(["Monthly report"]);
  });

  it("keeps empty searches and no matches predictable", () => {
    expect(matches(" \t ")).toHaveLength(examples.length + 1);
    expect(matches("nonexistent clause")).toEqual([]);
  });

  it("does not match SQL against a saved action without search text", () => {
    expect(matchesPaletteAction(savedAction, "group by")).toBe(false);
  });
});
