import { SegmentedControl, SegmentedControlItem } from "@DailyUI/ui/components/segmented-control";
import { cn } from "@DailyUI/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { BookOpenIcon, SearchIcon, XIcon } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { POKEMON_TYPES, PokemonTypeIcon } from "@/components/pokemon-type-icon";

import { type Encounter, type Game, loadDexes, matches, pokemonInfo, spriteUrl } from "./data";
import { stages } from "./evolution";
import { Placeholder } from "./placeholder";

/** Tab id of the extra "every wild Pokémon, national numbers" list. */
const NATIONAL = 0;

/** Minimum card width (6.5rem = 104px), grid gap (6px), and uniform card height (116px). */
const MIN_CARD_WIDTH = 104;
const GRID_GAP = 6;
const CARD_HEIGHT = 116;
const ROW_HEIGHT = CARD_HEIGHT + GRID_GAP;

interface Entry {
  /** Pokémon id shown (a regional form when that's the one living in this game). */
  id: number;
  /** Number in the dex being shown. */
  number: number;
  wild: boolean;
}

/**
 * Poké Ball icon for caught/uncaught Living Dex status.
 * Vibrant red & white when caught; subtle monochrome outline when uncaught.
 */
export function PokeballIcon({
  caught,
  className,
}: {
  caught: boolean;
  className?: string;
}) {
  if (caught) {
    return (
      <svg
        aria-hidden="true"
        className={cn("size-4 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]", className)}
        viewBox="0 0 24 24"
      >
        {/* Top red hemisphere */}
        <path d="M2 12a10 10 0 0 1 20 0Z" fill="#ef4444" />
        {/* Subtle highlight on top-left */}
        <path d="M6.2 7.2a7 7 0 0 1 4.2-2.4" fill="none" stroke="#fca5a5" strokeLinecap="round" strokeWidth="1.5" />
        {/* Bottom white hemisphere */}
        <path d="M22 12a10 10 0 0 1-20 0Z" fill="#f8fafc" />
        {/* Outer rim & center band */}
        <circle cx="12" cy="12" fill="none" r="10" stroke="#1e293b" strokeWidth="1.8" />
        <line stroke="#1e293b" strokeWidth="2.2" x1="2" x2="22" y1="12" y2="12" />
        {/* Center button */}
        <circle cx="12" cy="12" fill="#f8fafc" r="3.4" stroke="#1e293b" strokeWidth="1.8" />
        <circle cx="12" cy="12" fill="#cbd5e1" r="1.2" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      className={cn("size-4 shrink-0 text-muted-foreground", className)}
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.75" />
      <line stroke="currentColor" strokeWidth="1.75" x1="2.5" x2="8.8" y1="12" y2="12" />
      <line stroke="currentColor" strokeWidth="1.75" x1="15.2" x2="21.5" y1="12" y2="12" />
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

const DexCard = memo(function DexCard({
  entry,
  digits,
  isSelected,
  isCaught,
  onSelect,
  onToggleCaught,
}: {
  entry: Entry;
  digits: number;
  isSelected: boolean;
  isCaught: boolean;
  onSelect: (id: number) => void;
  onToggleCaught: (dex: number) => void;
}) {
  const p = pokemonInfo(entry.id);
  return (
    <div className="relative h-[116px] min-w-0">
      <button
        aria-label={`${p.name}${isCaught ? " (caught)" : ""}: show details, right-click to toggle caught`}
        aria-pressed={isSelected}
        className={cn(
          "group relative flex size-full flex-col items-center gap-0.5 rounded-sm border px-1 pt-1.5 pb-2 text-center outline-none transition-colors hover:border-foreground/25 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
          isSelected && "border-foreground/40 bg-accent",
        )}
        onClick={() => onSelect(entry.id)}
        onContextMenu={(e) => {
          e.preventDefault();
          onToggleCaught(p.dex);
        }}
        title={
          entry.wild
            ? isCaught
              ? "Caught · Right-click to remove"
              : "Right-click to add to collection"
            : isCaught
              ? "Not met in the wild in this game · Caught (right-click to remove)"
              : "Not met in the wild in this game · Right-click to add to collection"
        }
        type="button"
      >
        <span className="absolute top-1 left-1.5 font-mono text-[10px] text-muted-foreground tabular-nums">
          {String(entry.number).padStart(digits, "0")}
        </span>
        <span className="absolute top-1 right-1 flex gap-px">
          {p.types.map((t) => (
            <PokemonTypeIcon className="size-3" key={t} type={t} />
          ))}
        </span>
        {isCaught && (
          <PokeballIcon
            caught
            className="pointer-events-none absolute top-5 left-1.5 size-4"
          />
        )}
        <img
          alt=""
          className={cn(
            "mt-2 size-14 object-contain transition-[filter,opacity] duration-150",
            !entry.wild &&
              "opacity-45 grayscale group-hover:opacity-80 group-hover:grayscale-0",
          )}
          decoding="async"
          height={56}
          loading="lazy"
          src={spriteUrl(entry.id)}
          width={56}
        />
        <span
          className={cn(
            "w-full truncate font-medium text-xs",
            !entry.wild && "text-muted-foreground",
          )}
        >
          {p.name}
        </span>
        <span className="h-4 w-full truncate text-[10px] leading-4 text-muted-foreground">
          {!entry.wild && (stages[p.dex] ? "Evolved form" : "No wild data")}
        </span>
      </button>
    </div>
  );
});

/**
 * A game's own Pokédex: every Pokémon it lists, with its in-game number, the ones
 * met in the wild in full colour. Clicking one opens it in the side panel, which
 * lists where to find it in this game.
 */
export const GameDex = memo(function GameDex({
  game,
  encounters,
  selected,
  onSelect,
  onOrderChange,
}: {
  game: Game;
  /** The game's encounters, by location id (loaded by the parent, shared with the panel). */
  encounters?: Record<string, Encounter[]>;
  selected: number | null;
  onSelect: (id: number) => void;
  /** The Pokémon shown, in order: the panel's previous/next follow it. */
  onOrderChange?: (ids: number[]) => void;
}) {
  const [tab, setTab] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [wildOnly, setWildOnly] = useState(false);

  const [type, filterType] = useState("");
  const [gen, filterGen] = useState("");
  const [sort, sortBy] = useState("Dex order");
  const [caught, mark] = useState<number[]>([]);
  const [missing, filterMissing] = useState(false);
  const [loaded, load] = useState(false);
  const storage = "day1.dex." + game.slug;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || "{}");
      const q = new URLSearchParams(window.location.search);
      if (q.get("game") === game.slug && q.has("sort")) {
        for (const k of ["query", "type", "gen", "sort"]) saved[k] = q.get(k) || "";
        saved.tab = q.has("tab") ? Number(q.get("tab")) : null;
        saved.wildOnly = q.get("wildOnly") === "true";
        saved.missing = false;
      }
      if (Array.isArray(saved.caught)) mark(saved.caught);
      setQuery(saved.query ?? "");
      setWildOnly(!!saved.wildOnly);
      setTab(saved.tab ?? null);
      filterType(saved.type ?? "");
      filterGen(saved.gen ?? "");
      sortBy(saved.sort ?? "Dex order");
      filterMissing(!!saved.missing);
    } catch {}
    load(true);
  }, [storage, game.slug]);

  useEffect(() => {
    if (loaded)
      try {
        localStorage.setItem(
          storage,
          JSON.stringify({ caught, query, wildOnly, tab, type, gen, sort, missing }),
        );
      } catch {}
  }, [loaded, storage, caught, query, wildOnly, tab, type, gen, sort, missing]);

  const collected = useMemo(() => new Set(caught), [caught]);

  const toggleCaught = useCallback((dex: number) => {
    mark((prev) => (prev.includes(dex) ? prev.filter((n) => n !== dex) : [...prev, dex]));
  }, []);

  const dexes = useQuery({
    queryKey: ["pokedata", "dexes"],
    queryFn: loadDexes,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const tabs = useMemo(() => (game ? [...game.dexes, NATIONAL] : []), [game]);
  const current = tab !== null && tabs.includes(tab) ? tab : (tabs[0] ?? null);

  // Pokémon met in the wild in this game, and which form of each species that is.
  const wild = useMemo(() => {
    const ids = new Set<number>();
    for (const rows of Object.values(encounters ?? {})) for (const [id] of rows) ids.add(id);
    const formOf = new Map<number, number>();
    for (const id of ids) {
      const species = pokemonInfo(id).dex;
      // Keep the default form when it's there; otherwise the form that lives here.
      if (id === species || !formOf.has(species)) formOf.set(species, id);
    }
    return { ids, formOf };
  }, [encounters]);

  const entries = useMemo((): Entry[] => {
    if (current === null) return [];
    if (current === NATIONAL) {
      // A living dex: every species the game can register, wild or not. Games without a
      // National Pokédex get every species of their own dexes plus the ones met in the wild.
      const species = new Set<number>();
      if (game?.national) for (let n = 1; n <= game.national; n++) species.add(n);
      else {
        for (const d of game?.dexes ?? [])
          for (const [sp] of dexes.data?.[d]?.entries ?? []) species.add(sp);
        for (const id of wild.ids) species.add(pokemonInfo(id).dex);
      }
      return [...species]
        .sort((a, b) => a - b)
        .map((sp) => {
          const id = wild.formOf.get(sp) ?? sp;
          return { id, number: sp, wild: wild.ids.has(id) };
        });
    }
    const dex = dexes.data?.[current];
    if (!dex) return [];
    return dex.entries.map(([species, number]) => {
      const id = wild.formOf.get(species) ?? species;
      return { id, number, wild: wild.ids.has(id) };
    });
  }, [current, dexes.data, wild, game]);

  const shown = useMemo(() => {
    const q = query.trim();
    const dexMatch = q ? /^#?0*(\d+)$/.exec(q) : null;
    const genNum = gen ? Number(gen) : 0;
    const list = entries.filter((e) => {
      if (wildOnly && !e.wild) return false;
      const info = pokemonInfo(e.id);
      if (missing && collected.has(info.dex)) return false;
      if (type && !info.types.includes(type)) return false;
      if (
        genNum &&
        [151, 251, 386, 493, 649, 721, 809, 905, 1025].findIndex((limit) => info.dex <= limit) +
          1 !==
          genNum
      )
        return false;
      if (!q) return true;
      if (dexMatch) return e.number === Number(dexMatch[1]);
      return matches(q, info.name, ...info.types);
    });
    if (sort !== "Dex order") {
      list.sort((a, b) => {
        const x = pokemonInfo(a.id),
          y = pokemonInfo(b.id);
        return sort === "Name"
          ? x.name.localeCompare(y.name)
          : sort === "National #"
            ? x.dex - y.dex
            : y.stats.reduce((s, n) => s + n, 0) - x.stats.reduce((s, n) => s + n, 0);
      });
    }
    return list;
  }, [entries, wildOnly, missing, collected, type, gen, query, sort]);

  const order = useMemo(() => shown.map((e) => e.id).join(","), [shown]);
  useEffect(() => {
    onOrderChange?.(order ? order.split(",").map(Number) : []);
  }, [order, onOrderChange]);

  const wildCount = useMemo(() => entries.filter((e) => e.wild).length, [entries]);
  const caughtCount = useMemo(
    () => entries.filter((e) => collected.has(pokemonInfo(e.id).dex)).length,
    [entries, collected],
  );
  const digits = current === NATIONAL ? 4 : 3;

  // Virtualize the grid by row so even a 1,025-Pokémon National Dex only renders ~30-50 DOM nodes.
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const [cols, setCols] = useState(6);

  useEffect(() => {
    if (!scrollEl) return;
    const measure = () => {
      // Subtract horizontal padding (px-1 = 8px total) to match the inner grid width.
      const inner = Math.max(0, scrollEl.clientWidth - 8);
      const next = Math.max(1, Math.floor((inner + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP)));
      setCols((prev) => (prev === next ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(scrollEl);
    return () => ro.disconnect();
  }, [scrollEl]);

  const rowCount = Math.ceil(shown.length / cols);
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollEl,
    estimateSize: () => ROW_HEIGHT,
    overscan: 4,
  });

  // Reset scroll to the top when filters, sort, or dex tab change.
  useEffect(() => {
    scrollEl?.scrollTo({ top: 0 });
  }, [scrollEl, current, query, type, gen, sort, wildOnly, missing]);

  // Browsing with previous/next keeps the selected Pokémon in view.
  const prevSelected = useRef(selected);
  useEffect(() => {
    if (selected === null || selected === prevSelected.current) {
      prevSelected.current = selected;
      return;
    }
    prevSelected.current = selected;
    const index = shown.findIndex((e) => e.id === selected);
    if (index >= 0) {
      virtualizer.scrollToIndex(Math.floor(index / cols), { align: "auto" });
    }
  }, [selected, shown, cols, virtualizer]);

  const tabName = (id: number) =>
    id === NATIONAL ? (game?.national ? "National" : "All") : (dexes.data?.[id]?.name ?? "…");

  return (
    <div className="flex flex-1 flex-col gap-4">
      {dexes.isPending || !encounters ? (
        <Placeholder icon={<BookOpenIcon />}>Loading {game.name}…</Placeholder>
      ) : dexes.isError ? (
        <Placeholder icon={<BookOpenIcon />}>
          Couldn't load the Pokédexes: {dexes.error.message}
        </Placeholder>
      ) : (
        <>
          {tabs.length > 1 && (
            <div className="-mx-1 overflow-x-auto px-1">
              <SegmentedControl aria-label="Pokédex" size="sm">
                {tabs.map((id) => (
                  <SegmentedControlItem
                    aria-pressed={current === id}
                    className="text-muted-foreground text-xs focus-visible:ring-2 focus-visible:ring-ring"
                    data-pressed={current === id ? "" : undefined}
                    key={id}
                    onClick={() => setTab(id)}
                    title={
                      id === NATIONAL
                        ? game.national
                          ? `National Pokédex: all ${game.national} species ${game.name} can register, for a living dex`
                          : `${game.name} has no National Pokédex: every species of its own dexes, plus the ones met in the wild`
                        : undefined
                    }
                  >
                    {tabName(id)}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="flex items-baseline gap-1.5 text-sm">
              <span className="font-medium text-2xl tabular-nums tracking-tight">
                {entries.length}
              </span>
              <span className="text-muted-foreground text-xs">
                Pokémon · {wildCount} in the wild
              </span>
            </span>
            <label className="ml-auto flex h-8 w-56 items-center gap-2 rounded-sm border bg-muted/50 px-2.5 text-xs transition-colors focus-within:border-ring focus-within:bg-background hover:bg-muted">
              <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
              <input
                aria-label="Filter the Pokédex"
                className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Escape" && query && (e.stopPropagation(), setQuery(""))
                }
                placeholder="Name, type or number…"
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear filter"
                  className="flex size-5 items-center justify-center rounded-[calc(var(--radius-sm)-2px)] text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
                  onClick={() => setQuery("")}
                  type="button"
                >
                  <XIcon className="size-3" />
                </button>
              )}
            </label>
            <button
              aria-pressed={wildOnly}
              className={cn(
                "flex h-8 items-center rounded-sm border px-2.5 font-medium text-xs outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                wildOnly && "border-foreground/30 bg-accent",
              )}
              onClick={() => setWildOnly((w) => !w)}
              type="button"
            >
              Wild only
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex flex-wrap gap-1">
              {POKEMON_TYPES.map((t) => (
                <button
                  type="button"
                  key={t}
                  title={t}
                  aria-label={t}
                  aria-pressed={type === t}
                  className="rounded-full p-0.5 aria-pressed:ring-2 aria-pressed:ring-primary"
                  onClick={() => filterType(type === t ? "" : t)}
                >
                  <PokemonTypeIcon type={t} className="size-5" />
                </button>
              ))}
            </div>
            <select
              className="rounded-md border bg-card p-2"
              aria-label="Generation"
              value={gen}
              onChange={(e) => filterGen(e.target.value)}
            >
              <option value="">All generations</option>
              {Array.from({ length: game.generation }, (_, i) => (
                <option key={i} value={i + 1}>
                  Gen {i + 1}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort Pokédex"
              className="rounded-md border bg-card p-2"
              value={sort}
              onChange={(e) => sortBy(e.target.value)}
            >
              {["Dex order", "National #", "Name", "Base stat total"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button
              aria-pressed={missing}
              className={cn(
                "ml-auto flex h-8 items-center gap-1.5 rounded-sm border px-2.5 font-medium text-xs outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                missing && "border-foreground/30 bg-accent",
              )}
              onClick={() => filterMissing((m) => !m)}
              type="button"
            >
              <PokeballIcon caught={false} className="size-3.5" />
              Missing only
            </button>
            <span className="flex items-center gap-1.5 tabular-nums">
              <PokeballIcon caught className="size-3.5" />
              {caughtCount} / {entries.length} caught
            </span>
            {(query || type || gen || missing || wildOnly) && (
              <button
                type="button"
                className="underline"
                onClick={() => {
                  setQuery("");
                  filterType("");
                  filterGen("");
                  filterMissing(false);
                  setWildOnly(false);
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          {shown.length === 0 ? (
            <Placeholder icon={<SearchIcon />}>
              {entries.length === 0
                ? `No Pokémon in this list for ${game.name}.`
                : `No Pokémon match these filters.`}
            </Placeholder>
          ) : (
            <div
              className="-mx-1 max-h-[30rem] overflow-y-auto overscroll-contain px-1 py-1 [contain:layout_paint]"
              ref={setScrollEl}
            >
              <div
                className="relative w-full"
                role="list"
                style={{ height: Math.max(0, virtualizer.getTotalSize() - GRID_GAP) }}
              >
                {virtualizer.getVirtualItems().map((vRow) => {
                  const start = vRow.index * cols;
                  const rowItems = shown.slice(start, start + cols);
                  return (
                    <div
                      className="absolute inset-x-0 top-0 grid gap-1.5"
                      key={vRow.key}
                      style={{
                        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                        height: CARD_HEIGHT,
                        transform: `translate3d(0, ${vRow.start}px, 0)`,
                      }}
                    >
                      {rowItems.map((e) => {
                        const dex = pokemonInfo(e.id).dex;
                        return (
                          <div key={`${e.number}-${e.id}`} role="listitem">
                            <DexCard
                              digits={digits}
                              entry={e}
                              isCaught={collected.has(dex)}
                              isSelected={selected === e.id}
                              onSelect={onSelect}
                              onToggleCaught={toggleCaught}
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <p className="text-muted-foreground text-xs">
            Left-click to inspect · Right-click to toggle caught. Greyed out: not met in the wild in{" "}
            {game.name} (evolution, gift, trade, static encounter…).
          </p>
        </>
      )}
    </div>
  );
});
