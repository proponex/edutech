import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'primary' | 'secondary';
}

export function Card({
  className = '',
  variant = 'primary',
  children,
  ...props
}: CardProps) {
  const variantClasses =
    variant === 'secondary'
      ? 'neo-card-secondary dark:bg-neutral-900 dark:border-neutral-200 dark:text-neutral-50'
      : 'neo-container dark:bg-neutral-900 dark:border-neutral-200 dark:text-neutral-50';

  return (
    <div
      className={`${variantClasses} transition-all ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-6 pb-3 flex flex-col gap-1.5 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={`font-display text-xl sm:text-2xl font-black tracking-tight text-[#111111] dark:text-white ${className}`}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={`text-sm font-normal text-[#434343] dark:text-neutral-300 leading-relaxed ${className}`}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-6 pt-3 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`p-6 pt-4 flex items-center justify-between gap-2 border-t-2 border-[#111111] dark:border-neutral-700 mt-4 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
