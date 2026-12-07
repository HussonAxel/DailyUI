/**
 * Downloads a small box art thumbnail for every game of the encounter dataset,
 * from Bulbagarden Archives. Their server refuses hotlinking, so the files are
 * served from this app.
 *
 *   node apps/web/scripts/fetch-game-covers.ts
 *
 * Source: https://archives.bulbagarden.net (box art © Nintendo / Creatures / GAME FREAK,
 * shown for identification, non-commercial).
 * Output: apps/web/public/game-covers/<game slug>.webp (re-encoded with ffmpeg, which
 * must be installed).
 */
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const API = "https://archives.bulbagarden.net/w/api.php";
// Generic client name: no personal details in requests.
const HEADERS = { "User-Agent": "DailyUI-pokedata-builder/0.1 (non-commercial)" };
const WIDTH = 120;

const DATA = new URL("../src/days/001-encounter-budget/pokedata/", import.meta.url);
const OUTPUT = fileURLToPath(new URL("../public/game-covers/", import.meta.url));

/** Archive file per game slug. DLC areas show their Expansion Pass box. */
const FILES: Record<string, string> = {
  red: "Red EN boxart.png",
  blue: "Blue EN boxart.png",
  yellow: "Yellow EN boxart.png",
  "red-japan": "Red JP boxart.png",
  "green-japan": "Green JP boxart.png",
  "blue-japan": "Blue JP boxart.png",
  gold: "Gold EN boxart.png",
  silver: "Silver EN boxart.png",
  crystal: "Crystal EN boxart.png",
  ruby: "Ruby EN boxart.png",
  sapphire: "Sapphire EN boxart.png",
  emerald: "Emerald EN boxart.jpg",
  colosseum: "Colosseum EN boxart.png",
  xd: "XD EN boxart.jpg",
  firered: "FireRed EN boxart.png",
  leafgreen: "LeafGreen EN boxart.png",
  diamond: "Diamond EN boxart.jpg",
  pearl: "Pearl EN boxart.jpg",
  platinum: "Platinum EN boxart.png",
  heartgold: "HeartGold EN boxart.jpg",
  soulsilver: "SoulSilver EN boxart.jpg",
  black: "Black EN boxart.png",
  white: "White EN boxart.png",
  "black-2": "Black 2 EN boxart.png",
  "white-2": "White 2 EN boxart.png",
  x: "X EN boxart.png",
  y: "Y EN boxart.png",
  "omega-ruby": "Omega Ruby EN boxart.png",
  "alpha-sapphire": "Alpha Sapphire EN boxart.png",
  sun: "Sun EN boxart.png",
  moon: "Moon EN boxart.png",
  "ultra-sun": "Ultra Sun EN boxart.png",
  "ultra-moon": "Ultra Moon EN boxart.png",
  "lets-go-pikachu": "Lets Go Pikachu EN boxart.png",
  "lets-go-eevee": "Lets Go Eevee EN boxart.png",
  sword: "Sword EN boxart.png",
  shield: "Shield EN boxart.png",
  "the-isle-of-armor-sword": "Sword EP EN boxart.png",
  "the-crown-tundra-sword": "Sword EP EN boxart.png",
  "the-isle-of-armor-shield": "Shield EP EN boxart.png",
  "the-crown-tundra-shield": "Shield EP EN boxart.png",
  scarlet: "Scarlet EN boxart.png",
  violet: "Violet EN boxart.png",
};

const index = JSON.parse(await readFile(new URL("index.json", DATA), "utf8")) as {
  games: { slug: string }[];
};
const missing = index.games.filter((g) => !FILES[g.slug]).map((g) => g.slug);
if (missing.length) console.warn(`No box art for: ${missing.join(", ")}`);

const titles = [...new Set(Object.values(FILES))].map((f) => `File:${f}`);
const res = await fetch(API, {
  method: "POST",
  headers: { ...HEADERS, "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    prop: "imageinfo",
    iiprop: "url",
    iiurlwidth: String(WIDTH),
    titles: titles.join("|"),
  }),
});
if (!res.ok) throw new Error(`Bulbagarden Archives: HTTP ${res.status}`);
const pages = (await res.json()).query.pages as {
  title: string;
  missing?: boolean;
  imageinfo?: { thumburl: string }[];
}[];
// The API normalizes titles (spaces kept, first letter upper-cased): match loosely.
const key = (t: string) =>
  t
    .replace(/^File:/, "")
    .replaceAll("_", " ")
    .toLowerCase();
const thumbs = new Map(pages.map((p) => [key(p.title), p.imageinfo?.[0]?.thumburl]));

/** Re-encodes a cover as WebP (about 5× smaller), dropping the original. */
async function toWebp(name: string, slug: string) {
  execFileSync(
    "ffmpeg",
    ["-loglevel", "error", "-y", "-i", name, "-quality", "82", `${slug}.webp`],
    {
      cwd: OUTPUT,
    },
  );
  await rm(`${OUTPUT}/${name}`);
}

await rm(OUTPUT, { recursive: true, force: true });
await mkdir(OUTPUT, { recursive: true });
let count = 0;
for (const [slug, file] of Object.entries(FILES)) {
  if (!index.games.some((g) => g.slug === slug)) continue;
  const url = thumbs.get(key(file));
  if (!url) {
    console.warn(`Missing on the archives: ${file}`);
    continue;
  }
  const img = await fetch(url, { headers: HEADERS });
  if (!img.ok) throw new Error(`${file}: HTTP ${img.status}`);
  const original = `${slug}.${file.endsWith(".jpg") ? "jpg" : "png"}`;
  await writeFile(`${OUTPUT}/${original}`, Buffer.from(await img.arrayBuffer()));
  await toWebp(original, slug);
  count++;
}
console.log(`${count} covers → ${OUTPUT}`);
