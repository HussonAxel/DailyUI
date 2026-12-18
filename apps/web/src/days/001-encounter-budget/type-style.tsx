import { cn } from "@DailyUI/ui/lib/utils";
import { PokemonTypeIcon } from "@/components/pokemon-type-icon";

/** Colours per Pokémon type. Full class names so Tailwind can see them. */
export interface Swatch {
  cell: string;
  tile: string;
  dot: string;
  /** SVG stroke colour, for the outline drawn around a hovered Pokémon's cells. */
  stroke: string;
  /** Hex tint for GPU-friendly radial gradients (avoids expensive blur filters). */
  hex: string;
}

const swatch = (color: string, stroke: string, tile: string, hex: string): Swatch => ({
  cell: color,
  dot: color,
  stroke,
  tile,
  hex,
});

/** One colour per Pokémon type (primary type). Full class names so Tailwind can see them. */
const types: Record<string, Swatch> = {
  normal: swatch(
    "bg-stone-400",
    "stroke-stone-400",
    "bg-stone-400/14 border-stone-400/35 text-stone-800 dark:text-stone-200",
    "#a8a29e",
  ),
  fire: swatch(
    "bg-orange-500",
    "stroke-orange-500",
    "bg-orange-500/14 border-orange-500/35 text-orange-900 dark:text-orange-200",
    "#f97316",
  ),
  water: swatch(
    "bg-blue-500",
    "stroke-blue-500",
    "bg-blue-500/14 border-blue-500/35 text-blue-900 dark:text-blue-200",
    "#3b82f6",
  ),
  electric: swatch(
    "bg-yellow-400",
    "stroke-yellow-400",
    "bg-yellow-400/16 border-yellow-500/40 text-yellow-900 dark:text-yellow-200",
    "#facc15",
  ),
  grass: swatch(
    "bg-green-500",
    "stroke-green-500",
    "bg-green-500/14 border-green-500/35 text-green-900 dark:text-green-200",
    "#22c55e",
  ),
  ice: swatch(
    "bg-cyan-300",
    "stroke-cyan-300",
    "bg-cyan-300/16 border-cyan-400/40 text-cyan-900 dark:text-cyan-200",
    "#67e8f9",
  ),
  fighting: swatch(
    "bg-red-700",
    "stroke-red-700",
    "bg-red-700/14 border-red-700/35 text-red-900 dark:text-red-200",
    "#b91c1c",
  ),
  poison: swatch(
    "bg-purple-500",
    "stroke-purple-500",
    "bg-purple-500/14 border-purple-500/35 text-purple-900 dark:text-purple-200",
    "#a855f7",
  ),
  ground: swatch(
    "bg-amber-600",
    "stroke-amber-600",
    "bg-amber-600/14 border-amber-600/35 text-amber-900 dark:text-amber-200",
    "#d97706",
  ),
  flying: swatch(
    "bg-indigo-300",
    "stroke-indigo-300",
    "bg-indigo-300/16 border-indigo-300/40 text-indigo-900 dark:text-indigo-200",
    "#a5b4fc",
  ),
  psychic: swatch(
    "bg-pink-500",
    "stroke-pink-500",
    "bg-pink-500/14 border-pink-500/35 text-pink-900 dark:text-pink-200",
    "#ec4899",
  ),
  bug: swatch(
    "bg-lime-500",
    "stroke-lime-500",
    "bg-lime-500/16 border-lime-600/40 text-lime-900 dark:text-lime-200",
    "#84cc16",
  ),
  rock: swatch(
    "bg-yellow-700",
    "stroke-yellow-700",
    "bg-yellow-700/14 border-yellow-700/35 text-yellow-900 dark:text-yellow-200",
    "#a16207",
  ),
  ghost: swatch(
    "bg-violet-700",
    "stroke-violet-700",
    "bg-violet-700/14 border-violet-700/35 text-violet-900 dark:text-violet-200",
    "#6d28d9",
  ),
  dragon: swatch(
    "bg-indigo-600",
    "stroke-indigo-600",
    "bg-indigo-600/14 border-indigo-600/35 text-indigo-900 dark:text-indigo-200",
    "#4f46e5",
  ),
  dark: swatch(
    "bg-neutral-700",
    "stroke-neutral-700",
    "bg-neutral-700/16 border-neutral-600/40 text-neutral-900 dark:text-neutral-200",
    "#404040",
  ),
  steel: swatch(
    "bg-slate-400",
    "stroke-slate-400",
    "bg-slate-400/14 border-slate-400/35 text-slate-800 dark:text-slate-200",
    "#94a3b8",
  ),
  fairy: swatch(
    "bg-rose-300",
    "stroke-rose-300",
    "bg-rose-300/16 border-rose-300/40 text-rose-900 dark:text-rose-200",
    "#fda4af",
  ),
  unknown: swatch(
    "bg-zinc-500",
    "stroke-zinc-500",
    "bg-zinc-500/14 border-zinc-500/35 text-zinc-800 dark:text-zinc-200",
    "#71717a",
  ),
};

export const free: Swatch = {
  cell: "bg-foreground/[0.07]",
  dot: "bg-foreground/15",
  tile: "border-dashed border-foreground/20 text-muted-foreground",
  stroke: "stroke-foreground/40",
  hex: "#71717a",
};

export const swatchOf = (type: string) => types[type] ?? types.unknown;
export const titleCase = (s: string) => s[0].toUpperCase() + s.slice(1);

const multiplierLabel: Record<number, string> = { 4: "×4", 0.25: "×¼" };

/** Pill with the type's icon and colour; shows ×4 / ×¼ when given an extreme multiplier. */
export function TypeBadge({
  type,
  multiplier,
  className,
}: {
  type: string;
  multiplier?: number;
  className?: string;
}) {
  const extra = multiplier !== undefined ? multiplierLabel[multiplier] : undefined;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2 font-medium text-[11px] uppercase tracking-wide",
        swatchOf(type).tile,
        className,
      )}
    >
      <PokemonTypeIcon className="-ml-1 size-4" type={type} />
      {type}
      {extra && <span className="font-mono normal-case opacity-75">{extra}</span>}
    </span>
  );
}
