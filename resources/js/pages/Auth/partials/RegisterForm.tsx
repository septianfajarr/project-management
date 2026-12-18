import { type InertiaFormProps } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import PasswordStrength from '../../../components/PasswordStrength';
import PasswordVisibilityButton from '../../../components/PasswordVisibilityButton';
import RequiredMark from '../../../components/RequiredMark';
import Button from '../../../components/ui/Button';
import { inputBase } from '../../../lib/styles';

export type RegisterFormData = {
    name: string;
    username: string;
    email: string;
    password: string;
    password_confirmation: string;
};

type RegisterFormProps = {
    form: InertiaFormProps<RegisterFormData>;
};

export default function RegisterForm({ form }: RegisterFormProps) {
    const { data, setData, post, processing, errors, reset } = form;

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        post('/register', {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <>
            <h1 id="auth-heading" className="text-2xl font-semibold tracking-tight text-brand-900">
                Create your account
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">Enter your details to get started.</p>

            <form onSubmit={submit} className="mt-4 space-y-3.5">
                <TextField
                    id="register-name"
                    label="Full name"
                    value={data.name}
                    onChange={(value) => setData('name', value)}
                    error={errors.name}
                    autoComplete="name"
                    placeholder="Your full name"
                />

                <TextField
                    id="register-username"
                    label="Username"
                    value={data.username}
                    onChange={(value) => setData('username', value)}
                    error={errors.username}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="Choose a username"
                />

                <TextField
                    id="register-email"
                    label="Email"
                    type="email"
                    value={data.email}
                    onChange={(value) => setData('email', value)}
                    error={errors.email}
                    autoComplete="email"
                    placeholder="you@company.com"
                />

                <TextField
                    id="register-password"
                    label="Password"
                    type="password"
                    value={data.password}
                    onChange={(value) => setData('password', value)}
                    error={errors.password}
                    autoComplete="new-password"
                    placeholder="8+ chars, upper & lower case, symbol"
                    revealable
                    strength
                />

                <TextField
                    id="register-password-confirmation"
                    label="Confirm password"
                    type="password"
                    value={data.password_confirmation}
                    onChange={(value) => setData('password_confirmation', value)}
                    autoComplete="new-password"
                    placeholder="Repeat your password"
                    revealable
                    strength
                />

                <Button type="submit" disabled={processing} className="w-full dark:shadow-[0_0_20px_-4px_rgba(34,211,238,0.65)]">
                    {processing ? 'Creating account...' : 'Create account'}
                </Button>
            </form>
        </>
    );
}

type TextFieldProps = {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    type?: 'text' | 'email' | 'password';
    autoComplete?: string;
    autoCapitalize?: string;
    spellCheck?: boolean;
    placeholder?: string;
    revealable?: boolean;
    strength?: boolean;
};

function TextField({
    id,
    label,
    value,
    onChange,
    error,
    type = 'text',
    autoComplete,
    autoCapitalize,
    spellCheck,
    placeholder,
    revealable = false,
    strength = false,
}: TextFieldProps) {
    const [revealed, setRevealed] = useState(false);

    return (
        <div>
            <label htmlFor={id} className="text-sm font-medium text-brand-900">
                {label}
                <RequiredMark />
            </label>
            <div className="relative mt-1.5">
                <input
                    id={id}
                    name={id}
                    type={revealable && revealed ? 'text' : type}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    autoComplete={autoComplete}
                    autoCapitalize={autoCapitalize}
                    spellCheck={spellCheck}
                    required
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    placeholder={placeholder}
                    className={`${inputBase} w-full ${revealable ? 'pr-12' : ''}`}
                />
                {revealable && (
                    <PasswordVisibilityButton
                        visible={revealed}
                        onToggle={() => setRevealed((visible) => !visible)}
                    />
                )}
            </div>
            {error && (
                <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">
                    {error}
                </p>
            )}
            {strength && <PasswordStrength password={value} />}
        </div>
    );
}
