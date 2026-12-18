import { formats, isDoubles } from "./formats";
import { UsageProvider } from "./usage-context";
import { Choice, bonusColor, penaltyColor } from "./choice";
import { AbilityPicker } from "./ability-picker";
import { NaturePicker, natureEffect } from "./nature-picker";
import { SetPicker } from "./set-picker";
import { PokemonTypeIcon } from "@/components/pokemon-type-icon";
import { swatchOf } from "../001-encounter-budget/type-style";
import { Sets } from "@pkmn/sets";
import { calculate, Generations, Pokemon, Move, Field } from "@smogon/calc";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronDown,
  CloudLightning,
  CloudRain,
  CloudSun,
  Copy,
  Flame,
  Gem,
  Heart,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  TriangleAlert,
  Wind,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Artwork } from "./artwork";
import { nationalId } from "./official";

type Generation = ReturnType<typeof Generations.get>["num"];
const names = (entries: Iterable<{ name: string }>) => Array.from(entries, (x) => x.name).sort();
function catalog(gen: ReturnType<typeof Generations.get>) {
  const species = names(gen.species).filter(nationalId),
    moves = names(gen.moves);
  const options = {
    nature: names(gen.natures),
    ability: ["", ...names(gen.abilities)],
    item: ["", ...names(gen.items)],
  };
  return { species, moves, options };
}
const typeNames: Record<string, string> = {
  Ground: "Sol",
  Flying: "Vol",
  Fire: "Feu",
  Water: "Eau",
  Grass: "Plante",
  Bug: "Insecte",
  Psychic: "Psy",
  Fighting: "Combat",
  Rock: "Roche",
  Ghost: "Spectre",
  Dark: "Ténèbres",
  Electric: "Électrik",
  Ice: "Glace",
  Fairy: "Fée",
  Steel: "Acier",
};
const stats = ["hp", "atk", "def", "spa", "spd", "spe"] as const;
type Attack = {
  name: string;
  crit?: boolean;
  power?: number;
  type?: Move["type"];
  category?: Move["category"];
  hits?: number;
  timesUsed?: number;
};
const attacks = (...names: string[]): Attack[] => names.map((name) => ({ name }));
const effects = {
  isSR: "Stealth Rock",
  isReflect: "Reflect",
  isLightScreen: "Light Screen",
  isAuroraVeil: "Aurora Veil",
  isProtected: "Protect",
  isHelpingHand: "Helping Hand",
  isFriendGuard: "Friend Guard",
  isTailwind: "Tailwind",
  isBattery: "Battery",
  isPowerSpot: "Power Spot",
  isSteelySpirit: "Steely Spirit",
  isFlowerGift: "Flower Gift",
  isCharge: "Charge",
  isSeeded: "Leech Seed",
  isSaltCured: "Salt Cure",
  isNightmared: "Nightmare",
  isForesight: "Foresight",
  isPowerTrick: "Power Trick",
};
type Camp = Partial<Record<keyof typeof effects, boolean>> & { spikes: number };
const teraTypes = names(Generations.get(9).types).filter((t) => t !== "???");
const statuses = {
  "": "Healthy",
  brn: "Burn",
  par: "Paralysis",
  psn: "Poison",
  tox: "Bad poison",
  slp: "Sleep",
  frz: "Freeze",
};
const zero = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const initial = {
  generation: 9 as Generation,
  preset: "",
  ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
  boosts: zero,
  status: "" as keyof typeof statuses,
  hp: 0,
  tera: "",
  active: false,

  side: { spikes: 0 } as Camp,
  attacks: attacks("Earthquake", "Dragon Claw", "Fire Fang", "Rock Slide"),
  name: "Garchomp",
  nature: "Jolly",
  item: "",
  ability: "",
  level: 100,
  evs: { hp: 0, atk: 252, def: 0, spa: 0, spd: 4, spe: 252 },
};
const target = {
  ...initial,
  attacks: attacks("Kowtow Cleave", "Iron Head", "Sucker Punch", "Low Kick"),
  name: "Kingambit",
  nature: "Adamant",
  evs: { ...initial.evs, hp: 252, spe: 0 },
};
const input = "w-full min-w-0 rounded-md border bg-background px-2 py-2 text-sm text-foreground";
type Build = typeof initial;
function make(b: Build) {
  const mon = new Pokemon(b.generation, b.name, {
    ivs: b.generation < 3 ? { ...b.ivs, spd: b.ivs.spa } : b.ivs,
    boosts: b.boosts,
    status: b.status,
    teraType: b.active && b.tera ? (b.tera as Pokemon["teraType"]) : undefined,
    level: b.level,
    nature: b.nature,
    evs: b.generation < 3 ? { ...b.evs, spd: b.evs.spa } : b.evs,
    item: b.item || undefined,
    ability: b.ability || undefined,
  });
  if (b.hp) mon.originalCurHP = Math.min(mon.maxHP(), b.hp);
  return mon;
}
function exportBuild(b: Build) {
  return Sets.exportSet({
    species: b.name,
    level: b.level,
    ability: make(b).ability,
    item: b.item,
    nature: b.nature,
    evs: b.generation < 3 ? { ...b.evs, spd: b.evs.spa } : b.evs,
    ivs: b.generation < 3 ? { ...b.ivs, spd: b.ivs.spa } : b.ivs,
    teraType: b.tera || undefined,
    moves: b.attacks.map((m) => m.name).filter((n) => n !== "(No Move)"),
  });
}
function importBuild(text: string, side: Camp, generation: Generation): Build {
  const { species, moves, options } = catalog(Generations.get(generation));
  if (/\n\s*\n/.test(text.trim())) throw Error("Paste one set at a time.");
  const s = Sets.importSet(text.trim());
  function match(value: string, list: string[]) {
    const result = list.find((x) => x.toLowerCase() === value.toLowerCase());
    if (result === undefined) throw Error("Unknown entry: " + value);
    return result;
  }
  const evs = { ...zero, ...s.evs },
    ivs = { ...initial.ivs, ...s.ivs },
    level = s.level ?? 100;
  if (
    !Number.isInteger(level) ||
    level < 1 ||
    level > 100 ||
    stats.some(
      (k) =>
        !Number.isInteger(evs[k]) ||
        evs[k] < 0 ||
        evs[k] > 252 ||
        !Number.isInteger(ivs[k]) ||
        ivs[k] < 0 ||
        ivs[k] > 31,
    ) ||
    Object.values(evs).reduce((a, v) => a + v, 0) > 510
  )
    throw Error("Check level, IVs and EVs.");
  if ((s.moves?.length ?? 0) > 4) throw Error("Only four moves are allowed.");
  return {
    ...initial,
    generation,
    side,
    name: match(s.species ?? "", species),
    nature: match(s.nature || "Serious", options.nature),
    item: match(s.item || "", options.item),
    ability: match(s.ability || "", options.ability),
    tera: generation === 9 ? match(s.teraType || "", ["", ...teraTypes]) : "",
    level,
    ivs,
    evs,
    attacks: attacks(
      ...Array.from({ length: 4 }, (_, i) =>
        s.moves?.[i] ? match(s.moves[i], moves) : "(No Move)",
      ),
    ),
  };
}
function Transfer({ b, set }: { b: Build; set: (v: Build) => void }) {
  const [text, edit] = useState(""),
    [message, notify] = useState("");
  return (
    <details className="border-t pt-3 text-sm">
      <summary className="cursor-pointer">Showdown import / export</summary>
      <textarea
        aria-label={"Showdown set for " + b.name}
        className={input + " my-2 h-44 font-mono"}
        placeholder="Paste one Pokémon set"
        value={text}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          edit(e.target.value);
          notify("");
        }}
      />
      <div className="flex gap-2">
        <button
          className={chip}
          onClick={() => {
            try {
              set(importBuild(text, b.side, b.generation));
              notify("Imported. Battle status, HP and boosts reset.");
            } catch (e) {
              notify(e instanceof Error ? e.message : "Invalid set");
            }
          }}
        >
          Import
        </button>
        <button
          className={chip}
          onClick={() => {
            edit(exportBuild(b));
            notify("Select the text to copy. Battle effects and move overrides are excluded.");
          }}
        >
          Export
        </button>
      </div>
      <p role="status" className="mt-2 text-xs text-muted-foreground">
        {message}
      </p>
    </details>
  );
}
function Editor({
  label,
  b,
  set,
  children,
}: {
  children: React.ReactNode;
  label: string;
  b: Build;
  set: (b: Build) => void;
}) {
  const { options } = catalog(Generations.get(b.generation));
  const p = make(b);
  const hp = p.curHP(),
    max = p.maxHP(),
    ratio = hp / max;
  const healthColor = ratio <= 0.2 ? "#ef4444" : ratio <= 0.5 ? "#eab308" : "#10b981";
  const updateHP = (value: number) =>
    set({ ...b, hp: value >= max ? 0 : Math.max(1, Math.floor(value)) });
  const total = (k: (typeof stats)[number]) =>
    Math.floor((p.rawStats[k] * (2 + Math.max(0, b.boosts[k]))) / (2 + Math.max(0, -b.boosts[k])));
  const remaining = 510 - Object.values(b.evs).reduce((a, v) => a + v, 0);
  return (
    <>
      <div className="min-w-0">
        <SetPicker
          generation={b.generation}
          label={label}
          name={b.name}
          title={b.preset}
          choose={({ name, title, set: preset }) =>
            set({
              ...initial,
              side: b.side,
              generation: b.generation,
              name,
              preset: title,
              level: preset?.level ?? 100,
              ability: preset?.ability ?? "",
              item: preset?.item ?? "",
              nature: preset?.nature ?? "Serious",
              tera: preset?.teraType ?? "",
              evs: { ...zero, ...preset?.evs },
              ivs: { ...initial.ivs, ...preset?.ivs },
              attacks: attacks(
                ...Array.from({ length: 4 }, (_, i) => preset?.moves[i] ?? "(No Move)"),
              ),
            })
          }
        />
      </div>
      <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4 text-card-foreground">
        <div className="flex items-center gap-3">
          <Artwork name={b.name} className="size-20" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold">{b.name}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {p.types.map((type) => (
                <span
                  key={type}
                  className={
                    "inline-flex items-center gap-1 rounded-full border py-0.5 pl-0.5 pr-2 text-[11px] font-medium uppercase " +
                    swatchOf(type.toLowerCase()).tile
                  }
                >
                  <PokemonTypeIcon type={type.toLowerCase()} className="size-4" />
                  {typeNames[type] ?? type}
                </span>
              ))}
              {b.active && b.tera && (
                <span
                  className="ml-1 flex items-center gap-1 border-l pl-2"
                  title={"Tera " + b.tera}
                >
                  <Sparkles className="size-3.5 text-cyan-500" aria-label="Terastallized" />
                  {b.tera === "Stellar" ? (
                    <span
                      className="size-5 rounded-full bg-[conic-gradient(#f472b6,#fde047,#4ade80,#38bdf8,#f472b6)]"
                      role="img"
                      aria-label="Stellar"
                    />
                  ) : (
                    <PokemonTypeIcon
                      type={b.tera.toLowerCase()}
                      label={b.tera}
                      className="size-5"
                    />
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs tabular-nums">
          <Heart
            className="size-4 shrink-0 fill-current"
            style={{ color: healthColor }}
            aria-hidden
          />
          <div className="relative flex h-6 min-w-0 flex-1 items-center">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full"
                style={{ width: ratio * 100 + "%", backgroundColor: healthColor }}
              />
            </div>
            <input
              className="absolute inset-0 size-full cursor-pointer opacity-0 focus-visible:opacity-100"
              style={{ accentColor: healthColor }}
              aria-label={label + " HP"}
              aria-valuetext={hp + " / " + max + " HP"}
              type="range"
              min={1}
              max={max}
              value={hp}
              onChange={(e) => updateHP(+e.target.value)}
            />
          </div>
          <label className="flex items-center gap-1 text-muted-foreground">
            <input
              aria-label={label + " current HP"}
              type="number"
              min={1}
              max={max}
              className="w-10 appearance-none rounded border bg-background px-1 py-1 text-center text-foreground [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              value={hp}
              onFocus={(e) => e.target.select()}
              onChange={(e) => updateHP(+e.target.value)}
            />{" "}
            / {max}
          </label>
        </div>
        {children}
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-muted-foreground">
            Level
            <input
              type="number"
              min={1}
              max={100}
              className={input + " mt-1"}
              value={b.level}
              onChange={(e) =>
                set({ ...b, level: Math.max(1, Math.min(100, Math.trunc(+e.target.value))) })
              }
            />
          </label>
          {b.generation >= 3 && (
            <NaturePicker value={b.nature} change={(nature) => set({ ...b, nature })} />
          )}
          {b.generation >= 3 && (
            <AbilityPicker
              name={b.name}
              generation={b.generation}
              all={options.ability}
              value={b.ability || p.ability || ""}
              change={(ability) => set({ ...b, ability })}
            />
          )}
          {b.generation >= 2 && (
            <Choice
              label="Item"
              pokemon={b.generation === 9 ? b.name : undefined}

              items={options.item}
              value={b.item}
              onChange={(item) => set({ ...b, item })}
            />
          )}
          <Choice
            label="Status"
            items={Object.values(statuses)}
            value={statuses[b.status]}
            onChange={(v) =>
              set({
                ...b,
                status:
                  (Object.keys(statuses) as (keyof typeof statuses)[]).find(
                    (k) => statuses[k] === v,
                  ) ?? "",
              })
            }
          />
          {b.generation === 9 && (
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-1">
              <Choice
                label="Tera type"
                pokemon={b.name}
                items={["", ...teraTypes]}
                value={b.tera}
                onChange={(tera) => set({ ...b, tera, active: !!tera })}
              />
              <button
                type="button"
                role="switch"
                aria-label={label + " · Terastallize"}
                aria-checked={b.active}
                title={
                  !b.tera
                    ? "Choose a Tera type first"
                    : b.active
                      ? "Undo Terastallization"
                      : "Terastallize"
                }
                className="group flex h-10 w-12 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!b.tera}
                onClick={() => set({ ...b, active: !b.active })}
              >
                <span
                  className={
                    "flex h-6 w-11 items-center rounded-full p-0.5 shadow-inner transition-colors group-enabled:group-hover:brightness-110 " +
                    (!b.active
                      ? "bg-muted-foreground/30"
                      : b.tera === "Stellar"
                        ? "bg-gradient-to-r from-cyan-400 via-violet-400 to-pink-400"
                        : swatchOf(b.tera.toLowerCase()).dot)
                  }
                >
                  <span className="flex size-5 items-center justify-center rounded-full bg-white text-zinc-500 shadow-sm transition-transform group-aria-checked:translate-x-5 group-aria-checked:text-zinc-900 motion-reduce:transition-none">
                    <Gem aria-hidden className="size-3.5" strokeWidth={2} />
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>
        <section className="@container/stats space-y-2 border-t pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Stats</h3>
            {b.generation >= 3 && (
              <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                <div
                  className="h-1 w-16 overflow-hidden rounded-full bg-muted"
                  role="meter"
                  aria-label="Allocated EVs"
                  aria-valuemin={0}
                  aria-valuemax={510}
                  aria-valuenow={510 - remaining}
                >
                  <div
                    className="h-full rounded-full bg-foreground/60"
                    style={{ width: ((510 - remaining) / 510) * 100 + "%" }}
                  />
                </div>
                <span>{remaining} EVs left</span>
              </div>
            )}
          </div>
          <div className="grid grid-cols-[2.4rem_minmax(0,1fr)_2.25rem_2.25rem_2.5rem_3rem] items-center gap-x-1 text-center text-xs tabular-nums @[22rem]/stats:gap-x-2">
            <div className="col-span-full grid grid-cols-subgrid items-center pb-1 text-[11px] font-medium text-muted-foreground">
              <span className="col-span-2" />
              <span className="text-right">Total</span>
              <span>IV</span>
              <span>EV</span>
              <span>Stage</span>
            </div>
            {stats.map((k) => {
              const effect = b.generation >= 3 ? natureEffect(b.nature, k) : "";
              const color = effect === "+" ? bonusColor : effect ? penaltyColor : "";
              return (
                <div
                  key={k}
                  className="col-span-full grid grid-cols-subgrid items-center border-t border-border/50 py-1"
                >
                  <span className={"text-left font-medium " + color}>
                    {{ hp: "HP", atk: "Atk", def: "Def", spa: "SpA", spd: "SpD", spe: "Spe" }[k]}
                    {effect}
                  </span>
                  <div
                    aria-hidden
                    className={"h-1.5 overflow-hidden rounded-full bg-muted " + color}
                  >
                    <div
                      className={
                        "h-full rounded-full transition-[width] motion-reduce:transition-none " +
                        (effect ? "bg-current" : "bg-foreground/50")
                      }
                      style={{ width: Math.min(100, total(k) / 5) + "%" }}
                    />
                  </div>
                  <strong className={"text-right font-semibold " + color}>{total(k)}</strong>
                  {(["ivs", "evs"] as const).map((key) => (
                    <input
                      key={key}
                      aria-label={label + " " + k + " " + key}
                      className="h-7 w-full min-w-0 rounded-md border border-transparent bg-muted/40 text-center text-xs tabular-nums outline-none hover:border-border focus:border-ring focus:bg-background focus:ring-2 focus:ring-ring/20 disabled:opacity-50"
                      inputMode="numeric"
                      disabled={b.generation < 3 && k === "spd"}
                      value={b[key][b.generation < 3 && k === "spd" ? "spa" : k]}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        if (/^\d*$/.test(e.target.value))
                          set({
                            ...b,
                            [key]: {
                              ...b[key],
                              [k]: Math.min(
                                key === "ivs"
                                  ? 31
                                  : Math.min(252, b.generation < 3 ? 252 : remaining + b.evs[k]),
                                +e.target.value,
                              ),
                            },
                          });
                      }}
                    />
                  ))}
                  {k === "hp" ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <Choice
                      compact
                      label={label + " " + k + " stage"}
                      items={Array.from({ length: 13 }, (_, i) => 6 - i).map((n) =>
                        n > 0 ? "+" + n : String(n),
                      )}
                      value={b.boosts[k] > 0 ? "+" + b.boosts[k] : String(b.boosts[k])}
                      onChange={(v) => set({ ...b, boosts: { ...b.boosts, [k]: +v } })}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
        <Transfer b={b} set={set} />
      </section>
    </>
  );
}
function simulate(a: Build, b: Build, m: Attack, field: Field) {
  const gen = Generations.get(a.generation);
  const user = make(a);
  return calculate(
    gen,
    user,
    make(b),
    new Move(gen, m.name, {
      ability: user.ability,
      item: user.item,
      isCrit: m.crit,
      hits: m.hits,
      timesUsed: m.timesUsed,
      overrides: {
        ...(m.power !== undefined ? { basePower: m.power } : {}),
        ...(m.type ? { type: m.type } : {}),
        ...(m.category ? { category: m.category } : {}),
      },
    }),
    new Field({ ...field, attackerSide: a.side, defenderSide: b.side }),
  );
}
function threats(a: Build, b: Build, ours: Attack, field: Field) {
  const own = new Move(a.generation, ours.name);
  const priority =
    own.priority +
    (make(a).ability === "Prankster" && (ours.category ?? own.category) === "Status" ? 1 : 0);
  return b.attacks.flatMap((m) => {
    try {
      const r = simulate(b, a, { ...m, timesUsed: 1 }, field);
      const speed = r.attacker.stats.spe,
        oursSpeed = r.defender.stats.spe;
      const faster = r.move.priority > priority;
      if (r.move.priority < priority || (!faster && speed <= oursSpeed)) return [];
      if (
        ["Sucker Punch", "Thunderclap"].includes(m.name) &&
        (ours.category ?? own.category) === "Status"
      )
        return [];
      const [low, high] = r.range();
      if (!high) return [];
      const ko = r.kochance(false);
      if (high < r.defender.curHP() && !(ko.n === 1 && ko.chance && ko.chance > 0)) return [];
      const full = r.defender.curHP() === r.defender.maxHP() && !a.side.spikes && !a.side.isSR;
      if (full && r.move.hits === 1 && (a.item === "Focus Sash" || r.defender.ability === "Sturdy"))
        return [];
      return [
        {
          name: m.name,
          guaranteed: low >= r.defender.curHP() || (ko.n === 1 && ko.chance === 1),
          reason: faster ? "Priority" : speed + " vs " + oursSpeed + " Spe",
        },
      ];
    } catch {
      return [];
    }
  });
}
function Warning({ a, b, ours, field }: { a: Build; b: Build; ours: Attack; field: Field }) {
  const risks = threats(a, b, ours, field);
  if (!risks.length) return null;
  return (
    <div
      role="status"
      className="space-y-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-900 dark:text-amber-200"
    >
      <div className="flex items-center gap-2 font-medium">
        <TriangleAlert className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="truncate">
          {b.name} can KO {a.name} before {ours.name}
        </span>
      </div>
      <div className="space-y-1 border-t border-amber-500/20 pt-1.5">
        {risks.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-medium">
              {r.name}{" "}
              <span className="font-normal opacity-80">· {r.reason}</span>
            </span>
            <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium">
              {r.guaranteed ? "Guaranteed KO" : "Possible KO"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
function koBadgeStyle(ko: { n: number; chance?: number }, hi: number) {
  if (!hi) return "border-border bg-muted/60 text-muted-foreground";
  if (ko.n === 1)
    return "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300";
  if (ko.n === 2)
    return "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300";
  return "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400";
}
function hpTone(ratio: number) {
  return ratio <= 0.2 ? "#ef4444" : ratio <= 0.5 ? "#eab308" : "#10b981";
}
function Result({ a, b, move, field }: { a: Build; b: Build; move: Attack; field: Field }) {
  const [copied, setCopied] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  try {
    const r = simulate(a, b, move, field);
    const defender = make(b);
    const [lo, hi] = r.range();
    const maxHp = defender.maxHP();
    const curHp = defender.curHP();
    const ko = hi ? r.kochance(false) : { n: 0, text: "No damage" };
    const moveType = r.move.type.toLowerCase();
    const fullText = hi ? r.fullDesc("percent", false) : `${a.name} ${move.name} vs. ${b.name}: 0%`;

    // Remaining defender HP after minimum (best survival) and maximum (worst survival) damage rolls.
    const minLeft = Math.max(0, curHp - hi);
    const maxLeft = Math.max(0, curHp - lo);
    const minLeftPct = (minLeft / maxHp) * 100;
    const rollBandPct = ((maxLeft - minLeft) / maxHp) * 100;
    const dealtGuaranteedPct = ((curHp - maxLeft) / maxHp) * 100;
    const afterColor = hpTone(minLeft / maxHp);

    const rolls =
      Array.isArray(r.damage) && r.damage.every((x): x is number => typeof x === "number")
        ? r.damage
        : null;

    const copyCalc = async () => {
      try {
        await navigator.clipboard.writeText(fullText);
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
      } catch {}
    };

    return (
      <div aria-live="polite" className="space-y-3.5">
        {/* Move pill + semantic KO badge */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={
              "inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-2.5 text-xs font-medium " +
              swatchOf(moveType).tile
            }
          >
            <PokemonTypeIcon type={moveType} label={r.move.type} className="size-4" />
            <span>{move.name}</span>
            {r.move.bp > 0 && (
              <span className="font-mono text-[10px] opacity-75">{r.move.bp}</span>
            )}
            {move.crit && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-px text-[10px] font-semibold uppercase">
                Crit
              </span>
            )}
          </span>
          <span
            className={
              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold " +
              koBadgeStyle(ko, hi)
            }
          >
            {hi ? ko.text || "Damage" : "No damage"}
          </span>
        </div>

        {/* Headline percentage + raw damage */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <strong className="text-3xl font-bold tracking-tight tabular-nums">
            {hi ? r.moveDesc() : "0%"}
          </strong>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {lo}–{hi} dmg
          </span>
        </div>

        {/* Visual Defender HP Impact Bar (matches Pokémon card HP gauge) */}
        <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/30 p-2.5">
          <div className="flex items-center gap-2">
            <Heart
              className="size-3.5 shrink-0 fill-current"
              style={{ color: minLeft === 0 ? "#ef4444" : afterColor }}
              aria-hidden
            />
            <div
              className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-muted"
              title={`Defender HP after hit: ${minLeft}–${maxLeft} / ${maxHp}`}
            >
              {minLeftPct > 0 && (
                <div
                  className="h-full transition-[width] duration-200"
                  style={{ width: minLeftPct + "%", backgroundColor: afterColor }}
                />
              )}
              {rollBandPct > 0 && (
                <div
                  className="h-full bg-amber-500/65 transition-[width] duration-200"
                  style={{ width: rollBandPct + "%" }}
                />
              )}
              {dealtGuaranteedPct > 0 && (
                <div
                  className="h-full bg-rose-500/25 transition-[width] duration-200"
                  style={{ width: dealtGuaranteedPct + "%" }}
                />
              )}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
            <span className="flex items-center gap-1.5">
              <span className="font-medium text-foreground">{b.name}</span>
              <span>
                {maxLeft === 0
                  ? "KO (0 HP left)"
                  : minLeft === maxLeft
                    ? `${minLeft} / ${maxHp} HP left`
                    : `${minLeft}–${maxLeft} / ${maxHp} HP left`}
              </span>
            </span>
            <span>
              {Math.round((minLeft / maxHp) * 100)}
              {minLeft !== maxLeft ? `–${Math.round((maxLeft / maxHp) * 100)}` : ""}% HP
            </span>
          </div>
        </div>

        {/* Styled collapsible calculation details + copy button */}
        <div className="overflow-hidden rounded-lg border border-border/60 bg-muted/20">
          <div className="flex items-center gap-1 px-2.5 py-1.5">
            <button
              type="button"
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((o) => !o)}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronDown
                className={
                  "size-3.5 shrink-0 transition-transform duration-150 " +
                  (detailsOpen ? "rotate-180" : "-rotate-90")
                }
              />
              <span className="truncate font-medium">Calculation details</span>
              {rolls && (
                <span className="text-[11px] opacity-70">· {rolls.length} rolls</span>
              )}
            </button>
            <button
              type="button"
              onClick={copyCalc}
              title="Copy Smogon calculation"
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {copied ? (
                <>
                  <Check className="size-3 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          {detailsOpen && (
            <div className="space-y-2.5 border-t border-border/60 px-2.5 py-2.5 text-xs">
              <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
                {fullText}
              </p>
              {rolls && (
                <div className="space-y-1">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    Damage rolls
                  </span>
                  <div className="grid grid-cols-8 gap-1 text-center font-mono text-[11px] tabular-nums">
                    {rolls.map((dmg, idx) => {
                      const kills = dmg >= curHp;
                      return (
                        <span
                          key={idx}
                          className={
                            "rounded border px-1 py-0.5 " +
                            (kills
                              ? "border-rose-500/35 bg-rose-500/15 font-semibold text-rose-700 dark:text-rose-300"
                              : "border-border/60 bg-background/70 text-foreground/85")
                          }
                        >
                          {dmg}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  } catch {
    return (
      <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
        This combination could not be calculated. Try another move or ability.
      </p>
    );
  }
}
const chip =
  "inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-muted/35 px-2.5 py-1.5 text-xs font-medium text-foreground/85 transition-colors hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background";

const primaryWeathers = [
  {
    id: "Sun",
    label: "Sun",
    Icon: Sun,
    active: "border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  {
    id: "Rain",
    label: "Rain",
    Icon: CloudRain,
    active: "border-sky-500/50 bg-sky-500/15 text-sky-800 dark:text-sky-300",
  },
  {
    id: "Sand",
    label: "Sand",
    Icon: Wind,
    active: "border-yellow-700/50 bg-yellow-700/15 text-yellow-900 dark:text-amber-200",
  },
  {
    id: "Snow",
    label: "Snow",
    Icon: Snowflake,
    active: "border-cyan-400/50 bg-cyan-400/15 text-cyan-800 dark:text-cyan-200",
  },
] as const;

const primalWeathers = [
  {
    id: "Harsh Sunshine",
    label: "Harsh Sun",
    Icon: Flame,
    active: "border-orange-500/50 bg-orange-500/15 text-orange-800 dark:text-orange-300",
  },
  {
    id: "Heavy Rain",
    label: "Heavy Rain",
    Icon: CloudLightning,
    active: "border-blue-500/50 bg-blue-500/15 text-blue-800 dark:text-blue-300",
  },
  {
    id: "Strong Winds",
    label: "Delta Stream",
    Icon: Wind,
    active: "border-emerald-500/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  },
] as const;

const terrains = [
  { id: "Electric", label: "Electric", type: "electric" },
  { id: "Grassy", label: "Grassy", type: "grass" },
  { id: "Psychic", label: "Psychic", type: "psychic" },
  { id: "Misty", label: "Misty", type: "fairy" },
] as const;

const sideGroups: {
  title: string;
  keys: (keyof typeof effects)[];
}[] = [
  {
    title: "Screens & defense",
    keys: ["isReflect", "isLightScreen", "isAuroraVeil", "isProtected", "isFriendGuard"],
  },
  {
    title: "Speed & boosts",
    keys: [
      "isTailwind",
      "isHelpingHand",
      "isBattery",
      "isPowerSpot",
      "isSteelySpirit",
      "isFlowerGift",
      "isCharge",
    ],
  },
  {
    title: "Other",
    keys: ["isSeeded", "isSaltCured", "isNightmared", "isForesight", "isPowerTrick"],
  },
];

function countSideEffects(side: Camp) {
  return (
    (side.spikes > 0 ? 1 : 0) +
    (Object.keys(effects) as (keyof typeof effects)[]).filter((k) => side[k]).length
  );
}

function SideControls({
  a,
  b,
  setA,
  setB,
}: {
  a: Build;
  b: Build;
  setA: (v: Build) => void;
  setB: (v: Build) => void;
}) {
  const [tab, setTab] = useState<0 | 1>(1);
  const active = tab === 0 ? a : b;
  const set = tab === 0 ? setA : setB;
  const side = active.side;
  const countA = countSideEffects(a.side);
  const countB = countSideEffects(b.side);
  const activeCount = tab === 0 ? countA : countB;

  return (
    <div className="space-y-3.5 px-4 pb-4 pt-1">
      {/* Side selector tabs with mini artworks + active counts */}
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {[
          { build: a, count: countA, idx: 0 as const },
          { build: b, count: countB, idx: 1 as const },
        ].map(({ build, count, idx }) => (
          <button
            key={idx}
            type="button"
            aria-pressed={tab === idx}
            onClick={() => setTab(idx)}
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
          >
            <Artwork name={build.name} className="size-5 shrink-0" />
            <span className="truncate">{build.name}</span>
            {count > 0 && (
              <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-foreground text-[10px] font-semibold text-background tabular-nums">
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Hazards row: Stealth Rock + Spikes 0-3 */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
          <span>Hazards</span>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => set({ ...active, side: { spikes: 0 } })}
              className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              Clear side
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={!!side.isSR}
            onClick={() => set({ ...active, side: { ...side, isSR: !side.isSR } })}
            className={
              "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors " +
              (side.isSR
                ? swatchOf("rock").tile
                : "border-border/80 bg-muted/35 text-foreground/85 hover:bg-muted")
            }
          >
            <PokemonTypeIcon type="rock" className="size-3.5" />
            Stealth Rock
          </button>
          <div className="inline-flex h-8 items-center gap-1 rounded-md border border-border/80 bg-muted/35 p-0.5 pl-2 text-xs">
            <PokemonTypeIcon type="ground" className="size-3.5 shrink-0" />
            <span className="mr-0.5 text-[11px] text-muted-foreground">Spikes</span>
            {[0, 1, 2, 3].map((spikes) => (
              <button
                key={spikes}
                type="button"
                aria-label={`Spikes ${spikes}`}
                aria-pressed={side.spikes === spikes}
                onClick={() => set({ ...active, side: { ...side, spikes } })}
                className={
                  "flex h-6 w-6 items-center justify-center rounded text-xs font-medium tabular-nums transition-colors " +
                  (side.spikes === spikes
                    ? spikes > 0
                      ? swatchOf("ground").tile + " border"
                      : "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground")
                }
              >
                {spikes}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grouped effect pills */}
      {sideGroups.map((group) => (
        <div key={group.title} className="space-y-1.5">
          <span className="block text-[11px] font-medium text-muted-foreground">
            {group.title}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {group.keys.map((k) => (
              <button
                key={k}
                type="button"
                className={chip}
                aria-pressed={!!side[k]}
                onClick={() => set({ ...active, side: { ...side, [k]: !side[k] } })}
              >
                {effects[k]}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
function MoveEditor({
  gen,
  m,
  update,
}: {
  gen: ReturnType<typeof Generations.get>;
  m: Attack;
  update: (v: Attack) => void;
}) {
  const base = new Move(gen, m.name);
  const data = [...gen.moves].find((x) => x.name === m.name);
  const multi = data?.multihit;
  const minHits = Array.isArray(multi) ? multi[0] : 1;
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-lg bg-muted/50 p-3">
      <div className="min-w-40 flex-1">
        <Choice
          label="Move"
          items={names(gen.moves)}
          value={m.name}
          onChange={(name) => update({ name })}
        />
      </div>
      <label className="w-16 text-xs text-muted-foreground">
        Power
        <input
          className={input + " mt-1"}
          type="number"
          min={0}
          max={999}
          placeholder={String(base.bp)}
          value={m.power ?? ""}
          onChange={(e) =>
            update({
              ...m,
              power:
                e.target.value === ""
                  ? undefined
                  : Math.max(0, Math.min(999, Math.trunc(+e.target.value))),
            })
          }
        />
      </label>
      <Choice
        label="Type"
        items={names(gen.types)}
        value={m.type ?? base.type}
        onChange={(type) => update({ ...m, type: type as Move["type"] })}
      />
      <Choice
        label="Category"
        items={["Physical", "Special", "Status"]}
        value={m.category ?? base.category}
        onChange={(category) => update({ ...m, category: category as Move["category"] })}
      />
      {multi && (Array.isArray(multi) || data?.multiaccuracy) && (
        <Choice
          label="Hits"
          items={[
            "Auto",
            ...Array.from(
              { length: typeof multi === "number" ? multi : multi[1] - minHits + 1 },
              (_, i) => String(i + minHits),
            ),
          ]}
          value={String(m.hits ?? "Auto")}
          onChange={(v) => update({ ...m, hits: +v || undefined })}
        />
      )}
      {(base.dropsStats ?? 0) > 0 && (
        <Choice
          label="Uses"
          items={["1", "2", "3", "4", "5"]}
          value={String(m.timesUsed ?? 1)}
          onChange={(v) => update({ ...m, timesUsed: +v })}
        />
      )}
      <button
        className={chip + " h-9"}
        aria-pressed={!!m.crit}
        onClick={() => update({ ...m, crit: !m.crit })}
      >
        Critical hit
      </button>
      <button
        className="h-9 px-2"
        title="Restore move defaults"
        onClick={() => update({ name: m.name })}
      >
        <RotateCcw size={14} />
      </button>
    </div>
  );
}
function Calculator({
  reset,
  generation,
  change,
}: {
  reset: () => void;
  generation: Generation;
  change: (n: Generation) => void;
}) {
  const gen = Generations.get(generation);
  const [a, A] = useState({
      ...initial,
      generation,
      ...(generation < 4
        ? {
            name: "Charizard",
            attacks: attacks("Flamethrower", "Slash", "Earthquake", "Fire Blast"),
          }
        : {}),
    }),
    [b, B] = useState({
      ...target,
      generation,
      ...(generation < 9
        ? { name: "Blastoise", attacks: attacks("Surf", "Ice Beam", "Hydro Pump", "Bite") }
        : {}),
    }),
    [slot, pick] = useState(0),
    [field, F] = useState(new Field());
  const [user, other, set] = slot < 4 ? ([a, b, A] as const) : ([b, a, B] as const);
  useEffect(() => {
    const dex = Number(new URLSearchParams(window.location.search).get("dex"));
    if (!dex || generation !== 9) return;
    const name = catalog(Generations.get(generation)).species.find((n) => nationalId(n) === dex);
    if (name)
      A({
        ...initial,
        name,
        nature: "Serious",
        evs: zero,
        attacks: attacks(...Array(4).fill("(No Move)")),
      });
  }, [generation]);
  const [format, selectFormat] = useState(generation === 9 ? "OU" : "Singles");
  const [editing, edit] = useState(1);
  const [customize, toggle] = useState(false);
  const [lastMove, remember] = useState(0);
  const move = user.attacks[slot % 4];
  return (
    <UsageProvider name={format}>
      <div className="@container w-full min-w-0">
        <div className="sticky top-2 z-10 my-3 grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 @[60rem]:hidden">
          {[a.name, "Battle", b.name].map((name, i) => (
            <button
              key={i}
              className="truncate rounded-md py-2 text-sm aria-pressed:bg-card aria-pressed:shadow-sm"
              aria-pressed={editing === i}
              onClick={() => edit(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="grid items-start gap-3 @[60rem]:grid-cols-3">
          <div
            className={
              (editing === 1 ? "grid " : "hidden ") +
              "grid-cols-2 gap-3 @[60rem]:col-start-2 @[60rem]:row-start-1 @[60rem]:grid"
            }
          >
            <Choice
              label="Generation"
              items={[9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => "Gen " + n)}
              value={"Gen " + generation}
              onChange={(v) => change(Number(v.slice(4)) as Generation)}
            />
            <Choice
              label="Format"
              items={
                generation === 9
                  ? [...Object.keys(formats), "All formats"]
                  : generation < 3
                    ? ["Singles"]
                    : ["Singles", "Doubles"]
              }
              value={format}
              onChange={(v) => {
                selectFormat(v);
                F(new Field({ ...field, gameType: isDoubles(v) ? "Doubles" : "Singles" }));
              }}
            />
          </div>
          <section
            aria-label="Battle"
            className={
              (editing === 1 ? "" : "hidden ") +
              "min-w-0 overflow-hidden rounded-xl border bg-card text-card-foreground @[60rem]:col-start-2 @[60rem]:row-start-2 @[60rem]:block"
            }
          >
            <header className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
              <div className="flex min-w-0 items-center gap-1.5">
                <Artwork name={user.name} className="size-8 shrink-0" />
                <span className="truncate text-xs font-semibold">{user.name}</span>
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                <Artwork name={other.name} className="size-8 shrink-0" />
                <span className="truncate text-xs font-semibold">{other.name}</span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  title="Swap sides"
                  aria-label="Swap sides"
                  className="flex size-8 items-center justify-center rounded-md border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
                  onClick={() => {
                    remember(slot >= 4 ? slot % 4 : 0);
                    pick((slot + 4) % 8);
                    edit(2 - editing);
                    A(b);
                    B(a);
                  }}
                >
                  <ArrowLeftRight className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Reset battle"
                  aria-label="Reset battle"
                  className="flex size-8 items-center justify-center rounded-md border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
                  onClick={reset}
                >
                  <RotateCcw className="size-3.5" />
                </button>
              </div>
            </header>

            <div className="space-y-3 p-4">
              <Result a={user} b={other} move={move} field={field} />
              <Warning a={a} b={b} ours={a.attacks[lastMove]} field={field} />
            </div>

            <details name="battle-options" className="group border-t border-border/70">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-sm font-medium transition-colors hover:bg-muted/30">
                <CloudSun className="size-4 shrink-0 text-muted-foreground" />
                <span>Field</span>
                <span className="ml-auto flex flex-wrap items-center justify-end gap-1 text-xs font-normal">
                  {(() => {
                    const activeWeather =
                      primaryWeathers.find((w) => w.id === field.weather) ??
                      primalWeathers.find((w) => w.id === field.weather);
                    const activeTerrain = terrains.find((t) => t.id === field.terrain);
                    const rooms = [
                      field.isGravity && "Gravity",
                      field.isMagicRoom && "Magic Room",
                      field.isWonderRoom && "Wonder Room",
                    ].filter(Boolean) as string[];
                    if (!activeWeather && !activeTerrain && rooms.length === 0)
                      return <span className="text-muted-foreground">Clear</span>;
                    return (
                      <>
                        {activeWeather && (
                          <span
                            className={
                              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium " +
                              activeWeather.active
                            }
                          >
                            <activeWeather.Icon className="size-3" />
                            {activeWeather.label}
                          </span>
                        )}
                        {activeTerrain && (
                          <span
                            className={
                              "inline-flex items-center gap-1 rounded-full border py-0.5 pl-1 pr-2 text-[11px] font-medium " +
                              swatchOf(activeTerrain.type).tile
                            }
                          >
                            <PokemonTypeIcon type={activeTerrain.type} className="size-3.5" />
                            {activeTerrain.label}
                          </span>
                        )}
                        {rooms.map((room) => (
                          <span
                            key={room}
                            className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                          >
                            {room}
                          </span>
                        ))}
                      </>
                    );
                  })()}
                </span>
                <ChevronDown className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180" />
              </summary>
              <div className="space-y-3.5 px-4 pb-4 pt-1">
                {/* Weather visual pills */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-muted-foreground">
                    Weather
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {primaryWeathers.map(({ id, label, Icon, active }) => {
                      const on = field.weather === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            F(
                              new Field({
                                ...field,
                                weather: (on ? undefined : id) as Field["weather"],
                              }),
                            )
                          }
                          className={
                            "flex flex-col items-center justify-center gap-1 rounded-lg border py-2 text-[11px] font-medium transition-colors " +
                            (on
                              ? active
                              : "border-border/80 bg-muted/35 text-muted-foreground hover:bg-muted hover:text-foreground")
                          }
                        >
                          <Icon className="size-4" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {primalWeathers.map(({ id, label, Icon, active }) => {
                      const on = field.weather === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            F(
                              new Field({
                                ...field,
                                weather: (on ? undefined : id) as Field["weather"],
                              }),
                            )
                          }
                          className={
                            "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors " +
                            (on
                              ? active
                              : "border-border/70 bg-muted/25 text-muted-foreground hover:bg-muted hover:text-foreground")
                          }
                        >
                          <Icon className="size-3" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Terrain visual pills with official type icons */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-muted-foreground">
                    Terrain
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {terrains.map(({ id, label, type }) => {
                      const on = field.terrain === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            F(
                              new Field({
                                ...field,
                                terrain: (on ? undefined : id) as Field["terrain"],
                              }),
                            )
                          }
                          className={
                            "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors " +
                            (on
                              ? swatchOf(type).tile
                              : "border-border/80 bg-muted/35 text-muted-foreground hover:bg-muted hover:text-foreground")
                          }
                        >
                          <PokemonTypeIcon type={type} className="size-4 shrink-0" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rooms & Gravity */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-muted-foreground">
                    Effects
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["isGravity", "Gravity", ArrowDownToLine],
                        ["isMagicRoom", "Magic Room", Sparkles],
                        ["isWonderRoom", "Wonder Room", ArrowLeftRight],
                      ] as const
                    ).map(([k, label, Icon]) => (
                      <button
                        key={k}
                        type="button"
                        className={chip}
                        aria-pressed={field[k]}
                        onClick={() => F(new Field({ ...field, [k]: !field[k] }))}
                      >
                        <Icon className="size-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </details>

            <details name="battle-options" className="group border-t border-border/70">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-sm font-medium transition-colors hover:bg-muted/30">
                <Shield className="size-4 shrink-0 text-muted-foreground" />
                <span>Hazards, screens & support</span>
                <span className="ml-auto text-xs font-normal">
                  {(() => {
                    const totalSide = countSideEffects(a.side) + countSideEffects(b.side);
                    return totalSide > 0 ? (
                      <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
                        {totalSide} active
                      </span>
                    ) : (
                      <span className="text-muted-foreground">None</span>
                    );
                  })()}
                </span>
                <ChevronDown className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180" />
              </summary>
              <SideControls a={a} b={b} setA={A} setB={B} />
            </details>
          </section>
          {[a, b].map((x, i) => (
            <div
              key={i}
              className={
                (editing === i * 2 ? "grid " : "hidden @[60rem]:grid ") +
                (i === 0 ? "@[60rem]:col-start-1 " : "@[60rem]:col-start-3 ") +
                "min-w-0 gap-3 @[60rem]:row-span-2 @[60rem]:row-start-1 @[60rem]:grid-rows-subgrid @[60rem]:self-stretch @[60rem]:items-start"
              }
            >
              <Editor label={i === 0 ? "Your Pokémon" : "Opponent"} b={x} set={i ? B : A}>
                <div className="grid grid-cols-2 gap-1.5">
                  {x.attacks.map((m, j) => {
                    const n = i * 4 + j;
                    const base = new Move(gen, m.name);
                    let type = m.type ?? base.type,
                      category = m.category ?? base.category,
                      range = "—";
                    try {
                      const r = simulate(x, i ? a : b, m, field);
                      type = r.move.type;
                      category = r.move.category;
                      range = r.range()[1] ? r.moveDesc() : "0%";
                    } catch {
                      /* Details are shown when selected. */
                    }
                    const key = type.toLowerCase();
                    const empty = m.name === "(No Move)";
                    return (
                      <button
                        key={j}
                        type="button"
                        aria-pressed={slot === n}
                        onClick={() => {
                          if (n < 4) remember(n);
                          pick(n);
                          toggle(empty);
                        }}
                        title={empty ? "Choose a move" : m.name + " · " + type + " · " + category}
                        className={
                          "flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-shadow hover:ring-1 hover:ring-current/50 focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-current " +
                          (empty ? "border-dashed text-muted-foreground" : swatchOf(key).tile)
                        }
                      >
                        {empty ? (
                          <span className="text-xs">+ Add move</span>
                        ) : (
                          <>
                            <PokemonTypeIcon type={key} label={type} className="size-6 shrink-0" />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-medium leading-tight [overflow-wrap:anywhere]">
                                {m.name}
                              </span>
                              <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] leading-tight tabular-nums">
                                {category === "Status" ? "Status" : range}
                                {m.crit && " · Crit"}
                              </span>
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  className="text-xs text-muted-foreground hover:text-foreground"
                  aria-expanded={Math.floor(slot / 4) === i && customize}
                  onClick={() => {
                    if (Math.floor(slot / 4) !== i) {
                      if (i === 0) remember(0);
                      pick(i * 4);
                      toggle(true);
                    } else toggle(!customize);
                  }}
                >
                  {Math.floor(slot / 4) === i && customize
                    ? "Close move editor"
                    : "Edit " + x.attacks[Math.floor(slot / 4) === i ? slot % 4 : 0].name}
                </button>
                {Math.floor(slot / 4) === i && customize && (
                  <MoveEditor
                    gen={gen}
                    key={slot + user.name}
                    m={move}
                    update={(v) =>
                      set({
                        ...user,
                        attacks: user.attacks.map((x, i) => (i === slot % 4 ? v : x)),
                      })
                    }
                  />
                )}
              </Editor>
            </div>
          ))}
        </div>
        <footer className="pt-3 text-center text-xs text-muted-foreground">
          Powered by @smogon/calc ·{" "}
          <a
            className="underline"
            href="https://github.com/smogon/damage-calc/blob/master/src/js/data/sets/gen9.js"
          >
            Smogon sets
          </a>{" "}
          · Unrestricted moves
        </footer>
      </div>
    </UsageProvider>
  );
}
export default function Demo() {
  const [id, set] = useState(0);
  const [generation, change] = useState<Generation>(9);
  return (
    <Calculator
      generation={generation}
      change={change}
      key={generation + "-" + id}
      reset={() => set(id + 1)}
    />
  );
}
