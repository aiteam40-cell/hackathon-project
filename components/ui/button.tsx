import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader } from "lucide-react";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-[transform,background,border-color,box-shadow] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[.96] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
  {
    variants: {
      variant: {
        primary: "bg-brand text-white shadow-[0_4px_16px_-4px_rgba(67,137,255,.6)] hover:brightness-110",
        secondary: "bg-elev text-fg border border-line hover:border-fg/25 hover:bg-fg/5",
        outline: "border border-line text-fg hover:bg-fg/5",
        ghost: "text-muted hover:text-fg hover:bg-fg/5",
        danger: "bg-crit text-white shadow-[0_4px_16px_-4px_rgba(255,71,87,.6)] hover:brightness-110",
        success: "bg-ok text-white hover:brightness-110 dark:text-[#04281d]",
      },
      size: { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-base", icon: "h-10 w-10" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> { loading?: boolean }

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, loading, children, disabled, ...p }, ref) => (
  <button ref={ref} className={cn(button({ variant, size }), className)} disabled={disabled || loading} {...p}>
    {loading && <Loader className="h-4 w-4 animate-spin" aria-hidden />}
    {children}
  </button>
));
Button.displayName = "Button";
