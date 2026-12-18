import { spriteUrl } from "../001-encounter-budget/data";
import { nationalId } from "./official";
import formIds from "./form-artwork.json";
// Showdown form names mapped to PokeAPI pokemon.csv IDs, distinct from National Dex numbers.
const forms: Record<string, number> = formIds;
export function Artwork({ name, className }: { name: string; className: string }) {
  const id = nationalId(name);
  if (!id) return null;
  const exact = forms[name];
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-(.*)/, (_, form: string) => "-" + form.replaceAll("-", ""));
  const fallback = spriteUrl(id);
  const src = exact
    ? spriteUrl(exact)
    : !name.includes("-") ||
        /^(Nidoran-|Aegislash-|Ho-Oh|Porygon-Z|Hakamo-o|Jangmo-o|Kommo-o|Chi-Yu|Chien-Pao|Ting-Lu|Wo-Chien|Maushold-Four)/.test(
          name,
        )
      ? fallback
      : "https://play.pokemonshowdown.com/sprites/gen5/" + slug + ".png";
  return (
    <img
      key={name}
      alt=""
      className={className + " object-contain"}
      src={src}
      onError={(e) => {
        if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
      }}
    />
  );
}
