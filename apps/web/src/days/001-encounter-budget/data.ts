import raw from "./pokedata/index.json";

/** Built by `apps/web/scripts/build-pokedata.ts` from PokéAPI's CSV data. */
export interface Game {
  id: number;
  slug: string;
  name: string;
  generation: number;
  /** Ids of the locations where this game has wild encounters. */
  locations: number[];
  /** Size of its National Pokédex (every species it can register); 0 when it has none. */
  national: number;
  /** The game's own Pokédexes (regional, islands, DLC); keys of dexes.json. */
  dexes: number[];
}

export interface Location {
  id: number;
  slug: string;
  name: string;
  region: string | null;
}

export interface Method {
  label: string;
  description: string;
}

/** [pokemon id, method id, min level, max level, chance %] */
export type Encounter = [
  pokemon: number,
  method: number,
  minLevel: number,
  maxLevel: number,
  chance: number,
];

export interface Pokemon {
  /** Display name, with the form for regional/alternate forms: "Rattata (Alola)". */
  name: string;
  species: string;
  /** National Pokédex number. */
  dex: number;
  /** Category, e.g. "Dopey Pokémon". */
  genus: string;
  types: string[];
  /** [ability name, 1 when hidden] */
  abilities: [name: string, hidden: 0 | 1][];
  /** Decimetres. */
  height: number;
  /** Hectograms. */
  weight: number;
  /** Base stats: HP, Attack, Defense, Sp. Atk, Sp. Def, Speed. */
  stats: number[];
  /** Catch rate, 3 (hardest) to 255 (easiest). */
  capture: number;
  /** Eighths female; -1 when genderless. */
  gender: number;
  /** The Pokémon it evolves from, if any. */
  from?: number;
}

interface PokeIndex {
  source: string;
  generatedAt: string;
  games: Game[];
  locations: Location[];
  methods: Record<string, Method>;
  types: string[];
  /** Attacking type → defending type → multiplier, only for multipliers other than ×1. */
  typeChart: Record<string, Record<string, number>>;
  pokemon: Record<string, Pokemon>;
}

const data = raw as unknown as PokeIndex;

export const { games, source, generatedAt } = data;
export const locationsById = new Map(data.locations.map((l) => [l.id, l]));
export const methodOf = (id: number): Method =>
  data.methods[id] ?? { label: `Method ${id}`, description: "" };
export const pokemonInfo = (id: number): Pokemon =>
  data.pokemon[id] ?? {
    name: `#${id}`,
    species: `#${id}`,
    dex: id,
    genus: "",
    types: ["unknown"],
    abilities: [],
  };
export const pokemonName = (id: number) => pokemonInfo(id).name;
export const pokemonType = (id: number) => pokemonInfo(id).types[0];
export const entryUrl = (p: Pokemon) =>
  `https://bulbapedia.bulbagarden.net/wiki/${encodeURIComponent(p.species.replaceAll(" ", "_"))}_(Pok%C3%A9mon)`;

/** How much damage each attacking type deals to a Pokémon with these types (current type chart). */
export function defensiveCoverage(types: string[]) {
  const weak: [type: string, multiplier: number][] = [];
  const resist: [type: string, multiplier: number][] = [];
  const immune: string[] = [];
  for (const attack of data.types) {
    const m = types.reduce((acc, def) => acc * (data.typeChart[attack]?.[def] ?? 1), 1);
    if (m === 0) immune.push(attack);
    else if (m > 1) weak.push([attack, m]);
    else if (m < 1) resist.push([attack, m]);
  }
  weak.sort((a, b) => b[1] - a[1]);
  resist.sort((a, b) => a[1] - b[1]);
  return { weak, resist, immune };
}
const SPRITES = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";
/** Official artwork (475 × 475). */
export const spriteUrl = (id: number) => `${SPRITES}/other/official-artwork/${id}.png`;
/** In-game sprite (96 × 96 pixel art), the previous look. */
/** Official artwork of the shiny colouring. */
export const shinyUrl = (id: number) => `${SPRITES}/other/official-artwork/shiny/${id}.png`;

export const gameSpriteUrl = (id: number) => `${SPRITES}/${id}.png`;

// One JSON chunk per game, only fetched once that game is picked.
const encounterFiles = import.meta.glob<Record<string, Encounter[]>>(
  "./pokedata/encounters/*.json",
  {
    import: "default",
  },
);

export async function loadEncounters(game: Game): Promise<Record<string, Encounter[]>> {
  const load = encounterFiles[`./pokedata/encounters/${game.slug}.json`];
  if (!load) throw new Error(`No encounter data for ${game.name}`);
  return load();
}

export const gamesById = new Map(games.map((g) => [g.id, g]));

/** Every Pokémon with wild encounters, in National Pokédex order (forms after their species). */
export const pokemonList = Object.entries(data.pokemon)
  .map(([id, p]) => ({ ...p, id: Number(id) }))
  .sort((a, b) => a.dex - b.dex || a.id - b.id);
export type PokemonEntry = (typeof pokemonList)[number];

/** pokemon id → game id → ids of the locations where it can be found. */
export type ByPokemon = Record<string, Record<string, number[]>>;

/** Reverse lookup (~200 KB), only fetched once someone searches by Pokémon. */
export const loadByPokemon = () =>
  import("./pokedata/by-pokemon.json").then((m) => m.default as unknown as ByPokemon);

export interface Dex {
  name: string;
  /** [species id (= its default Pokémon id), number in this dex], in dex order. */
  entries: [number, number][];
}

/** Every game's Pokédex, loaded on demand (≈ 55 kB). */
export const loadDexes = () =>
  import("./pokedata/dexes.json").then((m) => m.default as unknown as Record<string, Dex>);

export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    // "Let's" typed on a keyboard must find "Let’s".
    .replace(/[’‘ʼ]/g, "'")
    .toLowerCase();

/** Every word of the query must appear somewhere in the given texts. */
export const matches = (query: string, ...texts: (string | number | null | undefined)[]) => {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const haystack = normalize(texts.filter((t) => t != null).join(" "));
  return words.every((w) => haystack.includes(w));
};

/**
 * PokéAPI has no real odds for some methods (every Let's Go encounter, many gifts,
 * statics and overworld spawns): it lists each Pokémon at 100, meaning "present".
 * A lone 100 is a real certainty (a gift); several 100s side by side are not.
 */
export const oddsKnown = (chances: number[]) =>
  !(chances.length > 1 && chances.every((c) => c === 100));

/** Whether a location's odds for one method are real, given all its encounters. */
export const methodOddsKnown = (encounters: Encounter[], method: number) =>
  oddsKnown(encounters.filter(([, m]) => m === method).map(([, , , , c]) => c));
