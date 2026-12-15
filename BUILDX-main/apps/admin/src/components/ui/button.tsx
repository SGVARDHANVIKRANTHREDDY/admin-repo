import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bx-accent)] cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--bx-accent)] text-white hover:bg-[var(--bx-accent-hover)] shadow-xs',
        destructive:
          'bg-rose-600 text-white hover:bg-rose-700 shadow-xs',
        outline:
          'border border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/40 hover:text-slate-900',
        secondary:
          'bg-[#eef4ff] text-[#1d4ed8] hover:bg-[#e0ecff]',
        ghost:
          'text-slate-600 hover:bg-blue-50/60 hover:text-slate-900',
        link: 'text-[var(--bx-accent-soft-text)] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 py-1.5 text-xs',
        lg: 'h-10 px-5 py-2.5 text-sm',
        icon: 'h-9 w-9',
        'icon-sm': 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
