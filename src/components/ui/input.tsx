import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  function Input({ className, type, ...props }, ref) {
    return (
      <InputPrimitive
        ref={ref}
        type={type}
        data-slot="input"
        className={cn(
          "h-11 w-full min-w-0 rounded-lg border border-input bg-input/40 px-3 py-2 text-base transition-all outline-none",
          "file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
          "placeholder:text-muted-foreground/60",
          "hover:border-border hover:bg-input/60",
          "focus-visible:border-accent/60 focus-visible:bg-input/80 focus-visible:ring-[3px] focus-visible:ring-accent/25",
          "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
          "aria-invalid:border-destructive/60 aria-invalid:bg-destructive/5 aria-invalid:ring-[3px] aria-invalid:ring-destructive/20",
          "md:text-sm",
          className,
        )}
        {...props}
      />
    )
  },
)

export { Input }
