export const formats: Record<string, string> = {
  OU: "gen9ou",
  Ubers: "gen9ubers",
  UU: "gen9uu",
  RU: "gen9ru",
  NU: "gen9nu",
  PU: "gen9pu",
  ZU: "gen9zu",
  LC: "gen9lc",
  Monotype: "gen9monotype",
  "1v1": "gen91v1",
  "Almost Any Ability": "gen9almostanyability",
  "Anything Goes": "gen9anythinggoes",
  CAP: "gen9cap",
  "National Dex": "gen9nationaldex",
  "National Dex UU": "gen9nationaldexuu",
  "National Dex Ubers": "gen9nationaldexubers",
  "National Dex Monotype": "gen9nationaldexmonotype",
  "Doubles OU": "gen9doublesou",
  "National Dex Doubles": "gen9nationaldexdoubles",
  "VGC 2025 Reg I": "",
  "BSS Reg I": "",
  "Ubers UU": "",
  "National Dex RU": "",
  NFE: "",
};
const prefixes = Object.keys(formats).sort((a, b) => b.length - a.length);
export const setFormat = (title: string) => prefixes.find((f) => title.startsWith(f + " "));
export const isDoubles = (format: string) => format.includes("Doubles") || format.startsWith("VGC");
export type Counts = Record<string, number>;
export type Usage = Record<string, { items: Counts; tera: Counts; rate: number }>;
