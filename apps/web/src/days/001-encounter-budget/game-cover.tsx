import { cn } from "@DailyUI/ui/lib/utils";

import type { Game } from "./data";

/**
 * A game's box art (a small thumbnail from Bulbagarden Archives, served by the app,
 * see scripts/fetch-game-covers.ts). Decorative: the game's name is always shown next to it.
 */
export function GameCover({ game, className }: { game: Pick<Game, "slug">; className?: string }) {
  return (
    <img
      alt=""
      className={cn("shrink-0 object-contain", className)}
      decoding="async"
      loading="lazy"
      src={`/game-covers/${game.slug}.webp`}
    />
  );
}
