/**
 * Builds a small, static Pokémon dataset from PokéAPI's CSV source data:
 * games, the locations (routes, caves, cities…) where each game has wild
 * encounters, and which Pokémon live there.
 *
 *   node apps/web/scripts/build-pokedata.ts
 *
 * Source: https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv
 *   Scarlet & Violet spawns: Bulbapedia location pages (CC BY-NC-SA 2.5), see bulbapedia-sv.ts.
 *   Their "methods" are biomes; chances are spawn weights scaled to 100 per biome.
 * Output: apps/web/src/days/001-encounter-budget/pokedata/
 *   index.json              games (with their location ids), locations, methods, type chart,
 *                           Pokémon (name, dex number, category, types, abilities,
 *                           size, base stats, capture rate, gender ratio)
 *   encounters/<game>.json  location id → [pokemon id, method id, min level, max level, chance %]
 *   by-pokemon.json         pokemon id → game id → location ids (reverse lookup)
 *   dexes.json              pokédex id → { name, entries: [species id, number in that dex][] }
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { BIOMES, loadScarletVioletSpawns } from "./bulbapedia-sv.ts";

const SOURCE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv";
const OUTPUT = fileURLToPath(
  new URL("../src/days/001-encounter-budget/pokedata/", import.meta.url),
);
const ENGLISH = 9;

type Row = Record<string, string>;

/** Minimal RFC 4180 parser (PokéAPI quotes names that contain commas). */
function parseCsv(text: string): Row[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  const [header, ...body] = rows.filter((r) => r.length > 1 || r[0]);
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

async function load(name: string): Promise<Row[]> {
  const res = await fetch(`${SOURCE}/${name}.csv`);
  if (!res.ok) throw new Error(`${name}.csv: HTTP ${res.status}`);
  return parseCsv(await res.text());
}

const titleCase = (slug: string) =>
  slug
    .split("-")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

const englishNames = (rows: Row[], idKey: string) =>
  new Map(
    rows
      .filter((r) => Number(r.local_language_id) === ENGLISH)
      .map((r) => [Number(r[idKey]), r.name]),
  );

/** National Pokédex size per generation, for the games that have one. */
const NATIONAL_DEX_BY_GENERATION: Record<number, number> = {
  1: 151,
  2: 251,
  3: 386,
  4: 493,
  5: 649,
  6: 721,
  7: 807,
};
/** Exceptions by version group: no National Pokédex, or a remake's own. */
const NATIONAL_DEX: Record<string, number> = {
  colosseum: 0,
  xd: 0,
  "lets-go-pikachu-lets-go-eevee": 0,
  "brilliant-diamond-shining-pearl": 493,
};

type Table = Map<number, Map<number, Map<string, [number, number, number]>>>;

/** Method ids for Scarlet & Violet biomes, clear of PokéAPI's encounter methods. */
const BIOME_METHOD = 1000;
/** Location ids for Bulbapedia places PokéAPI doesn't list. */
const EXTRA_LOCATION = 100_000;

const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Adds Scarlet and Violet to `table` from Bulbapedia, as games 40 and 41 (PokéAPI's
 * version ids). Locations match PokéAPI's by name; the others get new ids.
 * Exclusives come for free: each spawn says whether it's in Scarlet, Violet or both.
 */
async function addScarletViolet(csv: Record<string, Row[]>, table: Table) {
  const spawns = await loadScarletVioletSpawns();
  const SCARLET = 40;
  const VIOLET = 41;

  // Bulbapedia title → PokéAPI location ("South Province (Area One)" → paldea-south-province-area-one).
  const bySlug = new Map(csv.locations.map((l) => [l.identifier, l]));
  const slug = (title: string) =>
    decode(title)
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const extra = new Map<string, { id: number; slug: string; name: string; region: string }>();
  const regionName = (r: string) => (r === "Unova" ? "Blueberry Academy" : r);
  // PokéAPI files Kitakami and the Terarium under Paldea: keep Bulbapedia's region instead.
  const regionOf = new Map<number, string>();
  const locationId = (title: string, region: string) => {
    const s = slug(title);
    const known = bySlug.get(s) ?? bySlug.get(`paldea-${s}`) ?? bySlug.get(`kitakami-${s}`);
    if (known) {
      regionOf.set(Number(known.id), regionName(region));
      return Number(known.id);
    }
    if (!extra.has(s))
      extra.set(s, {
        id: EXTRA_LOCATION + extra.size,
        slug: s,
        name: decode(title),
        region: regionName(region),
      });
    return extra.get(s)!.id;
  };

  // Dex number + form text → PokéAPI pokemon id ("0194", "Paldean Form" → wooper-paldea).
  const forms = new Map<number, { id: number; suffix: string }[]>();
  for (const p of csv.pokemon) {
    if (p.is_default === "1" || /gmax|mega|totem|cap|starter|cosplay/.test(p.identifier)) continue;
    const base = csv.pokemon.find((q) => q.species_id === p.species_id && q.is_default === "1");
    if (!base) continue;
    const list = forms.get(Number(p.species_id)) ?? [];
    list.push({ id: Number(p.id), suffix: compact(p.identifier.slice(base.identifier.length)) });
    forms.set(Number(p.species_id), list);
  }
  const unmatched = new Set<string>();
  const pokemonId = (dex: number, form: string) => {
    if (!form) return dex;
    const f = compact(
      decode(form)
        .toLowerCase()
        .replace(/alolan?/, "alola")
        .replace(/galarian/, "galar")
        .replace(/hisuian/, "hisui")
        .replace(/paldean/, "paldea")
        .replace(/\b(form|style)\b/g, ""),
    );
    const candidates = forms.get(dex) ?? [];
    const hit =
      candidates.find((c) => c.suffix === f) ??
      candidates
        .filter((c) => c.suffix.includes(f))
        .sort((a, b) => a.suffix.length - b.suffix.length)[0] ??
      candidates
        .filter((c) => f.includes(c.suffix))
        .sort((a, b) => b.suffix.length - a.suffix.length)[0];
    if (!hit && candidates.length) unmatched.add(`${dex} ${decode(form)}`);
    return hit?.id ?? dex;
  };

  // Per game, location and biome: weights (highest per Pokémon when listed twice), widest levels.
  type Entry = { min: number; max: number; weight: number };
  const grouped = new Map<string, Map<number, Entry>>();
  for (const s of spawns) {
    const location = locationId(s.location, s.region);
    const pokemon = pokemonId(s.dex, s.form);
    const method = BIOME_METHOD + Object.keys(BIOMES).indexOf(s.biome);
    for (const [game, inGame] of [
      [SCARLET, s.scarlet],
      [VIOLET, s.violet],
    ] as const) {
      if (!inGame) continue;
      const key = `${game}:${location}:${method}`;
      const byPokemon = grouped.get(key) ?? grouped.set(key, new Map()).get(key)!;
      const prev = byPokemon.get(pokemon);
      byPokemon.set(pokemon, {
        min: Math.min(prev?.min ?? s.min, s.min),
        max: Math.max(prev?.max ?? s.max, s.max),
        weight: Math.max(prev?.weight ?? 0, s.weight),
      });
    }
  }

  // Weights → whole percentages that add up to 100 (largest remainder, at least 1).
  for (const [key, byPokemon] of grouped) {
    const [game, location, method] = key.split(":").map(Number);
    const entries = [...byPokemon];
    const total = entries.reduce((a, [, e]) => a + e.weight, 0);
    const exact = entries.map(([, e]) => (e.weight / total) * 100);
    const pct = exact.map((x) => Math.max(1, Math.floor(x)));
    let left = 100 - pct.reduce((a, b) => a + b, 0);
    const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; left > 0 && order.length; k = (k + 1) % order.length, left--)
      pct[order[k][1]]++;
    const byLocation = table.get(game) ?? table.set(game, new Map()).get(game)!;
    const row = byLocation.get(location) ?? byLocation.set(location, new Map()).get(location)!;
    entries.forEach(([pokemon, e], i) => row.set(`${pokemon}:${method}`, [e.min, e.max, pct[i]]));
  }

  if (unmatched.size) console.warn(`Forms kept as default: ${[...unmatched].join(", ")}`);
  return {
    regionOf,
    locations: [...extra.values()],
    methods: Object.entries(BIOMES).map(([, label], i) => [
      String(BIOME_METHOD + i),
      {
        label,
        description: `Spawns in the ${label.toLowerCase()} biome. Shares come from Bulbapedia's spawn weights; actual odds also depend on time, weather and the spot`,
      },
    ]) as [string, { label: string; description: string }][],
  };
}

async function main() {
  const files = [
    "versions",
    "version_names",
    "version_groups",
    "regions",
    "region_names",
    "locations",
    "location_names",
    "location_areas",
    "encounters",
    "encounter_slots",
    "encounter_methods",
    "encounter_method_prose",
    "pokemon",
    "pokemon_species",
    "pokemon_species_names",
    "pokemon_stats",
    "pokemon_types",
    "pokemon_abilities",
    "ability_names",
    "types",
    "type_efficacy",
    "pokedexes",
    "pokedex_prose",
    "pokedex_version_groups",
    "pokemon_dex_numbers",
  ] as const;
  const csv = Object.fromEntries(
    await Promise.all(files.map(async (f) => [f, await load(f)] as const)),
  ) as Record<(typeof files)[number], Row[]>;

  const versionNames = englishNames(csv.version_names, "version_id");
  const regionNames = englishNames(csv.region_names, "region_id");
  const locationNames = englishNames(csv.location_names, "location_id");
  const speciesNames = englishNames(csv.pokemon_species_names, "pokemon_species_id");
  const groups = new Map(csv.version_groups.map((g) => [Number(g.id), g]));
  const regions = new Map(
    csv.regions.map((r) => [
      Number(r.id),
      regionNames.get(Number(r.id)) ?? titleCase(r.identifier),
    ]),
  );
  const areaToLocation = new Map(
    csv.location_areas.map((a) => [Number(a.id), Number(a.location_id)]),
  );
  const slots = new Map(csv.encounter_slots.map((s) => [Number(s.id), s]));

  // Pokémon forms (e.g. "rattata-alola") get the species name plus their form.
  const pokemonNames = new Map(
    csv.pokemon.map((p) => {
      const species = speciesNames.get(Number(p.species_id)) ?? titleCase(p.identifier);
      const base = csv.pokemon.find((q) => q.species_id === p.species_id && q.is_default === "1");
      const form = base && base.id !== p.id ? p.identifier.replace(`${base.identifier}-`, "") : "";
      return [Number(p.id), form ? `${species} (${titleCase(form)})` : species];
    }),
  );

  // 1. Per area: the same Pokémon often fills several slots, so sum their odds.
  //    "version:area:pokemon:method" → [min level, max level, chance %]
  const perArea = new Map<string, [number, number, number]>();
  for (const e of csv.encounters) {
    const slot = slots.get(Number(e.encounter_slot_id));
    if (!slot) continue;
    const key = `${e.version_id}:${e.location_area_id}:${e.pokemon_id}:${slot.encounter_method_id}`;
    const [min, max, chance] = perArea.get(key) ?? [Infinity, 0, 0];
    perArea.set(key, [
      Math.min(min, Number(e.min_level)),
      Math.max(max, Number(e.max_level)),
      chance + (Number(slot.rarity) || 0),
    ]);
  }

  // 2. Per location (a location can have several areas, e.g. cave floors):
  //    widest level range, best odds. version → location → "pokemon:method" → entry
  const table = new Map<number, Map<number, Map<string, [number, number, number]>>>();
  for (const [key, [min, max, chance]] of perArea) {
    const [version, area, pokemon, method] = key.split(":").map(Number);
    const location = areaToLocation.get(area);
    if (location === undefined) continue;
    const byLocation = table.get(version) ?? table.set(version, new Map()).get(version)!;
    const byPokemon =
      byLocation.get(location) ?? byLocation.set(location, new Map()).get(location)!;
    const prev = byPokemon.get(`${pokemon}:${method}`) ?? [Infinity, 0, 0];
    byPokemon.set(`${pokemon}:${method}`, [
      Math.min(prev[0], min),
      Math.max(prev[1], max),
      Math.min(100, Math.max(prev[2], chance)),
    ]);
  }

  // 3. Scarlet & Violet: PokéAPI has no encounters, Bulbapedia has spawn weights per biome.
  const sv = await addScarletViolet(csv, table);

  const games = csv.versions
    .filter((v) => table.has(Number(v.id)))
    .map((v) => {
      const group = groups.get(Number(v.version_group_id))!;
      const name = versionNames.get(Number(v.id)) ?? titleCase(v.identifier);
      return {
        id: Number(v.id),
        slug: v.identifier,
        // The Japanese Red/Green/Blue share their English names with the international releases.
        name: group.identifier.endsWith("-japan") ? `${name} (Japan)` : name,
        generation: Number(group.generation_id),
        order: Number(group.order),
        locations: [...table.get(Number(v.id))!.keys()].sort((a, b) => a - b),
        /**
         * Size of the game's National Pokédex: every species it can register (a living dex),
         * by trade or transfer if not in the wild. 0 when it has none (Let's Go, Sword &
         * Shield, Scarlet & Violet, Colosseum, XD), its own dexes being the full list.
         */
        national:
          NATIONAL_DEX[group.identifier] ??
          NATIONAL_DEX_BY_GENERATION[Number(group.generation_id)] ??
          0,
        /** The game's own Pokédexes (regional, islands, DLC), in game order. */
        dexes: csv.pokedex_version_groups
          .filter((d) => d.version_group_id === v.version_group_id)
          .map((d) => Number(d.pokedex_id))
          .sort((a, b) => a - b),
      };
    })
    .sort((a, b) => a.order - b.order || a.id - b.id)
    .map(({ order: _order, ...g }) => g);

  const usedLocations = new Set([...table.values()].flatMap((m) => [...m.keys()]));
  const locations = csv.locations
    .filter((l) => usedLocations.has(Number(l.id)))
    .map((l) => ({
      id: Number(l.id),
      slug: l.identifier,
      name: locationNames.get(Number(l.id)) ?? titleCase(l.identifier),
      region: sv.regionOf.get(Number(l.id)) ?? regions.get(Number(l.region_id)) ?? null,
    }));
  locations.push(...sv.locations.filter((l) => usedLocations.has(l.id)));

  const usedPokemon = new Set<number>();
  const encounters = new Map<string, Record<string, [number, number, number, number, number][]>>();
  for (const game of games) {
    const out: Record<string, [number, number, number, number, number][]> = {};
    for (const [location, byPokemon] of table.get(game.id)!) {
      out[location] = [...byPokemon]
        .map(([key, [min, max, chance]]) => {
          const [pokemon, method] = key.split(":").map(Number);
          usedPokemon.add(pokemon);
          return [pokemon, method, min, max, chance] as [number, number, number, number, number];
        })
        .sort((a, b) => a[1] - b[1] || b[4] - a[4] || a[0] - b[0]);
    }
    encounters.set(game.slug, out);
  }

  const typeNames = new Map(csv.types.map((t) => [Number(t.id), t.identifier]));
  const pokemonTypes = new Map<number, string[]>();
  for (const t of [...csv.pokemon_types].sort((a, b) => Number(a.slot) - Number(b.slot))) {
    const id = Number(t.pokemon_id);
    pokemonTypes.set(id, [...(pokemonTypes.get(id) ?? []), typeNames.get(Number(t.type_id))!]);
  }
  const abilityNames = englishNames(csv.ability_names, "ability_id");
  const pokemonAbilities = new Map<number, [name: string, hidden: 0 | 1][]>();
  for (const a of [...csv.pokemon_abilities].sort((x, y) => Number(x.slot) - Number(y.slot))) {
    const id = Number(a.pokemon_id);
    const name = abilityNames.get(Number(a.ability_id)) ?? `#${a.ability_id}`;
    pokemonAbilities.set(id, [
      ...(pokemonAbilities.get(id) ?? []),
      [name, a.is_hidden === "1" ? 1 : 0],
    ]);
  }
  const genera = new Map(
    csv.pokemon_species_names
      .filter((r) => Number(r.local_language_id) === ENGLISH)
      .map((r) => [Number(r.pokemon_species_id), r.genus]),
  );
  const speciesOf = new Map(csv.pokemon.map((p) => [Number(p.id), Number(p.species_id)]));
  const pokemonRows = new Map(csv.pokemon.map((p) => [Number(p.id), p]));
  const speciesRows = new Map(csv.pokemon_species.map((s) => [Number(s.id), s]));
  // Base stats in game order: HP, Attack, Defense, Sp. Atk, Sp. Def, Speed (stat ids 1–6).
  const baseStats = new Map<number, number[]>();
  for (const st of csv.pokemon_stats) {
    const statId = Number(st.stat_id);
    if (statId < 1 || statId > 6) continue;
    const stats = baseStats.get(Number(st.pokemon_id)) ?? [0, 0, 0, 0, 0, 0];
    stats[statId - 1] = Number(st.base_stat);
    baseStats.set(Number(st.pokemon_id), stats);
  }

  // Current (generation 9) type chart, standard types only: attacker → defender → multiplier.
  const standardTypes = new Set(
    csv.types.filter((t) => Number(t.id) <= 18).map((t) => Number(t.id)),
  );
  const typeChart: Record<string, Record<string, number>> = {};
  for (const e of csv.type_efficacy) {
    const [atk, def, factor] = [
      Number(e.damage_type_id),
      Number(e.target_type_id),
      Number(e.damage_factor),
    ];
    if (!standardTypes.has(atk) || !standardTypes.has(def) || factor === 100) continue;
    (typeChart[typeNames.get(atk)!] ??= {})[typeNames.get(def)!] = factor / 100;
  }

  const methodProse = englishNames(csv.encounter_method_prose, "encounter_method_id");
  const shortLabels: Record<string, string> = {
    walk: "Walking",
    sos: "SOS Battle",
    "npc-trade": "NPC Trade",
    pokeflute: "Poké Flute",
  };
  const index = {
    source: "PokéAPI (https://pokeapi.co), CSV data",
    generatedAt: new Date().toISOString().slice(0, 10),
    games,
    locations,
    methods: Object.fromEntries([
      ...csv.encounter_methods.map((m) => [
        m.id,
        {
          label: shortLabels[m.identifier] ?? titleCase(m.identifier),
          description: methodProse.get(Number(m.id)) ?? "",
        },
      ]),
      ...sv.methods,
    ]),
    types: [...standardTypes].map((id) => typeNames.get(id)!),
    /** attacking type → defending type → multiplier (only the ones that aren't ×1) */
    typeChart,
    // Every species (default form), met in the wild or not, plus the forms met in the wild.
    pokemon: Object.fromEntries(
      [
        ...new Set([
          ...csv.pokemon.filter((p) => p.is_default === "1").map((p) => Number(p.id)),
          ...usedPokemon,
        ]),
      ]
        .sort((a, b) => a - b)
        .map((id) => {
          const species = speciesOf.get(id) ?? id;
          return [
            id,
            {
              name: pokemonNames.get(id) ?? `#${id}`,
              species: speciesNames.get(species) ?? `#${species}`,
              dex: species,
              genus: genera.get(species) ?? "",
              types: pokemonTypes.get(id) ?? ["unknown"],
              abilities: pokemonAbilities.get(id) ?? [],
              /** decimetres */
              height: Number(pokemonRows.get(id)?.height ?? 0),
              /** hectograms */
              weight: Number(pokemonRows.get(id)?.weight ?? 0),
              stats: baseStats.get(id) ?? [0, 0, 0, 0, 0, 0],
              /** 3 (hardest) to 255 (easiest) */
              capture: Number(speciesRows.get(species)?.capture_rate ?? 0),
              /** Eighths female, -1 when genderless */
              gender: Number(speciesRows.get(species)?.gender_rate ?? -1),
              /** Pokémon it evolves from (its species' default form), if any */
              ...(speciesRows.get(species)?.evolves_from_species_id
                ? { from: Number(speciesRows.get(species)!.evolves_from_species_id) }
                : {}),
            },
          ];
        }),
    ),
  };

  // Only clear the per-game chunks: removing the whole folder makes dev servers stop watching it.
  await rm(`${OUTPUT}encounters`, { recursive: true, force: true });
  await mkdir(`${OUTPUT}encounters`, { recursive: true });
  await writeFile(`${OUTPUT}index.json`, `${JSON.stringify(index)}\n`);

  // Reverse lookup: where (game, location) each Pokémon can be found.
  const byPokemon: Record<number, Record<number, number[]>> = {};
  for (const game of games) {
    for (const [location, rows] of Object.entries(encounters.get(game.slug)!)) {
      for (const [pokemon] of rows) {
        const ids = ((byPokemon[pokemon] ??= {})[game.id] ??= []);
        // One row per encounter method: list each location once.
        if (!ids.includes(Number(location))) ids.push(Number(location));
      }
    }
  }
  for (const perGame of Object.values(byPokemon))
    for (const ids of Object.values(perGame)) ids.sort((a, b) => a - b);
  await writeFile(`${OUTPUT}by-pokemon.json`, `${JSON.stringify(byPokemon)}\n`);

  // The games' own Pokédexes, with their in-game numbering.
  const usedDexes = new Set(games.flatMap((g) => g.dexes));
  const dexNames = englishNames(csv.pokedex_prose, "pokedex_id");
  const dexes: Record<string, { name: string; entries: [number, number][] }> = {};
  for (const id of [...usedDexes].sort((a, b) => a - b)) {
    const identifier = csv.pokedexes.find((d) => Number(d.id) === id)?.identifier ?? String(id);
    dexes[id] = {
      name: (dexNames.get(id) ?? titleCase(identifier)).replace(
        /^Original |^Updated |^Extended /,
        "",
      ),
      entries: csv.pokemon_dex_numbers
        .filter((r) => Number(r.pokedex_id) === id)
        .map((r): [number, number] => [Number(r.species_id), Number(r.pokedex_number)])
        .sort((a, b) => a[1] - b[1]),
    };
  }
  await writeFile(`${OUTPUT}dexes.json`, `${JSON.stringify(dexes)}\n`);
  for (const [slug, data] of encounters) {
    await writeFile(`${OUTPUT}encounters/${slug}.json`, `${JSON.stringify(data)}\n`);
  }
  console.log(
    `${games.length} games, ${locations.length} locations, ${Object.keys(index.pokemon).length} Pokémon (${usedPokemon.size} in the wild) → ${OUTPUT}`,
  );
}

await main();
