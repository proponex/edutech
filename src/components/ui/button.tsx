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
      'inline-flex items-center justify-center [&_svg]:shrink-0 font-ui font-semibold tracking-tight rounded-xl transition-all duration-200 focus:outline-none focus:ring-[3px] focus:ring-[rgba(168,85,247,0.5)] focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:translate-y-0';

    const variants: Record<string, string> = {
      primary:
        'bg-[image:var(--grad-button)] hover:bg-[image:var(--grad-button-hover)] active:bg-[image:var(--grad-button-active)] text-white border border-[var(--magenta)]/30 shadow-[0_6px_18px_-4px_var(--glow)] hover:-translate-y-0.5 hover:shadow-[0_10px_28px_var(--glow)]',
      default:
        'bg-[image:var(--grad-button)] hover:bg-[image:var(--grad-button-hover)] active:bg-[image:var(--grad-button-active)] text-white border border-[var(--magenta)]/30 shadow-[0_6px_18px_-4px_var(--glow)] hover:-translate-y-0.5 hover:shadow-[0_10px_28px_var(--glow)]',
      secondary:
        'bg-[image:var(--grad-pill)] hover:bg-[image:var(--grad-button-hover)] text-white border border-[var(--primary-light)]/45 shadow-[0_4px_14px_-2px_var(--glow)] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-4px_var(--glow)]',
      outline:
        'border border-[var(--primary)] bg-[var(--card-bg)] hover:bg-[rgba(124,58,237,0.08)] dark:border-[var(--primary-light)] dark:text-[#E9D5FF] dark:hover:bg-[rgba(168,85,247,0.16)] text-[var(--primary)] shadow-[0_2px_8px_-2px_rgba(124,58,237,0.08)] hover:-translate-y-0.5 hover:shadow-[0_8px_20px_-4px_var(--glow)]',
      ghost:
        'border border-transparent bg-transparent hover:bg-[rgba(124,58,237,0.08)] hover:text-[var(--magenta)] text-[var(--primary)] dark:text-[var(--primary-light)] dark:hover:bg-[rgba(168,85,247,0.14)]',
      danger:
        'bg-[#EF4444] hover:bg-[#DC2626] text-white border border-[#DC2626] shadow-[0_3px_10px_-2px_rgba(239,68,68,0.28)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-3px_rgba(239,68,68,0.36)]',
      success:
        'bg-[var(--success)] hover:bg-[#16A34A] text-white border border-[#16A34A] shadow-[0_3px_10px_-2px_rgba(34,197,94,0.28)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-3px_rgba(34,197,94,0.36)]',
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
