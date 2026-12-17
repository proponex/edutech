import React from 'react';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'neutral' | 'success' | 'warning' | 'error' | 'outline';
}

export function Badge({
  className = '',
  variant = 'primary',
  children,
  ...props
}: BadgeProps) {
  const variants = {
    primary:
      'bg-[#EDE9FE] dark:bg-[#3B1590] text-[#6D28D9] dark:text-[#F3E8FF] border-[var(--border-soft)]',
    secondary:
      'bg-[var(--card-tint-1)] dark:bg-[#2E1070] text-[var(--text-dark)] border-[var(--border-soft)]',
    accent:
      'bg-[var(--card-tint-2)] dark:bg-[#701A75]/60 text-[#A21CAF] dark:text-[#FCE7F6] border-[#F472B6]/45',
    neutral:
      'bg-[#F3F4F6] dark:bg-[#220D56] text-[#6B7280] dark:text-white/80 border-[var(--border-soft)]',
    success:
      'bg-[#DCFCE7] dark:bg-[#15803D]/30 text-[#15803D] dark:text-[#86EFAC] border-[#22C55E]/40',
    warning:
      'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800',
    error:
      'bg-[#FEE2E2] dark:bg-[#991B1B]/35 text-[#DC2626] dark:text-[#FCA5A5] border-[#EF4444]/40',
    outline:
      'bg-transparent text-[var(--text-body)] border-[var(--border-soft)]',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-ui font-semibold border ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
