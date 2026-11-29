import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B58328] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[#1B4332] text-[#FAF9F5] hover:bg-[#143326] dark:bg-[#3B825E] dark:text-[#0C1611] dark:hover:bg-[#499770]',
        gold:
          'bg-[#B58328] text-white hover:bg-[#9D701F] dark:bg-[#D4A64A] dark:text-[#0C1611] dark:hover:bg-[#E0B55E]',
        outline:
          'border border-[#DDE5DC] bg-white text-[#14241B] hover:bg-[#F1F5F0] dark:border-[#243B2F] dark:bg-[#13211A] dark:text-[#F2F5F0] dark:hover:bg-[#1A2D23]',
        ghost:
          'text-[#52665A] hover:bg-[#F1F5F0] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:bg-[#1A2D23] dark:hover:text-[#F2F5F0]',
        destructive:
          'bg-[#B91C1C] text-white hover:bg-[#991B1B]',
      },
      size: {
        default: 'min-h-[42px] px-4 py-2',
        sm: 'min-h-[38px] px-3 py-1.5 text-xs',
        lg: 'min-h-[46px] px-6 py-2.5 text-sm',
        icon: 'h-11 w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
