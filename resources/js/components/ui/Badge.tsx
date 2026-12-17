import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
    'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition-colors',
    {
        variants: {
            tone: {
                neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
                brand: 'bg-brand-50 text-brand-900 ring-brand-100',
                info: 'bg-sky-50 text-sky-800 ring-sky-200',
                warning: 'bg-amber-50 text-amber-800 ring-amber-200',
                danger: 'bg-red-50 text-red-700 ring-red-200',
                success: 'bg-green-50 text-green-700 ring-green-200',
            },
        },
        defaultVariants: {
            tone: 'neutral',
        },
    },
);

type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export default function Badge({ className, tone, ...props }: BadgeProps) {
    return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { badgeVariants };
