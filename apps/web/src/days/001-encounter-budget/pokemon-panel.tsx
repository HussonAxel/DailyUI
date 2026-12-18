import { Evolution } from "./evolution";
import { cn } from "@DailyUI/ui/lib/utils";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  ExternalLinkIcon,
  EyeOffIcon,
  MapPinIcon,
  SearchIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { type ReactNode, memo, useEffect, useMemo, useRef, useState } from "react";

import { PokemonTypeIcon } from "@/components/pokemon-type-icon";

import {
  type Encounter,
  type Game,
  type Location,
  defensiveCoverage,
  entryUrl,
  locationsById,
  methodOddsKnown,
  methodOf,
  pokemonInfo,
  shinyUrl,
  spriteUrl,
} from "./data";
import { TypeBadge, swatchOf } from "./type-style";
import { type Segment, levels } from "./units";

const STATS = ["HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"];

/** How often a share of encounters comes up, in words. */
function rarity(share: number) {
  if (share >= 20) return { label: "Common", className: "bg-emerald-500/15 text-emerald-400" };
  if (share >= 5) return { label: "Uncommon", className: "bg-sky-500/15 text-sky-400" };
  if (share >= 1) return { label: "Rare", className: "bg-amber-500/15 text-amber-400" };
  return { label: "Very rare", className: "bg-rose-500/15 text-rose-400" };
}

/** Bar colour for a base stat, from weak to outstanding. */
/**
 * Bar colour for a base stat. The games have no colour per stat, so this follows
 * the scale most Pokédex sites use (Pokémon Database): red for weak stats, through
 * orange, yellow and green, to teal for outstanding ones, in steps of 30.
 */
const STAT_SCALE = ["#f34444", "#ff7f0f", "#ffdd57", "#a0e515", "#23cd5e", "#00c2b8"];
const statColor = (v: number) => STAT_SCALE[Math.min(STAT_SCALE.length - 1, Math.floor(v / 30))];

export interface PokemonPanelProps {
  id: number;
  /** The game whose other places are listed; null in the Pokémon search. */
  game: Game | null;
  location: Location | null;
  /** The Pokémon's entry on the open route, when it lives there. */
  here?: Segment;
  /** Whether the odds on the open route are real. */
  known: boolean;
  /** Every encounter of `game`, by location id. */
  encounters?: Record<string, Encounter[]>;
  /** "3 of 22" on the open route; prev/next walk that order. */
  position?: { index: number; count: number };
  /** Neighbours in the list the Pokémon was opened from (route, Pokédex, search). */
  prev?: number;
  next?: number;
  onNavigate: (id: number) => void;
  onClose: () => void;
  onOpenRoute: (location: Location, method: number) => void;
  onFindElsewhere: () => void;
}

/**
 * Side panel with everything about one Pokémon: where it is now, how hard it is
 * to catch, its stats, and every other place it lives in the same game.
 */
export const PokemonPanel = memo(function PokemonPanel({
  id,
  game,
  location,
  here,
  known,
  encounters,
  position,
  prev,
  next,
  onNavigate,
  onClose,
  onOpenRoute,
  onFindElsewhere,
}: PokemonPanelProps) {
  const [tab, openTab] = useState("Overview");
  const p = pokemonInfo(id);
  const { weak, resist, immune } = useMemo(() => defensiveCoverage(p.types), [p.types]);
  const [copied, setCopied] = useState(false);
  // Kept while browsing with ↑/↓, to compare shinies.
  const [shiny, setShiny] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // A new Pokémon starts at the top.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
    setCopied(false);
  }, [id]);

  // Every other place in this game, with each way to meet the Pokémon there.
  const places = useMemo(
    () =>
      encounters
        ? Object.entries(encounters)
            .map(([loc, all]) => {
              const ways = all
                .filter(([pk]) => pk === id)
                .map(([, method, min, max, chance]) => ({
                  method,
                  min,
                  max,
                  chance,
                  known: methodOddsKnown(all, method),
                }));
              const best = Math.max(-1, ...ways.map((w) => (w.known ? w.chance : -1)));
              return { location: locationsById.get(Number(loc))!, ways, best };
            })
            .filter((r) => r.location && r.ways.length)
            .sort(
              (a, b) =>
                Number(b.location.id === location?.id) - Number(a.location.id === location?.id) ||
                b.best - a.best ||
                a.location.name.localeCompare(b.location.name, "en", { numeric: true }),
            )
        : [],
    [encounters, id, location?.id],
  );

  const primaryHex = swatchOf(p.types[0]).hex;
  const secondaryHex = swatchOf(p.types[1] ?? p.types[0]).hex;
  const coverGradient = `radial-gradient(circle 130px at 14% 8%, ${primaryHex}73, transparent 72%), radial-gradient(circle 145px at 88% 112%, ${secondaryHex}${p.types.length > 1 ? "66" : "3d"}, transparent 72%)`;

  const share = here && known ? here.tokens : undefined;
  const tier = share !== undefined ? rarity(share) : here ? null : undefined;
  // Gen 3+ odds of a Poké Ball catch at full HP, no status: about catch rate / 3 / 255.
  const catchOdds = Math.min(100, (p.capture / 3 / 255) * 100);
  const total = p.stats.reduce((a, b) => a + b, 0);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(p.name);
      setCopied(true);
    } catch {
      // Clipboard denied: nothing to do.
    }
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
        {/* Baseline-aligned: the label and the monospaced number have different metrics. */}
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="font-medium text-sm">Pokémon</span>
          <span className="font-mono text-muted-foreground text-xs">
            #{String(p.dex).padStart(4, "0")}
          </span>
          {position && (
            <span className="text-muted-foreground text-xs tabular-nums">
              · {position.index + 1} of {position.count}
            </span>
          )}
        </span>
        <span className="ml-auto flex items-center">
          <IconButton
            disabled={prev === undefined}
            label="Previous Pokémon (←)"
            onClick={() => prev !== undefined && onNavigate(prev)}
          >
            <ChevronLeftIcon />
          </IconButton>
          <IconButton
            disabled={next === undefined}
            label="Next Pokémon (→)"
            onClick={() => next !== undefined && onNavigate(next)}
          >
            <ChevronRightIcon />
          </IconButton>
          <IconButton label="Close details" onClick={onClose}>
            <XIcon />
          </IconButton>
        </span>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" ref={scroller}>
        {/* Cover tinted with the Pokémon's types via pure radial gradients (zero blur cost). */}
        <div className="relative px-3 pt-3">
          <div
            className="relative h-24 overflow-hidden rounded-sm bg-muted"
            style={{ backgroundImage: coverGradient }}
          >
            <span
              aria-hidden
              className="absolute right-3 bottom-1 font-mono font-semibold text-4xl text-foreground/15 tabular-nums tracking-tighter"
            >
              {String(p.dex).padStart(4, "0")}
            </span>
            <button
              aria-label={shiny ? "Show the regular colours" : "Show the shiny colours"}
              aria-pressed={shiny}
              className={cn(
                "absolute top-2 right-11 flex size-7 items-center justify-center rounded-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                shiny
                  ? "bg-amber-400 text-amber-950 hover:bg-amber-300"
                  : "bg-background/80 text-foreground/80 hover:bg-background hover:text-foreground",
              )}
              onClick={() => setShiny((s) => !s)}
              title={shiny ? "Regular" : "Shiny"}
              type="button"
            >
              <SparklesIcon className="size-3.5" />
            </button>
            <a
              aria-label={`${p.name} on Bulbapedia`}
              className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-sm bg-background/80 text-foreground/80 outline-none transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              href={entryUrl(p)}
              rel="noreferrer"
              target="_blank"
            >
              <ExternalLinkIcon className="size-3.5" />
            </a>
          </div>
          <div className="relative -mt-12 ml-3 size-24 rounded-full border-4 border-card bg-muted">
            <img
              alt={shiny ? `${p.name}, shiny` : p.name}
              className="size-full object-contain p-1.5 drop-shadow-sm"
              decoding="async"
              height={475}
              key={shiny ? "shiny" : "regular"}
              src={shiny ? shinyUrl(id) : spriteUrl(id)}
              width={475}
            />
            {shiny && (
              <SparklesIcon
                aria-hidden
                className="absolute -top-0.5 -right-0.5 size-5 fill-amber-300 text-amber-400 drop-shadow"
              />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5 px-4 pt-3 pb-5">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-1.5 font-semibold text-xl tracking-tight">
              <span className="truncate">{p.name}</span>
              {p.types.map((t) => (
                <PokemonTypeIcon className="size-5" key={t} label={t} type={t} />
              ))}
            </h2>
            <span className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
              {p.genus}
              {tier && (
                <span
                  className={cn(
                    "rounded-[calc(var(--radius-sm)-2px)] px-1.5 py-0.5 font-medium text-xs",
                    tier.className,
                  )}
                >
                  {tier.label}
                </span>
              )}
              {tier === null && (
                <span className="rounded-[calc(var(--radius-sm)-2px)] bg-muted px-1.5 py-0.5 font-medium text-foreground/70 text-xs">
                  Present
                </span>
              )}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {["Overview", "Locations", "Stats"].map((t) => (
              <button
                type="button"
                key={t}
                aria-pressed={tab === t}
                className="rounded-md py-2 text-xs aria-pressed:bg-card aria-pressed:shadow-sm"
                onClick={() => openTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "Overview" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <ActionButton icon={<SearchIcon />} onClick={onFindElsewhere}>
                  All games
                </ActionButton>
                <ActionButton icon={copied ? <CheckIcon /> : <CopyIcon />} onClick={copy}>
                  {copied ? "Copied" : "Copy"}
                </ActionButton>
                <ActionButton href={entryUrl(p)} icon={<ExternalLinkIcon />}>
                  Entry
                </ActionButton>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Tile label={here ? "Level here" : "Height · weight"}>
                  {here ? levels(here.min, here.max) : `${p.height / 10} m · ${p.weight / 10} kg`}
                </Tile>
                <Tile label="Catch rate" sub={`≈ ${Math.round(catchOdds)}% per Poké Ball`}>
                  {p.capture}
                  <span className="font-normal text-muted-foreground text-xs"> / 255</span>
                </Tile>
                {here && (
                  <div className="col-span-2 flex flex-col gap-2.5 rounded-sm bg-muted/60 px-3 py-3">
                    <span className="flex items-baseline justify-between text-xs">
                      <span className="text-muted-foreground">Share of encounters here</span>
                      <span className="font-medium text-sm tabular-nums">
                        {share !== undefined ? `${Math.round(share)}%` : "Unknown"}
                      </span>
                    </span>
                    <span className="relative h-2 overflow-hidden rounded-full bg-foreground/10">
                      {share !== undefined ? (
                        <span
                          className={cn(
                            "absolute inset-y-0 left-0 rounded-full",
                            swatchOf(p.types[0]).cell,
                          )}
                          style={{ width: `${Math.max(share, 1.5)}%` }}
                        />
                      ) : (
                        <span className="absolute inset-0 bg-[repeating-linear-gradient(135deg,var(--color-foreground)_0_2px,transparent_2px_6px)] opacity-25" />
                      )}
                    </span>
                    {share === undefined && (
                      <span className="text-[11px] text-muted-foreground">
                        PokéAPI lists who appears with this method, not how often.
                      </span>
                    )}
                  </div>
                )}
              </div>

              <a
                className="flex items-center justify-center gap-2 rounded-md border p-2 text-sm hover:bg-muted"
                href={"/day/2?dex=" + p.dex}
              >
                Damage calculator <ArrowRightIcon size={15} />
              </a>
              <Evolution id={p.dex} navigate={onNavigate} />
            </>
          )}
          {tab === "Locations" && !game && (
            <ActionButton icon={<SearchIcon />} onClick={onFindElsewhere}>
              Find across all games
            </ActionButton>
          )}
          {tab === "Locations" && game && (
            <Section
              aside={
                places.length
                  ? `${places.length} ${places.length === 1 ? "place" : "places"}`
                  : undefined
              }
              title={`In ${game.name}`}
            >
              {places.length === 0 ? (
                <p className="text-muted-foreground text-xs">No wild encounter in {game.name}.</p>
              ) : (
                <ul className="-mx-2 flex flex-col">
                  {places.map(({ location: l, ways, best }) => {
                    const current = l.id === location?.id;
                    const top = ways.reduce((a, b) =>
                      (b.known ? b.chance : -1) > (a.known ? a.chance : -1) ? b : a,
                    );
                    return (
                      <li key={l.id}>
                        <button
                          className={cn(
                            "group flex w-full items-center gap-3 rounded-sm px-2 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                            current && "bg-accent/60",
                          )}
                          onClick={() => onOpenRoute(l, top.method)}
                          type="button"
                        >
                          <span
                            className={cn(
                              "flex size-9 shrink-0 items-center justify-center rounded-sm border",
                              current ? swatchOf(p.types[0]).tile : "bg-muted/60",
                            )}
                          >
                            <MapPinIcon className="size-4" />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="flex items-center gap-1.5 text-sm">
                              <span className="truncate font-medium">{l.name}</span>
                              {current && (
                                <span className="rounded bg-foreground/10 px-1 py-px font-medium text-[10px] text-foreground/80 uppercase tracking-wide">
                                  Here
                                </span>
                              )}
                            </span>
                            <span className="truncate text-muted-foreground text-xs">
                              {ways
                                .map(
                                  (w) =>
                                    `${methodOf(w.method).label} · ${levels(w.min, w.max)}${w.known ? ` · ${w.chance}%` : ""}`,
                                )
                                .join(", ")}
                            </span>
                          </span>
                          <span className="shrink-0 font-medium text-xs tabular-nums">
                            {best >= 0 ? `${best}%` : "—"}
                          </span>
                          <ArrowRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>
          )}
          {tab === "Stats" && (
            <>
              <Section title="Base stats" aside={`Total ${total}`}>
                <dl className="grid grid-cols-[4rem_2rem_1fr] items-center gap-x-2 gap-y-1.5 text-xs">
                  {p.stats.map((v, i) => (
                    <StatRow key={STATS[i]} label={STATS[i]} value={v} />
                  ))}
                </dl>
              </Section>

              {p.abilities.length > 0 && (
                <Section title="Abilities">
                  <ul className="flex flex-wrap gap-1.5 text-xs">
                    {p.abilities.map(([name, hidden]) => (
                      <li
                        className={cn(
                          "flex items-center gap-1 rounded-[calc(var(--radius-sm)-2px)] border px-2 py-1",
                          hidden === 1
                            ? "border-rose-500/45 bg-rose-500/8 text-rose-800 italic dark:text-rose-200/90"
                            : "border-foreground/25 bg-muted font-medium text-foreground",
                        )}
                        key={name}
                        title={hidden === 1 ? "Hidden ability" : undefined}
                      >
                        {hidden === 1 && <EyeOffIcon className="size-3 shrink-0" />}
                        {name}
                        {hidden === 1 && <span className="not-italic opacity-75"> · hidden</span>}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              <Section title="Defensive coverage">
                <dl className="grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-2 text-xs">
                  <dt className="pt-1 text-muted-foreground">Weaknesses</dt>
                  <dd className="flex flex-wrap gap-1">
                    {weak.length ? (
                      weak.map(([t, m]) => <TypeBadge key={t} multiplier={m} type={t} />)
                    ) : (
                      <None />
                    )}
                  </dd>
                  <dt className="pt-1 text-muted-foreground">Resistances</dt>
                  <dd className="flex flex-wrap gap-1">
                    {resist.length ? (
                      resist.map(([t, m]) => <TypeBadge key={t} multiplier={m} type={t} />)
                    ) : (
                      <None />
                    )}
                  </dd>
                  <dt className="pt-1 text-muted-foreground">Immunities</dt>
                  <dd className="flex flex-wrap gap-1">
                    {immune.length ? immune.map((t) => <TypeBadge key={t} type={t} />) : <None />}
                  </dd>
                </dl>
              </Section>
            </>
          )}{" "}
          {tab === "Overview" && (
            <Section title="Details">
              <dl className="flex flex-col divide-y text-sm">
                <Detail label="Category">{p.genus || "—"}</Detail>
                <Detail label="Height">{p.height / 10} m</Detail>
                <Detail label="Weight">{p.weight / 10} kg</Detail>
                <Detail label="Gender">
                  <Gender rate={p.gender} />
                </Detail>
              </dl>
            </Section>
          )}
        </div>
      </div>

      {(prev !== undefined || next !== undefined) && (
        <nav aria-label="Other Pokémon" className="grid h-14 shrink-0 grid-cols-2 border-t">
          <Neighbour direction="prev" id={prev} onNavigate={onNavigate} />
          <Neighbour direction="next" id={next} onNavigate={onNavigate} />
        </nav>
      )}
    </div>
  );
});

/** Previous or next Pokémon, with its artwork, so browsing doesn't need the grid. */
function Neighbour({
  id,
  direction,
  onNavigate,
}: {
  id?: number;
  direction: "prev" | "next";
  onNavigate: (id: number) => void;
}) {
  if (id === undefined) return <span className={direction === "next" ? "border-l" : undefined} />;
  const p = pokemonInfo(id);
  const next = direction === "next";
  return (
    <button
      className={cn(
        "group flex min-w-0 items-center gap-2 px-3 py-2 text-xs outline-none transition-colors hover:bg-accent focus-visible:bg-accent",
        next && "flex-row-reverse border-l text-right",
      )}
      onClick={() => onNavigate(id)}
      title={next ? "Next (→)" : "Previous (←)"}
      type="button"
    >
      {next ? (
        <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      ) : (
        <ChevronLeftIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5" />
      )}
      <img
        alt=""
        className="size-8 shrink-0 object-contain"
        height={32}
        src={spriteUrl(id)}
        width={32}
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{p.name}</span>
        <span className="font-mono text-[10px] text-muted-foreground">
          #{String(p.dex).padStart(4, "0")}
        </span>
      </span>
    </button>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      aria-label={label}
      className="flex size-8 items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4"
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}

function ActionButton({
  icon,
  onClick,
  href,
  children,
}: {
  icon: ReactNode;
  onClick?: () => void;
  href?: string;
  children: ReactNode;
}) {
  const className =
    "flex h-9 items-center justify-center gap-1.5 rounded-sm border px-2 font-medium text-xs outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5 [&_svg]:shrink-0";
  return href ? (
    <a className={className} href={href} rel="noreferrer" target="_blank">
      {icon}
      {children}
    </a>
  ) : (
    <button className={className} onClick={onClick} type="button">
      {icon}
      {children}
    </button>
  );
}

function Tile({ label, sub, children }: { label: string; sub?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-sm bg-muted/60 px-3 py-2.5">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="font-medium text-base tabular-nums">{children}</span>
      {sub && <span className="text-[11px] text-muted-foreground">{sub}</span>}
    </div>
  );
}

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-baseline justify-between font-medium text-sm">
        {title}
        {aside && <span className="font-normal text-muted-foreground text-xs">{aside}</span>}
      </h3>
      {children}
    </section>
  );
}

function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{value}</dd>
      <dd className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
        <span
          className="block h-full rounded-full"
          style={{
            backgroundColor: statColor(value),
            width: `${Math.min(100, (value / 180) * 100)}%`,
          }}
        />
      </dd>
    </>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] items-center gap-2 py-2 first:pt-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate">{children}</dd>
    </div>
  );
}

function Gender({ rate }: { rate: number }) {
  if (rate < 0) return <span>Genderless</span>;
  const female = (rate / 8) * 100;
  return (
    <span className="flex items-center gap-2">
      <span className="flex h-1.5 w-16 overflow-hidden rounded-full bg-foreground/10">
        <span className="bg-sky-400" style={{ width: `${100 - female}%` }} />
        <span className="bg-pink-400" style={{ width: `${female}%` }} />
      </span>
      <span className="text-xs tabular-nums">
        {female === 0 ? "♂ only" : female === 100 ? "♀ only" : `♂ ${100 - female}% · ♀ ${female}%`}
      </span>
    </span>
  );
}

function None() {
  return <span className="pt-1 text-muted-foreground">None</span>;
}
