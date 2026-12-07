import type { ComponentType } from "react";

/** What each `days/NNN-slug/meta.ts` exports as default. */
export interface DayMeta {
  /** Component name, e.g. "Token budget". */
  title: string;
  /** One line: what the component is. */
  summary: string;
  /** The everyday situation it is adapted to. */
  situation?: string;
  tags: string[];
  /** Publication date, ISO format (YYYY-MM-DD). */
  date: string;
}

export interface DayEntry extends DayMeta {
  /** Day number, taken from the folder prefix (`001-…` → 1). */
  day: number;
  /** Slug, taken from the folder name (`001-encounter-budget` → "encounter-budget"). */
  slug: string;
  /** Loads the demo module (code-split, one chunk per day). */
  load: () => Promise<{ default: ComponentType }>;
}
