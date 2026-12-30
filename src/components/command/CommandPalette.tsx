import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Command, Search } from "lucide-react";
export interface PaletteAction {
  id: string;
  label: string;
  detail?: string;
  /** Optional searchable SQL from bundled playground examples. */
  searchText?: string;
  run: () => void;
}
function normalizeSearch(text: string) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

export function matchesPaletteAction(action: PaletteAction, search: string) {
  const query = normalizeSearch(search);
  return (
    normalizeSearch(action.label + " " + (action.detail ?? "")).includes(
      query,
    ) ||
    (action.searchText !== undefined &&
      normalizeSearch(action.searchText).includes(query))
  );
}

export default function CommandPalette({
  actions,
  examplesOnly = false,
  onClose,
}: {
  actions: PaletteAction[];
  examplesOnly?: boolean;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const filtered = actions.filter((a) => matchesPaletteAction(a, search));
  const active = Math.min(selected, filtered.length - 1);
  const title = examplesOnly ? "Playground examples" : "Command palette";
  useEffect(() => {
    const last = document.activeElement as HTMLElement;
    ref.current?.querySelector("input")?.focus();
    return () => last?.focus();
  }, []);
  useEffect(() => {
    ref.current
      ?.querySelector(".selected")
      ?.scrollIntoView({ block: "nearest" });
  }, [active, search]);
  function run(i: number) {
    if (!filtered[i]) return;
    filtered[i].run();
    onClose();
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="command-palette"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (filtered.length)
              setSelected(Math.min(active + 1, filtered.length - 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelected(Math.max(0, active - 1));
          }
          if (e.key === "Enter") {
            e.preventDefault();
            run(active);
          }
          if (e.key === "Tab") {
            e.preventDefault();
            ref.current?.querySelector("input")?.focus();
          }
        }}
      >
        <div className="command-input">
          <Search size={20} />
          <input
            role="combobox"
            aria-label={examplesOnly ? "Search examples" : "Search commands"}
            aria-expanded="true"
            aria-controls="palette-options"
            aria-activedescendant={
              active >= 0 ? `palette-option-${active}` : undefined
            }
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelected(0);
            }}
            placeholder={
              examplesOnly
                ? "Find a query by name or topic"
                : "Where would you like to go?"
            }
          />
          <kbd>esc</kbd>
        </div>
        <div className="command-heading">
          {examplesOnly
            ? "PLAYGROUND EXAMPLES · OPENS IN A NEW TAB"
            : "YOUR WORKSPACE"}
        </div>
        <div
          className="command-items"
          id="palette-options"
          role="listbox"
          aria-label={title}
        >
          {filtered.length ? (
            filtered.map((a, i) => (
              <button
                key={a.id}
                id={`palette-option-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === active}
                className={i === active ? "selected" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => run(i)}
                onMouseMove={() => setSelected(i)}
              >
                {examplesOnly ? <BookOpen size={16} /> : <Command size={16} />}
                <span>
                  {a.label}
                  <small>{a.detail}</small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))
          ) : (
            <p role="status">
              {examplesOnly ? "No matching examples." : "No matching commands."}
            </p>
          )}
        </div>
        <footer>
          ↑ ↓ to navigate{" "}
          <span>{examplesOnly ? "↵ to open" : "↵ to select"}</span>
        </footer>
      </div>
    </div>
  );
}
