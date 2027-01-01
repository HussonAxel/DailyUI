/**
 * Wild spawns of Pokémon Scarlet & Violet (with The Teal Mask and The Indigo Disk),
 * read from Bulbapedia's location pages: PokéAPI has no encounter data for them.
 *
 * Bulbapedia content is licensed CC BY-NC-SA 2.5 (https://bulbapedia.bulbagarden.net):
 * credit it wherever this data is shown, and keep the use non-commercial.
 *
 * Each page lists spawns per biome with {{Catch/entry9}}:
 *   {{Catch/entry9|0187|Hoppip|type1=…|yes|yes|land=yes|2-8|60|all=60|…}}
 *   positional: 1 dex (may carry a form, "0194-Paldea"), 2 name, 3 in Scarlet, 4 in Violet,
 *   5 level or range, 6 spawn weight. `all=` or `morning=`/`day=`/`evening=`/`night=`
 *   override the weight; `form=` names the form.
 * Biome dividers: {{Catch/div/9|P}} (codes below). Special encounters
 * ({{Catch/entry9/special}}: statics, gifts) are left out.
 */

const API = "https://bulbapedia.bulbagarden.net/w/api.php";
// Generic client name: no personal details in requests.
const HEADERS = { "User-Agent": "DailyUI-pokedata-builder/0.1 (non-commercial)" };

export const BIOMES: Record<string, string> = {
  P: "Prairie",
  Fo: "Forest",
  T: "Town",
  D: "Desert",
  Mo: "Mountain",
  Sn: "Snowfield",
  Sw: "Swamp",
  L: "Lake",
  Ri: "Riverside",
  Oc: "Ocean",
  U: "Underground",
  Ro: "Rocky Area",
  Ca: "Cave",
  Be: "Beach",
  Fl: "Flower",
  Ba: "Bamboo Forest",
  W: "Wasteland",
  V: "Volcano",
  Mi: "Mine",
  Ol: "Olive",
  Ru: "Ruins",
  Cw: "Cave Water",
  Cs: "Chargestone",
};

export interface Spawn {
  /** Page title, e.g. "South Province (Area One)". */
  location: string;
  /** "Paldea", "Kitakami" or "Unova" (Blueberry Academy's Terarium). */
  region: string;
  /** Biome code, a key of BIOMES. */
  biome: string;
  dex: number;
  /** Form text, e.g. "Paldean Form", "Paldea" or "Combat Breed"; "" for the default form. */
  form: string;
  scarlet: boolean;
  violet: boolean;
  min: number;
  max: number;
  /** Relative spawn weight, averaged over the four times of day. */
  weight: number;
}

async function api(params: Record<string, string>) {
  const res = await fetch(API, {
    method: "POST",
    headers: { ...HEADERS, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ format: "json", formatversion: "2", ...params }),
  });
  if (!res.ok) throw new Error(`Bulbapedia: HTTP ${res.status}`);
  return res.json();
}

/** Splits a template call's inner text on top-level pipes (ignores nested {{…}} and [[…]]). */
function splitParams(inner: string) {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < inner.length; i++) {
    const two = inner.slice(i, i + 2);
    if (two === "{{" || two === "[[") {
      depth++;
      cur += two;
      i++;
    } else if ((two === "}}" || two === "]]") && depth > 0) {
      depth--;
      cur += two;
      i++;
    } else if (inner[i] === "|" && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += inner[i];
  }
  parts.push(cur);
  return parts.map((p) => p.trim());
}

/** Every template call `{{name|…}}` in `text`, in order, with its parameters. */
function* templates(text: string) {
  const re = /\{\{(Catch\/entry9|Catch\/div\/9)\|/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    let depth = 1;
    let i = m.index + 2;
    while (i < text.length && depth > 0) {
      if (text.startsWith("{{", i)) (depth++, (i += 2));
      else if (text.startsWith("}}", i)) (depth--, (i += 2));
      else i++;
    }
    const inner = text.slice(m.index + 2, i - 2);
    const [name, ...rest] = splitParams(inner);
    const positional: string[] = [];
    const named: Record<string, string> = {};
    for (const p of rest) {
      const eq = /^([a-z0-9]+)\s*=(.*)$/i.exec(p);
      if (eq) named[eq[1].toLowerCase()] = eq[2].trim();
      else positional.push(p);
    }
    yield { name, positional, named };
    re.lastIndex = i;
  }
}

const num = (s: string | undefined) => {
  const n = Number.parseFloat((s ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : undefined;
};

/** Drop wiki/HTML tags, repeating so nested fragments cannot rebuild a tag. */
function stripMarkup(value: string): string {
  let previous: string;
  let current = value;
  do {
    previous = current;
    current = current.replace(/<[^>]*>/g, "");
  } while (current !== previous);
  return current.replace(/[<>]/g, "");
}

function parsePage(location: string, text: string): Spawn[] {
  const region = /\|\s*region\s*=\s*([^\n|}]+)/.exec(text)?.[1].trim() ?? "Paldea";
  const out: Spawn[] = [];
  let biome = "";
  for (const { name, positional: p, named } of templates(text)) {
    if (name === "Catch/div/9") {
      biome = p[0] ?? "";
      continue;
    }
    if (!BIOMES[biome]) continue;
    const [dexText = "", , s = "no", v = "no", levels = "", weightText] = p;
    const dex = Number.parseInt(dexText, 10);
    if (!Number.isFinite(dex)) continue;
    const [min, max = min] = stripMarkup(levels)
      .split(/[-–]/)
      .map((x) => num(x))
      .filter((x): x is number => x !== undefined);
    if (min === undefined) continue;
    const base = num(weightText);
    const weight =
      named.all !== undefined
        ? (num(named.all) ?? 0)
        : ["morning", "day", "evening", "night"]
            .map((t) => num(named[t]) ?? base ?? 0)
            .reduce((a, b) => a + b, 0) / 4;
    if (weight <= 0) continue;
    out.push({
      location,
      region,
      biome,
      dex,
      form: named.form ?? dexText.split("-").slice(1).join(" "),
      scarlet: s.toLowerCase() === "yes",
      violet: v.toLowerCase() === "yes",
      min,
      max,
      weight,
    });
  }
  return out;
}

/** All wild spawns of every Scarlet & Violet location page on Bulbapedia. */
export async function loadScarletVioletSpawns(): Promise<Spawn[]> {
  const titles: string[] = [];
  let cont: Record<string, string> = {};
  do {
    const data = await api({
      action: "query",
      list: "embeddedin",
      eititle: "Template:Catch/entry9",
      einamespace: "0",
      eilimit: "500",
      ...cont,
    });
    titles.push(...data.query.embeddedin.map((p: { title: string }) => p.title));
    cont = data.continue ?? {};
  } while (cont.eicontinue);

  const spawns: Spawn[] = [];
  for (let i = 0; i < titles.length; i += 50) {
    const data = await api({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      titles: titles.slice(i, i + 50).join("|"),
    });
    for (const page of data.query.pages)
      if (page.revisions)
        spawns.push(...parsePage(page.title, page.revisions[0].slots.main.content));
  }
  return spawns;
}
