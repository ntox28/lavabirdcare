import * as React from 'react';
import { cn } from '../../lib/utils';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  return (
    <input
      ref={ref}
      className={cn(
        'flex min-h-[42px] w-full rounded-lg border border-[#DDE5DC] bg-white px-3.5 py-2 text-sm text-[#14241B] placeholder:text-[#7D9184] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] dark:border-[#243B2F] dark:bg-[#0C1611] dark:text-[#F2F5F0] dark:placeholder:text-[#688071] dark:focus-visible:ring-[#52B788] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => {
  return (
    <select
      ref={ref}
      className={cn(
        'flex min-h-[42px] w-full rounded-lg border border-[#DDE5DC] bg-white px-3.5 py-2 text-sm text-[#14241B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] dark:border-[#243B2F] dark:bg-[#0C1611] dark:text-[#F2F5F0] dark:focus-visible:ring-[#52B788] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[92px] w-full rounded-lg border border-[#DDE5DC] bg-white px-3.5 py-2.5 text-sm text-[#14241B] placeholder:text-[#7D9184] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] dark:border-[#243B2F] dark:bg-[#0C1611] dark:text-[#F2F5F0] dark:placeholder:text-[#688071] dark:focus-visible:ring-[#52B788] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';
