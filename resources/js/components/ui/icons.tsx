import {
    Check,
    ChevronDown,
    ChevronLeft,
    LogOut,
    Moon,
    Pencil,
    SlidersHorizontal,
    Sun,
    Trash,
    User,
    Volume2,
    X,
} from 'lucide-react';

type IconProps = {
    className?: string;
};

/**
 * Ikon bersama di atas Lucide, dengan nama lama agar halaman tidak berubah.
 */

export function FilterIcon({ className = 'size-3.5' }: IconProps) {
    return <SlidersHorizontal aria-hidden="true" className={className} />;
}

export function CheckIcon({ className = 'size-3.5 shrink-0' }: IconProps) {
    return <Check aria-hidden="true" className={className} />;
}

export function ChevronDownIcon({ className = 'size-4 shrink-0' }: IconProps) {
    return <ChevronDown aria-hidden="true" className={className} />;
}

export function BackIcon({ className = 'size-4' }: IconProps) {
    return <ChevronLeft aria-hidden="true" className={className} />;
}

export function SpeakerIcon({ className = 'size-4' }: IconProps) {
    return <Volume2 aria-hidden="true" className={className} />;
}

export function UserIcon({ className = 'size-4' }: IconProps) {
    return <User aria-hidden="true" className={className} />;
}

export function LogoutIcon({ className = 'size-4' }: IconProps) {
    return <LogOut aria-hidden="true" className={className} />;
}

export function CloseIcon({ className = 'size-4' }: IconProps) {
    return <X aria-hidden="true" className={className} />;
}

export function MoonIcon({ className = 'size-5' }: IconProps) {
    return <Moon aria-hidden="true" className={className} />;
}

export function SunIcon({ className = 'size-5' }: IconProps) {
    return <Sun aria-hidden="true" className={className} />;
}

export function EditIcon({ className = 'size-4' }: IconProps) {
    return <Pencil aria-hidden="true" className={className} />;
}

export function TrashIcon({ className = 'size-4' }: IconProps) {
    return <Trash aria-hidden="true" className={className} />;
}
