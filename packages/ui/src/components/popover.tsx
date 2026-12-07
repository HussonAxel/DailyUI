"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "@DailyUI/ui/lib/utils";

/**
 * Popover. With `openOnHover` on the trigger it previews on hover, and a click
 * keeps it open so its content can be used. Several triggers can share one
 * popover through a handle:
 *   const handle = createPopoverHandle<Payload>();
 *   <PopoverTrigger handle={handle} payload={…} />  (many)
 *   <Popover handle={handle}>{({ payload }) => <PopoverContent>…</PopoverContent>}</Popover>  (one)
 */
const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;
const PopoverClose = PopoverPrimitive.Close;
const createPopoverHandle = PopoverPrimitive.createHandle;
type PopoverHandle<Payload> = PopoverPrimitive.Handle<Payload>;

function PopoverContent({
  className,
  side = "top",
  sideOffset = 8,
  align = "center",
  collisionPadding = 12,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<PopoverPrimitive.Positioner.Props, "align" | "side" | "sideOffset" | "collisionPadding">) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        align={align}
        className="isolate z-50"
        collisionPadding={collisionPadding}
        side={side}
        sideOffset={sideOffset}
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "origin-(--transform-origin) overflow-hidden rounded-none bg-popover text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none",
            "transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
            className,
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

export {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  createPopoverHandle,
  type PopoverHandle,
};
