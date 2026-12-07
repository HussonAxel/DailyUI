import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxStatus,
} from "@DailyUI/ui/components/combobox";
import { SegmentedControl, SegmentedControlItem } from "@DailyUI/ui/components/segmented-control";
import { cn } from "@DailyUI/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpenIcon,
  ChevronDownIcon,
  Gamepad2Icon,
  Grid3x3Icon,
  LayoutDashboardIcon,
  MapPinIcon,
  SearchIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useId, useMemo, useState } from "react";

import {
  type Encounter,
  type Game,
  type Location,
  games,
  generatedAt,
  loadEncounters,
  locationsById,
  matches,
  methodOf,
  oddsKnown,
  pokemonList,
  pokemonName,
  pokemonType,
  spriteUrl,
} from "./data";
import { PokemonTypeIcon } from "@/components/pokemon-type-icon";

import { BudgetList } from "./budget-list";
import { Placeholder } from "./placeholder";
import { GameCover } from "./game-cover";
import { GameDex } from "./game-dex";
import { PokemonPanel } from "./pokemon-panel";
import { PokemonFinder } from "./pokemon-finder";
import { Roll, useReducedMotionAfterMount } from "./roll";
import { free, swatchOf } from "./type-style";
import {
  type Hover,
  type Segment,
  type Unit,
  allocate,
  buildUnits,
  hits,
  levels,
  pct,
} from "./units";

export type BudgetView = "cells" | "treemap";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function orderedTreemap<T extends { tokens: number }>(
  items: T[],
  r: Rect,
  aspect: number,
  out: Map<T, Rect>,
) {
  if (!items.length) return;
  if (items.length === 1) {
    out.set(items[0], r);
    return;
  }
  const total = items.reduce((s, i) => s + i.tokens, 0) || 1;
  let acc = 0;
  let k = 1;
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < items.length - 1; i++) {
    acc += items[i].tokens;
    const d = Math.abs(acc - total / 2);
    if (d < best) {
      best = d;
      k = i + 1;
    }
  }
  const a = items.slice(0, k);
  const ratio = a.reduce((s, i) => s + i.tokens, 0) / total;
  if (r.w * aspect >= r.h) {
    orderedTreemap(a, { ...r, w: r.w * ratio }, aspect, out);
    orderedTreemap(
      items.slice(k),
      { ...r, x: r.x + r.w * ratio, w: r.w * (1 - ratio) },
      aspect,
      out,
    );
  } else {
    orderedTreemap(a, { ...r, h: r.h * ratio }, aspect, out);
    orderedTreemap(
      items.slice(k),
      { ...r, y: r.y + r.h * ratio, h: r.h * (1 - ratio) },
      aspect,
      out,
    );
  }
}

const GAP = 3;

type Point = [number, number];

/** Closed path through `points`, with every corner (convex or concave) rounded by `r`. */
function roundedPath(points: Point[], r: number) {
  const n = points.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const [px, py] = points[(i - 1 + n) % n];
    const [x, y] = points[i];
    const [nx, ny] = points[(i + 1) % n];
    const inLen = Math.hypot(x - px, y - py) || 1;
    const outLen = Math.hypot(nx - x, ny - y) || 1;
    const ri = Math.min(r, inLen / 2, outLen / 2);
    const a: Point = [x - ((x - px) / inLen) * ri, y - ((y - py) / inLen) * ri];
    const b: Point = [x + ((nx - x) / outLen) * ri, y + ((ny - y) / outLen) * ri];
    d += `${i === 0 ? "M" : "L"}${a[0]},${a[1]} Q${x},${y} ${b[0]},${b[1]} `;
  }
  return `${d}Z`;
}

/**
 * Outline of a run of consecutive cells (row-major, `first`..`last` inclusive)
 * in a grid `width` px wide: one shape hugging the run, steps included.
 */
function runOutline(
  first: number,
  last: number,
  columns: number,
  width: number,
  r: number,
  pad: number,
) {
  const cell = (width - GAP * (columns - 1)) / columns;
  const x = (c: number) => c * (cell + GAP);
  const y = (row: number) => row * (cell + GAP);
  const [r0, c0, r1, c1] = [
    Math.floor(first / columns),
    first % columns,
    Math.floor(last / columns),
    last % columns,
  ];
  const rect = (rowA: number, colA: number, rowB: number, colB: number): Point[] => [
    [x(colA) - pad, y(rowA) - pad],
    [x(colB) + cell + pad, y(rowA) - pad],
    [x(colB) + cell + pad, y(rowB) + cell + pad],
    [x(colA) - pad, y(rowB) + cell + pad],
  ];
  if (r0 === r1) return [roundedPath(rect(r0, c0, r0, c1), r)];
  // Two partial rows that don't overlap horizontally aren't connected: two shapes.
  if (r1 === r0 + 1 && c1 < c0)
    return [roundedPath(rect(r0, c0, r0, columns - 1), r), roundedPath(rect(r1, 0, r1, c1), r)];

  const right = x(columns - 1) + cell + pad;
  const left = -pad;
  const points: Point[] = [
    [x(c0) - pad, y(r0) - pad],
    [right, y(r0) - pad],
  ];
  if (c1 === columns - 1) points.push([right, y(r1) + cell + pad]);
  else
    points.push(
      [right, y(r1 - 1) + cell + pad],
      [x(c1) + cell + pad, y(r1 - 1) + cell + pad],
      [x(c1) + cell + pad, y(r1) + cell + pad],
    );
  points.push([left, y(r1) + cell + pad]);
  if (c0 === 0) points.push([left, y(r0) - pad]);
  else points.push([left, y(r0 + 1) - pad], [x(c0) - pad, y(r0 + 1) - pad]);
  return [roundedPath(points, r)];
}

interface Group<T> {
  value: string;
  items: T[];
}

function groupBy<T>(items: T[], key: (item: T) => string): Group<T>[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return [...groups].map(([value, items]) => ({ value, items }));
}

const gameGroups = groupBy(games, (g) => `Generation ${g.generation}`);
const findGame = (slug?: string) => games.find((g) => g.slug === slug) ?? null;
const findLocation = (game: Game | null, slug?: string) => {
  const l = [...locationsById.values()].find((x) => x.slug === slug);
  return game && l && game.locations.includes(l.id) ? l : null;
};

const pokemonOrder = pokemonList.map((p) => p.id);

export interface EncounterBudgetProps {
  /** Game slug, e.g. "red", "emerald", "heartgold". */
  defaultGame?: string;
  /** Location slug, e.g. "viridian-forest", "kanto-route-1". */
  defaultLocation?: string;
  defaultView?: BudgetView;
  /** Start by route (pick a game, then a route) or by Pokémon (pick a Pokémon, then a game). */
  defaultMode?: "game" | "pokemon";
  cells?: number;
  columns?: number;
  onChange?: (selection: { game: Game | null; location: Location | null }) => void;
  className?: string;
}

export function EncounterBudget({
  defaultGame,
  defaultLocation,
  defaultView = "cells",
  defaultMode = "game",
  cells = 72,
  columns = 12,
  onChange,
  className,
}: EncounterBudgetProps) {
  const reduce = useReducedMotionAfterMount();
  const [view, setView] = useState<BudgetView>(defaultView);
  const [game, setGame] = useState<Game | null>(() => findGame(defaultGame));
  const [location, setLocation] = useState<Location | null>(() =>
    findLocation(findGame(defaultGame), defaultLocation),
  );
  const [pickedMethod, setPickedMethod] = useState<number | null>(null);
  const [hover, setHover] = useState<Hover>(null);
  const [listOpen, setListOpen] = useState(false);
  /** Group the list scrolls to (a "+N more" cell was clicked); `at` re-triggers it. */
  const [jump, setJump] = useState<{ key: Unit["key"]; at: number } | null>(null);
  const [mode, setMode] = useState(defaultMode);
  const listId = useId();
  const fieldId = useId();
  const [size, setSize] = useState({ w: 400, h: 200 });
  // The Pokémon shown in the side panel.
  const [selected, setSelected] = useState<number | null>(null);
  // Pokémon to open the "By Pokémon" search with; also remounts the finder.
  const [finderPokemon, setFinderPokemon] = useState<number | undefined>();

  // Callback ref: the chart only mounts once a game and a route are picked.
  const box = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  const locationGroups = useMemo(() => {
    if (!game) return [];
    const list = game.locations
      .map((id) => locationsById.get(id)!)
      .sort(
        (a, b) =>
          (a.region ?? "").localeCompare(b.region ?? "") ||
          a.name.localeCompare(b.name, "en", { numeric: true }),
      );
    return groupBy(list, (l) => l.region ?? "Other");
  }, [game]);

  const encounters = useQuery({
    queryKey: ["pokedata", "encounters", game?.slug],
    queryFn: () => loadEncounters(game!),
    enabled: game !== null,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const here: Encounter[] = (location && encounters.data?.[location.id]) || [];

  // A route has one budget per encounter method (walking, surfing, each rod…).
  const methods = [...new Set(here.map(([, m]) => m))];
  const method =
    pickedMethod !== null && methods.includes(pickedMethod) ? pickedMethod : (methods[0] ?? null);

  const raw = here.filter(([, m]) => m === method);
  const total = raw.reduce((s, [, , , , chance]) => s + chance, 0);
  // Without real odds, cells split evenly and percentages are hidden.
  const known = oddsKnown(raw.map(([, , , , chance]) => chance));
  const odds = (n: number) => (known ? pct(n) : "—");
  // Odds can overlap (times of day, cave floors): scale them down so they fit in 100%.
  const limit = Math.max(100, total);
  const seen = new Map<string, number>();
  const segments: Segment[] = raw
    .map(([id, , min, max, chance]) => ({
      id,
      label: pokemonName(id),
      type: pokemonType(id),
      tokens: (chance / limit) * 100,
      min,
      max,
      alt: false,
    }))
    .sort((a, b) => b.tokens - a.tokens)
    .map((s) => {
      const n = seen.get(s.type) ?? 0;
      seen.set(s.type, n + 1);
      return { ...s, alt: n % 2 === 1 };
    });
  const used = segments.reduce((s, x) => s + x.tokens, 0);
  const rest = Math.max(100 - used, 0);
  // More Pokémon than cells (a safari, a whole Let's Go area): cells stand for groups.
  const { grouped, units } = buildUnits(segments, rest, cells, known);

  // Each unit owns a run of consecutive cells; `j` is the cell's rank within its run.
  const owners: { unit: Unit; j: number; n: number }[] = [];
  allocate(units, cells).forEach((n, u) => {
    for (let j = 0; j < n; j++) owners.push({ unit: units[u], j, n });
  });

  const colours = (unit: Unit) => (unit.kind === "free" ? free : swatchOf(unit.type));
  // Hovering wins; otherwise the selected Pokémon stays highlighted.
  const active: Hover = hover ?? selected;
  const lit = (unit: Unit) => active === null || hits(unit, active);
  const dim = hover !== null ? 0.18 : 0.5;

  const outline = (() => {
    if (active === null) return null;
    const first = owners.findIndex((o) => hits(o.unit, active));
    if (first < 0) return null;
    let last = first;
    while (last + 1 < owners.length && owners[last + 1].unit === owners[first].unit) last++;
    return {
      stroke: colours(owners[first].unit).stroke,
      paths: runOutline(first, last, columns, size.w, 6, 0.5),
    };
  })();

  const tiles = new Map<Unit, Rect>();
  orderedTreemap(units, { x: 0, y: 0, w: 1, h: 1 }, size.w / Math.max(size.h, 1), tiles);

  // The focus line names the hovered Pokémon, or the hovered group.
  const focus = (() => {
    if (active === null) return null;
    const seg = typeof active === "number" ? segments.find((s) => s.id === active) : undefined;
    if (seg)
      return {
        type: seg.type,
        label: seg.label,
        detail: `${levels(seg.min, seg.max)} · ${odds(seg.tokens)}`,
      };
    const unit = units.find((u) => u.key === active);
    if (!unit) return null;
    return {
      type: unit.type,
      label: unit.kind === "group" && unit.type !== "unknown" ? `${unit.label} type` : unit.label,
      detail:
        unit.kind === "group"
          ? `${unit.members.length} Pokémon${known ? ` · ${odds(unit.tokens)}` : ""}`
          : odds(unit.tokens),
    };
  })();

  const select = (id: number) => setSelected((current) => (current === id ? null : id));
  const selectedIndex = selected === null ? -1 : segments.findIndex((s) => s.id === selected);

  // Previous/next follow the list the Pokémon was picked from: the route's encounters,
  // the Pokédex as filtered, or the whole national list in the Pokémon search.
  const [dexOrder, setDexOrder] = useState<number[]>([]);
  const order = mode === "pokemon" ? pokemonOrder : location ? segments.map((s) => s.id) : dexOrder;
  const orderIndex = selected === null ? -1 : order.indexOf(selected);
  const prevId = orderIndex > 0 ? order[orderIndex - 1] : undefined;
  const nextId = orderIndex >= 0 ? order[orderIndex + 1] : undefined;

  const pickGame = (next: Game | null) => {
    // Keep the route when the new game has it too (e.g. Red → Blue), otherwise reset it.
    const keep = next && location && next.locations.includes(location.id) ? location : null;
    setGame(next);
    setLocation(keep);
    setHover(null);
    onChange?.({ game: next, location: keep });
  };

  const pickLocation = (next: Location | null) => {
    setLocation(next);
    setHover(null);
    onChange?.({ game, location: next });
  };

  const ready = game && location && !encounters.isPending;

  return (
    <div
      className={cn(
        "flex w-full max-w-full overflow-hidden rounded-sm border bg-card text-card-foreground shadow-xs/5",
        className,
      )}
      onKeyDown={(e) => {
        if (selected === null || e.defaultPrevented) return;
        if (e.key === "Escape") setSelected(null);
        // ← / → browse, unless typing in a field.
        const typing = (e.target as HTMLElement).closest("input, textarea, [contenteditable]");
        if (typing || e.altKey || e.ctrlKey || e.metaKey) return;
        const target = e.key === "ArrowLeft" ? prevId : e.key === "ArrowRight" ? nextId : undefined;
        if (target !== undefined) {
          e.preventDefault();
          setSelected(target);
        }
      }}
    >
      {/* With the panel open, keep enough height for it to read comfortably. */}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-4 p-4",
          selected !== null && "min-h-[42rem]",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium text-sm">Encounter budget</span>
          </div>
          {/* Cells or treemap: only for a route's encounters, not the Pokédex. */}
          {mode === "game" && location && (
            <SegmentedControl aria-label="View" size="sm">
              {(
                [
                  ["cells", "Cells", Grid3x3Icon],
                  ["treemap", "Treemap", LayoutDashboardIcon],
                ] as const
              ).map(([id, label, Icon]) => (
                <SegmentedControlItem
                  aria-pressed={view === id}
                  className="text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  data-pressed={view === id ? "" : undefined}
                  key={id}
                  onClick={() => setView(id)}
                >
                  <Icon />
                  <span className="max-[420px]:sr-only">{label}</span>
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          )}
        </div>

        <SegmentedControl aria-label="Search by" className="w-full" size="sm">
          {(
            [
              ["game", "By game", BookOpenIcon],
              ["pokemon", "By Pokémon", SearchIcon],
            ] as const
          ).map(([id, label, Icon]) => (
            <SegmentedControlItem
              aria-pressed={mode === id}
              className="flex-1 text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              data-pressed={mode === id ? "" : undefined}
              key={id}
              onClick={() => {
                // Searching by Pokémon starts on the one open in the panel.
                if (id === "pokemon" && mode !== "pokemon" && selected !== null)
                  setFinderPokemon(selected);
                setMode(id);
                setHover(null);
              }}
            >
              <Icon />
              {label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>

        {mode === "pokemon" ? (
          <PokemonFinder
            defaultPokemon={finderPokemon}
            key={finderPokemon}
            onSelect={select}
            onOpenRoute={(g, l, pokemon, m) => {
              setGame(g);
              setLocation(l);
              setPickedMethod(m);
              setMode("game");
              setHover(null);
              setSelected(pokemon);
              onChange?.({ game: g, location: l });
            }}
          />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Combobox<Game>
                autoHighlight
                filter={(g, query) =>
                  matches(
                    query,
                    g.name,
                    g.slug,
                    `gen ${g.generation}`,
                    `generation ${g.generation}`,
                  )
                }
                isItemEqualToValue={(a, b) => a.id === b.id}
                itemToStringLabel={(g) => g.name}
                items={gameGroups}
                onValueChange={pickGame}
                value={game}
              >
                <div className="flex flex-col gap-1.5">
                  <ComboboxLabel htmlFor={`${fieldId}-game`}>Game</ComboboxLabel>
                  <ComboboxInput
                    icon={game ? <GameCover className="size-6" game={game} /> : <Gamepad2Icon />}
                    id={`${fieldId}-game`}
                    placeholder="Red, Emerald, gen 4…"
                  />
                </div>
                <ComboboxContent>
                  <ComboboxEmpty>No game found.</ComboboxEmpty>
                  <ComboboxList>
                    {(group: Group<Game>) => (
                      <ComboboxGroup items={group.items} key={group.value}>
                        <ComboboxGroupLabel count={group.items.length}>
                          {group.value}
                        </ComboboxGroupLabel>
                        <ComboboxCollection>
                          {(g: Game) => (
                            <ComboboxItem key={g.id} value={g}>
                              <GameCover className="size-6" game={g} />
                              <span className="flex-1 truncate">{g.name}</span>
                              <span className="text-[10px] text-muted-foreground tabular-nums">
                                {g.locations.length} routes
                              </span>
                            </ComboboxItem>
                          )}
                        </ComboboxCollection>
                      </ComboboxGroup>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>

              <Combobox<Location>
                autoHighlight
                disabled={!game}
                filter={(l, query) => matches(query, l.name, l.slug, l.region)}
                isItemEqualToValue={(a, b) => a.id === b.id}
                itemToStringLabel={(l) => l.name}
                items={locationGroups}
                onValueChange={pickLocation}
                value={location}
              >
                <div className="flex flex-col gap-1.5">
                  <ComboboxLabel htmlFor={`${fieldId}-route`}>
                    Route <span className="font-normal opacity-70">· optional</span>
                  </ComboboxLabel>
                  <ComboboxInput
                    icon={<MapPinIcon />}
                    id={`${fieldId}-route`}
                    placeholder={game ? "All routes: Pokédex" : "Pick a game first"}
                  />
                </div>
                <ComboboxContent>
                  <ComboboxEmpty>No route found in {game?.name}.</ComboboxEmpty>
                  <ComboboxList>
                    {(group: Group<Location>) => (
                      <ComboboxGroup items={group.items} key={group.value}>
                        <ComboboxGroupLabel count={group.items.length}>
                          {group.value}
                        </ComboboxGroupLabel>
                        <ComboboxCollection>
                          {(l: Location) => (
                            <ComboboxItem key={l.id} value={l}>
                              <span className="truncate">{l.name}</span>
                            </ComboboxItem>
                          )}
                        </ComboboxCollection>
                      </ComboboxGroup>
                    )}
                  </ComboboxList>
                  <ComboboxStatus>
                    {game ? `${game.locations.length} routes in ${game.name}` : null}
                  </ComboboxStatus>
                </ComboboxContent>
              </Combobox>
            </div>

            {!game ? (
              <Placeholder icon={<BookOpenIcon />}>
                Pick a game to browse its Pokédex, or one of its routes to see who lives there.
              </Placeholder>
            ) : encounters.isError ? (
              <Placeholder icon={<MapPinIcon />}>
                Couldn't load the encounters: {encounters.error.message}
              </Placeholder>
            ) : !location ? (
              // No route: the game's Pokédex, each Pokémon leading to its routes.
              <GameDex
                encounters={encounters.data}
                game={game}
                onOrderChange={setDexOrder}
                onSelect={select}
                selected={selected}
              />
            ) : !ready ? (
              <Placeholder icon={<MapPinIcon />}>Loading encounters…</Placeholder>
            ) : (
              <>
                {methods.length > 1 && (
                  <div className="-mx-1 overflow-x-auto px-1">
                    <SegmentedControl aria-label="Encounter method" size="sm">
                      {methods.map((m) => (
                        <SegmentedControlItem
                          aria-pressed={method === m}
                          className="text-muted-foreground text-xs focus-visible:ring-2 focus-visible:ring-ring"
                          data-pressed={method === m ? "" : undefined}
                          key={m}
                          onClick={() => {
                            setPickedMethod(m);
                            setHover(null);
                          }}
                          title={methodOf(m).description}
                        >
                          {methodOf(m).label}
                        </SegmentedControlItem>
                      ))}
                    </SegmentedControl>
                  </div>
                )}

                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex items-baseline gap-1.5 text-sm">
                    <Roll
                      className="font-medium text-2xl tracking-tight"
                      text={String(segments.length)}
                    />
                    <span className="text-muted-foreground text-xs">
                      Pokémon ·{" "}
                      {method !== null ? methodOf(method).label.toLowerCase() : "no encounters"}
                    </span>
                  </span>
                  {focus ? (
                    <span className="flex min-w-0 items-center gap-1.5 text-xs" role="status">
                      {focus.type === "free" || focus.type === "unknown" ? (
                        <span
                          className={cn(
                            "size-2 shrink-0 rounded-[calc(var(--radius)*0.2)]",
                            free.dot,
                          )}
                        />
                      ) : (
                        <PokemonTypeIcon className="size-4" type={focus.type} />
                      )}
                      <span className="min-w-0 truncate font-medium">{focus.label}</span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">
                        {focus.detail}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-xs">
                      {grouped
                        ? `Grouped by ${units.some((u) => u.key === "others") ? "odds" : "type"} · ${location?.name}`
                        : location?.name}
                    </span>
                  )}
                </div>

                <div className="relative" onPointerLeave={() => setHover(null)} ref={box}>
                  <div
                    aria-hidden={view !== "cells"}
                    aria-label={`${segments.length} Pokémon share the encounters`}
                    className={cn(
                      "grid gap-[3px] transition-[opacity,filter] duration-200 ease-out",
                      view === "cells"
                        ? "opacity-100 blur-0"
                        : "pointer-events-none opacity-0 blur-[3px]",
                    )}
                    role="img"
                    style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                  >
                    {owners.map(({ unit, j, n }, i) => {
                      const row = Math.floor(i / columns);
                      const col = i % columns;
                      const hovered = active !== null && hits(unit, active);
                      // A group shows its members in turn; when they outnumber its cells,
                      // the last cell says how many are left.
                      const more =
                        unit.kind === "group" && unit.members.length > n && j === n - 1
                          ? unit.members.length - n + 1
                          : 0;
                      const member = unit.members.length
                        ? unit.members[j % unit.members.length]
                        : null;
                      return (
                        <motion.div
                          animate={{ opacity: lit(unit) ? 1 : dim }}
                          className={cn(
                            "relative aspect-square overflow-hidden rounded-sm border transition-[border-color] duration-150",
                            // Only the border carries the type colour: no fill.
                            colours(unit).tile,
                            "bg-transparent",
                            // The hovered run gets one shared outline instead of a border per cell.
                            hovered && "border-transparent!",
                          )}
                          initial={false}
                          key={i}
                          onPointerEnter={() => setHover(unit.key)}
                          style={{
                            transition: reduce
                              ? undefined
                              : `background-color 320ms ease ${(row + col) * 8}ms`,
                          }}
                          transition={
                            reduce
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 420, damping: 30 }
                          }
                        >
                          {more > 0 ? (
                            <button
                              aria-label={`${more} more ${unit.label} Pokémon: show them in the list`}
                              className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 font-semibold text-foreground/80 text-sm tabular-nums outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                              onClick={() => {
                                setListOpen(true);
                                setJump({ key: unit.key, at: Date.now() });
                              }}
                              type="button"
                            >
                              +{more}
                              <span className="font-normal text-[9px] text-muted-foreground uppercase tracking-wider">
                                more
                              </span>
                            </button>
                          ) : (
                            member && (
                              <button
                                aria-label={`${member.label}: show details`}
                                aria-pressed={selected === member.id}
                                className={cn(
                                  "absolute inset-0 cursor-pointer rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                                  unit.kind === "group" &&
                                    selected === member.id &&
                                    "bg-foreground/10 ring-2 ring-foreground/50 ring-inset",
                                )}
                                onClick={() => select(member.id)}
                                onFocus={() => setHover(unit.key)}
                                type="button"
                              >
                                {/* Official artwork has little margin: fit it inside the cell. */}
                                <img
                                  alt={member.label}
                                  className="absolute top-1/2 left-1/2 size-[88%] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain"
                                  draggable={false}
                                  height={475}
                                  key={member.id}
                                  loading="lazy"
                                  src={spriteUrl(member.id)}
                                  width={475}
                                />
                              </button>
                            )
                          )}
                          {/* A type group marks its first cell with the type. */}
                          {unit.kind === "group" && unit.type !== "unknown" && j === 0 && (
                            <PokemonTypeIcon
                              className="pointer-events-none absolute top-0.5 left-0.5 size-3.5 drop-shadow-sm"
                              type={unit.type}
                            />
                          )}
                        </motion.div>
                      );
                    })}
                  </div>

                  {view === "cells" && outline && (
                    <svg
                      aria-hidden
                      className={cn(
                        "pointer-events-none absolute inset-0 overflow-visible",
                        outline.stroke,
                      )}
                      fill="none"
                      height={size.h}
                      strokeOpacity={0.75}
                      strokeWidth={1.25}
                      width={size.w}
                    >
                      {outline.paths.map((d) => (
                        <motion.path
                          animate={{ opacity: 1 }}
                          d={d}
                          initial={{ opacity: 0 }}
                          key={d}
                          transition={{ duration: reduce ? 0 : 0.15 }}
                        />
                      ))}
                    </svg>
                  )}

                  <div
                    aria-hidden={view !== "treemap"}
                    className={cn(
                      "absolute inset-0 transition-[opacity,filter] duration-200 ease-out",
                      view === "treemap"
                        ? "opacity-100 blur-0"
                        : "pointer-events-none opacity-0 blur-[3px]",
                    )}
                  >
                    {units.map((unit) => {
                      const r = tiles.get(unit);
                      if (!r) return null;
                      const wPx = r.w * size.w;
                      const hPx = r.h * size.h;
                      const lead = unit.members[0];
                      const group = unit.kind === "group";
                      return (
                        <motion.div
                          animate={{
                            left: `${r.x * 100}%`,
                            top: `${r.y * 100}%`,
                            width: `${r.w * 100}%`,
                            height: `${r.h * 100}%`,
                            opacity: lit(unit) ? 1 : Math.max(dim, 0.3),
                          }}
                          className="absolute p-[1.5px]"
                          initial={false}
                          key={unit.key}
                          onPointerEnter={() => setHover(unit.key)}
                          transition={
                            reduce
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 300, damping: 32 }
                          }
                        >
                          <div
                            className={cn(
                              "relative flex size-full flex-col justify-between overflow-hidden rounded-sm border p-2 text-xs",
                              colours(unit).tile,
                            )}
                          >
                            {wPx > 56 && hPx > 26 && (
                              <span className="pointer-events-none relative z-10 flex items-center gap-1 truncate font-medium leading-none">
                                {group && unit.type !== "unknown" && (
                                  <PokemonTypeIcon className="size-3.5" type={unit.type} />
                                )}
                                {unit.label}
                              </span>
                            )}
                            {wPx > 40 && hPx > 46 && (
                              <span className="pointer-events-none relative z-10 truncate tabular-nums leading-none opacity-75">
                                {group
                                  ? `${unit.members.length} Pokémon${known ? ` · ${odds(unit.tokens)}` : ""}`
                                  : odds(unit.tokens)}
                              </span>
                            )}
                            {lead && Math.min(wPx, hPx) >= 28 && (
                              <button
                                aria-label={`${lead.label}: show details`}
                                aria-pressed={selected === lead.id}
                                className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                                onClick={() => select(lead.id)}
                                onFocus={() => setHover(unit.key)}
                                type="button"
                              >
                                {/* Centred and sized to the tile. */}
                                <img
                                  alt={lead.label}
                                  className="max-w-none object-contain"
                                  draggable={false}
                                  height={475}
                                  src={spriteUrl(lead.id)}
                                  style={{
                                    width: Math.min(wPx, hPx - 8, 260) * (group ? 0.6 : 0.85),
                                  }}
                                  width={475}
                                />
                              </button>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                <div className="-mt-1 flex flex-col">
                  <button
                    aria-controls={listId}
                    aria-expanded={listOpen}
                    className="flex h-8 items-center gap-1.5 rounded-sm px-1 text-left text-muted-foreground text-xs outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => setListOpen((o) => !o)}
                    type="button"
                  >
                    <motion.span
                      animate={{ rotate: listOpen ? 0 : -90 }}
                      className="flex"
                      initial={false}
                      transition={
                        reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }
                      }
                    >
                      <ChevronDownIcon className="size-3.5" />
                    </motion.span>
                    {listOpen ? "Hide" : "Show"} the {segments.length} Pokémon
                  </button>
                  <AnimatePresence initial={false}>
                    {listOpen && (
                      <motion.div
                        animate={{ height: "auto", opacity: 1 }}
                        className="overflow-hidden"
                        exit={{ height: 0, opacity: 0 }}
                        initial={{ height: 0, opacity: 0 }}
                        transition={
                          reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 36 }
                        }
                      >
                        <BudgetList
                          onSelect={select}
                          selected={selected}
                          id={listId}
                          known={known}
                          odds={odds}
                          onHover={setHover}
                          units={units}
                          hover={hover}
                          jump={jump}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            )}
          </>
        )}

        {/* Full width, and as tall as the panel's previous/next bar so both top borders line up. */}
        <div className="-mx-4 -mb-4 mt-auto flex h-14 shrink-0 items-center justify-between gap-3 border-t px-4 text-muted-foreground text-xs">
          <span className="line-clamp-2 min-w-0 text-pretty">
            {mode === "pokemon"
              ? "Pick a game, then a place to open its encounter budget. Box art: Bulbagarden Archives."
              : game && !location
                ? "In-game Pokédex numbers from PokéAPI. Pick a route to see its encounters."
                : ready && method !== null
                  ? !known
                    ? `${methodOf(method).description}. PokéAPI has no odds for this method, only who appears: cells split evenly.`
                    : total > 100
                      ? `${methodOf(method).description}. Odds overlap (time of day, floors), shown scaled to 100%.`
                      : `${methodOf(method).description}.`
                  : "Encounter odds per game and route."}
          </span>
          {/* Scarlet & Violet spawns come from Bulbapedia, which asks for credit (CC BY-NC-SA). */}
          {mode === "game" && game?.generation === 9 ? (
            <a
              className="shrink-0 underline-offset-4 hover:text-foreground hover:underline"
              href={
                location
                  ? `https://bulbapedia.bulbagarden.net/wiki/${encodeURIComponent(location.name.replaceAll(" ", "_"))}`
                  : "https://bulbapedia.bulbagarden.net"
              }
              rel="noreferrer"
              target="_blank"
              title={`Spawn data from Bulbapedia, CC BY-NC-SA 2.5 (snapshot ${generatedAt})`}
            >
              Bulbapedia · CC BY-NC-SA
            </a>
          ) : (
            <a
              className="shrink-0 underline-offset-4 hover:text-foreground hover:underline"
              href="https://pokeapi.co"
              rel="noreferrer"
              target="_blank"
              title={`Data snapshot from ${generatedAt}`}
            >
              PokéAPI
            </a>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {selected !== null && (
          <motion.aside
            animate={{ width: 340, opacity: 1 }}
            aria-label={`${pokemonName(selected)} details`}
            className="relative shrink-0 overflow-hidden border-l bg-card"
            exit={{ width: 0, opacity: 0 }}
            initial={{ width: 0, opacity: 0 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 38 }}
          >
            <div className="absolute inset-y-0 left-0 w-[340px]">
              <PokemonPanel
                encounters={mode === "game" ? encounters.data : undefined}
                game={mode === "game" ? game : null}
                here={mode === "game" && selectedIndex >= 0 ? segments[selectedIndex] : undefined}
                id={selected}
                known={known}
                location={mode === "game" ? location : null}
                onClose={() => setSelected(null)}
                onFindElsewhere={() => {
                  setFinderPokemon(selected);
                  setMode("pokemon");
                  setHover(null);
                }}
                onOpenRoute={(l, m) => {
                  setLocation(l);
                  setPickedMethod(m);
                  setMode("game");
                  setHover(null);
                  onChange?.({ game, location: l });
                }}
                next={nextId}
                onNavigate={setSelected}
                position={orderIndex >= 0 ? { index: orderIndex, count: order.length } : undefined}
                prev={prevId}
              />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
