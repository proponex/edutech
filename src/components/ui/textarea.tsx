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
          className={`w-full px-3.5 py-2.5 rounded-xl text-sm border-2 bg-white dark:bg-neutral-900 text-[#111111] dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none focus:ring-0 focus:shadow-[4px_4px_0_#A394C5] transition-all ${
            error
              ? 'border-red-600 focus:border-red-600 focus:shadow-[4px_4px_0_#DC2626]'
              : 'border-[#111111] dark:border-neutral-400 hover:border-[#111111]'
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
