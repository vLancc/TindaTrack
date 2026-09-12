"use client";

import { ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  fullWidth?: boolean;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-accent text-white border border-accent",
  secondary: "bg-transparent text-ink border border-border",
  danger: "bg-transparent text-bad border border-bad",
  ghost: "bg-transparent text-muted border border-transparent",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", fullWidth, loading, className = "", children, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`tap-target rounded font-medium text-base px-5 active:opacity-70 disabled:opacity-40 transition-opacity ${
          VARIANT_CLASSES[variant]
        } ${fullWidth ? "w-full" : ""} ${className}`}
        {...props}
      >
        {loading ? "..." : children}
      </button>
    );
  }
);
Button.displayName = "Button";
