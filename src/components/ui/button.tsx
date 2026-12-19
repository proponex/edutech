import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'default' | 'success';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      isLoading = false,
      asChild = false,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center [&_svg]:shrink-0 font-ui font-semibold tracking-tight rounded-xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#A394C5] focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:translate-y-0';

    const variants: Record<string, string> = {
      primary:
        'bg-[#111111] hover:bg-[#222222] text-white border border-[#111111] shadow-[0_3px_10px_-2px_rgba(98,68,166,0.22)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-3px_rgba(98,68,166,0.3)]',
      default:
        'bg-[#111111] hover:bg-[#222222] text-white border border-[#111111] shadow-[0_3px_10px_-2px_rgba(98,68,166,0.22)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-3px_rgba(98,68,166,0.3)]',
      secondary:
        'bg-[#9677D9] hover:bg-[#8764D8] text-white border border-[#7C5AC7] shadow-[0_3px_10px_-2px_rgba(124,90,199,0.24)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-3px_rgba(124,90,199,0.32)]',
      outline:
        'border border-[#525866] bg-white hover:bg-[#F8F6FF] hover:border-[#7C5AC7] text-[#111111] shadow-[0_2px_6px_-1px_rgba(17,24,39,0.06)] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_-2px_rgba(17,24,39,0.09)]',
      ghost:
        'border border-transparent bg-transparent hover:bg-[#F5F0FF] hover:border-[#E2D9F8] text-[#111111] dark:text-neutral-200 dark:hover:bg-neutral-800',
      danger:
        'bg-red-600 hover:bg-red-700 text-white border border-red-700 shadow-[0_3px_10px_-2px_rgba(220,38,38,0.24)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-3px_rgba(220,38,38,0.32)]',
      success:
        'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 shadow-[0_3px_10px_-2px_rgba(5,150,105,0.24)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-3px_rgba(5,150,105,0.32)]',
    };

    const sizes: Record<'sm' | 'md' | 'lg' | 'icon', string> = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2.5 text-sm',
      lg: 'px-6 py-3 text-base',
      icon: 'p-0 px-0 py-0 text-xs',
    };

    // Preserve explicit p-0 overrides on icon buttons so sm/md padding-inline doesn't crush SVGs
    const sizeClasses = size === 'icon' || /\bp-0\b/.test(className) ? sizes.icon : sizes[size];
    const appliedClasses = `${baseStyles} ${variants[variant] || variants.primary} ${sizeClasses} ${className}`;

    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<{ className?: string }>;
      return React.cloneElement(child, {
        className: `${appliedClasses} ${child.props.className || ''}`.trim(),
      });
    }

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={appliedClasses}
        {...props}
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <svg
              className="animate-spin -ml-1 mr-2 h-4 w-4 text-current"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v8H4z"
              ></path>
            </svg>
            Loading...
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
