import { Choice } from "./choice";
import { Generations } from "@smogon/calc";

const labels: Record<string, string> = {
  atk: "Atk",
  def: "Def",
  spa: "SpA",
  spd: "SpD",
  spe: "Spe",
};
const natures = Array.from(Generations.get(9).natures, (n) => ({
  name: String(n.name),
  plus: n.plus,
  minus: n.minus,
  bonus: !n.plus || !n.minus || n.plus === n.minus ? "Neutral" : "+" + labels[n.plus],
  penalty: !n.plus || !n.minus || n.plus === n.minus ? "" : "−" + labels[n.minus],
}));

const groups = [...Object.values(labels).map((v) => "+" + v), "Neutral"].map((value) => ({
  value,
  items: natures
    .filter((n) => n.bonus === value)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((n) => n.name),
}));
export function NaturePicker({ value, change }: { value: string; change: (name: string) => void }) {
  return (
    <Choice
      label="Nature"
      value={value}
      onChange={change}
      groups={groups}
      notes={Object.fromEntries(natures.map((n) => [n.name, n.penalty]))}
    />
  );
}

export function natureEffect(name: string, stat: string) {
  const nature = natures.find((n) => n.name === name);
  if (!nature || nature.plus === nature.minus) return "";
  return nature.plus === stat ? "+" : nature.minus === stat ? "−" : "";
}
