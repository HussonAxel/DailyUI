import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { Suspense, lazy, useMemo } from "react";

import Loader from "@/components/loader";
import { formatDay, getDay, getNeighbours } from "@/days/registry";

export const Route = createFileRoute("/day/$day")({
  loader: async ({ params }) => {
    const entry = /^\d+$/.test(params.day) ? getDay(Number(params.day)) : undefined;
    if (!entry) throw notFound();
    // Load the demo chunk before rendering, so the page doesn't flash a spinner.
    await entry.load();
    return { day: entry.day, title: entry.title, summary: entry.summary };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
        { title: `Day ${formatDay(loaderData.day)} · ${loaderData.title} · DailyUI` },
        { name: "description", content: loaderData.summary },
      ]
      : [],
  }),
  component: DayComponent,
  notFoundComponent: DayNotFound,
});

function DayComponent() {
  const { day } = Route.useLoaderData();
  const entry = getDay(day)!;
  const { prev, next } = getNeighbours(day);
  const Demo = useMemo(() => lazy(entry.load), [entry]);

  return (
    <main className="container mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <Link className="flex w-fit items-center gap-1 text-muted-foreground text-xs hover:text-foreground" to="/">
        <ArrowLeftIcon className="size-3.5" />
        Glossary
      </Link>

      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-3 font-mono text-muted-foreground text-xs">
          <span>Day {formatDay(entry.day)}</span>
          <time dateTime={entry.date}>{entry.date}</time>
        </div>
        <h1 className="font-semibold text-2xl tracking-tight">{entry.title}</h1>
        <p className="max-w-prose text-muted-foreground text-sm">{entry.summary}</p>
        <ul className="flex flex-wrap gap-1">
          {entry.tags.map((tag) => (
            <li key={tag}>
              <Link
                className="bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
                search={{ q: tag }}
                to="/"
              >
                {tag}
              </Link>
            </li>
          ))}
        </ul>
      </header>

      {entry.situation &&
        <section aria-label="Situation" className="border-l-2 pl-3 text-sm">
          <h2 className="mb-1 font-medium text-muted-foreground text-xs uppercase tracking-wide">Situation</h2>
          <p className="max-w-prose text-pretty">{entry.situation}</p>
        </section>
      }

      <section
        aria-label="Demo"
        className="flex min-h-96 items-center justify-center border bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[16px_16px] p-6"
      >
        <Suspense fallback={<Loader />}>
          <Demo />
        </Suspense>
      </section>

      <nav aria-label="Other days" className="grid grid-cols-2 gap-3">
        {prev ? (
          <Link className="flex flex-col gap-0.5 border p-3 hover:bg-muted/40" params={{ day: String(prev.day) }} to="/day/$day">
            <span className="flex items-center gap-1 text-muted-foreground text-xs">
              <ArrowLeftIcon className="size-3" /> Day {formatDay(prev.day)}
            </span>
            <span className="font-medium text-sm">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            className="flex flex-col items-end gap-0.5 border p-3 text-right hover:bg-muted/40"
            params={{ day: String(next.day) }}
            to="/day/$day"
          >
            <span className="flex items-center gap-1 text-muted-foreground text-xs">
              Day {formatDay(next.day)} <ArrowRightIcon className="size-3" />
            </span>
            <span className="font-medium text-sm">{next.title}</span>
          </Link>
        )}
      </nav>
    </main>
  );
}

function DayNotFound() {
  const { day } = Route.useParams();
  return (
    <main className="container mx-auto flex max-w-5xl flex-col items-start gap-3 px-4 py-8">
      <h1 className="font-semibold text-xl">Day “{day}” doesn't exist yet</h1>
      <Link className="text-sm underline underline-offset-4" to="/">
        Back to the glossary
      </Link>
    </main>
  );
}
