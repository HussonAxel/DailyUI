import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { formats, type Usage } from "./formats";
const files = import.meta.glob<{ default: { month: string; usage: Usage } }>("./usage/*.json");
type Snapshot = { month: string; usage: Usage };
const Context = createContext({
  format: "",
  name: "",
  month: "",
  usage: {} as Usage,
  loading: false,
});
export const useUsage = () => useContext(Context);
export function UsageProvider({ name, children }: { name: string; children: ReactNode }) {
  const format = formats[name] || "";
  const [cache, save] = useState<Record<string, Snapshot | null>>({});
  const data = cache[format];
  const load = files["./usage/" + format + ".json"];
  useEffect(() => {
    if (!load || data !== undefined) return;
    load()
      .then((m) => save((c) => ({ ...c, [format]: m.default })))
      .catch(() => save((c) => ({ ...c, [format]: null })));
  }, [format, load, data]);
  return (
    <Context.Provider
      value={{
        name,
        format,
        month: data?.month ?? "",
        usage: data?.usage ?? {},
        loading: !!load && data === undefined,
      }}
    >
      {children}
    </Context.Provider>
  );
}
