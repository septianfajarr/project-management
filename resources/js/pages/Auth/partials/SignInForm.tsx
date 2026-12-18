import { type InertiaFormProps } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import PasswordStrength from '../../../components/PasswordStrength';
import PasswordVisibilityButton from '../../../components/PasswordVisibilityButton';
import RequiredMark from '../../../components/RequiredMark';
import Button from '../../../components/ui/Button';
import { UserIcon } from '../../../components/ui/icons';
import { inputBase } from '../../../lib/styles';

export type SignInFormData = {
    username: string;
    password: string;
    remember: boolean;
};

type SignInFormProps = {
    form: InertiaFormProps<SignInFormData>;
};

export default function SignInForm({ form }: SignInFormProps) {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors, reset } = form;

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        post('/login', {
            onFinish: () => reset('password'),
        });
    };

    return (
        <>
            <h1 id="auth-heading" className="text-2xl font-semibold tracking-tight text-brand-900">
                Sign in to your account
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
                Use your username and password to continue.
            </p>

            <form onSubmit={submit} className="mt-5 space-y-4">
                <div>
                    <label htmlFor="login-username" className="text-sm font-medium text-brand-900">
                        Username
                        <RequiredMark />
                    </label>
                    <div className="relative mt-1.5">
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-brand-600"
                        >
                            <UserIcon />
                        </span>
                        <input
                            id="login-username"
                            name="username"
                            type="text"
                            value={data.username}
                            onChange={(event) => setData('username', event.target.value)}
                            autoComplete="username"
                            autoCapitalize="none"
                            enterKeyHint="next"
                            spellCheck={false}
                            required
                            aria-invalid={errors.username ? 'true' : undefined}
                            aria-describedby={errors.username ? 'login-username-error' : undefined}
                            placeholder="Enter your username"
                            className={`${inputBase} w-full pl-10 pr-4`}
                        />
                    </div>
                    {errors.username && (
                        <p id="login-username-error" role="alert" className="mt-1.5 text-sm text-red-600">
                            {errors.username}
                        </p>
                    )}
                </div>

                <div>
                    <label htmlFor="login-password" className="text-sm font-medium text-brand-900">
                        Password
                        <RequiredMark />
                    </label>
                    <div className="relative mt-1.5">
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-brand-600"
                        >
                            <LockIcon />
                        </span>
                        <input
                            id="login-password"
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            value={data.password}
                            onChange={(event) => setData('password', event.target.value)}
                            autoComplete="current-password"
                            enterKeyHint="go"
                            required
                            aria-invalid={errors.password ? 'true' : undefined}
                            aria-describedby={errors.password ? 'login-password-error' : undefined}
                            placeholder="Enter your password"
                            className={`${inputBase} w-full pl-10 pr-12`}
                        />
                        <PasswordVisibilityButton
                            visible={showPassword}
                            onToggle={() => setShowPassword((visible) => !visible)}
                        />
                    </div>
                    {errors.password && (
                        <p id="login-password-error" role="alert" className="mt-1.5 text-sm text-red-600">
                            {errors.password}
                        </p>
                    )}
                    <PasswordStrength password={data.password} />
                </div>

                <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm text-brand-900">
                    <input
                        type="checkbox"
                        checked={data.remember}
                        onChange={(event) => setData('remember', event.target.checked)}
                        className="size-4 rounded border-brand-600 accent-brand-900 transition hover:border-brand-900"
                    />
                    Remember me
                </label>

                <Button type="submit" disabled={processing} className="w-full dark:shadow-[0_0_20px_-4px_rgba(34,211,238,0.65)]">
                    {processing ? 'Signing in...' : 'Sign in'}
                </Button>
            </form>

            <p className="mt-5 border-t border-slate-200 pt-4 text-center text-xs leading-relaxed text-slate-700">
                Authorized access only. Manager, Staff, and Operator accounts.
            </p>
        </>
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
            className="size-4"
        >
            <rect x="4.5" y="10" width="15" height="10.5" rx="2.5" />
            <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
        </svg>
    );
}
