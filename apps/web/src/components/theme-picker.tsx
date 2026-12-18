import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverClose,
} from "@DailyUI/ui/components/popover";
import { Check, ChevronDown, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

const themes = [
  { id: "light", label: "Classic White", icon: Sun },
  { id: "dark", label: "Classic Dark", icon: Moon },
] as const;

export default function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const active = mounted && theme === "light" ? themes[0] : themes[1];
  return (
    <Popover>
      <PopoverTrigger
        aria-label={"Theme: " + active.label}
        className="flex h-8 items-center gap-2 rounded-lg border bg-card px-2 text-sm hover:bg-muted"
      >
        <active.icon className="size-4" />
        <span className="hidden sm:inline">{active.label}</span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        className="w-48 space-y-0.5 rounded-xl border p-1.5"
      >
        {themes.map(({ id, label, icon: Icon }) => (
          <PopoverClose
            key={id}
            aria-pressed={active.id === id}
            onClick={() => setTheme(id)}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-muted aria-pressed:bg-accent"
          >
            <Icon className="size-4" />
            {label}
            {active.id === id && <Check className="ml-auto size-4" />}
          </PopoverClose>
        ))}
      </PopoverContent>
    </Popover>
  );
}
