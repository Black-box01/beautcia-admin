import { cn } from '@/lib/utils';
import { ButtonHTMLAttributes, forwardRef } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-xl font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95',
          {
            'bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white hover:from-[#9A7540] hover:to-[#B28B53] focus:ring-[#B28B53] shadow-md hover:shadow-lg': variant === 'primary',
            'bg-gray-100 text-gray-900 hover:bg-gray-200 focus:ring-gray-400': variant === 'secondary',
            'bg-red-500 text-white hover:bg-red-600 focus:ring-red-400': variant === 'danger',
            'bg-transparent text-gray-700 hover:bg-gray-100 focus:ring-gray-400': variant === 'ghost',
            'border-2 border-[#B28B53] text-[#B28B53] bg-transparent hover:bg-[#B28B53] hover:text-white focus:ring-[#B28B53]': variant === 'outline',
            'px-3 py-1.5 text-sm': size === 'sm',
            'px-4 py-2 text-base': size === 'md',
            'px-6 py-3 text-lg': size === 'lg',
          },
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
