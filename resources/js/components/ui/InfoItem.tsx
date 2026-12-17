import { cn } from '../../lib/utils';

type InfoItemVariant = 'row' | 'card' | 'stat';

type InfoItemProps = {
    label: string;
    value: string | null;
    variant?: InfoItemVariant;
    className?: string;
};

/**
 * Satu pasangan label:nilai.
 * - "row"  : baris detail di dalam <dl>.
 * - "stat" : sel band statistik ringkas di dalam <dl>.
 * - "card" : kotak kecil untuk grid informasi.
 */
export default function InfoItem({ label, value, variant = 'card', className }: InfoItemProps) {
    const text = value && value.trim() !== '' ? value : 'Not set';

    if (variant === 'row') {
        return (
            <div className={cn('flex items-baseline justify-between gap-3', className)}>
                <dt className="text-slate-600">{label}</dt>
                <dd className="text-right font-medium text-brand-900">{value ?? '-'}</dd>
            </div>
        );
    }

    if (variant === 'stat') {
        return (
            <div className={cn('min-w-0 px-4 py-3', className)}>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                <dd
                    className="mt-0.5 truncate text-base font-semibold text-brand-900"
                    title={value ?? undefined}
                >
                    {text}
                </dd>
            </div>
        );
    }

    return (
        <div
            className={cn(
                'min-w-0 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5',
                className,
            )}
        >
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 break-words text-sm font-semibold text-brand-900" title={value ?? undefined}>
                {text}
            </p>
        </div>
    );
}
