import raw from "./evolutions.json";
import { pokemonInfo, spriteUrl } from "./data";
export const stages: Record<number, { from: number; condition: string }> = raw;
function root(id: number): number {
  return stages[id] ? root(stages[id].from) : id;
}
export function Evolution({ id, navigate }: { id: number; navigate: (id: number) => void }) {
  const first = root(id);
  const family = Object.keys(stages)
    .map(Number)
    .filter((n) => root(n) === first);
  if (!family.length) return null;
  function branch(n: number) {
    return (
      <div key={n}>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-md p-1 text-left text-xs hover:bg-muted aria-current:bg-muted"
          aria-current={n === id}
          onClick={() => navigate(n)}
        >
          <img alt="" src={spriteUrl(n)} className="size-10 object-contain" />
          <span>
            <strong className="block">{pokemonInfo(n).species}</strong>
            <span className="text-muted-foreground">{stages[n]?.condition}</span>
          </span>
        </button>
        {family
          .filter((child) => stages[child].from === n)
          .map((child) => (
            <div key={child} className="ml-4 border-l pl-2">
              {branch(child)}
            </div>
          ))}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">Evolution family</h3>
      {branch(first)}
      <p className="text-xs text-muted-foreground">
        General conditions · May vary by game or form.
      </p>
    </div>
  );
}
