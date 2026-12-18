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
  useComboboxFilteredItems,
} from "@DailyUI/ui/components/combobox";
import { cn } from "@DailyUI/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { type Virtualizer, useVirtualizer } from "@tanstack/react-virtual";
import { ArrowRightIcon, CircleOffIcon, Gamepad2Icon, MapPinIcon, SearchIcon } from "lucide-react";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { GameCover } from "./game-cover";
import { Placeholder } from "./placeholder";
import { PokemonTypeIcon } from "@/components/pokemon-type-icon";

import {
  type Game,
  type Location,
  type PokemonEntry,
  gamesById,
  type ByPokemon,
  loadByPokemon,
  loadEncounters,
  locationsById,
  matches,
  methodOf,
  methodOddsKnown,
  pokemonInfo,
  pokemonList,
  spriteUrl,
} from "./data";

interface Group<T> {
  value: string;
  items: T[];
}

const dexNumber = (dex: number) => `#${String(dex).padStart(4, "0")}`;
/** Real odds beat "present, odds unknown"; then higher odds win. */
const rank = ({ w, known }: { w: readonly number[]; known: boolean }) => (known ? w[4] : -1);

const levels = (min: number, max: number) => (min === max ? `Lv. ${min}` : `Lv. ${min}–${max}`);

export interface PokemonFinderProps {
  initialGame: Game | null;
  onGame: (g: Game | null) => void;
  onSearch: (id: number | undefined) => void;
  defaultPokemon?: number;
  /** Opens the Pokémon in the side panel. */
  onSelect: (id: number) => void;
  /** Opens the route view on this game and location. */
  onOpenRoute: (game: Game, location: Location, pokemon: number, method: number) => void;
}

/** Reverse search: pick a Pokémon, see the games it appears in, then the routes where it lives. */
export function PokemonFinder({
  initialGame,
  onGame,
  onSearch,
  defaultPokemon,
  onSelect,
  onOpenRoute,
}: PokemonFinderProps) {
  const fieldId = useId();
  const gameInput = useRef<HTMLInputElement>(null);
  // State, not a ref: the rows mount before the list's ref is attached, and must re-render once it is.
  const [listEl, setListEl] = useState<HTMLDivElement | null>(null);
  const virtualizer = useRef<Virtualizer<HTMLDivElement, Element> | null>(null);
  const [pokemon, setPokemon] = useState<PokemonEntry | null>(
    () => pokemonList.find((p) => p.id === defaultPokemon) ?? null,
  );
  const [game, setGame] = useState<Game | null>(initialGame);
  useLayoutEffect(() => onGame(game), [onGame, game]);

  useLayoutEffect(() => onSearch(pokemon?.id), [pokemon, onSearch]);
  const byPokemon = useQuery({
    queryKey: ["pokedata", "by-pokemon"],
    queryFn: loadByPokemon,
    staleTime: Number.POSITIVE_INFINITY,
  });

  // Games this Pokémon appears in, grouped by generation, with how many places in each.
  const availability = useMemo(() => {
    const perGame = (pokemon && byPokemon.data?.[pokemon.id]) || {};
    const list = Object.entries(perGame)
      .map(([id, locations]) => ({ game: gamesById.get(Number(id))!, locations }))
      .filter((x) => x.game)
      .sort((a, b) => a.game.generation - b.game.generation);
    const count = new Map(list.map((x) => [x.game.id, x.locations.length]));
    const groups = new Map<number, Game[]>();
    for (const { game: g } of list)
      groups.set(g.generation, [...(groups.get(g.generation) ?? []), g]);
    return {
      count,
      locations: new Map(list.map((x) => [x.game.id, x.locations])),
      groups: [...groups].map(([gen, items]): Group<Game> => ({
        value: `Generation ${gen}`,
        items,
      })),
      total: list.length,
    };
  }, [pokemon, byPokemon.data]);

  const pickPokemon = (next: PokemonEntry | null) => {
    setPokemon(next);
    // Keep the game when the new Pokémon is in it too.
    if (!next || !game || !byPokemon.data?.[next.id]?.[game.id]) setGame(null);
    if (next) requestAnimationFrame(() => gameInput.current?.focus());
  };

  return (
    <>
      <div className="col-span-full grid gap-3 sm:grid-cols-2">
        <Combobox<PokemonEntry>
          autoHighlight
          filter={matchesPokemon}
          isItemEqualToValue={(a, b) => a.id === b.id}
          itemToStringLabel={(p) => p.name}
          items={pokemonList}
          onItemHighlighted={(_, details) => {
            // Keyboard navigation can land on rows that aren't rendered yet.
            if (details.reason === "keyboard")
              virtualizer.current?.scrollToIndex(details.index, { align: "auto" });
          }}
          onValueChange={pickPokemon}
          value={pokemon}
          virtualized
        >
          <div className="flex flex-col gap-1.5">
            <ComboboxLabel htmlFor={`${fieldId}-pokemon`}>Pokémon</ComboboxLabel>
            <ComboboxInput
              icon={<SearchIcon />}
              id={`${fieldId}-pokemon`}
              placeholder="Pikachu, 25, ghost…"
            />
          </div>
          <ComboboxContent>
            <ComboboxEmpty>No Pokémon found.</ComboboxEmpty>
            <ComboboxList className="pb-0" ref={setListEl}>
              <PokemonRows
                scrollElement={listEl}
                selectedId={pokemon?.id}
                virtualizerRef={virtualizer}
              />
            </ComboboxList>
            <ComboboxStatus>{`${pokemonList.length} Pokémon · search by name, type or Pokédex number (#25)`}</ComboboxStatus>
          </ComboboxContent>
        </Combobox>

        <Combobox<Game>
          autoHighlight
          disabled={!pokemon || availability.total === 0}
          filter={(g, query) =>
            matches(query, g.name, g.slug, `gen ${g.generation}`, `generation ${g.generation}`)
          }
          isItemEqualToValue={(a, b) => a.id === b.id}
          itemToStringLabel={(g) => g.name}
          items={availability.groups}
          onValueChange={setGame}
          value={game}
        >
          <div className="flex flex-col gap-1.5">
            <ComboboxLabel htmlFor={`${fieldId}-game`}>Game</ComboboxLabel>
            <ComboboxInput
              icon={game ? <GameCover className="size-6" game={game} /> : <Gamepad2Icon />}
              id={`${fieldId}-game`}
              placeholder={pokemon ? `${availability.total} games` : "Pick a Pokémon first"}
              ref={gameInput}
            />
          </div>
          <ComboboxContent>
            <ComboboxEmpty>No game found.</ComboboxEmpty>
            <ComboboxList>
              {(group: Group<Game>) => (
                <ComboboxGroup items={group.items} key={group.value}>
                  <ComboboxGroupLabel count={group.items.length}>{group.value}</ComboboxGroupLabel>
                  <ComboboxCollection>
                    {(g: Game) => (
                      <ComboboxItem key={g.id} value={g}>
                        <GameCover className="size-6" game={g} />
                        <span className="flex-1 truncate">{g.name}</span>
                        <span className="text-muted-foreground text-xs tabular-nums">
                          {availability.count.get(g.id)}{" "}
                          {availability.count.get(g.id) === 1 ? "route" : "routes"}
                        </span>
                      </ComboboxItem>
                    )}
                  </ComboboxCollection>
                </ComboboxGroup>
              )}
            </ComboboxList>
            <ComboboxStatus>
              {pokemon ? `${pokemon.name} appears in ${availability.total} games` : null}
            </ComboboxStatus>
          </ComboboxContent>
        </Combobox>
      </div>

      <div className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4">
        {!pokemon ? (
          <Placeholder icon={<MapPinIcon />}>
            Pick a Pokémon to see which games and routes it can be caught on.
          </Placeholder>
        ) : byPokemon.isPending ? (
          <Placeholder icon={<MapPinIcon />}>Loading…</Placeholder>
        ) : byPokemon.isError ? (
          <Placeholder icon={<MapPinIcon />}>
            Couldn't load the data: {byPokemon.error.message}
          </Placeholder>
        ) : (
          <>
            <header className="flex items-center gap-3">
              <button
                aria-label={`${pokemon.name}: show details`}
                className="shrink-0 cursor-pointer rounded-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onSelect(pokemon.id)}
                title="Show details"
                type="button"
              >
                <img
                  alt={pokemon.name}
                  className="size-14 object-contain"
                  height={56}
                  src={spriteUrl(pokemon.id)}
                  width={56}
                />
              </button>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="flex items-baseline gap-2">
                  <span className="truncate font-medium">{pokemon.name}</span>
                  <span className="font-mono text-muted-foreground text-xs">
                    {dexNumber(pokemon.dex)}
                  </span>
                </span>
                <span className="text-muted-foreground text-xs">
                  {availability.total === 0
                    ? "Can't be met in the wild"
                    : `Wild in ${availability.total} ${availability.total === 1 ? "game" : "games"}${game ? "" : " · pick one"}`}
                </span>
              </div>
            </header>

            {availability.total === 0 ? (
              <NotInTheWild
                byPokemon={byPokemon.data}
                onPick={(id) => pickPokemon(pokemonList.find((p) => p.id === id) ?? null)}
                pokemon={pokemon}
              />
            ) : game ? (
              <Routes
                game={game}
                locations={availability.locations.get(game.id) ?? []}
                onOpenRoute={(location, method) => onOpenRoute(game, location, pokemon.id, method)}
                pokemon={pokemon}
              />
            ) : (
              availability.total > 0 && (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
                  {availability.groups
                    .flatMap((group) => group.items)
                    .map((g) => {
                      const routes = availability.count.get(g.id) ?? 0;
                      const label = `${g.name}: ${routes} ${routes === 1 ? "route" : "routes"}`;
                      return (
                        <li key={g.id}>
                          <button
                            aria-label={label}
                            className="flex w-full justify-center rounded-sm outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring"
                            onClick={() => setGame(g)}
                            title={label}
                            type="button"
                          >
                            <GameCover className="h-20 w-full drop-shadow-sm" game={g} />
                          </button>
                        </li>
                      );
                    })}
                </ul>
              )
            )}
          </>
        )}
      </div>
    </>
  );
}

const ROW = 40;

/** Rows of the Pokémon list: only the visible ones (plus a few) are in the DOM. */
function PokemonRows({
  scrollElement,
  selectedId,
  virtualizerRef,
}: {
  scrollElement: HTMLDivElement | null;
  /** Scrolled into view when the list opens. */
  selectedId?: number;
  virtualizerRef: React.RefObject<Virtualizer<HTMLDivElement, Element> | null>;
}) {
  const items = useComboboxFilteredItems<PokemonEntry>();
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollElement,
    estimateSize: () => ROW,
    overscan: 8,
  });
  virtualizerRef.current = virtualizer;

  // The list mounts on open: start on the current Pokémon, not at #0001.
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current || !scrollElement) return;
    opened.current = true;
    const index = items.findIndex((p) => p.id === selectedId);
    if (index > 0) virtualizer.scrollToIndex(index, { align: "center" });
  }, [scrollElement, items, selectedId, virtualizer]);

  if (!items.length) return null;
  return (
    <div className="relative w-full" style={{ height: virtualizer.getTotalSize() + 4 }}>
      {virtualizer.getVirtualItems().map((row) => {
        const p = items[row.index];
        return (
          <ComboboxItem
            className="absolute inset-x-0 top-0"
            index={row.index}
            key={p.id}
            style={{ height: ROW, transform: `translateY(${row.start + 4}px)` }}
            value={p}
          >
            <img
              alt=""
              className="size-8 shrink-0 object-contain"
              height={32}
              src={spriteUrl(p.id)}
              width={32}
            />
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            <span className="flex shrink-0 items-center gap-0.5">
              {p.types.map((t) => (
                <PokemonTypeIcon className="size-3.5" key={t} type={t} />
              ))}
            </span>
            <span className="w-12 shrink-0 text-right font-mono text-[11px] text-muted-foreground">
              {dexNumber(p.dex)}
            </span>
          </ComboboxItem>
        );
      })}
    </div>
  );
}

/**
 * A number ("25", "#25", "#0025") matches that exact Pokédex number;
 * anything else matches names and types, word by word.
 */
function matchesPokemon(p: PokemonEntry, query: string) {
  const q = query.trim();
  const dex = /^#?0*(\d+)$/.exec(q);
  if (dex) return p.dex === Number(dex[1]);
  return matches(q, p.name, ...p.types);
}

/**
 * For a Pokémon with no wild encounter: says so, and points to the closest
 * pre-evolution that can be caught, since evolving it is usually the way.
 */
function NotInTheWild({
  pokemon,
  byPokemon,
  onPick,
}: {
  pokemon: PokemonEntry;
  byPokemon: ByPokemon;
  onPick: (id: number) => void;
}) {
  const gamesWith = (id: number) => Object.keys(byPokemon[id] ?? {}).length;
  let ancestor = pokemon.from;
  while (ancestor !== undefined && gamesWith(ancestor) === 0) ancestor = pokemonInfo(ancestor).from;

  return (
    <div className="flex flex-col gap-3 rounded-sm bg-muted/40 px-4 py-4 text-sm">
      <p className="flex items-start gap-2 text-muted-foreground">
        <CircleOffIcon className="mt-0.5 size-4 shrink-0" />
        <span className="text-pretty">
          {pokemon.name} has no wild encounter in any game of the data. It's obtained another way:
          evolution, breeding, a gift, an event or a trade. Static encounters (legendaries, gifts)
          aren't in the data, and neither are games after Scarlet &amp; Violet.
        </span>
      </p>
      {ancestor !== undefined && (
        <button
          className="group flex items-center gap-3 rounded-sm border bg-muted/40 px-3 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => onPick(ancestor)}
          type="button"
        >
          <img
            alt=""
            className="size-10 shrink-0 object-contain"
            height={40}
            src={spriteUrl(ancestor)}
            width={40}
          />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-medium">Evolve it from {pokemonInfo(ancestor).name}</span>
            <span className="text-muted-foreground text-xs">
              Wild in {gamesWith(ancestor)} {gamesWith(ancestor) === 1 ? "game" : "games"}: see
              where to catch it
            </span>
          </span>
          <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
        </button>
      )}
    </div>
  );
}

function Routes({
  game,
  locations,
  pokemon,
  onOpenRoute,
}: {
  game: Game;
  locations: number[];
  pokemon: PokemonEntry;
  onOpenRoute: (location: Location, method: number) => void;
}) {
  const encounters = useQuery({
    queryKey: ["pokedata", "encounters", game.slug],
    queryFn: () => loadEncounters(game),
    staleTime: Number.POSITIVE_INFINITY,
  });

  if (encounters.isPending)
    return <Placeholder icon={<MapPinIcon />}>Loading {game.name}…</Placeholder>;
  if (encounters.isError)
    return (
      <Placeholder icon={<MapPinIcon />}>
        Couldn't load {game.name}: {encounters.error.message}
      </Placeholder>
    );

  // Each place, with every way to meet the Pokémon there; best odds first.
  const rows = locations
    .map((id) => {
      const location = locationsById.get(id)!;
      const all = encounters.data[id] ?? [];
      // Methods PokéAPI lists without real odds count as "present", ranked after known odds.
      const ways = all
        .filter(([p]) => p === pokemon.id)
        .map((w) => ({ w, known: methodOddsKnown(all, w[1]) }));
      const top = ways.reduce<(typeof ways)[number] | undefined>(
        (a, b) => (!a || rank(b) > rank(a) ? b : a),
        undefined,
      );
      return {
        location,
        ways,
        best: top ? (top.known ? top.w[4] : null) : 0,
        bestMethod: top?.w[1] ?? 0,
      };
    })
    .filter((r) => r.location && r.ways.length)
    .sort(
      (a, b) =>
        (b.best ?? -1) - (a.best ?? -1) ||
        a.location.name.localeCompare(b.location.name, "en", { numeric: true }),
    );

  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-baseline justify-between text-xs">
        <span className="font-medium">
          {rows.length} {rows.length === 1 ? "place" : "places"} in {game.name}
        </span>
        <span className="text-muted-foreground">Best odds first</span>
      </h3>
      <ul className="flex flex-col divide-y rounded-sm border">
        {rows.map(({ location, ways, best, bestMethod }) => (
          <li key={location.id}>
            <button
              className="group flex w-full items-center gap-3 px-3 py-2.5 text-left outline-none transition-colors first:rounded-t-sm last:rounded-b-sm hover:bg-accent focus-visible:bg-accent"
              onClick={() => onOpenRoute(location, bestMethod)}
              type="button"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-baseline gap-2">
                  <span className="truncate font-medium text-sm">{location.name}</span>
                  {location.region && (
                    <span className="text-muted-foreground text-xs">{location.region}</span>
                  )}
                </span>
                <span className="flex flex-wrap gap-1">
                  {ways.map(({ w: [, method, min, max, chance], known }) => (
                    <span
                      className="rounded-[calc(var(--radius-sm)-2px)] bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
                      key={method}
                      title={
                        known
                          ? methodOf(method).description
                          : `${methodOf(method).description}. PokéAPI has no odds for this method.`
                      }
                    >
                      {methodOf(method).label} · {levels(min, max)} ·{" "}
                      {known ? `${chance}%` : "odds n/a"}
                    </span>
                  ))}
                </span>
              </div>
              <span
                className="flex w-24 shrink-0 items-center gap-2"
                title={best === null ? "Present, odds unknown" : `Best odds: ${best}%`}
              >
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className={cn(
                      "block h-full rounded-full",
                      best === null
                        ? "bg-[repeating-linear-gradient(135deg,var(--color-foreground)_0_2px,transparent_2px_5px)] opacity-30"
                        : "bg-foreground/70",
                    )}
                    style={{ width: `${best ?? 100}%` }}
                  />
                </span>
                <span className="w-8 text-right font-medium text-xs tabular-nums">
                  {best === null ? "—" : `${best}%`}
                </span>
              </span>
              <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
