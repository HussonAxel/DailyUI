import { useUsage } from "./usage-context";
import { setFormat } from "./formats";
import { MenuSearch } from "./choice";
import { ChevronDown } from "lucide-react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxTrigger,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  useComboboxFilteredItems,
} from "@DailyUI/ui/components/combobox";
import { useVirtualizer, type Virtualizer } from "@tanstack/react-virtual";
import { useMemo, useId, useLayoutEffect, useRef, useState } from "react";
import { Generations } from "@smogon/calc";
import { Artwork } from "./artwork";
import { nationalId } from "./official";
// https://github.com/smogon/damage-calc/blob/master/src/js/data/sets/gen9.js
// Refresh from the repository root with pnpm --filter web run update:sets
// Standard EV limit only. Stat keys converted to @smogon/calc names.
import data from "./sets.json";
type Spread = Partial<Record<"hp" | "atk" | "def" | "spa" | "spd" | "spe", number>>;
type Preset = {
  nature?: string;
  ability?: string;
  item?: string;
  level?: number;
  teraType?: string;
  ivs: Spread;
  evs: Spread;
  moves: string[];
};
const dex: Record<string, Record<string, Preset>> = data;
type Generation = ReturnType<typeof Generations.get>["num"];
type Row = { name: string; title: string; count?: number; set?: Preset };
function buildRows(generation: Generation, format: string): Row[] {
  return Array.from(Generations.get(generation).species, (p) => String(p.name))
    .filter(nationalId)
    .sort()
    .flatMap((name) => {
      const entries = Object.entries(generation === 9 ? (dex[name] ?? {}) : {}).filter(
        ([title]) => format === "All formats" || setFormat(title) === format,
      );
      return [
        ...entries.map(([title, set]) => ({ name, title, set, count: entries.length })),
        { name, title: "Blank Set", count: entries.length },
      ];
    });
}
function percent(rate: number) {
  return (rate > 0 && rate < 0.0001 ? "<0.01" : (rate * 100).toFixed(2)) + "%";
}
const describe = (r: Row) => (r.title ? r.name + " · " + r.title : r.name);
type ListRef = React.RefObject<Virtualizer<HTMLDivElement, Element> | null>;
function Options({
  generation,
  el,
  refList,
  current,
}: {
  generation: Generation;
  el: HTMLDivElement | null;
  refList: ListRef;
  current: Row;
}) {
  const { usage, name: format, month } = useUsage();
  const items = useComboboxFilteredItems<Row>();
  const first = (i: number) => items[i]?.name !== items[i - 1]?.name;
  const list = useVirtualizer({
    count: items.length,
    getScrollElement: () => el,
    estimateSize: (i) => (first(i) ? 76 : 38),
    overscan: 6,
  });
  refList.current = list;
  useLayoutEffect(() => {
    list.measure();
    // The species header belongs to its first row, regardless of the selected set.
    const index = items.findIndex((x) => x.name === current.name);
    if (el && items.length) list.scrollToIndex(Math.max(0, index), { align: "start" });
  }, [el, items, current.name, current.title, list]);
  return (
    <div className="relative w-full" style={{ height: list.getTotalSize() }}>
      {list.getVirtualItems().map((v) => {
        const row = items[v.index];
        return (
          <div
            className="absolute inset-x-0 top-0"
            key={describe(row)}
            style={{ transform: "translateY(" + v.start + "px)" }}
          >
            {first(v.index) && (
              <div className="flex h-[38px] items-center gap-2 border-y bg-muted pl-2 pr-4 text-xs font-semibold">
                <Artwork name={row.name} className="size-7" />
                {row.name}
                <span className="ml-auto font-normal text-muted-foreground">
                  {usage[row.name] && (
                    <span
                      className="mr-2 font-medium tabular-nums text-foreground"
                      title={format + " · " + month + " · Pokémon usage"}
                    >
                      {percent(usage[row.name].rate)}
                    </span>
                  )}
                  {generation === 9 ? row.count + (row.count === 1 ? " set" : " sets") : ""}
                </span>
              </div>
            )}
            <ComboboxItem
              className="h-[38px]"
              index={v.index}
              value={row}
              aria-label={describe(row)}
              title={describe(row)}
            >
              <span className="truncate">{row.title}</span>
            </ComboboxItem>
          </div>
        );
      })}
    </div>
  );
}
export function SetPicker({
  generation,
  name,
  title,
  label,
  choose,
}: {
  name: string;
  title: string;
  label: string;
  generation: Generation;
  choose: (row: Row) => void;
}) {
  const { name: format, month } = useUsage();
  const rows = useMemo(() => buildRows(generation, format), [generation, format]);
  const id = useId(),
    [el, setEl] = useState<HTMLDivElement | null>(null);
  const refList = useRef<Virtualizer<HTMLDivElement, Element> | null>(null);
  const current = { name, title };
  return (
    <Combobox<Row>
      virtualized
      autoHighlight
      items={rows}
      value={current}
      itemToStringLabel={describe}
      isItemEqualToValue={(x, y) => x.name === y.name && x.title === y.title}
      filter={(x, q) =>
        q
          .toLowerCase()
          .trim()
          .split(/\s+/)
          .every((word) => describe(x).toLowerCase().includes(word))
      }
      onItemHighlighted={(_, d) => {
        if (d.reason === "keyboard") refList.current?.scrollToIndex(d.index);
      }}
      onValueChange={(x) => {
        if (x) choose(x);
      }}
    >
      <div className="flex flex-col gap-1">
        <ComboboxLabel htmlFor={id}>{label}</ComboboxLabel>
        <ComboboxTrigger
          id={id}
          className="flex h-10 w-full min-w-0 items-center gap-1.5 rounded-sm border bg-muted/50 px-3 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="truncate">{describe(current)}</span>
          <ChevronDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
        </ComboboxTrigger>
      </div>
      <ComboboxContent>
        <MenuSearch label={generation === 9 ? "Pokémon or Smogon set" : "Pokémon"} />
        {generation === 9 && (
          <div className="border-b px-3 py-1.5 text-xs text-muted-foreground">
            {format} · {month ? "Pokémon usage · " + month : "Sets only"}
          </div>
        )}
        <ComboboxEmpty>No matching set</ComboboxEmpty>
        <ComboboxList ref={setEl}>
          <Options generation={generation} el={el} refList={refList} current={current} />
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
