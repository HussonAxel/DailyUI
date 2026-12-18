"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { cn } from "@DailyUI/ui/lib/utils";
import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react";
import type * as React from "react";

const Combobox = ComboboxPrimitive.Root;
export const ComboboxTrigger = ComboboxPrimitive.Trigger;
export const ComboboxSearch = ComboboxPrimitive.Input;
const ComboboxCollection = ComboboxPrimitive.Collection;
const ComboboxValue = ComboboxPrimitive.Value;
/** Inside a `Combobox`: the items left after filtering, for rendering a virtualized list. */
const useComboboxFilteredItems = ComboboxPrimitive.useFilteredItems;

/** Native label: point `htmlFor` at the `id` of the `ComboboxInput` it names. */
function ComboboxLabel({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="combobox-label"
      className={cn("font-medium text-muted-foreground text-xs", className)}
      {...props}
    />
  );
}

/** Text field with an optional leading icon, a clear button and a toggle. */
function ComboboxInput({
  className,
  icon,
  showClear = true,
  ...props
}: ComboboxPrimitive.Input.Props & { icon?: React.ReactNode; showClear?: boolean }) {
  return (
    <ComboboxPrimitive.InputGroup
      data-slot="combobox-input-group"
      className={cn(
        "group/combobox relative flex h-10 w-full min-w-0 items-center gap-1 rounded-sm border bg-muted/50 pl-3 transition-[background-color,border-color,box-shadow]",
        "hover:border-foreground/20 hover:bg-muted",
        "has-[input:focus-visible]:border-ring has-[input:focus-visible]:bg-background has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/20",
        "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 has-[input:disabled]:hover:border-border has-[input:disabled]:hover:bg-muted/50",
        className,
      )}
    >
      {icon && (
        <span className="flex shrink-0 text-muted-foreground transition-colors group-has-[input:focus-visible]/combobox:text-foreground [&_svg]:size-4">
          {icon}
        </span>
      )}
      <ComboboxPrimitive.Input
        data-slot="combobox-input"
        className="h-full min-w-0 flex-1 bg-transparent pr-1 pl-1 font-medium text-sm outline-none placeholder:font-normal placeholder:text-muted-foreground disabled:cursor-not-allowed"
        {...props}
      />
      {showClear && (
        <ComboboxPrimitive.Clear
          aria-label="Clear"
          className="flex size-6 shrink-0 items-center justify-center rounded-[calc(var(--radius-sm)-2px)] text-muted-foreground outline-none transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <XIcon className="size-3.5" />
        </ComboboxPrimitive.Clear>
      )}
      <ComboboxPrimitive.Trigger
        aria-label="Show options"
        className="mr-1.5 flex size-7 shrink-0 items-center justify-center rounded-[calc(var(--radius-sm)-2px)] text-muted-foreground outline-none transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
      >
        <ChevronDownIcon className="size-4 transition-transform duration-200 group-has-[[data-popup-open]]/combobox:rotate-180" />
      </ComboboxPrimitive.Trigger>
    </ComboboxPrimitive.InputGroup>
  );
}

/** Portal + positioner + popup, anchored under the input group. */
function ComboboxContent({
  className,
  sideOffset = 6,
  children,
  ...props
}: ComboboxPrimitive.Popup.Props & Pick<ComboboxPrimitive.Positioner.Props, "sideOffset">) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner className="z-50 outline-none" sideOffset={sideOffset}>
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          className={cn(
            "flex max-h-[min(var(--available-height),24rem)] w-(--anchor-width) min-w-56 origin-(--transform-origin) flex-col overflow-hidden rounded-sm border bg-popover text-popover-foreground shadow-lg outline-none",
            "transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
            className,
          )}
          {...props}
        >
          {children}
        </ComboboxPrimitive.Popup>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      // No top padding: sticky group headers must sit flush with the top edge.
      className={cn(
        "min-h-0 flex-1 scroll-pt-9 overflow-y-auto overscroll-contain pb-1 [scrollbar-width:thin] data-empty:p-0",
        className,
      )}
      {...props}
    />
  );
}

function ComboboxItem({ className, children, ...props }: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(
        "relative ml-1 mr-2 flex h-8 cursor-default items-center gap-2 rounded-[calc(var(--radius-sm)-2px)] pr-8 pl-3 text-sm outline-none select-none",
        "data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:font-medium",
        "data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ItemIndicator className="absolute right-2.5 flex items-center text-foreground">
        <CheckIcon className="size-4" />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  );
}

function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
  return (
    <ComboboxPrimitive.Group
      data-slot="combobox-group"
      className={cn("[&+&]:mt-1 [&+&]:border-t", className)}
      {...props}
    />
  );
}

/** Opaque, sticky section header; `count` shows how many results the section holds. */
function ComboboxGroupLabel({
  className,
  children,
  count,
  ...props
}: ComboboxPrimitive.GroupLabel.Props & { count?: number }) {
  return (
    <ComboboxPrimitive.GroupLabel
      data-slot="combobox-group-label"
      className={cn(
        "sticky top-0 z-10 mb-0.5 flex h-8 items-center justify-between gap-2 border-b bg-muted pl-3 pr-5 font-semibold text-[11px] text-foreground/80 uppercase tracking-wider backdrop-blur-sm",
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      {count !== undefined && (
        <span className="rounded-full bg-background/70 px-1.5 py-px font-medium text-[10px] text-muted-foreground tabular-nums normal-case tracking-normal">
          {count}
        </span>
      )}
    </ComboboxPrimitive.GroupLabel>
  );
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn("px-3 py-6 text-center text-muted-foreground text-sm empty:hidden", className)}
      {...props}
    />
  );
}

function ComboboxStatus({
  className,
  ...props
}: React.ComponentProps<typeof ComboboxPrimitive.Status>) {
  return (
    <ComboboxPrimitive.Status
      data-slot="combobox-status"
      className={cn(
        "border-t bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground empty:hidden",
        className,
      )}
      {...props}
    />
  );
}

export {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxStatus,
  ComboboxValue,
  useComboboxFilteredItems,
};
