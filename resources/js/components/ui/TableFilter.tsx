import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { CheckIcon, FilterIcon } from './icons';

export type TableFilterOption = {
    value: string;
    label: string;
};

/**
 * Filter ringkas di header tabel. Nilai kosong berarti "semua".
 */
export default function TableFilter({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: TableFilterOption[];
    onChange: (value: string) => void;
}) {
    const active = value !== '';

    return (
        <Menu as="div" className="relative inline-flex">
            <MenuButton
                type="button"
                aria-label={`Filter by ${label}`}
                title={`Filter by ${label}`}
                className={`relative ml-1 grid size-6 place-items-center rounded-md transition after:absolute after:-inset-2.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                    active ? 'bg-brand-900 text-white' : 'text-slate-700 hover:bg-slate-200'
                }`}
            >
                <FilterIcon />
            </MenuButton>

            <MenuItems
                transition
                anchor="bottom start"
                className="z-30 max-h-64 w-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-xs normal-case tracking-normal text-brand-900 shadow-lg shadow-brand-900/10 transition duration-150 ease-out [--anchor-gap:0.25rem] data-[closed]:scale-95 data-[closed]:opacity-0 dark:border-slate-700"
            >
                {options.map((option) => (
                    <MenuItem
                        key={option.value}
                        as="button"
                        type="button"
                        onClick={() => onChange(option.value)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition data-[focus]:bg-slate-100"
                    >
                        <span className="truncate">{option.label}</span>
                        {value === option.value && <CheckIcon />}
                    </MenuItem>
                ))}
            </MenuItems>
        </Menu>
    );
}
