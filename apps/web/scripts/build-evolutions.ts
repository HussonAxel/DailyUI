// node apps/web/scripts/build-evolutions.ts
import { Dex } from "@pkmn/dex";
import { writeFile } from "node:fs/promises";
const stages: Record<number, { from: number; condition: string }> = {};
for (const p of Dex.forGen(9).species.all()) {
  if (!p.prevo || p.num < 1 || p.num > 1025 || p.forme) continue;
  const from = Dex.species.get(p.prevo).num;
  if (from === p.num || from < 1) continue;
  const trigger =
    p.evoType === "trade"
      ? "Trade"
      : p.evoType === "useItem"
        ? "Use"
        : p.evoType === "levelFriendship"
          ? "High friendship"
          : p.evoType === "levelHold"
            ? "Level up holding"
            : p.evoType === "levelMove"
              ? "Level up knowing"
              : p.evoLevel
                ? "Lv. " + p.evoLevel
                : p.evoType === "levelExtra"
                  ? "Level up"
                  : "";
  const condition = [trigger, p.evoItem, p.evoMove, p.evoCondition].filter(Boolean).join(" ");
  stages[p.num] = { from, condition: condition || "Special evolution" };
}
stages[809] = { from: 808, condition: "400 Meltan Candy in Pokémon GO" };
await writeFile(
  new URL("../src/days/001-encounter-budget/evolutions.json", import.meta.url),
  JSON.stringify(stages),
);
