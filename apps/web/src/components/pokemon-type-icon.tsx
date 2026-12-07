import { cn } from "@DailyUI/ui/lib/utils";

/**
 * Pokémon type icons in the generation 9 style (Scarlet & Violet), served from
 * `public/pokemon-types/<type>.svg`. Vector recreation by partywhale, MIT
 * (https://github.com/partywhale/pokemon-type-icons), see the LICENSE next to them.
 */
export const POKEMON_TYPES = [
  "normal",
  "fire",
  "water",
  "electric",
  "grass",
  "ice",
  "fighting",
  "poison",
  "ground",
  "flying",
  "psychic",
  "bug",
  "rock",
  "ghost",
  "dragon",
  "dark",
  "steel",
  "fairy",
] as const;

export type PokemonType = (typeof POKEMON_TYPES)[number];

export const isPokemonType = (type: string): type is PokemonType =>
  (POKEMON_TYPES as readonly string[]).includes(type);

export const pokemonTypeIconUrl = (type: PokemonType) => `/pokemon-types/${type}.svg`;

/** Round type icon; falls back to a neutral dot for unknown types. Decorative unless `label` is given. */
export function PokemonTypeIcon({
  type,
  label,
  className,
}: {
  type: string;
  label?: string;
  className?: string;
}) {
  if (!isPokemonType(type)) {
    return (
      <span
        aria-hidden
        className={cn(
          "inline-block size-4 shrink-0 rounded-full bg-muted-foreground/40",
          className,
        )}
      />
    );
  }
  return (
    <img
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      className={cn("inline-block size-4 shrink-0 select-none", className)}
      draggable={false}
      height={16}
      src={pokemonTypeIconUrl(type)}
      width={16}
    />
  );
}
