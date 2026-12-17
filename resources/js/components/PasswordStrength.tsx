type StrengthLevel = 1 | 2 | 3;

type Strength = {
    level: StrengthLevel;
    label: 'Weak' | 'Medium' | 'Strong';
    barClassName: string;
    textClassName: string;
};

function getStrength(password: string): Strength {
    const meetsPolicy =
        password.length >= 8 &&
        /[a-z]/.test(password) &&
        /[A-Z]/.test(password) &&
        /[^A-Za-z0-9]/.test(password);

    if (!meetsPolicy) {
        return { level: 1, label: 'Weak', barClassName: 'bg-red-600', textClassName: 'text-red-700' };
    }

    if (password.length >= 12 || /\d/.test(password)) {
        return { level: 3, label: 'Strong', barClassName: 'bg-green-700', textClassName: 'text-green-700' };
    }

    return { level: 2, label: 'Medium', barClassName: 'bg-amber-700', textClassName: 'text-amber-700' };
}

export default function PasswordStrength({ password }: { password: string }) {
    if (!password) {
        return null;
    }

    const { level, label, barClassName, textClassName } = getStrength(password);

    return (
        <div className="mt-2">
            <div
                role="progressbar"
                aria-label="Password strength"
                aria-valuemin={0}
                aria-valuemax={3}
                aria-valuenow={level}
                aria-valuetext={label}
                className="flex gap-1"
            >
                {[1, 2, 3].map((step) => (
                    <span
                        key={step}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                            step <= level ? barClassName : 'bg-brand-100'
                        }`}
                    />
                ))}
            </div>
            <p aria-live="polite" className={`mt-0.5 text-xs font-medium ${textClassName}`}>
                {label}
            </p>
        </div>
    );
}
