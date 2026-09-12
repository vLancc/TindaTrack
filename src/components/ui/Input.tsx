import { InputHTMLAttributes, forwardRef } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, id, className = "", ...props }, ref) => {
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-sm text-muted">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={id}
          className={`tap-target rounded px-4 text-base w-full ${className}`}
          {...props}
        />
        {error && <span className="text-sm text-bad">{error}</span>}
      </div>
    );
  }
);
Input.displayName = "Input";
