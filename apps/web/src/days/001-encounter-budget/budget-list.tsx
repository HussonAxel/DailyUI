import { cn } from "@DailyUI/ui/lib/utils";
import { useVirtualizer } from "@tanstack/react-virtual";
import { SearchIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { PokemonTypeIcon } from "@/components/pokemon-type-icon";

import { matches, pokemonInfo, spriteUrl } from "./data";
import { Roll } from "./roll";
import { free, titleCase } from "./type-style";
import { type Hover, type Segment, type Unit, levels } from "./units";

type Row =
  | { kind: "header"; unit: Unit }
  | { kind: "pokemon"; seg: Segment; nested: boolean }
  | { kind: "free"; unit: Unit };

const ROW = 36;
/** Past this many Pokémon, the list gets a filter field. */
const FILTER_FROM = 20;

/**
 * Every Pokémon of the budget, including the ones the grid groups. Rows are
 * virtualized, so a 189-Pokémon safari costs as much as a short route.
 */
export function BudgetList({
  id,
  units,
  hover,
  onHover,
  onSelect,
  selected,
  odds,
  known,
  jump,
}: {
  id: string;
  units: Unit[];
  hover: Hover;
  onHover: (hover: Hover) => void;
  onSelect: (id: number) => void;
  selected: number | null;
  odds: (n: number) => string;
  known: boolean;
  /** Scroll to this group's header (a "+N more" cell was clicked); `at` re-triggers it. */
  jump?: { key: Unit["key"]; at: number } | null;
}) {
  const [sort, setSort] = useState("Default");
  const [query, setQuery] = useState("");
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const count = units.reduce((n, u) => n + u.members.length, 0);

  const rows = useMemo(() => {
    const q = query.trim();
    const keep = (s: Segment) =>
      !q || matches(q, s.label, s.type, `#${pokemonInfo(s.id).dex}`, String(pokemonInfo(s.id).dex));
    const out: Row[] = [];
    for (const unit of units) {
      if (unit.kind === "free") {
        if (!q) out.push({ kind: "free", unit });
      } else if (unit.kind === "pokemon") {
        if (keep(unit.members[0]))
          out.push({ kind: "pokemon", seg: unit.members[0], nested: false });
      } else {
        const members = unit.members.filter(keep);
        if (!members.length) continue;
        out.push({ kind: "header", unit });
        for (const seg of members) out.push({ kind: "pokemon", seg, nested: true });
      }
    }
    if (sort !== "Default") {
      const ordered = units
        .flatMap((u) => u.members)
        .filter(keep)
        .sort((a, b) =>
          sort === "Rarest"
            ? a.tokens - b.tokens
            : sort === "Level"
              ? b.max - a.max
              : pokemonInfo(a.id).dex - pokemonInfo(b.id).dex,
        );
      return ordered.map((seg): Row => ({ kind: "pokemon", seg, nested: false }));
    }
    return out;
  }, [units, query, sort]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollEl,
    estimateSize: () => ROW,
    overscan: 10,
  });

  // Jumping to a group: clear the filter (it may hide the group), then scroll the list to
  // its header, bring the list into view once it has expanded, and flash the header.
  const [flash, setFlash] = useState<Unit["key"] | null>(null);
  useEffect(() => {
    if (!jump) return;
    setQuery("");
    setSort("Default");
    setFlash(jump.key);
    const t = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(t);
  }, [jump]);
  useEffect(() => {
    if (flash === null || !scrollEl) return;
    const index = rows.findIndex((r) => r.kind === "header" && r.unit.key === flash);
    if (index < 0) return;
    virtualizer.scrollToIndex(index, { align: "start" });
    const t = setTimeout(
      () => scrollEl.scrollIntoView({ block: "nearest", behavior: "smooth" }),
      300,
    );
    return () => clearTimeout(t);
    // Only when a jump starts (or the list mounts for it), not on every hover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash, scrollEl, rows]);

  const rowClass = (lit: boolean) =>
    cn(
      "flex h-full w-full items-center gap-2 rounded-sm pr-2 pl-1 text-left text-xs outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
      lit && "bg-accent",
    );

  return (
    <div className="flex flex-col gap-1.5 pt-1" id={id}>
      <select
        aria-label="Sort encounters"
        className="self-end rounded-md border bg-card p-1.5 text-xs"
        value={sort}
        onChange={(e) => {
          setSort(e.target.value);
          scrollEl?.scrollTo({ top: 0 });
        }}
      >
        {["Default", ...(known ? ["Rarest"] : []), "Level", "National #"].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      {count > FILTER_FROM && (
        <label className="flex h-8 items-center gap-2 rounded-sm border bg-muted/50 px-2.5 text-xs transition-colors focus-within:border-ring focus-within:bg-background hover:bg-muted">
          <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <input
            aria-label="Filter the Pokémon"
            className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && query && (e.stopPropagation(), setQuery(""))}
            placeholder={`Filter ${count} Pokémon by name, type or #…`}
            value={query}
          />
          {query && (
            <button
              aria-label="Clear filter"
              className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
              onClick={() => setQuery("")}
              type="button"
            >
              <XIcon className="size-3" />
            </button>
          )}
        </label>
      )}
      {rows.length === 0 ? (
        <p className="px-2 py-4 text-center text-muted-foreground text-xs">
          No Pokémon matches “{query}”.
        </p>
      ) : (
        <div
          className="max-h-[22.5rem] overflow-y-auto overscroll-contain"
          onPointerLeave={() => onHover(null)}
          ref={setScrollEl}
        >
          <ul className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((v) => {
              const row = rows[v.index];
              const style = { height: ROW, transform: `translateY(${v.start}px)` };
              const cls = "absolute inset-x-0 top-0";

              if (row.kind === "header") {
                const { unit } = row;
                return (
                  <li
                    className={cn(cls, "pt-1")}
                    key={`h-${unit.key}`}
                    onPointerEnter={() => onHover(unit.key)}
                    style={style}
                  >
                    <div
                      className={cn(
                        "flex h-full items-center gap-2 rounded-sm border-b px-2 font-semibold text-[11px] text-foreground/80 uppercase tracking-wider transition-colors duration-500",
                        (hover === unit.key || flash === unit.key) && "bg-accent",
                        flash === unit.key && "text-foreground",
                      )}
                    >
                      {unit.type === "unknown" ? (
                        <span
                          className={cn(
                            "size-2 shrink-0 rounded-[calc(var(--radius)*0.2)]",
                            free.dot,
                          )}
                        />
                      ) : (
                        <PokemonTypeIcon className="size-4" type={unit.type} />
                      )}
                      <span className="flex-1 truncate">{unit.label}</span>
                      <span className="font-medium text-[10px] text-muted-foreground tabular-nums normal-case tracking-normal">
                        {unit.members.length} Pokémon
                        {known && ` · ${odds(unit.tokens)}`}
                      </span>
                    </div>
                  </li>
                );
              }

              if (row.kind === "free") {
                const { unit } = row;
                return (
                  <li className={cls} key="free" style={style}>
                    <button
                      className={rowClass(hover === "free")}
                      onBlur={() => onHover(null)}
                      onFocus={() => onHover("free")}
                      onPointerEnter={() => onHover("free")}
                      type="button"
                    >
                      <span className="size-8 shrink-0" />
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-[calc(var(--radius)*0.2)]",
                          free.dot,
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">{unit.label}</span>
                      <Roll className="w-9 justify-end font-medium" text={odds(unit.tokens)} />
                    </button>
                  </li>
                );
              }

              const { seg, nested } = row;
              return (
                <li className={cls} key={seg.id} style={style}>
                  <button
                    aria-pressed={selected === seg.id}
                    className={cn(
                      rowClass(hover === seg.id || selected === seg.id),
                      nested && "pl-3",
                      selected === seg.id && "ring-1 ring-foreground/20 ring-inset",
                    )}
                    onBlur={() => onHover(null)}
                    onFocus={() => onHover(seg.id)}
                    onClick={() => onSelect(seg.id)}
                    onPointerEnter={() => onHover(seg.id)}
                    type="button"
                  >
                    <img
                      alt=""
                      className="size-8 shrink-0 object-contain p-0.5"
                      height={32}
                      loading="lazy"
                      src={spriteUrl(seg.id)}
                      width={32}
                    />
                    <PokemonTypeIcon className="size-4" type={seg.type} />
                    <span className="min-w-0 flex-1 truncate font-medium">{seg.label}</span>
                    <span className="text-muted-foreground max-[420px]:hidden">
                      {titleCase(seg.type)}
                    </span>
                    <span className="w-16 text-right text-muted-foreground tabular-nums">
                      {levels(seg.min, seg.max)}
                    </span>
                    <Roll className="w-9 justify-end font-medium" text={odds(seg.tokens)} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
