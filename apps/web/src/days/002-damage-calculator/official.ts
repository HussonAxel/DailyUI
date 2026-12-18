import data from "../001-encounter-budget/pokedata/index.json" with { type: "json" };

// Match the longest National Dex species prefix so names like Ho-Oh keep their hyphens.
const normalize = (name: string) => name.normalize("NFC").replace("♀", "-F").replace("♂", "-M");
const dex = new Map(Object.values(data.pokemon).map((p) => [normalize(p.species), p.dex]));
export function nationalId(name: string): number | undefined {
  let key = normalize(name);
  while (!dex.has(key) && key.includes("-")) key = key.slice(0, key.lastIndexOf("-"));
  return dex.get(key);
}
