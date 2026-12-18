import { useUsage } from "./usage-context";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxTrigger,
  ComboboxSearch,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxCollection,
} from "@DailyUI/ui/components/combobox";
import { ChevronDown, Search } from "lucide-react";
import { useId, useState } from "react";
import { PokemonTypeIcon } from "@/components/pokemon-type-icon";
import raw from "./usage.json";
type Counts = Record<string, number>;

const icons: Counts = raw.icons;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function Icon({ label, name }: { label: string; name: string }) {
  if (name === "None") return null;
  if (label === "Item") {
    const n = icons[slug(name)];
    return n === undefined ? null : (
      <span
        aria-hidden
        className="size-6 shrink-0"
        style={{
          backgroundImage: "url(https://play.pokemonshowdown.com/sprites/itemicons-sheet.png)",
          backgroundPosition: `-${(n % 16) * 24}px -${Math.floor(n / 16) * 24}px`,
        }}
      />
    );
  }
  if (label === "Type" || label === "Tera type")
    return name === "Stellar" ? (
      <span className="size-4 shrink-0 rounded-full bg-[conic-gradient(#f472b6,#fde047,#4ade80,#38bdf8,#f472b6)]" />
    ) : (
      <PokemonTypeIcon type={name.toLowerCase()} className="size-4 shrink-0" />
    );
  return null;
}
type Group = { value: string; items: string[] };
type Props = {
  label: string;
  items?: string[];
  groups?: Group[];
  value: string;
  onChange: (v: string) => void;
  compact?: boolean;
  notes?: Record<string, string>;
  pokemon?: string;
};
export function Choice({
  label,
  items = [],
  groups,
  value,
  onChange,
  compact,
  notes,
  pokemon,
}: Props) {
  const id = useId();
  const [sort, order] = useState("Usage");
  const { usage, format, name, month, loading } = useUsage();
  const counts = pokemon ? usage[pokemon]?.[label === "Item" ? "items" : "tera"] : undefined;
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
  const count = (v: string) => counts?.[v === "None" ? "nothing" : slug(v)] ?? 0;
  const list = items.map((x) => x || "None");
  if (pokemon)
    list.sort((a, b) => (sort === "Usage" ? count(b) - count(a) : 0) || a.localeCompare(b));
  const sections = groups ?? [{ value: label, items: list }];
  const searchable = !!groups || items.length > 14;
  return (
    <Combobox<string>
      items={sections}
      value={value || "None"}
      autoHighlight={searchable}
      onValueChange={(v) => {
        if (v !== null) onChange(v === "None" && items.includes("") ? "" : v);
      }}
      filter={(v, q) => slug(v + " " + (notes?.[v] ?? "")).includes(slug(q))}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <ComboboxLabel htmlFor={id} className={compact ? "sr-only" : ""}>
          {label}
        </ComboboxLabel>
        <ComboboxTrigger
          id={id}
          className={
            "flex w-full min-w-0 items-center rounded-md border hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring " +
            (compact
              ? "h-7 gap-0.5 border-transparent bg-muted/40 px-1 text-xs tabular-nums hover:border-border"
              : "h-10 gap-1.5 bg-muted/50 px-3 text-sm")
          }
        >
          <Icon label={label} name={value || "None"} />
          <span className={compact ? "flex-1 text-center" : "truncate"}>{value || "None"}</span>
          <ChevronDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
        </ComboboxTrigger>
      </div>
      <ComboboxContent className={pokemon ? "min-w-[min(19rem,90vw)]" : ""}>
        {searchable && <MenuSearch label={label} />}
        {pokemon && (
          <div className="flex flex-wrap items-center justify-between gap-1 border-b p-2 text-[11px] text-muted-foreground">
            {total ? (
              <>
                <a
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                  href={"https://www.smogon.com/stats/" + month + "/chaos/" + format + "-0.json"}
                >
                  Smogon · {name} · {month}
                </a>
                <div className="flex rounded bg-muted p-0.5">
                  {["Name", "Usage"].map((k) => (
                    <button
                      type="button"
                      className="rounded px-2 py-1 aria-pressed:bg-background aria-pressed:text-foreground"
                      key={k}
                      aria-pressed={sort === k}
                      onClick={() => order(k)}
                    >
                      {k === "Usage" ? "Usage %" : k}
                    </button>
                  ))}
                </div>
              </>
            ) : loading ? (
              "Loading usage…"
            ) : (
              "No usage data · " + name
            )}
          </div>
        )}
        <ComboboxEmpty>No matches</ComboboxEmpty>
        <ComboboxList>
          {(group: Group) => (
            <ComboboxGroup key={group.value} items={group.items}>
              {groups && (
                <ComboboxGroupLabel
                  className={
                    label === "Nature" && group.value.startsWith("+") ? bonusColor : undefined
                  }
                  count={label === "Nature" ? undefined : group.items.length}
                >
                  {group.value}
                </ComboboxGroupLabel>
              )}
              <ComboboxCollection>
                {(v: string) => (
                  <ComboboxItem key={v} value={v}>
                    <Icon label={label} name={v} />
                    <span className="flex-1 truncate">{v}</span>
                    {notes?.[v] && (
                      <span
                        className={
                          "text-xs " + (label === "Nature" ? penaltyColor : "text-muted-foreground")
                        }
                      >
                        {notes[v]}
                      </span>
                    )}
                    {!!total && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {count(v)
                          ? ((count(v) * 100) / total < 0.1
                              ? "<0.1"
                              : ((count(v) * 100) / total).toFixed(1)) + "%"
                          : "—"}
                      </span>
                    )}
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
export function MenuSearch({ label }: { label: string }) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b px-3">
      <Search className="size-4 text-muted-foreground" />
      <ComboboxSearch
        aria-label={"Search " + label}
        placeholder={"Search " + label.toLowerCase() + "…"}
        className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
      />
    </div>
  );
}

export const bonusColor = "text-emerald-700 dark:text-emerald-400";
export const penaltyColor = "text-rose-700 dark:text-rose-400";
