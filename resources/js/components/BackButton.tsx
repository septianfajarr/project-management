import { Link } from '@inertiajs/react';

type BackButtonProps = {
    href: string;
    label?: string;
};

export default function BackButton({ href, label = 'Go back' }: BackButtonProps) {
    return (
        <Link
            href={href}
            aria-label={label}
            title={label}
            className="grid size-11 shrink-0 place-items-center rounded-full text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
        >
            <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-5"
            >
                <path d="M15 6l-6 6 6 6" />
            </svg>
        </Link>
    );
}
