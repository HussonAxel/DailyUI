import type { ComponentType } from "react";

import type { DayEntry, DayMeta } from "./types";

/**
 * Every day lives in `src/days/NNN-slug/` with:
 *   - `meta.ts`  → `export default { title, summary, situation, tags, date } satisfies DayMeta`
 *   - `demo.tsx` → `export default function Demo()` rendering the component in its situation
 *
 * Folders are discovered automatically: adding a day needs no registration.
 */
const metas = import.meta.glob<DayMeta>("./*/meta.ts", { eager: true, import: "default" });
const demos = import.meta.glob<{ default: ComponentType }>("./*/demo.tsx");

const FOLDER = /^\.\/(\d+)-([a-z0-9-]+)\/meta\.ts$/;

function build(): DayEntry[] {
  const entries: DayEntry[] = [];
  for (const [path, meta] of Object.entries(metas)) {
    const match = FOLDER.exec(path);
    if (!match) throw new Error(`Invalid day folder name: ${path} (expected NNN-slug)`);
    const [, num, slug] = match;
    const demoPath = path.replace(/meta\.ts$/, "demo.tsx");
    const load = demos[demoPath];
    if (!load) throw new Error(`Missing demo.tsx for ${path}`);

    // Cache the import so the route loader and React.lazy share one promise.
    let pending: ReturnType<typeof load> | undefined;
    entries.push({ ...meta, day: Number(num), slug, load: () => (pending ??= load()) });
  }

  entries.sort((a, b) => a.day - b.day);
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].day === entries[i - 1].day) {
      throw new Error(`Day ${entries[i].day} is defined twice (${entries[i - 1].slug}, ${entries[i].slug})`);
    }
  }
  return entries;
}

export const days: DayEntry[] = build();

export function getDay(day: number): DayEntry | undefined {
  return days.find((d) => d.day === day);
}

export function getNeighbours(day: number) {
  const i = days.findIndex((d) => d.day === day);
  return { prev: i > 0 ? days[i - 1] : undefined, next: i >= 0 ? days[i + 1] : undefined };
}

export const formatDay = (day: number) => String(day).padStart(3, "0");

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Matches every word of the query against the day's number, title, texts and tags. */
export function searchDays(query: string): DayEntry[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return days;
  return days.filter((d) => {
    const haystack = normalize(
      [`#${d.day}`, `day ${d.day}`, formatDay(d.day), d.slug, d.title, d.summary, d.situation, ...d.tags].join(" "),
    );
    return words.every((w) => haystack.includes(w));
  });
}
