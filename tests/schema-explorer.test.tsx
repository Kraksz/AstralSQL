import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import initSqlJs from "sql.js";
import { SchemaTree } from "../src/components/schema/SchemaTree";
import { RelationshipViewer } from "../src/components/schema/RelationshipViewer";
import {
  completionSchema,
  inspectedTable,
  findTables,
  previewSql,
  tableKey,
  tableLabel,
} from "../src/lib/schemaExplorer";
import { executeSql } from "../src/lib/sqliteEngine";
import type { TableInfo } from "../src/lib/types";
import { resolveRowTarget, deleteRowSql } from "../src/lib/rowDelete";

function table(schema: string, name: string, extra: string): TableInfo {
  return {
    schema,
    name,
    columns: ["id", extra].map((name) => ({
      name,
      dataType: "text",
      primaryKey: name === "id",
      nullable: name !== "id",
    })),
    foreignKeys: [],
  };
}
const current = table("main", "users", "email");
const archived = table("reports", "users", "archived_at");
const tables = [current, archived];

describe("Schema explorer", () => {
  it("uses the FROM target in the table inspector even when another table name occurs earlier", () => {
    const q =
      '-- main.users\nSELECT \'from main.users\' AS note FROM "reports"."users";';
    expect(inspectedTable(tables, q, "postgres")).toBe(archived);
    expect(
      inspectedTable(tables, "SELECT * FROM users", "postgres"),
    ).toBeUndefined();
    expect(
      inspectedTable(tables, previewSql("postgres", current, "id"), "postgres"),
    ).toBe(current);
    expect(
      inspectedTable([current], previewSql("mysql", current, "id"), "mysql"),
    ).toBe(current);
    expect(
      inspectedTable([current], previewSql("sqlite", current, "id"), "sqlite"),
    ).toBe(current);
  });
  it("selects just the requested column from the exact table, including a PostgreSQL main schema", () => {
    expect(previewSql("postgres", current, "email")).toBe(
      'SELECT "users"."email"\nFROM "main"."users"\nLIMIT 100;',
    );
    expect(previewSql("postgres", archived)).toContain(
      'FROM "reports"."users"',
    );
    expect(previewSql("sqlite", current)).toBe(
      'SELECT *\nFROM "users"\nLIMIT 100;',
    );
  });
  it("quotes embedded delimiters in schemas, tables and columns", () => {
    const t = table('test"schema', 'a".b', 'c"d');
    expect(previewSql("postgres", t, 'c"d')).toContain(
      'SELECT "a"".b"."c""d"\nFROM "test""schema"."a"".b"',
    );
    for (const engine of ["mysql", "mariadb"] as const) {
      const x = table("main", "a`b", "c`d");
      expect(previewSql(engine, x, "c`d")).toContain(
        "SELECT `a``b`.`c``d`\nFROM `main`.`a``b`",
      );
    }
  });
  it("runs a one-column preview on SQLite and fails if the column disappeared", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    try {
      db.run(
        "CREATE TABLE users(id INTEGER, email TEXT); INSERT INTO users VALUES (1,'one'),(2,'two')",
      );
      const q = previewSql("sqlite", current, "email");
      expect(executeSql(db, q).rows).toEqual([["one"], ["two"]]);
      db.run("ALTER TABLE users RENAME COLUMN email TO contact");
      expect(() => executeSql(db, q)).toThrow(/no such column/i);
    } finally {
      db.close();
    }
  });
  it("supports schema, table and column searches without hiding other matches", () => {
    expect(findTables(tables, "   ")).toHaveLength(2);
    expect(findTables(tables, "REPORTS.Users").map((x) => x.table)).toEqual([
      archived,
    ]);
    expect(findTables(tables, "users.id")).toHaveLength(2);
    expect(findTables(tables, "users.ARCHIVED_at")).toEqual([
      { table: archived, columns: [archived.columns[1]], byColumn: true },
    ]);
    expect(findTables(tables, "no-such-column")).toEqual([]);
  });
  it("displays matching columns directly without executing a preview", () => {
    const onSelect = vi.fn();
    const html = renderToStaticMarkup(
      <SchemaTree
        tables={tables}
        qualified
        onSelect={onSelect}
        onDrop={vi.fn()}
        filter="archived_at"
      />,
    );
    expect(html).toContain('aria-label="Preview reports.users.archived_at"');
    expect(html).toContain('aria-label="Drop reports.users"');
    expect(html).not.toContain("Preview reports.users.id");
    expect(html).not.toContain("main.users");
    expect(onSelect).not.toHaveBeenCalled();
  });
  it("keeps duplicate names and identifiers with dots distinct across views", () => {
    const a = table("a.b", "c", "email"),
      b = table("a", "b.c", "contact");
    expect(tableKey(a)).not.toBe(tableKey(b));
    expect(tableLabel(a, true)).not.toBe(tableLabel(b, true));
    const html = renderToStaticMarkup(<RelationshipViewer tables={tables} />);
    expect(html).toContain("main.users table");
    expect(html).toContain("reports.users table");
    expect(completionSchema([...tables, a, b], "postgres")).toMatchObject({
      "main.users": ["id", "email"],
      "reports.users": ["id", "archived_at"],
      "a\\.b.c": ["id", "email"],
      "a.b\\.c": ["id", "contact"],
    });
    expect(completionSchema(tables, "postgres")).not.toHaveProperty("users");
    expect(completionSchema([current], "sqlite")).toEqual({
      users: ["id", "email"],
    });
  });
});

describe("PostgreSQL row targeting", () => {
  const rows = {
    columns: [{ name: "id", dataType: "integer" }],
    rows: [[42]],
    rowsAffected: 0,
    elapsedMs: 1,
    truncated: false,
  };
  it("refuses ambiguous row actions and targets the schema opened in the explorer", () => {
    expect(
      resolveRowTarget("SELECT * FROM users", rows, tables, "postgres"),
    ).toContain("schema-qualified");
    const q = previewSql("postgres", archived, "id");
    const target = resolveRowTarget(q, rows, tables, "postgres");
    if (typeof target === "string") throw new Error(target);
    expect(deleteRowSql("postgres", target, rows.rows[0])).toBe(
      'DELETE FROM "reports"."users" WHERE "id" = 42;',
    );
  });
  it("respects case folding without guessing quoted names or keys", () => {
    const sameSchema = [current, table("main", "Users", "code")];
    const q = resolveRowTarget(
      "SELECT * FROM MAIN.Users",
      rows,
      sameSchema,
      "postgres",
    );
    if (typeof q === "string") throw new Error(q);
    expect(q.table).toBe(current);
    expect(
      typeof resolveRowTarget(
        'SELECT * FROM main."USERS"',
        rows,
        sameSchema,
        "postgres",
      ),
    ).toBe("string");
    expect(
      typeof resolveRowTarget(
        "SELECT * FROM main.users",
        { ...rows, columns: [{ name: "ID", dataType: "integer" }] },
        sameSchema,
        "postgres",
      ),
    ).toBe("string");
  });
  it("does not mistake comment markers inside an identifier for a different table", () => {
    const q = resolveRowTarget(
      'SELECT * FROM "main"."a/*old*/b"',
      rows,
      [table("main", "a b", "text")],
      "postgres",
    );
    expect(typeof q).toBe("string");
  });
});
