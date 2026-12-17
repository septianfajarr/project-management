import { Head, router, useForm } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import Modal from '../../components/Modal';
import PasswordStrength from '../../components/PasswordStrength';
import PasswordVisibilityButton from '../../components/PasswordVisibilityButton';
import RequiredMark from '../../components/RequiredMark';
import Button from '../../components/ui/Button';
import { inputBase } from '../../lib/styles';

type ChangePasswordData = {
    current_password: string;
    password: string;
    password_confirmation: string;
};

type PasswordFieldProps = {
    id: string;
    label: string;
    hint?: string;
    value: string;
    autoComplete: string;
    error?: string;
    strength?: boolean;
    onChange: (value: string) => void;
};

export default function ChangePassword({ mustChange }: { mustChange: boolean }) {
    const { data, setData, patch, processing, errors, reset } = useForm<ChangePasswordData>({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        patch('/password/change', {
            onFinish: () => reset('current_password', 'password', 'password_confirmation'),
        });
    };

    return (
        <>
            <Head title="Change password" />

            <div className="app-canvas flex min-h-dvh items-center justify-center p-4">
                <Modal title="Change your password" onClose={() => {}} bare>
                    <div className="rounded-3xl bg-white p-6 text-brand-900 shadow-2xl ring-1 ring-brand-900/10 sm:p-8">
                        <div className="flex items-start gap-3">
                            <span
                                aria-hidden="true"
                                className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100"
                            >
                                <LockIcon />
                            </span>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">
                                    One more step
                                </p>
                                <h1 className="mt-0.5 text-xl font-semibold tracking-tight">
                                    Choose a new password
                                </h1>
                            </div>
                        </div>

                        <p className="mt-3 text-sm leading-relaxed text-slate-600">
                            {mustChange
                                ? 'Your password was reset by an administrator. Replace the temporary password before continuing.'
                                : 'Update the password for your account.'}
                        </p>

                        <form onSubmit={submit} className="mt-5 space-y-4">
                            <PasswordField
                                id="change-current-password"
                                label="Temporary password"
                                hint="The password you just signed in with."
                                value={data.current_password}
                                onChange={(value) => setData('current_password', value)}
                                autoComplete="current-password"
                                error={errors.current_password}
                            />

                            <PasswordField
                                id="change-new-password"
                                label="New password"
                                value={data.password}
                                onChange={(value) => setData('password', value)}
                                autoComplete="new-password"
                                error={errors.password}
                                strength
                            />

                            <PasswordField
                                id="change-confirm-password"
                                label="Confirm new password"
                                value={data.password_confirmation}
                                onChange={(value) => setData('password_confirmation', value)}
                                autoComplete="new-password"
                                error={errors.password_confirmation}
                            />

                            <Button type="submit" disabled={processing} className="w-full cursor-pointer">
                                {processing ? 'Saving...' : 'Save new password'}
                            </Button>

                            <button
                                type="button"
                                onClick={() => router.post('/logout')}
                                className="mx-auto block cursor-pointer rounded-full px-3 py-1 text-xs font-medium text-slate-500 transition hover:text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                            >
                                Sign out instead
                            </button>
                        </form>
                    </div>
                </Modal>
            </div>
        </>
    );
}

function PasswordField({
    id,
    label,
    hint,
    value,
    autoComplete,
    error,
    strength = false,
    onChange,
}: PasswordFieldProps) {
    const [visible, setVisible] = useState(false);

    return (
        <div>
            <label htmlFor={id} className="text-sm font-medium text-brand-900">
                {label}
                <RequiredMark />
            </label>
            {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
            <div className="relative mt-1.5">
                <input
                    id={id}
                    type={visible ? 'text' : 'password'}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    autoComplete={autoComplete}
                    required
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className={`${inputBase} w-full px-4 pr-12`}
                />
                <PasswordVisibilityButton
                    visible={visible}
                    onToggle={() => setVisible((current) => !current)}
                />
            </div>
            {strength && <PasswordStrength password={value} />}
            {error && (
                <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}

function LockIcon() {
    return (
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
            <rect x="4.5" y="10" width="15" height="10.5" rx="2.5" />
            <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
        </svg>
    );
}
