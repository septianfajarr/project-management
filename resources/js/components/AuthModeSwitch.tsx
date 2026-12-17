import { Link } from '@inertiajs/react';

export type AuthMode = 'login' | 'register';

type AuthModeSwitchProps = {
    mode: AuthMode;
};

export default function AuthModeSwitch({ mode }: AuthModeSwitchProps) {
    const base =
        'flex-1 rounded-full px-4 py-2 text-center text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900';
    const active = 'bg-brand-900 text-white shadow-sm';
    const idle = 'text-brand-900 hover:bg-slate-100';

    return (
        <div
            role="group"
            aria-label="Authentication mode"
            className="mb-4 flex gap-1 rounded-full border border-slate-200 bg-slate-100 p-1"
        >
            <Link
                href="/login"
                preserveState
                aria-current={mode === 'login' ? 'page' : undefined}
                className={`${base} ${mode === 'login' ? active : idle}`}
            >
                Sign in
            </Link>
            <Link
                href="/register"
                preserveState
                aria-current={mode === 'register' ? 'page' : undefined}
                className={`${base} ${mode === 'register' ? active : idle}`}
            >
                Create account
            </Link>
        </div>
    );
}
