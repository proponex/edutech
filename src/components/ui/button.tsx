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
      'inline-flex items-center justify-center [&_svg]:shrink-0 font-display font-extrabold tracking-tight rounded-xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#A394C5] focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:translate-x-0.5 active:translate-y-0.5';

    const variants: Record<string, string> = {
      primary:
        size === 'sm'
          ? 'bg-[#111111] hover:bg-[#1E1E1E] text-white border-2 border-[#111111] shadow-[3px_3px_0_#A394C5] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#A394C5]'
          : 'bg-[#111111] hover:bg-[#1E1E1E] text-white border-[3px] border-[#111111] shadow-[5px_5px_0_#A394C5] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#A394C5]',
      default:
        size === 'sm'
          ? 'bg-[#111111] hover:bg-[#1E1E1E] text-white border-2 border-[#111111] shadow-[3px_3px_0_#A394C5] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#A394C5]'
          : 'bg-[#111111] hover:bg-[#1E1E1E] text-white border-[3px] border-[#111111] shadow-[5px_5px_0_#A394C5] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#A394C5]',
      secondary:
        size === 'sm'
          ? 'bg-[#9677D9] hover:bg-[#8764D8] text-white border-2 border-[#111111] shadow-[3px_3px_0_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#111111]'
          : 'bg-[#9677D9] hover:bg-[#8764D8] text-white border-[3px] border-[#111111] shadow-[5px_5px_0_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#111111]',
      outline:
        size === 'sm'
          ? 'border-2 border-[#111111] bg-white hover:bg-[#F8F6FF] text-[#111111] shadow-[3px_3px_0_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#111111]'
          : 'border-2 border-[#111111] bg-white hover:bg-[#F8F6FF] text-[#111111] shadow-[5px_5px_0_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#111111]',
      ghost:
        'border-2 border-transparent bg-transparent hover:bg-[#F5F0FF] hover:border-[#111111] text-[#111111] dark:text-neutral-200 dark:hover:bg-neutral-800',
      danger:
        size === 'sm'
          ? 'bg-red-600 hover:bg-red-700 text-white border-2 border-[#111111] shadow-[3px_3px_0_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#111111]'
          : 'bg-red-600 hover:bg-red-700 text-white border-[3px] border-[#111111] shadow-[5px_5px_0_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#111111]',
      success:
        size === 'sm'
          ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-[#111111] shadow-[3px_3px_0_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#111111]'
          : 'bg-emerald-600 hover:bg-emerald-700 text-white border-[3px] border-[#111111] shadow-[5px_5px_0_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#111111]',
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
