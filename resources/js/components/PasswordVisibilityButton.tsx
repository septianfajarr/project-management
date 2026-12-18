type PasswordVisibilityButtonProps = {
    visible: boolean;
    onToggle: () => void;
};

export default function PasswordVisibilityButton({ visible, onToggle }: PasswordVisibilityButtonProps) {
    return (
        <button
            type="button"
            onClick={onToggle}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            title={visible ? 'Hide password' : 'Show password'}
            className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-brand-900 transition after:absolute after:-inset-1 after:content-[''] hover:bg-brand-100 active:bg-brand-300/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
        >
            {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
    );
}

function EyeIcon() {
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
            <path d="M2.25 12S5.75 5.25 12 5.25 21.75 12 21.75 12 18.25 18.75 12 18.75 2.25 12 2.25 12Z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}

function EyeOffIcon() {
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
            <path d="M3 3l18 18" />
            <path d="M10.6 6.4A9.7 9.7 0 0 1 12 6.25c6.25 0 9.75 5.75 9.75 5.75a17.5 17.5 0 0 1-3.2 3.9" />
            <path d="M6.2 6.9A17.6 17.6 0 0 0 2.25 12s3.5 6.75 9.75 6.75a9.6 9.6 0 0 0 4.3-1" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </svg>
    );
}
