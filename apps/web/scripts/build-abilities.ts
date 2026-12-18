// node apps/web/scripts/build-abilities.ts
import { Dex } from "@pkmn/dex";
import { Generations } from "@smogon/calc";
import { writeFile } from "node:fs/promises";
import { nationalId } from "../src/days/002-damage-calculator/official.ts";
const result: Record<number, Record<string, Record<string, string>>> = {};
for (const n of [3, 4, 5, 6, 7, 8, 9] as const) {
  const dex = Dex.forGen(n);
  const entries: Record<string, Record<string, string>> = {};
  for (const species of Generations.get(n).species) {
    if (!nationalId(species.name)) continue;
    const info = dex.species.get(species.name === "Aegislash-Both" ? "Aegislash" : species.name);
    if (info.exists) entries[species.name] = { ...info.abilities };
    else if (species.abilities) entries[species.name] = { ...species.abilities };
  }
  result[n] = entries;
}
await writeFile(
  new URL("../src/days/002-damage-calculator/abilities.json", import.meta.url),
  JSON.stringify(result),
);
