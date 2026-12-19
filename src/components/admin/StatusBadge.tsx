import React from 'react';

interface StatusBadgeProps {
  status: string | null | undefined;
  type?: 'account' | 'publication' | 'video' | 'general';
}

export function StatusBadge({ status, type = 'general' }: StatusBadgeProps) {
  const s = (status || 'unknown').toLowerCase();

  if (type === 'account') {
    const isSuspended = s === 'suspended';
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold uppercase tracking-wider ${
          isSuspended
            ? 'bg-red-100 border-red-200 text-red-900 dark:bg-red-950/80 dark:text-red-300'
            : 'bg-emerald-100 border-emerald-200 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isSuspended ? 'bg-red-600' : 'bg-emerald-600'
          }`}
        />
        {isSuspended ? 'Suspended' : 'Active'}
      </span>
    );
  }

  if (type === 'publication') {
    const isPublished = s === 'published' || s === 'true';
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold uppercase tracking-wider ${
          isPublished
            ? 'bg-emerald-100 border-emerald-200 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300'
            : 'bg-neutral-100 border-[#E5E7EB] text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isPublished ? 'bg-emerald-600' : 'bg-neutral-500'
          }`}
        />
        {isPublished ? 'Published' : 'Draft'}
      </span>
    );
  }

  if (type === 'video') {
    const isReady = s === 'ready';
    const isProcessing = s === 'processing' || s === 'uploading' || s === 'waiting';
    const isErrored = s === 'errored' || s === 'error';

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold uppercase tracking-wider ${
          isReady
            ? 'bg-emerald-100 border-emerald-200 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300'
            : isProcessing
            ? 'bg-amber-100 border-amber-200 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 animate-pulse'
            : isErrored
            ? 'bg-red-100 border-red-200 text-red-900 dark:bg-red-950/80 dark:text-red-300'
            : 'bg-neutral-100 border-[#E5E7EB] text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isReady ? 'bg-emerald-600' : isProcessing ? 'bg-amber-600' : 'bg-red-600'
          }`}
        />
        {isReady ? 'Ready' : isProcessing ? 'Processing' : isErrored ? 'Errored' : s}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-lg border border-[#FED7AA] text-[11px] font-bold uppercase tracking-wider bg-[#FFEDD5] text-[#C2410C] dark:bg-neutral-800 dark:text-neutral-200 capitalize">
      {status || 'N/A'}
    </span>
  );
}
