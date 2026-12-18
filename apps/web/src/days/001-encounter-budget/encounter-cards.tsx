import { memo } from "react";
import { PokemonTypeIcon } from "@/components/pokemon-type-icon";
import { pokemonInfo, spriteUrl } from "./data";
import { levels, pct, type Segment } from "./units";
import { swatchOf } from "./type-style";
import {
  Footprints,
  Fish,
  Waves,
  Hammer,
  Trees,
  Gift,
  Sparkles,
  Leaf,
  Mountain,
} from "lucide-react";

export function MethodIcon({ name }: { name: string }) {
  const Icon = /rod|fish/i.test(name)
    ? Fish
    : /surf|water|sea/i.test(name)
      ? Waves
      : /smash/i.test(name)
        ? Hammer
        : /forest|headbutt/i.test(name)
          ? Trees
          : /gift/i.test(name)
            ? Gift
            : /static|special/i.test(name)
              ? Sparkles
              : /grass/i.test(name)
                ? Leaf
                : /cave|mountain/i.test(name)
                  ? Mountain
                  : Footprints;
  return <Icon className="size-4" />;
}
export const EncounterCards = memo(function EncounterCards({
  segments,
  known,
  selected,
  select,
}: {
  segments: Segment[];
  known: boolean;
  selected: number | null;
  select: (id: number) => void;
}) {
  return (
    <div className="grid max-h-[34rem] grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3 overflow-y-auto p-0.5 [contain:layout_paint]">
      {segments.map((s) => {
        const p = pokemonInfo(s.id);
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => select(s.id)}
            aria-pressed={selected === s.id}
            className="group flex min-w-0 flex-col gap-2 rounded-xl border p-3 text-left transition-colors hover:bg-muted/50 aria-pressed:border-primary aria-pressed:bg-primary/5"
          >
            <span className="flex w-full items-center justify-between font-mono text-xs text-muted-foreground">
              #{String(p.dex).padStart(4, "0")}
              <span className="flex gap-1">
                {p.types.map((t) => (
                  <PokemonTypeIcon key={t} type={t} label={t} className="size-5" />
                ))}
              </span>
            </span>
            <img
              alt=""
              className="size-24 self-center object-contain motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:scale-105"
              decoding="async"
              height={96}
              loading="lazy"
              src={spriteUrl(s.id)}
              width={96}
            />
            <span className="flex w-full items-baseline justify-between gap-2 text-sm">
              <strong className="font-medium">{s.label}</strong>
              {known && <span className="font-semibold tabular-nums">{pct(s.tokens)}</span>}
            </span>
            {known && (
              <span className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <span
                  className={"block h-full min-w-px rounded-full " + swatchOf(s.type).dot}
                  style={{ width: s.tokens + "%" }}
                />
              </span>
            )}
            <span className="text-xs text-muted-foreground">{levels(s.min, s.max)}</span>
          </button>
        );
      })}
    </div>
  );
});
