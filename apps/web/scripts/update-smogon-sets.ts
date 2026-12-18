// From the repository root: pnpm --filter web run update:sets
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { nationalId } from "../src/days/002-damage-calculator/official.ts";
import { z } from "zod";

const source =
  "https://raw.githubusercontent.com/smogon/damage-calc/master/src/js/data/sets/gen9.js";
const output = new URL("../src/days/002-damage-calculator/sets.json", import.meta.url);
const stats = { hp: "hp", at: "atk", df: "def", sa: "spa", sd: "spd", sp: "spe" } as const;
const spread = (max: number) =>
  z.partialRecord(z.enum(Object.keys(stats) as (keyof typeof stats)[]), z.int().min(0).max(max));
const preset = z.strictObject({
  ability: z.string().optional(),
  item: z.string().optional(),
  nature: z.string().optional(),
  teraType: z.string().optional(),
  level: z.int().min(1).max(100).optional(),
  moves: z.array(z.string().min(1)).min(1).max(4),
  evs: spread(252).optional(),
  ivs: spread(31).optional(),
});
const schema = z.record(z.string().min(1), z.record(z.string().min(1), preset));
function convert(values: z.infer<typeof preset>["evs"] = {}) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [stats[key as keyof typeof stats], value]),
  );
}

const response = await fetch(source, { signal: AbortSignal.timeout(30000) });
if (!response.ok) throw new Error(`Smogon returned HTTP ${response.status}`);
const match = /^\s*var\s+SETDEX_SV\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(await response.text());
if (!match) throw new Error("Unexpected Smogon file format");
// Parse the data without executing downloaded JavaScript. Keep the upstream key order.
const raw = JSON.parse(match[1]) as z.infer<typeof schema>;
schema.parse(raw);
let count = 0,
  excluded = 0;
const result = Object.fromEntries(
  Object.entries(raw)
    .filter(([name]) => nationalId(name))
    .filter(([name]) => name !== "Aegislash" || !raw["Aegislash-Shield"])
    .map(([name, sets]) => {
      const entries = Object.entries(sets).flatMap(([label, set]) => {
        if (Object.values(set.evs ?? {}).reduce((a, b) => a + b, 0) > 510) {
          excluded++;
          return [];
        }
        count++;
        return [[label, { ...set, evs: convert(set.evs), ivs: convert(set.ivs) }]];
      });
      return [name, Object.fromEntries(entries)];
    }),
);
if (!count) throw new Error("No usable sets received");
const json = JSON.stringify(result);
const previous = await readFile(output, "utf8").catch((error: NodeJS.ErrnoException) => {
  if (error.code === "ENOENT") return "";
  throw error;
});
if (previous !== json) {
  const temp = new URL(`sets.json.${process.pid}.tmp`, output);
  try {
    await writeFile(temp, json);
    await rename(temp, output);
  } finally {
    await rm(temp, { force: true });
  }
}
console.log(
  `${count} sets · ${excluded} over the EV limit · ${previous === json ? "already up to date" : "updated sets.json"}`,
);
