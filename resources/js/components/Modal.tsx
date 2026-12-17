import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { type ReactNode, useEffect } from 'react';
import { CloseIcon } from './ui/icons';

type ModalProps = {
    title: string;
    onClose: () => void;
    children: ReactNode;
    width?: 'md' | 'lg';
    variant?: 'center' | 'drawer';
    /** Tanpa panel putih, header, dan tombol close: isi langsung tampil di atas backdrop blur. */
    bare?: boolean;
};

export default function Modal({
    title,
    onClose,
    children,
    width = 'md',
    variant = 'center',
    bare = false,
}: ModalProps) {
    // Kunci scroll halaman selama dialog terbuka.
    useEffect(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.body.style.overflow = previous;
        };
    }, []);

    return (
        <Dialog open onClose={onClose} className="relative z-50">
            <DialogBackdrop
                transition
                className="fixed inset-0 bg-brand-900/25 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
            />

            <div className="fixed inset-0 overflow-y-auto">
                <div
                    className={
                        variant === 'drawer'
                            ? 'flex min-h-full justify-end'
                            : 'flex min-h-full items-center justify-center p-4'
                    }
                >
                    {bare ? (
                        <DialogPanel
                            transition
                            className={`max-h-[calc(100dvh-2rem)] ${
                                width === 'lg' ? 'w-[min(94vw,52rem)]' : 'w-[min(92vw,36rem)]'
                            } overflow-y-auto outline-none transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0`}
                        >
                            <DialogTitle className="sr-only">{title}</DialogTitle>
                            {children}
                        </DialogPanel>
                    ) : (
                        <DialogPanel
                            transition
                            className={
                                variant === 'drawer'
                                    ? 'h-dvh w-[min(94vw,32rem)] overflow-y-auto rounded-none border-l border-slate-200 bg-white p-0 text-brand-900 shadow-2xl transition duration-200 ease-out data-[closed]:translate-x-full'
                                    : `max-h-[calc(100dvh-2rem)] ${
                                          width === 'lg'
                                              ? 'w-[min(94vw,52rem)]'
                                              : 'w-[min(92vw,36rem)]'
                                      } overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-brand-900 shadow-2xl transition duration-200 ease-out data-[closed]:scale-95 data-[closed]:opacity-0`
                            }
                        >
                            <div className="p-5">
                                <div className="flex items-start justify-between gap-4">
                                    <DialogTitle className="text-lg font-semibold">
                                        {title}
                                    </DialogTitle>
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        aria-label="Close dialog"
                                        title="Close dialog"
                                        className="grid size-11 place-items-center rounded-full text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                    >
                                        <CloseIcon className="size-5" />
                                    </button>
                                </div>

                                {children}
                            </div>
                        </DialogPanel>
                    )}
                </div>
            </div>
        </Dialog>
    );
}
