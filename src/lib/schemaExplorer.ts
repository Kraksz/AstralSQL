import {
  MySQL,
  PostgreSQL,
  SQLite,
  type SQLNamespace,
} from "@codemirror/lang-sql";
import { quoteIdentifier } from "./dropTables";
import type { Driver, TableInfo } from "./types";

export function tableKey(table: TableInfo) {
  return JSON.stringify([table.schema, table.name]);
}

function displayPart(value: string) {
  return /[."]/.test(value) ? quoteIdentifier("postgres", value) : value;
}

export function tableLabel(table: TableInfo, qualified: boolean) {
  return qualified && table.schema
    ? displayPart(table.schema) + "." + displayPart(table.name)
    : table.name;
}

export function previewSql(driver: Driver, table: TableInfo, column?: string) {
  const quote = (name: string) => quoteIdentifier(driver, name);
  const target =
    table.schema && !(driver === "sqlite" && table.schema === "main")
      ? quote(table.schema) + "." + quote(table.name)
      : quote(table.name);
  // Qualify columns so SQLite errors on stale metadata instead of treating a
  // missing double-quoted identifier as a string literal.
  const projection =
    column === undefined ? "*" : quote(table.name) + "." + quote(column);
  return `SELECT ${projection}\nFROM ${target}\nLIMIT 100;`;
}

export function findTables(tables: TableInfo[], search: string) {
  const needle = search.toLowerCase().trim();
  return tables.flatMap((table) => {
    const full = (
      table.schema ? table.schema + "." + table.name : table.name
    ).toLowerCase();
    const tableMatch = !needle || full.includes(needle);
    const columns = tableMatch
      ? table.columns
      : table.columns.filter((column) =>
          (full + "." + column.name.toLowerCase()).includes(needle),
        );
    return tableMatch || columns.length
      ? [{ table, columns, byColumn: !tableMatch }]
      : [];
  });
}

// CodeMirror treats unescaped dots in namespace keys as separators.
// Only offer bare names when they unambiguously identify one table.
export function completionSchema(
  tables: TableInfo[],
  driver: Driver,
): SQLNamespace {
  const path = (part: string) => part.replaceAll(".", "\\.");
  const columns = (table: TableInfo) => table.columns.map((c) => c.name);
  if (driver !== "postgres")
    return Object.fromEntries(tables.map((t) => [path(t.name), columns(t)]));
  const names = new Map<string, number>();
  const namespaces = new Set(tables.map((t) => t.schema));
  for (const t of tables) names.set(t.name, (names.get(t.name) ?? 0) + 1);
  const result: Record<string, string[]> = Object.create(null);
  for (const t of tables) {
    const list = columns(t);
    if (t.schema) result[path(t.schema) + "." + path(t.name)] = list;
    if (names.get(t.name) === 1 && !namespaces.has(t.name))
      result[path(t.name)] = list;
  }
  return result;
}

export function sqlDialect(driver: Driver) {
  return driver === "postgres"
    ? PostgreSQL
    : driver === "sqlite"
      ? SQLite
      : MySQL;
}

export function identifierName(part: string, driver: Driver) {
  const quote = part[0];
  if (quote === '"' || quote === "`")
    return part.slice(1, -1).replaceAll(quote + quote, quote);
  if (quote === "[" && driver === "sqlite") return part.slice(1, -1);
  return driver === "postgres" ? part.toLowerCase() : part;
}

// Inspect the first top-level FROM target. Ignore names in comments, projections
// and strings. Never guess which schema an ambiguous identifier came from.
export function inspectedTable(
  tables: TableInfo[],
  sql: string,
  driver: Driver,
) {
  if (!tables.length || !sql.trim()) return tables[0];
  const text = sql.slice(0, 16384);
  const statement = sqlDialect(driver)
    .language.parser.parse(text)
    .topNode.getChild("Statement");
  let node = statement?.firstChild;
  while (
    node &&
    !(
      node.name === "Keyword" &&
      text.slice(node.from, node.to).toUpperCase() === "FROM"
    )
  )
    node = node.nextSibling;
  node = node?.nextSibling;
  while (node && (node.name === "LineComment" || node.name === "BlockComment"))
    node = node.nextSibling;
  if (!node || (node.to === text.length && sql.length > text.length)) return;
  const parts: string[] = [];
  for (
    let n = node.name === "CompositeIdentifier" ? node.firstChild : node;
    n && n.to <= node.to;
    n = n.nextSibling
  ) {
    if (n.name === "Identifier" || n.name === "QuotedIdentifier")
      parts.push(identifierName(text.slice(n.from, n.to), driver));
  }
  if (!parts.length || parts.length > 2) return;
  const name = parts.pop();
  const schema = parts[0];
  const matches = tables.filter(
    (t) => (schema === undefined || schema === t.schema) && t.name === name,
  );
  if (matches.length === 1) return matches[0];
  if (!matches.length && driver !== "postgres") {
    const fallback = tables.filter(
      (t) =>
        (schema === undefined ||
          schema.toLowerCase() === t.schema?.toLowerCase()) &&
        t.name.toLowerCase() === name?.toLowerCase(),
    );
    if (fallback.length === 1) return fallback[0];
  }
}
