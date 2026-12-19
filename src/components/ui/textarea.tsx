import React from 'react';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className = '', error, helperText, ...props }, ref) => {
    return (
      <div className="w-full flex flex-col gap-1.5">
        <textarea
          ref={ref}
          className={`font-sans w-full px-3.5 py-2.5 rounded-xl text-sm border bg-white dark:bg-neutral-900 text-[#111111] dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none focus:ring-0 focus:shadow-[0_0_0_3px_rgba(163,148,197,0.25)] transition-all ${
            error
              ? 'border-red-500 focus:border-red-600 focus:shadow-[0_0_0_3px_rgba(220,38,38,0.2)]'
              : 'border-[#6B7280] dark:border-neutral-600 focus:border-[#8060CE]'
          } ${className}`}
          {...props}
        />
        {error ? (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
