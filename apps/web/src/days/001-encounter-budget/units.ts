import { titleCase } from "./type-style";

export interface Segment {
  id: number;
  label: string;
  type: string;
  /** Share of the encounters, in %. */
  tokens: number;
  min: number;
  max: number;
  /** Second, fourth… Pokémon of the same type are drawn lighter to tell them apart. */
  alt: boolean;
}

/**
 * What one run of cells (or one treemap tile) stands for: a single Pokémon, a
 * group of them when there are more Pokémon than cells, or the unaccounted share.
 */
export interface Unit {
  /** Hover key: the Pokémon id, `type:<type>`, "others" or "free". */
  key: number | string;
  kind: "pokemon" | "group" | "free";
  label: string;
  type: string;
  tokens: number;
  /** Most frequent first. Empty for "free". */
  members: Segment[];
  alt: boolean;
}

export type Hover = Unit["key"] | null;

export const pct = (n: number) => `${Math.round(n)}%`;
export const levels = (min: number, max: number) =>
  min === max ? `Lv. ${min}` : `Lv. ${min}–${max}`;

const sum = (items: { tokens: number }[]) => items.reduce((s, i) => s + i.tokens, 0);

const single = (s: Segment): Unit => ({
  key: s.id,
  kind: "pokemon",
  label: s.label,
  type: s.type,
  tokens: s.tokens,
  members: [s],
  alt: s.alt,
});

/**
 * One unit per Pokémon while they fit in the grid. Past that, Pokémon are grouped:
 * by type when the odds are flat or unknown (nothing to rank them by), otherwise
 * the most frequent keep their own cells and the long tail becomes "Others".
 * `segments` must be sorted by share, largest first.
 */
export function buildUnits(segments: Segment[], rest: number, cells: number, known: boolean) {
  const free: Unit[] =
    rest >= 0.5
      ? [
          {
            key: "free",
            kind: "free",
            label: "Unaccounted",
            type: "free",
            tokens: rest,
            members: [],
            alt: false,
          },
        ]
      : [];
  const grouped = segments.length + free.length > cells;
  if (!grouped) return { grouped, units: [...segments.map(single), ...free] };

  // Pokémon worth at least one cell each, leaving one cell for "Others".
  const perCell = 100 / cells;
  const room = cells - 1 - free.length;
  let k = 0;
  while (k < room && k < segments.length && segments[k].tokens >= perCell) k++;
  // Ranking only helps when a few Pokémon dominate. With flat or unknown odds, or a
  // long tail holding most of the share (Max Raid dens), group by type instead.
  const flat =
    !known ||
    new Set(segments.map((s) => s.tokens)).size <= 1 ||
    sum(segments.slice(0, k)) < sum(segments) / 2;
  if (flat) {
    const byType = new Map<string, Segment[]>();
    for (const s of segments) byType.set(s.type, [...(byType.get(s.type) ?? []), s]);
    const units: Unit[] = [...byType]
      .map(([type, members]) => ({
        key: `type:${type}`,
        kind: "group" as const,
        label: titleCase(type),
        type,
        tokens: sum(members),
        members,
        alt: false,
      }))
      .sort(
        (a, b) =>
          b.tokens - a.tokens ||
          b.members.length - a.members.length ||
          a.type.localeCompare(b.type),
      );
    return { grouped, units: [...units, ...free] };
  }

  const others = segments.slice(k);
  return {
    grouped,
    units: [
      ...segments.slice(0, k).map(single),
      {
        key: "others",
        kind: "group" as const,
        label: "Others",
        type: "unknown",
        tokens: sum(others),
        members: others,
        alt: false,
      },
      ...free,
    ],
  };
}

/**
 * Splits `cells` between the units in proportion to their share (largest
 * remainder), with at least one cell each so no unit silently disappears.
 */
export function allocate(units: { tokens: number }[], cells: number) {
  const total = sum(units) || 1;
  const exact = units.map((u) => (u.tokens / total) * cells);
  const counts = exact.map((e) => Math.max(1, Math.floor(e)));
  let used = counts.reduce((a, b) => a + b, 0);
  while (used < cells) {
    let best = 0;
    for (let i = 1; i < counts.length; i++)
      if (exact[i] - counts[i] > exact[best] - counts[best]) best = i;
    counts[best]++;
    used++;
  }
  while (used > cells) {
    let worst = -1;
    for (let i = 0; i < counts.length; i++)
      if (counts[i] > 1 && (worst < 0 || exact[i] - counts[i] < exact[worst] - counts[worst]))
        worst = i;
    if (worst < 0) break;
    counts[worst]--;
    used--;
  }
  return counts;
}

/** Whether a unit is (or holds) what is hovered. */
export const hits = (unit: Unit, hover: Hover) =>
  hover !== null &&
  (unit.key === hover || (typeof hover === "number" && unit.members.some((m) => m.id === hover)));
