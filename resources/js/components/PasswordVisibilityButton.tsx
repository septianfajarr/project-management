import { Eye, EyeOff } from 'lucide-react';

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
    return <Eye aria-hidden="true" className="size-5" />;
}

function EyeOffIcon() {
    return <EyeOff aria-hidden="true" className="size-5" />;
}
