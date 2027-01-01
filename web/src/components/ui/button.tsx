import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-[background-color,color,opacity,transform] duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 md:[&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        secondary: "bg-secondary text-secondary-foreground hover:bg-input aria-expanded:bg-input",
        ghost: "text-soft hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground",
        outline: "shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted aria-expanded:bg-muted",
        destructive: "bg-secondary text-destructive hover:bg-input",
        link: "text-brand underline-offset-4 hover:underline",
      },
      // Taller on a phone, where a finger has to hit it. A button is as wide as its words and never fills a row.
      size: {
        default: "h-10 px-3.5 text-[15px] md:h-7 md:px-2.5 md:text-ui",
        lg: "h-10 px-4 text-[15px] md:h-8 md:px-3.5 md:text-ui",
        icon: "size-11 md:size-7 [&_svg:not([class*='size-'])]:size-5 md:[&_svg:not([class*='size-'])]:size-[15px]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
