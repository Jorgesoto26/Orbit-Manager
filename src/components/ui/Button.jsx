import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-xl text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] disabled:opacity-50 disabled:pointer-events-none cursor-pointer active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)] shadow-md border border-white/15',
        primary:
          'bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)] shadow-md border border-white/15',
        destructive:
          'bg-red-600 text-white hover:bg-red-500 shadow-md shadow-red-600/20 border border-red-500/30',
        outline:
          'border border-slate-700 bg-slate-900/60 hover:bg-slate-800 text-slate-200 shadow-sm backdrop-blur-sm',
        secondary:
          'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700/60',
        ghost: 'hover:bg-slate-800/80 text-slate-300 hover:text-white',
        link: 'text-[var(--brand-primary)] underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-12 rounded-xl px-6 text-base font-semibold',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export const Button = React.forwardRef(
  ({ className, variant, size, loading, children, disabled, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
