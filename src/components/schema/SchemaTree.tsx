import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Columns3,
  KeyRound,
  Link2,
  Table2,
  Trash2,
} from "lucide-react";
import { tableKey, tableLabel, findTables } from "../../lib/schemaExplorer";
import type { TableInfo } from "../../lib/types";

export interface SchemaTreeProps {
  tables: TableInfo[];
  qualified?: boolean;
  onSelect: (table: TableInfo, column?: string) => void;
  onDrop?: (table: TableInfo) => void;
  filter?: string;
}

export function SchemaTree({
  tables,
  onSelect,
  onDrop,
  filter = "",
  qualified = false,
}: SchemaTreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<string>("");
  const [folded, setFolded] = useState(new Set<string>());
  const filtered = useMemo(() => findTables(tables, filter), [tables, filter]);

  function toggle(key: string, match: boolean): void {
    const update = match ? setFolded : setExpanded;
    update((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="schema-tree" aria-label="Database tables">
      {filtered.length === 0 && (
        <p className="schema-empty">
          {tables.length ? "No matching tables" : "No tables yet"}
        </p>
      )}
      {filtered.map(({ table, columns, byColumn }) => {
        const key = tableKey(table);
        const label = tableLabel(table, qualified);
        const isOpen = byColumn ? !folded.has(key) : expanded.has(key);
        return (
          <div className="schema-table" key={key}>
            <div
              className={`schema-table-row${selected === key ? " is-active" : ""}`}
            >
              <button
                className="schema-expand"
                aria-label={`${isOpen ? "Collapse" : "Expand"} ${label}`}
                aria-expanded={isOpen}
                onClick={() => toggle(key, byColumn)}
              >
                {isOpen ? (
                  <ChevronDown size={12} />
                ) : (
                  <ChevronRight size={12} />
                )}
              </button>
              <button
                className="schema-table-select"
                onClick={() => {
                  setSelected(key);
                  onSelect(table);
                }}
                title={`Query ${label}`}
              >
                <Table2 size={14} />
                <span className="schema-label">{label}</span>
                <span className="schema-column-count">
                  {byColumn
                    ? columns.length + "/" + table.columns.length
                    : columns.length}
                </span>
              </button>
              {onDrop && (
                <button
                  className="schema-drop"
                  aria-label={`Drop ${label}`}
                  title={`Drop ${label}`}
                  onClick={() => onDrop(table)}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
            {isOpen && (
              <ul className="schema-columns" aria-label={`${label} columns`}>
                {columns.map((column) => {
                  const isForeign = table.foreignKeys.some(
                    (foreign) => foreign.column === column.name,
                  );
                  return (
                    <li key={column.name}>
                      <button
                        className="schema-column"
                        aria-label={`Preview ${label}.${column.name}`}
                        onClick={() => {
                          setSelected(key);
                          onSelect(table, column.name);
                        }}
                        title={`Preview ${column.name} · ${column.dataType}${column.primaryKey ? " · Primary key" : ""}${isForeign ? " · Foreign key" : ""}${column.nullable ? " · Nullable" : " · Required"}`}
                      >
                        {column.primaryKey ? (
                          <KeyRound size={11} className="primary-key" />
                        ) : isForeign ? (
                          <Link2 size={11} />
                        ) : (
                          <Columns3 size={11} />
                        )}
                        <span className="schema-label">{column.name}</span>
                        <small>{column.dataType.toLowerCase()}</small>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default SchemaTree;
