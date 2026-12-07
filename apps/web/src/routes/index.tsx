import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@DailyUI/ui/components/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@DailyUI/ui/components/input-group";
import { Link, createFileRoute } from "@tanstack/react-router";
import { SearchIcon, SearchXIcon, XIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import { days, formatDay, searchDays } from "@/days/registry";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { q?: string } => ({
    q: typeof search.q === "string" && search.q ? search.q : undefined,
  }),
  head: () => ({ meta: [{ title: "Glossary · DailyUI" }] }),
  component: GlossaryComponent,
});

function GlossaryComponent() {
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const results = searchDays(q);

  const setQuery = (value: string) =>
    navigate({ search: { q: value || undefined }, replace: true, resetScroll: false });

  // "/" focuses the search, like on most docs sites.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (target.closest("input, textarea, [contenteditable=true]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="container mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-semibold text-2xl tracking-tight">Glossary</h1>
        <p className="text-muted-foreground text-sm">
          One component a day, adapted to a real everyday situation. {days.length}{" "}
          {days.length === 1 ? "component" : "components"} so far.
        </p>
      </header>

      <InputGroup className="h-10">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          aria-label="Search components"
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          placeholder="Search by name, situation, tag or day number…"
          ref={input}
          type="search"
          value={q}
        />
        <InputGroupAddon align="inline-end">
          {q ? (
            <InputGroupButton aria-label="Clear search" onClick={() => setQuery("")} size="icon-xs">
              <XIcon />
            </InputGroupButton>
          ) : (
            <kbd className="border px-1.5 font-mono text-[10px]">/</kbd>
          )}
        </InputGroupAddon>
      </InputGroup>

      {q && (
        <p aria-live="polite" className="-mt-3 text-muted-foreground text-xs">
          {results.length} {results.length === 1 ? "result" : "results"} for “{q}”
        </p>
      )}

      {results.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results
            .slice()
            .reverse()
            .map((d) => (
              <li key={d.day}>
                <Link
                  className="group flex h-full flex-col gap-3 border bg-card p-4 text-card-foreground outline-none transition-colors hover:border-foreground/30 hover:bg-muted/40 focus-visible:ring-1 focus-visible:ring-ring"
                  params={{ day: String(d.day) }}
                  to="/day/$day"
                >
                  <div className="flex items-center justify-between font-mono text-muted-foreground text-xs">
                    <span>Day {formatDay(d.day)}</span>
                    <time dateTime={d.date}>{d.date}</time>
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-medium group-hover:underline">{d.title}</h2>
                    <p className="line-clamp-3 text-muted-foreground text-sm">{d.summary}</p>
                  </div>
                  <ul className="mt-auto flex flex-wrap gap-1">
                    {d.tags.map((tag) => (
                      <li className="bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground" key={tag}>
                        {tag}
                      </li>
                    ))}
                  </ul>
                </Link>
              </li>
            ))}
        </ul>
      ) : (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>No component found</EmptyTitle>
            <EmptyDescription>Nothing matches “{q}”. Try another word or a day number.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </main>
  );
}
