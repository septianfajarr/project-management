import { type ReactNode } from 'react';
import BackButton from '../BackButton';

/**
 * Header halaman yang konsisten: baris judul, lalu baris kontrol
 * (search/filter/aksi) seperti di halaman Tickets.
 */
export default function PageHeader({
    title,
    description,
    backHref,
    actions,
    toolbar,
    titleAdornment,
}: {
    title: string;
    description?: string;
    backHref?: string;
    actions?: ReactNode;
    toolbar?: ReactNode;
    titleAdornment?: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-3">
            <div className="flex min-w-0 items-start gap-3">
                {backHref && <BackButton href={backHref} label="Back" />}
                <div className="min-w-0">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <h1 className="truncate text-xl font-semibold text-brand-900">{title}</h1>
                        {titleAdornment}
                    </div>
                    {description && <p className="text-sm text-slate-700">{description}</p>}
                </div>
            </div>

            {toolbar ? (
                <div className="flex flex-wrap items-center gap-2">{toolbar}</div>
            ) : actions ? (
                <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
            ) : null}
        </div>
    );
}
