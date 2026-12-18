import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { Fragment } from 'react';
import { ChevronDownIcon, CheckIcon } from './icons';
import { cn } from '../../lib/utils';

export type SelectFieldOption = {
    value: string;
    label: string;
    group?: string;
    disabled?: boolean;
};

type SelectFieldProps = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    options: SelectFieldOption[];
    placeholder?: string;
    disabled?: boolean;
    invalid?: boolean;
    className?: string;
    /** Tambahan class untuk tombol pemicu (mis. mengubah radius pill). */
    buttonClassName?: string;
    /** "filter" = pil ringkas untuk header tabel, butuh label aksesibel. */
    variant?: 'field' | 'filter';
    label?: string;
};

/**
 * Select bergaya pil dengan panel opsi kustom (Headless UI Listbox).
 * Varian "filter" dipakai untuk filter di header tabel.
 */
export default function SelectField({
    id,
    value,
    onChange,
    options,
    placeholder = 'Select…',
    disabled = false,
    invalid = false,
    className,
    buttonClassName,
    variant = 'field',
    label,
}: SelectFieldProps) {
    const isFilter = variant === 'filter';
    const selected =
        options.find((option) => option.value === value) ?? (isFilter ? options[0] : undefined);

    return (
        <Listbox value={value} onChange={onChange} disabled={disabled}>
            <div className={cn(isFilter ? 'relative inline-flex min-w-0' : 'relative', className)}>
                <ListboxButton
                    id={id}
                    aria-label={isFilter ? label : undefined}
                    title={isFilter ? label : undefined}
                    className={cn(
                        isFilter
                            ? 'inline-flex h-11 min-w-0 items-center gap-2 rounded-xl border border-brand-600 bg-white pl-4 pr-3 text-sm font-medium text-brand-900 outline-none transition hover:border-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 dark:border-slate-500 dark:hover:border-slate-600'
                            : 'select-chevron flex h-11 w-full items-center rounded-xl border bg-white pl-4 pr-9 text-left text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60',
                        !isFilter &&
                            (invalid ? 'border-red-500' : 'border-brand-600 hover:border-brand-900 dark:border-slate-500 dark:hover:border-slate-600'),
                        !isFilter && (selected ? 'text-brand-900' : 'italic text-slate-600 dark:text-slate-500'),
                        buttonClassName,
                    )}
                >
                    <span className="truncate">{selected?.label ?? placeholder}</span>
                    {isFilter && <ChevronDownIcon />}
                </ListboxButton>

                <ListboxOptions
                    anchor="bottom start"
                    transition
                    className="z-40 max-h-64 w-[var(--button-width)] min-w-44 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 text-sm text-brand-900 shadow-xl transition duration-150 ease-out [--anchor-gap:0.5rem] data-[closed]:scale-95 data-[closed]:opacity-0 dark:border-slate-700"
                >
                    {options.map((option, index) => (
                        <Fragment key={option.value}>
                            {option.group && option.group !== options[index - 1]?.group && (
                                <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                    {option.group}
                                </p>
                            )}
                            <ListboxOption
                                value={option.value}
                                disabled={option.disabled}
                                as={Fragment}
                            >
                                {({ focus, selected: isSelected }) => (
                                    <div
                                        className={cn(
                                            'flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 transition-colors',
                                            focus && 'bg-slate-100',
                                            isSelected && 'font-semibold',
                                            option.disabled && 'cursor-not-allowed opacity-40',
                                        )}
                                    >
                                        <span className="truncate">{option.label}</span>
                                        {isSelected && <CheckIcon className="size-4 shrink-0 text-brand-600" />}
                                    </div>
                                )}
                            </ListboxOption>
                        </Fragment>
                    ))}
                </ListboxOptions>
            </div>
        </Listbox>
    );
}
