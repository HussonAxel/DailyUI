import { formats, type Usage, type Counts } from "../src/days/002-damage-calculator/formats.ts";
import { mkdir, writeFile } from "node:fs/promises";
const month = process.argv[2] ?? "2026-11";
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error("Expected YYYY-MM");
async function download(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Error(url + " " + response.status);
  return response.text();
}
const dir = new URL("../src/days/002-damage-calculator/usage/", import.meta.url);
await mkdir(dir, { recursive: true });
const queue = Object.values(formats).filter(Boolean);
async function worker() {
  while (queue.length) {
    const format = queue.shift()!;
    const { data } = JSON.parse(
      await download("https://www.smogon.com/stats/" + month + "/chaos/" + format + "-0.json"),
    ) as { data: Record<string, { Items: Counts; "Tera Types"?: Counts; usage: number }> };
    const usage: Usage = {};
    for (const [name, d] of Object.entries(data)) {
      if (!Number.isFinite(d.usage) || !d.Items) throw Error(format + " invalid data for " + name);
      usage[name] = { items: d.Items, tera: d["Tera Types"] ?? {}, rate: d.usage };
    }
    await writeFile(new URL(format + ".json", dir), JSON.stringify({ month, usage }));
    console.log(format, Object.keys(usage).length);
  }
}
await Promise.all(Array.from({ length: 3 }, worker));
const source = await download("https://play.pokemonshowdown.com/data/items.js");
const icons = Object.fromEntries(
  Array.from(
    source.matchAll(
      /(\w+):\{(?:onFractionalPriorityPriority:-?\d+,)?name:"[^"]+",(?:fling:\{[^}]*\},)?spritenum:(\d+)/g,
    ),
    (m) => [m[1], Number(m[2])],
  ),
);
if (!icons.leftovers) throw Error("Missing item icons");
await writeFile(
  new URL("../src/days/002-damage-calculator/usage.json", import.meta.url),
  JSON.stringify({ month, icons }),
);
