import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', label, error, helperText, id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-ui font-semibold text-[var(--text-dark)]"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          className={`font-sans w-full px-3.5 py-2.5 rounded-xl text-sm border bg-[var(--input-bg)] text-[var(--text-dark)] placeholder:text-[var(--text-body)]/65 focus:outline-none focus:ring-0 focus:shadow-[0_0_0_3px_rgba(124,58,237,0.2)] transition-all ${
            error
              ? 'border-[#EF4444] focus:border-[#DC2626] focus:shadow-[0_0_0_3px_rgba(239,68,68,0.2)]'
              : 'border-[var(--border-soft)] focus:border-[var(--primary)]'
          } ${className}`}
          {...props}
        />
        {error ? (
          <p className="text-xs font-medium text-[#EF4444]">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-[var(--text-body)]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
