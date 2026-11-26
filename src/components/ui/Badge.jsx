import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30',
        secondary: 'bg-slate-800 text-slate-300 border border-slate-700',
        success: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
        warning: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
        destructive: 'bg-red-500/15 text-red-400 border border-red-500/30',
        cyan: 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30',
        outline: 'text-slate-400 border border-slate-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export function Badge({ className, variant, children, ...props }) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      {children}
    </div>
  );
}
