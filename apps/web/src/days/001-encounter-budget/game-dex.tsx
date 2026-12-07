import { SegmentedControl, SegmentedControlItem } from "@DailyUI/ui/components/segmented-control";
import { cn } from "@DailyUI/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { BookOpenIcon, SearchIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { PokemonTypeIcon } from "@/components/pokemon-type-icon";

import { type Encounter, type Game, loadDexes, matches, pokemonInfo, spriteUrl } from "./data";
import { Placeholder } from "./placeholder";

/** Tab id of the extra "every wild Pokémon, national numbers" list. */
const NATIONAL = 0;

interface Entry {
  /** Pokémon id shown (a regional form when that's the one living in this game). */
  id: number;
  /** Number in the dex being shown. */
  number: number;
  wild: boolean;
}

/**
 * A game's own Pokédex: every Pokémon it lists, with its in-game number, the ones
 * met in the wild in full colour. Clicking one opens it in the side panel, which
 * lists where to find it in this game.
 */
export function GameDex({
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

  const dexes = useQuery({
    queryKey: ["pokedata", "dexes"],
    queryFn: loadDexes,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const tabs = game ? [...game.dexes, NATIONAL] : [];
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

  const shown = entries.filter((e) => {
    if (wildOnly && !e.wild) return false;
    const q = query.trim();
    if (!q) return true;
    const dexMatch = /^#?0*(\d+)$/.exec(q);
    if (dexMatch) return e.number === Number(dexMatch[1]);
    const p = pokemonInfo(e.id);
    return matches(q, p.name, ...p.types);
  });
  const order = shown.map((e) => e.id).join(",");
  useEffect(() => {
    onOrderChange?.(order ? order.split(",").map(Number) : []);
  }, [order, onOrderChange]);

  // Browsing with previous/next keeps the selected Pokémon in view.
  const grid = useRef<HTMLUListElement>(null);
  useEffect(() => {
    grid.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  const wildCount = entries.filter((e) => e.wild).length;
  const digits = current === NATIONAL ? 4 : 3;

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

          {shown.length === 0 ? (
            <Placeholder icon={<SearchIcon />}>
              {entries.length === 0
                ? `No Pokémon in this list for ${game.name}.`
                : `No Pokémon matches “${query}”.`}
            </Placeholder>
          ) : (
            <ul
              ref={grid}
              className="-mx-1 grid max-h-[30rem] grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5 overflow-y-auto overscroll-contain px-1 py-1"
            >
              {shown.map((e) => {
                const p = pokemonInfo(e.id);
                return (
                  <li
                    className="[contain-intrinsic-size:auto_7rem] [content-visibility:auto]"
                    key={`${e.number}-${e.id}`}
                  >
                    <button
                      aria-label={`${p.name}: show details`}
                      aria-pressed={selected === e.id}
                      className={cn(
                        "group relative flex w-full flex-col items-center gap-0.5 rounded-sm border px-1 pt-1.5 pb-2 text-center outline-none transition-colors hover:border-foreground/25 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                        selected === e.id && "border-foreground/40 bg-accent",
                      )}
                      onClick={() => onSelect(e.id)}
                      title={e.wild ? undefined : "Not met in the wild in this game"}
                      type="button"
                    >
                      <span className="absolute top-1 left-1.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                        {String(e.number).padStart(digits, "0")}
                      </span>
                      <span className="absolute top-1 right-1 flex gap-px">
                        {p.types.map((t) => (
                          <PokemonTypeIcon className="size-3" key={t} type={t} />
                        ))}
                      </span>
                      <img
                        alt=""
                        className={cn(
                          "mt-2 size-14 object-contain transition-[filter,opacity]",
                          !e.wild &&
                            "opacity-45 grayscale group-hover:opacity-80 group-hover:grayscale-0",
                        )}
                        height={56}
                        loading="lazy"
                        src={spriteUrl(e.id)}
                        width={56}
                      />
                      <span
                        className={cn(
                          "w-full truncate font-medium text-xs",
                          !e.wild && "text-muted-foreground",
                        )}
                      >
                        {p.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="text-muted-foreground text-xs">
            Greyed out: not met in the wild in {game.name} (evolution, gift, trade, static
            encounter…). Pick a Pokémon to see where it lives.
          </p>
        </>
      )}
    </div>
  );
}
