import { Choice } from "./choice";
import { useMemo } from "react";
import raw from "./abilities.json";
const dex: Record<number, Record<string, Record<string, string>>> = raw;
export function abilityGroups(generation: number, name: string, all: string[]) {
  const slots = dex[generation]?.[name] ?? {};
  const own = [...new Set(Object.values(slots))].filter((a) => all.includes(a));
  return [
    { value: name, items: own },
    { value: "Other abilities", items: all.filter((a) => a && !own.includes(a)) },
  ].filter((g) => g.items.length);
}
export function AbilityPicker({
  name,
  generation,
  all,
  value,
  change,
}: {
  name: string;
  generation: number;
  all: string[];
  value: string;
  change: (v: string) => void;
}) {
  const groups = useMemo(() => abilityGroups(generation, name, all), [generation, name, all]);
  const hidden = dex[generation]?.[name]?.H;
  return (
    <Choice
      label="Ability"
      value={value}
      onChange={change}
      groups={groups}
      notes={hidden ? { [hidden]: "Hidden" } : {}}
    />
  );
}
