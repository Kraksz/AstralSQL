import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import { seedDemoDatabase } from "../src/lib/demoData";
import { playgroundExamples } from "../src/lib/playgroundExamples";
import {
  executeSql,
  isBrowserRead,
  normalizeMaxRows,
  readSchema,
} from "../src/lib/sqliteEngine";
import {
  exportRowSummary,
  matchingRowIndices,
  toCsv,
  toJson,
} from "../src/components/grid/exportUtils";
import type { QueryResult } from "../src/lib/types";

let SQL: SqlJsStatic;
let db: Database;
beforeAll(async () => {
  SQL = await initSqlJs();
});
beforeEach(() => {
  db = new SQL.Database();
  seedDemoDatabase(db);
});
afterEach(() => db.close());

describe("Playground examples", () => {
  it.each(playgroundExamples)(
    "$name runs read-only on the seeded data",
    ({ sql }) => {
      db.run("PRAGMA query_only = ON");
      const result = executeSql(db, sql);
      expect(result.rows.length).toBeGreaterThan(0);
      expect(result.truncated).toBe(false);
      expect(result.rowsAffected).toBe(0);
    },
  );

  it("matches the handbook and breaks product ties in a stable order", () => {
    const run = (name: string) =>
      executeSql(db, playgroundExamples.find((item) => item.name === name)!.sql)
        .rows;
    expect(run("Orders by status")).toEqual([
      ["completed", 50],
      ["processing", 25],
      ["shipped", 25],
    ]);
    expect(run("Low stock").map((row) => row[1])).toEqual([21, 37, 41, 48]);
    expect(run("Top products").slice(0, 2)).toEqual([
      ["Atlas USB hub", 24],
      ["Voyager backpack", 24],
    ]);
    const unsoldNames = run("Unsold products").map((row) => row[0]);
    expect(unsoldNames).toHaveLength(6);
    expect(unsoldNames).toContain("Stellar monitor");
    expect(run("Running sales").at(-1)).toEqual(["2026-09-05", 1461, 7791]);
  });

  it("filters inventory by the number of products in each category", () => {
    const sql = playgroundExamples.find(
      (item) => item.name === "Inventory by category",
    )!.sql;
    const accessories = ["Accessories", 5, 489, 29501];
    expect(executeSql(db, sql).rows).toEqual([
      accessories,
      ["Audio", 2, 101, 16969],
      ["Lighting", 2, 97, 8223],
    ]);
    expect(executeSql(db, sql.replace(">= 2", ">= 3")).rows).toEqual([
      accessories,
    ]);
  });

  it("includes products with no order lines at all in Unsold products", () => {
    const disposable = new SQL.Database();
    try {
      disposable.run(`
        CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, stock INTEGER, price INTEGER);
        CREATE TABLE orders (id INTEGER PRIMARY KEY, status TEXT);
        CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, quantity INTEGER);
        INSERT INTO products VALUES
          (1, 'Completed product', 10, 100),
          (2, 'Processing-only product', 15, 200),
          (3, 'Never ordered product', 20, 300);
        INSERT INTO orders VALUES (10, 'completed'), (11, 'processing');
        INSERT INTO order_items VALUES (100, 10, 1, 1), (101, 11, 2, 2);
      `);
      const sql = playgroundExamples.find(
        (item) => item.name === "Unsold products",
      )!.sql;
      const result = executeSql(disposable, sql);
      expect(result.rows).toEqual([
        ["Processing-only product", 15, 200],
        ["Never ordered product", 20, 300],
      ]);
    } finally {
      disposable.close();
    }
  });
});

describe("SQLite playground engine", () => {
  it("executes real joins over the seeded relational dataset", () => {
    const result = executeSql(
      db,
      "SELECT u.name, COUNT(o.id) AS order_count FROM users u JOIN orders o ON o.user_id = u.id GROUP BY u.id ORDER BY u.id",
    );
    expect(result.rows).toHaveLength(100);
    expect(result.rows[0]).toEqual(["Olivia Bennett", 1]);
    expect(result.rowsAffected).toBe(0);
  });

  it("caps rows while iterating an unbounded recursive query", () => {
    const result = executeSql(
      db,
      "WITH RECURSIVE counter(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM counter) SELECT n FROM counter",
      9,
    );
    expect(result.rows).toHaveLength(9);
    expect(result.rows[8]).toEqual([9]);
    expect(result.truncated).toBe(true);
  });

  it("distinguishes a complete result from truncation", () => {
    expect(executeSql(db, "SELECT id FROM users LIMIT 5", 5).truncated).toBe(
      false,
    );
    expect(executeSql(db, "SELECT id FROM users LIMIT 6", 5).truncated).toBe(
      true,
    );
  });

  it("rejects multiple statements without executing a trailing mutation", () => {
    expect(() => executeSql(db, "SELECT 1; DELETE FROM users;")).toThrow(
      /one SQL statement/,
    );
    expect(executeSql(db, "SELECT COUNT(*) FROM users").rows[0]).toEqual([100]);
    expect(() =>
      executeSql(db, "UPDATE users SET name = 'changed'; SELECT 1;"),
    ).toThrow(/one SQL statement/);
    expect(
      executeSql(db, "SELECT name FROM users WHERE id = 1").rows[0],
    ).toEqual(["Olivia Bennett"]);
  });

  it("does not apply prepare-time PRAGMA side effects in rejected SQL", () => {
    expect(() => executeSql(db, "SELECT 1; PRAGMA foreign_keys=OFF")).toThrow(
      /one SQL statement/,
    );
    expect(executeSql(db, "PRAGMA foreign_keys").rows[0]).toEqual([1]);
    expect(() => executeSql(db, "PRAGMA foreign_keys=OFF; SELECT 1")).toThrow(
      /one SQL statement/,
    );
    expect(executeSql(db, "PRAGMA foreign_keys").rows[0]).toEqual([1]);
    expect(() => executeSql(db, "; PRAGMA foreign_keys=OFF; SELECT 1")).toThrow(
      /one SQL statement/,
    );
    expect(executeSql(db, "PRAGMA foreign_keys").rows[0]).toEqual([1]);
    expect(() =>
      executeSql(
        db,
        "EXPLAIN /* preparation still applies pragmas */ PRAGMA foreign_keys=OFF; SELECT 1",
      ),
    ).toThrow(/one SQL statement/);
    expect(executeSql(db, "PRAGMA foreign_keys").rows[0]).toEqual([1]);
  });

  it("uses SQLite statement boundaries for comments, quoted strings, and triggers", () => {
    expect(
      executeSql(
        db,
        "-- semicolon ; is a comment\nSELECT 'literal;value' AS example; /* tail ; */",
      ).rows[0],
    ).toEqual(["literal;value"]);
    expect(() =>
      executeSql(
        db,
        "CREATE TRIGGER update_name AFTER UPDATE OF plan ON users BEGIN UPDATE users SET name = 'updated' WHERE id = NEW.id; END;",
      ),
    ).not.toThrow();
  });

  it("retains integers beyond the JavaScript safe integer range exactly", () => {
    const result = executeSql(
      db,
      "SELECT 9223372036854775807 AS large_number, 42 AS ordinary_number",
    );
    expect(result.rows[0]).toEqual(["9223372036854775807", 42]);
    expect(result.columns.map((column) => column.dataType)).toEqual([
      "INTEGER",
      "INTEGER",
    ]);
  });

  it("persists mutations in valid SQLite bytes and reports affected rows", () => {
    const result = executeSql(
      db,
      "UPDATE users SET plan = 'Team' WHERE id <= 3",
    );
    expect(result.rowsAffected).toBe(3);
    const reopened = new SQL.Database(db.export());
    expect(
      executeSql(
        reopened,
        "SELECT count(*) FROM users WHERE id <= 3 AND plan = 'Team'",
      ).rows[0],
    ).toEqual([3]);
    reopened.close();
  });

  it("finishes a bounded write with RETURNING without dropping the mutation", () => {
    const result = executeSql(
      db,
      "UPDATE users SET plan = 'Pro' RETURNING id",
      2,
    );
    expect(result.rows).toHaveLength(2);
    expect(result.truncated).toBe(true);
    expect(result.rowsAffected).toBe(100);
    expect(
      executeSql(db, "SELECT count(*) FROM users WHERE plan = 'Pro'").rows[0],
    ).toEqual([100]);
  });

  it("exposes primary keys and declared foreign key relationships", () => {
    const schema = readSchema(db);
    expect(schema.map((table) => table.name)).toEqual([
      "order_items",
      "orders",
      "products",
      "users",
    ]);
    expect(
      schema.find((table) => table.name === "orders")?.foreignKeys,
    ).toEqual([
      { column: "user_id", referencedTable: "users", referencedColumn: "id" },
    ]);
    expect(
      schema.find((table) => table.name === "users")?.columns[0],
    ).toMatchObject({ primaryKey: true, nullable: false });
  });

  it("rejects unsupported explicit transaction mode instead of losing pending transactions", () => {
    expect(() => executeSql(db, "/* transaction */ BEGIN")).toThrow(
      /auto-commit/,
    );
  });

  it("enforces foreign keys in the demo", () => {
    expect(() =>
      executeSql(
        db,
        "INSERT INTO orders VALUES (101, 999, 'processing', 10, '2026-09-06')",
      ),
    ).toThrow(/FOREIGN KEY/);
  });

  it("rolls back partial OR FAIL writes when a statement reports an error", () => {
    expect(() =>
      executeSql(
        db,
        "UPDATE OR FAIL users SET email = 'duplicate@example.com' WHERE id <= 3",
      ),
    ).toThrow(/UNIQUE/);
    expect(
      executeSql(
        db,
        "SELECT count(*) FROM users WHERE email = 'duplicate@example.com'",
      ).rows[0],
    ).toEqual([0]);
  });

  it("bounds invalid and excessive row caps", () => {
    expect(normalizeMaxRows(Infinity)).toBe(1000);
    expect(normalizeMaxRows(-1)).toBe(1);
    expect(normalizeMaxRows(999999)).toBe(10000);
  });
});

describe("portable result exports", () => {
  const result: QueryResult = {
    columns: [
      { name: "name", dataType: "TEXT" },
      { name: "value", dataType: "TEXT" },
    ],
    rows: [],
    rowsAffected: 0,
    elapsedMs: 0,
    truncated: false,
  };

  it("escapes CSV quotes and neutralizes spreadsheet formulas", () => {
    const csv = toCsv({
      ...result,
      rows: [
        ['a,"b"', '=HYPERLINK("https://example.com")'],
        ["line\nbreak", null],
        ["amount", -12],
        ["leading space", "   +SUM(1,2)"],
      ],
    });
    expect(csv).toContain('"a,""b""","\'=HYPERLINK(""https://example.com"")"');
    expect(csv).toContain('"line\nbreak",');
    expect(csv).toContain("amount,-12");
    expect(csv).toContain('"\'   +SUM(1,2)"');
  });

  it("preserves duplicate SQL columns and exact bigint strings in JSON", () => {
    const json = toJson({
      ...result,
      columns: [
        { name: "id", dataType: "INTEGER" },
        { name: "id", dataType: "INTEGER" },
      ],
      rows: [[1, 9223372036854775807n]],
    });
    expect(JSON.parse(json)).toEqual([{ id: 1, id_2: "9223372036854775807" }]);
  });

  it("summarizes exported rows for empty filter, partial match, no match, and truncated results", () => {
    const grouped: QueryResult = {
      columns: [
        { name: "status", dataType: "TEXT" },
        { name: "order_count", dataType: "INTEGER" },
      ],
      rows: [
        ["completed", 50],
        ["processing", 25],
        ["shipped", 25],
      ],
      rowsAffected: 0,
      elapsedMs: 1,
      truncated: false,
    };

    // Empty filter
    const unfiltered = exportRowSummary(
      grouped,
      matchingRowIndices(grouped.rows, ""),
    );
    expect(unfiltered).toEqual({
      totalRows: 3,
      visibleRows: 3,
      hiddenRows: 0,
      filterActive: false,
      label: "Exports 3 rows",
      detail: null,
    });

    // One match (repro from #2)
    const oneMatch = exportRowSummary(
      grouped,
      matchingRowIndices(grouped.rows, "shipped"),
    );
    expect(oneMatch).toEqual({
      totalRows: 3,
      visibleRows: 1,
      hiddenRows: 2,
      filterActive: true,
      label: "Exports all 3 rows",
      detail: "Showing 1. The file includes 2 hidden rows.",
    });

    // No matches
    const noMatch = exportRowSummary(
      grouped,
      matchingRowIndices(grouped.rows, "cancelled"),
    );
    expect(noMatch).toEqual({
      totalRows: 3,
      visibleRows: 0,
      hiddenRows: 3,
      filterActive: true,
      label: "Exports all 3 rows",
      detail: "Showing 0. The file includes 3 hidden rows.",
    });

    // Truncated query still reports the number of returned rows
    const truncated = exportRowSummary(
      { ...grouped, truncated: true },
      matchingRowIndices(grouped.rows, "processing"),
    );
    expect(truncated.totalRows).toBe(3);
    expect(truncated.visibleRows).toBe(1);
    expect(truncated.hiddenRows).toBe(2);
    expect(truncated.label).toBe("Exports all 3 rows");
  });

  it("counts returned rows when a filter hides one row or the result is empty", () => {
    const result: QueryResult = {
      columns: [{ name: "color", dataType: "TEXT" }],
      rows: [["Blue"], ["Red"]],
      rowsAffected: 0,
      elapsedMs: 1,
      truncated: false,
    };
    expect(
      exportRowSummary(result, matchingRowIndices(result.rows, " BLUE "))
        .detail,
    ).toBe("Showing 1. The file includes 1 hidden row.");
    expect(
      exportRowSummary({ ...result, rows: [] }, matchingRowIndices([], "red")),
    ).toMatchObject({
      label: "Exports 0 rows",
      detail: null,
    });
    expect(
      exportRowSummary(
        { ...result, rows: [["Blue"]] },
        matchingRowIndices([["Blue"]], " "),
      ),
    ).toMatchObject({
      label: "Exports 1 row",
      filterActive: false,
    });
  });
});

describe("browser query persistence", () => {
  it.each([
    ["/* preview */ SELECT 1", true],
    ["-- note\n SELECT count(*) FROM users", true],
    ["VALUES (1), (2)", true],
    ["UPDATE users SET name='A' WHERE 0", false],
    ["UPDATE users SET name='A' WHERE id = 1 RETURNING id", false],
    [
      "WITH one AS (SELECT 1) UPDATE users SET name='Updated' WHERE id IN (SELECT * FROM one)",
      false,
    ],
    ["PRAGMA user_version=11", false],
    ["CREATE TABLE something_new (id INTEGER)", false],
  ] as const)("checks persistence for %s", (sql, read) => {
    const result = executeSql(db, sql);
    expect(isBrowserRead(sql, result)).toBe(read);
  });
});
