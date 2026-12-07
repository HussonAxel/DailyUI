import { cn } from "@DailyUI/ui/lib/utils";
import type { ReactNode } from "react";

/** Empty or loading state: a short message centred in the space left, icon above it. */
export function Placeholder({
  icon,
  children,
  className,
}: {
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-40 flex-1 flex-col items-center justify-center gap-2.5 px-6 py-10 text-center text-muted-foreground text-sm",
        className,
      )}
      role="status"
    >
      {icon && (
        <span className="flex size-10 items-center justify-center rounded-full bg-muted text-foreground/70 [&_svg]:size-5">
          {icon}
        </span>
      )}
      <p className="max-w-sm text-pretty">{children}</p>
    </div>
  );
}
