import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

const iconButtonVariants = cva(
    'grid size-11 shrink-0 place-items-center rounded-full border transition duration-150 active:scale-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900',
    {
        variants: {
            tone: {
                neutral:
                    'border-slate-400 bg-white/80 text-slate-600 hover:border-brand-600 hover:bg-white hover:text-brand-900',
                primary:
                    'border-brand-600 bg-brand-600 text-white hover:border-brand-900 hover:bg-brand-900',
                danger: 'border-red-300 bg-red-50 text-red-700 hover:border-red-400 hover:bg-red-100',
                success:
                    'border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100',
                // Hanya ikon: tanpa border, latar, atau ring.
                ghost: 'border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-brand-900',
            },
        },
        defaultVariants: {
            tone: 'neutral',
        },
    },
);

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
    VariantProps<typeof iconButtonVariants> & {
        label: string;
    };

export default function IconButton({
    label,
    tone,
    className,
    type = 'button',
    children,
    ...props
}: IconButtonProps) {
    return (
        <button
            type={type}
            aria-label={label}
            title={label}
            className={cn(iconButtonVariants({ tone }), className)}
            {...props}
        >
            {children}
        </button>
    );
}

export { iconButtonVariants };
