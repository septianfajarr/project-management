import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
    'inline-flex items-center justify-center gap-1.5 rounded-full text-sm font-medium transition duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900',
    {
        variants: {
            variant: {
                primary: 'bg-brand-900 text-white hover:bg-brand-900/90',
                secondary: 'border border-brand-600 bg-white/70 text-brand-900 hover:bg-white',
                outline:
                    'border border-slate-300 bg-white/60 text-slate-700 hover:border-slate-400 hover:bg-white',
                ghost: 'text-slate-600 hover:bg-slate-100 hover:text-brand-900',
                danger: 'bg-red-700 text-white hover:bg-red-800',
            },
            size: {
                sm: 'h-9 px-3 text-xs',
                md: 'h-11 px-4',
                lg: 'h-12 px-5',
                icon: 'size-11 p-0',
            },
        },
        defaultVariants: {
            variant: 'primary',
            size: 'md',
        },
    },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export default function Button({
    className,
    variant,
    size,
    type = 'button',
    ...props
}: ButtonProps) {
    return (
        <button
            type={type}
            className={cn(buttonVariants({ variant, size }), className)}
            {...props}
        />
    );
}

export { buttonVariants };
